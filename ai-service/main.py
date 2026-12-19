"""Private NLP service. No external model/API calls, no automatic hiring decisions."""
import os, re, hmac, io, zipfile
from collections import OrderedDict
from pathlib import Path
from fastapi import FastAPI, UploadFile, File, HTTPException, Header, Depends
from pydantic import BaseModel, Field
from dotenv import load_dotenv
from pypdf import PdfReader
from docx import Document
from skills_catalog import CATALOG

load_dotenv()
app = FastAPI(title="HireSense NLP", version="1.0", docs_url=None, redoc_url=None, openapi_url=None)
MAX_BYTES=5*1024*1024
MAX_TEXT=60000
def authorize(x_service_key: str = Header(default="")):
    secret=os.getenv("AI_SERVICE_KEY","")
    if len(secret)<32 or not hmac.compare_digest(x_service_key,secret):
        raise HTTPException(401,"Invalid service credentials")
@app.get("/health")
def health():
    return {"status":"ok"}

def normalized(value):
    return re.sub(r"\s+"," ",value.casefold().strip())
ALIAS={normalized(a):c for c,aliases in CATALOG.items() for a in [c,*aliases]}
def canonical(value):
    s=normalized(value)
    return ALIAS.get(s,value.strip())
def extract_skills(text):
    found=[]
    for label,aliases in CATALOG.items():
        if any(re.search(r"(?<![\w])"+re.escape(a)+r"(?![\w])",text,re.I) for a in aliases):
            found.append(label)
    return found
def dedup(values):
    return list(OrderedDict((normalized(v),v) for v in values if v.strip()).values())
def extract_text(data, suffix):
    if suffix==".pdf" and data.startswith(b"%PDF-"):
        reader=PdfReader(io.BytesIO(data),strict=False)
        if reader.is_encrypted or len(reader.pages)>30: raise ValueError("Use an unencrypted PDF of at most 30 pages.")
        return "\n".join((p.extract_text() or "")[:MAX_TEXT] for p in reader.pages)[:MAX_TEXT]
    if suffix==".docx" and data.startswith(b"PK\x03\x04"):
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            files=archive.infolist()
            if len(files)>500 or sum(f.file_size for f in files)>25*1024*1024 or "word/document.xml" not in archive.namelist():
                raise ValueError("Invalid or oversized DOCX document.")
        doc=Document(io.BytesIO(data))
        paragraphs=[p.text for p in doc.paragraphs]
        for table in doc.tables:
            for row in table.rows:
                paragraphs.extend(cell.text for cell in row.cells)
        return "\n".join(paragraphs)[:MAX_TEXT]
    raise ValueError("Use a valid PDF or DOCX resume.")
HEADINGS={"education":"education","academic background":"education","qualifications":"education","experience":"experience","work experience":"experience","professional experience":"experience","employment":"experience","internships":"experience","projects":"projects","academic projects":"projects","personal projects":"projects","skills":"skills","technical skills":"skills","technologies":"skills","certifications":"other","achievements":"other","summary":"other","profile":"other","objective":"other","interests":"other","languages":"other"}
def parse_text(text):
    lines=[s.strip() for s in text.splitlines() if s.strip()]
    if len(" ".join(lines))<20: raise ValueError("No readable text found. Scanned/image-only PDFs need OCR before upload.")
    sections={k:[] for k in ["education","experience","projects","skills"]}
    current=None
    for line in lines:
        label=normalized(line.rstrip(":"))
        if label in HEADINGS:
            current=HEADINGS[label];continue
        if ":" in line:
            head,tail=line.split(":",1)
            if normalized(head) in HEADINGS:
                current=HEADINGS[normalized(head)]
                if current in sections and tail.strip():sections[current].append(tail.strip())
                continue
        if current in sections:sections[current].append(line)
    emails=re.findall(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}",text)
    phones=re.findall(r"(?<!\w)(?:\+?\d{1,3}[ .-]?)?(?:\(?\d{3,5}\)?[ .-]?){2}\d{3,5}(?!\w)",text)
    phones=[p.strip() for p in phones if 10<=len(re.sub(r"\D","",p))<=15]
    name=""
    for line in lines[:5]:
        if 2<=len(line.split())<=5 and len(line)<=65 and all(c.isalpha() or c in " .'-" for c in line) and normalized(line) not in HEADINGS and normalized(line) not in {"resume","curriculum vitae","cv"}:
            name=line;break
    # Recognized skill terms anywhere in the document; free-form explicit skill
    # lists are kept as self-reported terms, not inferred competencies.
    explicit=[]
    for line in sections["skills"]:
        for term in re.split(r"[,;|•]",line):
            term=term.strip(" -\t")
            if 1<=len(term)<=80 and len(term.split())<=5 and not re.search(r"[@\d]{5,}",term):
                recognized=extract_skills(term)
                explicit.extend(recognized or [canonical(term)])
    return {"name":name,"email":emails[0] if emails else None,"phone":phones[0] if phones else None,
            "education":"\n".join(sections["education"])[:4000],"experience":"\n".join(sections["experience"])[:6000],
            "projects":"\n".join(sections["projects"])[:6000],"skills":dedup([*extract_skills(text),*explicit])[:100],
            "warnings":["Name, contact details and sections are heuristic extractions. Verify against the original resume."]}
