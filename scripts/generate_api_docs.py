"""Generate OpenAPI and a Postman collection from the maintained endpoint catalog."""
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
job={"title":"Software Development Intern","description":"Build and test REST APIs and React features in a team environment.","skills":["React","JavaScript","REST API","Git"],"location":"Pune","type":"Internship","workplace":"Hybrid","salary":"","status":"open"}
candidate={"name":"Test Candidate","email":"candidate@example.invalid","password":"REPLACE_TEST_PASSWORD","role":"candidate"}
recruiter={**candidate,"name":"Test Recruiter","email":"recruiter@example.invalid","role":"recruiter"}
profile={"headline":"Software developer","location":"Pune","skills":["React","Git"],"education":"B.Tech","experience":"","bio":""}
company={"name":"Example Test Company","website":"","location":"Pune","description":"Test company for API verification only.","title":"Recruiter"}
# role, method, path, summary, body, expected status
entries=[
("public","POST","/auth/register","Register candidate or recruiter",candidate,201),
("public","POST","/auth/login","Login (HTTP-only session cookie)",{"email":"candidate@example.invalid","password":"REPLACE_TEST_PASSWORD"},200),
("authenticated","GET","/auth/me","Current user",None,200),
("public","POST","/auth/logout","Logout",None,200),
("authenticated","GET","/profile","Get current profile",None,200),
("candidate","PUT","/profile","Update candidate profile",profile,200),
("recruiter","PUT","/company","Update company and recruiter profile",company,200),
("public","GET","/jobs","Search open jobs",None,200),
("public","GET","/jobs/{jobId}","Get open job details",None,200),
("recruiter","GET","/recruiter/jobs","List own jobs",None,200),
("verified recruiter","POST","/recruiter/jobs","Create job",job,201),
("verified recruiter","PUT","/recruiter/jobs/{jobId}","Update job",job,200),
("verified recruiter","DELETE","/recruiter/jobs/{jobId}","Archive job",None,204),
("candidate","GET","/saved-jobs","List saved jobs",None,200),
("candidate","POST","/saved-jobs/{jobId}","Save job",None,201),
("candidate","DELETE","/saved-jobs/{jobId}","Remove saved job",None,204),
("candidate","POST","/resumes","Upload and parse resume","multipart",201),
("candidate","GET","/resumes","List own resumes",None,200),
("candidate","DELETE","/resumes/{resumeId}","Delete unlinked resume",None,204),
("candidate / verified recruiter","GET","/resumes/{resumeId}/download","Download authorized resume",None,200),
("candidate","POST","/applications","Apply for job",{"jobId":"{{jobId}}","resumeId":"{{resumeId}}","coverLetter":""},201),
("candidate","GET","/applications","List own applications",None,200),
("candidate","PATCH","/applications/{applicationId}/withdraw","Withdraw non-final application",None,200),
("verified recruiter","GET","/recruiter/jobs/{jobId}/applications","List own job applicants",None,200),
("verified recruiter","PATCH","/recruiter/applications/{applicationId}/status","Change application status",{"status":"shortlisted"},200),
("verified recruiter","POST","/recruiter/applications/{applicationId}/interviews","Schedule interview",{"scheduledAt":"{{futureDate}}","mode":"Online","details":"Confirm meeting directions with the candidate."},201),
("candidate / recruiter","GET","/interviews","List related interviews",None,200),
("verified recruiter","PATCH","/interviews/{interviewId}","Complete or cancel interview",{"status":"completed"},200),
("candidate","POST","/ai/resume-analysis","Resume structure feedback",{"resumeId":"{{resumeId}}"},200),
("candidate","POST","/ai/match","Skill gap and matching",{"resumeId":"{{resumeId}}","jobId":"{{jobId}}"},200),
("candidate / recruiter","POST","/ai/questions","Generate template-based questions",{"jobId":"{{jobId}}"},200),
("candidate","GET","/ai/recommendations","Rank up to 100 newest jobs",None,200),
("verified recruiter","GET","/recruiter/jobs/{jobId}/ranking","Rank current page of applicants",None,200),
("authenticated","GET","/notifications","List own notifications",None,200),
("authenticated","PATCH","/notifications/{notificationId}/read","Mark notification read",None,200),
("authenticated","PATCH","/notifications/read-all","Mark all notifications read",None,200),
("authenticated","GET","/analytics","Role-scoped dashboard statistics",None,200),
("admin","GET","/admin/users","List candidate/recruiter accounts",None,200),
("admin","PATCH","/admin/users/{userId}","Verify recruiter or block/unblock user",{"verified":True},200),
("admin","GET","/admin/jobs","List jobs for moderation",None,200),
("admin","PATCH","/admin/jobs/{jobId}","Close or archive job",{"status":"closed"},200),
("admin","GET","/admin/applications","List platform applications",None,200),
("admin","GET","/admin/logs","List recorded activity",None,200)
]
paged={"/jobs","/recruiter/jobs","/saved-jobs","/resumes","/applications","/recruiter/jobs/{jobId}/applications","/interviews","/recruiter/jobs/{jobId}/ranking","/notifications","/admin/users","/admin/jobs","/admin/applications","/admin/logs"}
def schema(v):
 if isinstance(v,bool):return {"type":"boolean"}
 if isinstance(v,int):return {"type":"integer"}
 if isinstance(v,list):return {"type":"array","items":schema(v[0]) if v else {"type":"string"}}
 if isinstance(v,dict):return {"type":"object","properties":{k:schema(x) for k,x in v.items()}}
 return {"type":"string"}
