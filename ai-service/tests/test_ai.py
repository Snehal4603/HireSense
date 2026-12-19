import os,io,unittest
from fastapi.testclient import TestClient
from docx import Document
from main import app,parse_text,match
os.environ["AI_SERVICE_KEY"]="test-only-secret-"+"x"*32
headers={"X-Service-Key":os.environ["AI_SERVICE_KEY"]}
class AITest(unittest.TestCase):
    def setUp(self):self.client=TestClient(app)
    def test_health(self):self.assertEqual(self.client.get("/health").status_code,200)
    def test_auth(self):self.assertEqual(self.client.post("/match",json={"candidate_skills":[],"required_skills":["Python"]}).status_code,401)
    def test_semantic_aliases_and_deduplication(self):
        result=match(["reactjs","js","Mongo DB"],["React","Javascript","mongodb","Python","React.js"])
        self.assertEqual(result["score"],75.0)
        self.assertEqual(result["missing"],["Python"])
        self.assertEqual(len(result["evidence"]),3)
    def test_no_false_substrings(self):
        result=match(["JavaScript"],["Java"])
        self.assertEqual(result["score"],0)
    def test_unrecognized_requirements_are_not_scored(self):
        result=match(["Python","unknown term"],["Python","unknown term"])
        self.assertEqual(result["score"],100)
        self.assertEqual(result["unscored"],["unknown term"])
        self.assertIsNone(match(["unknown term"],["unknown term"])["score"])
    def test_parse_docx_real_file(self):
        doc=Document()
        for line in ["Test Candidate","test@example.invalid","Education","B.Tech","Skills","React.js, Python","Projects","Built REST APIs"]:
            doc.add_paragraph(line)
        b=io.BytesIO();doc.save(b)
        r=self.client.post("/parse",headers=headers,files={"file":("test.docx",b.getvalue(),"application/vnd.openxmlformats-officedocument.wordprocessingml.document")})
        self.assertEqual(r.status_code,200,r.text)
        self.assertEqual(r.json()["name"],"Test Candidate")
        self.assertIn("React",r.json()["skills"])
        self.assertIn("B.Tech",r.json()["education"])
    def test_real_text_pdf(self):
        # Tiny valid PDF stream built for automated testing (no actual resume).
        content=b"BT /F1 12 Tf 50 700 Td (Test Candidate) Tj 0 -20 Td (Skills: Python, React) Tj 0 -20 Td (Projects: API project) Tj ET"
        objs=[b"<</Type /Catalog /Pages 2 0 R>>",b"<</Type /Pages /Kids [3 0 R] /Count 1>>",b"<</Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources <</Font <</F1 4 0 R>>>> /Contents 5 0 R>>",b"<</Type /Font /Subtype /Type1 /BaseFont /Helvetica>>",b"<</Length "+str(len(content)).encode()+b">>\nstream\n"+content+b"\nendstream"]
        out=b"%PDF-1.4\n";offsets=[0]
        for i,obj in enumerate(objs,1):
            offsets.append(len(out));out+=f"{i} 0 obj\n".encode()+obj+b"\nendobj\n"
        pos=len(out);out+=f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode()
        for o in offsets[1:]:out+=f"{o:010d} 00000 n \n".encode()
        out+=f"trailer\n<</Size {len(offsets)} /Root 1 0 R>>\nstartxref\n{pos}\n%%EOF".encode()
        res=self.client.post("/parse",headers=headers,files={"file":("test.pdf",out,"application/pdf")})
        self.assertEqual(res.status_code,200,res.text)
        self.assertIn("Python",res.json()["skills"])
    def test_invalid_file(self):self.assertEqual(self.client.post("/parse",headers=headers,files={"file":("bad.pdf",b"no","application/pdf")}).status_code,422)
    def test_analysis(self):
        r=self.client.post("/analyze",headers=headers,json={"parsed":{"skills":["Python"]}});self.assertEqual(r.status_code,200);self.assertTrue(r.json()["suggestions"])
    def test_batch_rank_questions(self):
        self.assertEqual(self.client.post("/batch-match",headers=headers,json={"candidate_skills":["JS"],"jobs":[{"id":"a","required_skills":["JavaScript"]}]}).json()["items"][0]["score"],100)
        self.assertEqual(self.client.post("/rank",headers=headers,json={"required_skills":["Python"],"candidates":[{"id":"a","candidate_skills":["Python"]},{"id":"b","candidate_skills":["React"]}]}).json()["items"][1]["score"],0)
        q=self.client.post("/questions",headers=headers,json={"title":"Developer","candidate_skills":["JS"],"required_skills":["JavaScript","Python"]}).json()
        self.assertEqual(len(q["technical"]),2);self.assertTrue(q["hr"])
    def test_no_text(self):
        with self.assertRaises(ValueError):parse_text(" ")
if __name__=="__main__":unittest.main()