@app.post("/parse",dependencies=[Depends(authorize)])
def parse_resume(file:UploadFile=File(...)):
    try:
        data=file.file.read(MAX_BYTES+1)
        if len(data)>MAX_BYTES:raise HTTPException(413,"Resume exceeds 5 MB.")
        return parse_text(extract_text(data,Path(file.filename or "").suffix.lower()))
    except HTTPException:raise
    except ValueError as e:raise HTTPException(422,str(e))
    except Exception:raise HTTPException(422,"Unable to read this resume. It may be corrupted.")
    finally:file.file.close()

class MatchInput(BaseModel):
    candidate_skills:list[str]=Field(max_length=100)
    required_skills:list[str]=Field(min_length=1,max_length=40)
def match(candidate_skills,required_skills):
    available={normalized(ALIAS[normalized(s)]):s for s in candidate_skills if normalized(s) in ALIAS}
    required=dedup([ALIAS[normalized(s)] for s in required_skills if normalized(s) in ALIAS])
    unscored=dedup([s for s in required_skills if s.strip() and normalized(s) not in ALIAS])
    matched=[];missing=[];evidence=[]
    for skill in required:
        source=available.get(normalized(skill))
        if source:
            matched.append(skill);evidence.append({"required":skill,"resume_evidence":source,"method":"canonical concept or exact term"})
        else:missing.append(skill)
    return {"score":round(100*len(matched)/len(required),1) if required else None,"matched":matched,"missing":missing,"unscored":unscored,"evidence":evidence,
            "learning_topics":[f"Study {s} fundamentals, then build a small practical project." for s in missing],
            "method":"Curated skill concepts and synonyms; equal-weight coverage of recognized requirements only. Unrecognized requirements are not scored.",
            "disclaimer":"Advisory self-reported skill evidence, not competence or suitability. Missing evidence does not prove a skill is absent. Human review is required."}
@app.post("/match",dependencies=[Depends(authorize)])
def match_endpoint(body:MatchInput):
    return match(body.candidate_skills,body.required_skills)
class JobInput(BaseModel):
    id:str
    required_skills:list[str]=Field(min_length=1,max_length=40)
class BatchInput(BaseModel):
    candidate_skills:list[str]=Field(max_length=100)
    jobs:list[JobInput]=Field(max_length=100)
@app.post("/batch-match",dependencies=[Depends(authorize)])
def batch(body:BatchInput):
    return {"items":[{"id":j.id,**match(body.candidate_skills,j.required_skills)} for j in body.jobs]}
class PersonInput(BaseModel):
    id:str
    candidate_skills:list[str]=Field(max_length=100)
class RankInput(BaseModel):
    required_skills:list[str]=Field(min_length=1,max_length=40)
    candidates:list[PersonInput]=Field(max_length=50)
@app.post("/rank",dependencies=[Depends(authorize)])
def rank(body:RankInput):
    return {"items":[{"id":p.id,**match(p.candidate_skills,body.required_skills)} for p in body.candidates]}
class AnalyzeInput(BaseModel):
    parsed:dict
@app.post("/analyze",dependencies=[Depends(authorize)])
def analyze(body:AnalyzeInput):
    p=body.parsed; strengths=[]; weaknesses=[]; suggestions=[]
    for key,label in [("education","Education"),("experience","Experience"),("projects","Projects"),("skills","Skills"),("email","Email")]:
        if p.get(key):strengths.append(f"{label} information was detected.")
        else:
            weaknesses.append(f"No clear {label.lower()} evidence was extracted.")
            suggestions.append(f"Review the {label.lower()} section and add relevant, accurate information if applicable.")
    if p.get("skills"):suggestions.append("Link listed skills to concrete projects and measurable outcomes where accurate.")
    return {"strengths":strengths,"weaknesses":weaknesses,"suggestions":suggestions,"detected_skills":p.get("skills",[]),"disclaimer":"Rule-based document structure feedback; extraction may miss information."}
class QuestionsInput(MatchInput):
    title:str=Field(max_length=120)
@app.post("/questions",dependencies=[Depends(authorize)])
def questions(body:QuestionsInput):
    m=match(body.candidate_skills,body.required_skills)
    technical=[]
    for skill in dedup([*m["matched"],*m["missing"],*m["unscored"]])[:10]:
        technical.append({"skill":skill,"question":f"Explain a practical use of {skill}. How would you design, test and troubleshoot a small solution using it?","follow_up":f"What trade-offs or limitations of {skill} would you consider?"})
    return {"technical":technical,"hr":[f"Why are you interested in the {body.title} role?","Describe a project challenge and how you resolved it.","How do you clarify requirements and communicate progress?","Describe feedback you received and what you changed."],"method":"Job-specific question templates, not an LLM."}