openapi={"openapi":"3.0.3","info":{"title":"HireSense API","version":"1.0.0","description":"Role-scoped API. Login issues an HttpOnly cookie. Use same-origin Swagger UI or Postman cookie jar. All inputs are validated by the backend. Matching is advisory; no automated hiring decisions."},"servers":[{"url":"/api"}],"components":{"securitySchemes":{"cookieAuth":{"type":"apiKey","in":"cookie","name":"hs_session"},"bearerAuth":{"type":"http","scheme":"bearer","bearerFormat":"JWT"}}},"paths":{}}
collection={"info":{"name":"HireSense REST APIs","schema":"https://schema.getpostman.com/json/collection/v2.1.0/collection.json","description":"Use docs/TESTING.md for role order. Cookies persist per host after sign-in. Replace example.invalid emails and test passwords, and set IDs using responses."},"variable":[{"key":"baseUrl","value":"http://localhost:5000"}]+[{"key":v,"value":""} for v in ["jobId","resumeId","applicationId","interviewId","userId","notificationId","futureDate"]],"item":[]}
from collections import defaultdict
import re
groups=defaultdict(list)
def query_params(path):
 result=[]
 if path in paged: result=[("page","integer",1),("limit","integer",12),("sort","string","newest")]
 if path=="/jobs":result += [("search","string",""),("type","string",""),("workplace","string",""),("location","string","")]
 if path=="/admin/users":result += [("role","string",""),("search","string","")]
 if path=="/ai/recommendations":result += [("resumeId","string","{{resumeId}}")]
 if path=="/recruiter/jobs/{jobId}/applications":result += [("status","string","")]
 return result
for role,method,path,summary,body,status in entries:
 params=[{"name":p,"in":"path","required":True,"schema":{"type":"string","pattern":"^[0-9a-fA-F]{24}$"}} for p in re.findall(r"{(\w+)}",path)]
 params += [{"name":p,"in":"query","required":p=="resumeId","schema":{"type":t}} for p,t,v in query_params(path)]
 success={"description":"Successful response"}
 if status!=204:
  if path.endswith("/download"):success["content"]={"application/octet-stream":{"schema":{"type":"string","format":"binary"}}}
  else:success["content"]={"application/json":{"schema":{"type":"object","additionalProperties":True}}}
 op={"summary":summary,"description":"Access: "+role+". See docs/TESTING.md for prerequisites and examples.","tags":[path.split("/")[1]],"parameters":params,"responses":{str(status):success,**{str(s):{"description":d,"content":{"application/json":{"schema":{"type":"object","properties":{"message":{"type":"string"}}}}}} for s,d in [(400,"Validation error"),(401,"Missing or invalid authentication"),(403,"Forbidden"),(404,"Not found"),(409,"Conflict or invalid state"),(413,"File too large"),(415,"Unsupported file"),(422,"Unprocessable resume"),(429,"Rate limit"),(503,"Service unavailable")]}}}
 if role!="public":op["security"]=[{"cookieAuth":[]},{"bearerAuth":[]}]
 if body=="multipart":
  op["requestBody"]={"required":True,"content":{"multipart/form-data":{"schema":{"type":"object","required":["file"],"properties":{"file":{"type":"string","format":"binary"}}}}}}
 elif body is not None:
  op["requestBody"]={"required":True,"content":{"application/json":{"schema":schema(body),"example":body}}}
 openapi["paths"].setdefault(path,{})[method.lower()]=op
 urlpath=re.sub(r"{(\w+)}",r"{{\1}}",path)
 raw="{{baseUrl}}/api"+urlpath
 query=[{"key":p,"value":str(v),"disabled":p!="resumeId"} for p,t,v in query_params(path)]
 if path=="/ai/recommendations":raw+="?resumeId={{resumeId}}"
 req={"method":method,"header":[{"key":"Accept","value":"application/json"}],"url":{"raw":raw,"host":["{{baseUrl}}"],"path":("api"+urlpath).split("/"),"query":query},"description":"Access: "+role+". Expected "+str(status)+". Error tests: remove session (401), wrong role (403), malformed IDs/inputs (400), duplicates or invalid workflow (409)."}
 if body=="multipart":req["body"]={"mode":"formdata","formdata":[{"key":"file","type":"file","src":""}]}
 elif body is not None: req["header"].append({"key":"Content-Type","value":"application/json"});req["body"]={"mode":"raw","raw":json.dumps(body,indent=2),"options":{"raw":{"language":"json"}}}
 checks=[f"pm.test('HTTP {status}', () => pm.response.to.have.status({status}));"]
 capture={("POST","/auth/register"):"userId",("POST","/recruiter/jobs"):"jobId",("POST","/resumes"):"resumeId",("POST","/applications"):"applicationId",("POST","/recruiter/applications/{applicationId}/interviews"):"interviewId"}.get((method,path))
 if capture:checks.append(f"if (pm.response.code === {status}) pm.collectionVariables.set('{capture}', pm.response.json()._id);")
 groups[role].append({"name":summary,"request":req,"event":[{"listen":"test","script":{"type":"text/javascript","exec":checks}}]})
 if path=="/auth/register":
  clone=json.loads(json.dumps(groups[role][-1]));clone["name"]="Register recruiter";clone["request"]["body"]["raw"]=json.dumps(recruiter,indent=2);groups[role].append(clone)
collection["item"]=[{"name":role.title(),"item":items} for role,items in groups.items()]
(ROOT/"docs/openapi.json").write_text(json.dumps(openapi,indent=2)+"\n")
(ROOT/"docs/HireSense.postman_collection.json").write_text(json.dumps(collection,indent=2)+"\n")
print(f"Generated {len(entries)} operations")
