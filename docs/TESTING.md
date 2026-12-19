# API testing guide

Use the real test database, distinct test accounts and a non-sensitive test resume. Import `HireSense.postman_collection.json` into Postman. Set collection variable `baseUrl` to the Node service URL (local http://localhost:5000 or your Render HTTPS link). It must not end in /api. Do not use the Python URL in Postman for these Node APIs.

## Role sequence (cookies)

Login and register responses contain {_id,name,email,role,verified,blocked} and set a signed HttpOnly cookie; Postman's cookie jar sends it automatically on the same domain. Clear cookies or call POST /auth/logout when switching accounts. Do not paste JWTs/passwords into shared Postman collections. The API also accepts a valid Authorization: Bearer JWT when supplied, but login intentionally issues the cookie rather than exposing a token in JSON.

1. Register recruiter: POST /api/auth/register, JSON {name,email,password,role:"recruiter"}, 201. Record recruiter _id as userId. Enter your own unique test email/password (12–72 bytes). PUT /api/company with name, website, location, description, title, 200. Try POST /api/recruiter/jobs before verification: 403.
2. Login admin with configured private credentials (POST /api/auth/login, 200). GET /api/admin/users?role=recruiter. PATCH /api/admin/users/{{userId}} with {"verified":true}, 200. Without company profile it returns 409.
3. Login recruiter. POST /api/recruiter/jobs (use collection example), 201. Record jobId. GET /api/jobs?search=React&type=Internship&page=1&limit=12, 200, object with items,total,page,limit,pages. Test editing job with PUT and search.
4. Register candidate, 201. PUT /api/profile, 200. In candidate uploads select `backend/tests/fixtures/resume.pdf` (actual synthetic PDF for testing only). POST /api/resumes using multipart/form-data, key file, 201. Record resumeId; parsed fields include skills and warnings. Postman automatically generates multipart content type/boundary; don't manually set it.
5. POST /api/saved-jobs/{{jobId}}, 201; GET /api/saved-jobs, 200; DELETE saved job, 204.
6. POST /api/applications with jobId, resumeId, coverLetter, 201. Save applicationId. GET /api/applications, 200. Repeat same POST -> 409. Attempt deleting used resume -> 409.
7. Candidate AI: POST /api/ai/resume-analysis {resumeId}; POST /api/ai/match {resumeId,jobId}; POST /api/ai/questions {resumeId,jobId}; GET /api/ai/recommendations?resumeId=... . All return 200 when AI service available.
8. Login recruiter. GET /api/recruiter/jobs/{{jobId}}/applications, 200; authorized resume download GET /api/resumes/{{resumeId}}/download, 200. GET /api/recruiter/jobs/{{jobId}}/ranking, 200. PATCH /api/recruiter/applications/{{applicationId}}/status {"status":"shortlisted"}, 200 after human review.
9. Schedule interview POST /api/recruiter/applications/{{applicationId}}/interviews with a future ISO datetime (set variable futureDate), mode, details. 201. Record interviewId. Update application status to interview; PATCH /api/interviews/{{interviewId}} {"status":"completed"}; then selected or rejected after human review. GET /api/interviews as each role.
10. Login candidate; verify status history and unread notices. PATCH /api/notifications/read-all, 200.
11. Login admin; GET /api/analytics, /api/admin/applications, /api/admin/logs. Test block/unblock on a test user. Blocked users cannot login, old session is invalidated. Closing/archiving a job removes it from public results but keeps historical applications.

## Endpoints, inputs and responses

Full 43-operation collection contains method, relative URL, examples, parameters, expected status assertions and common error notes. Swagger at /api/docs contains the same endpoint catalog. Request examples are illustrative and require real generated IDs. For JSON writes, set Content-Type: application/json. GET/DELETE without a body does not require this header. Cookie is set automatically by Postman after login.

| Status | Meaning in HireSense |
|---|---|
| 200 | Read/update succeeded |
| 201 | New account, job, application, file or interview created |
| 204 | Delete/archive completed (empty body) |
| 400 | Invalid email, query, ID, JSON or requested fields |
| 401 | Missing, revoked or invalid jwt/session; bad credentials |
| 403 | Wrong role, blocked login, unauthorized origin or resume access, unverified recruiter |
| 404 | Record not found or closed job not publicly available |
| 409 | Duplicate application, invalid transition, linked resume deletion, existing email |
| 413 | Uploaded file exceeds limit |
| 415 | Unsupported or invalid file signature |
| 422 | File cannot be parsed |
| 429 | Request limit exceeded |
| 503 | Database health check or Python AI service unavailable |

Example match response for Python + React requirements and a resume with React evidence only, after actually sending the request:

```json
{
  "score": 50,
  "matched": ["React"],
  "missing": ["Python"],
  "unscored": [],
  "evidence": [{"required": "React", "resume_evidence": "React", "method": "canonical concept or exact term"}],
  "learning_topics": ["Study Python fundamentals, then build a small practical project."],
  "method": "Curated skill concepts and synonyms; equal-weight coverage of recognized requirements only. Unrecognized requirements are not scored.",
  "disclaimer": "Advisory self-reported skill evidence, not competence or suitability. Missing evidence does not prove a skill is absent. Human review is required."
}
```

## Automated tests

```powershell
npm ci
npm run build
npm test
cd ai-service
python -m unittest discover -s tests -v
```

The integration test needs a real MongoDB and a running Python service. In root PowerShell with Python service running and key configured:

```powershell
$env:TEST_MONGO_URI = "mongodb://127.0.0.1:27017/"
$env:TEST_AI_URL = "http://127.0.0.1:8000"
$env:TEST_AI_KEY = Read-Host "Enter the same test-only Python service key"
npm test
```

Use a disposable local MongoDB that permits creating/dropping a uniquely named test database. The test never drops the configured application database; it uses a new isolated name, seeds only synthetic records, and removes that database after testing. GitHub Actions automatically provisions MongoDB and runs the integration test when you push. Green CI after push is necessary verification, not already claimed.

## Demo recording checklist

Capture the actual live URLs/screens after deployment: public landing; role-specific dashboards; verified recruiter job creation; candidate PDF upload and parsed skill output; application, recruiter shortlist and interview; advisory match explanation and missing skills; admin moderation; Swagger and successful Postman. Screenshots in docs/screenshots are from local UI smoke testing only, not proof of a live database or deployed service.
