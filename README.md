# HireSense — AI-Powered Recruitment & Talent Intelligence Platform

A full-stack portfolio application for software development internship interviews. Real account management, recruiter verification, job lifecycle, resume processing, application tracking, notifications, analytics and explainable NLP skill intelligence. The project contains no seeded fake production records. The test suite uses explicitly synthetic fixtures.

## Live portfolio demo

[Open HireSense](https://hiresense-web-i7sv.onrender.com/) · [Browse demo jobs](https://hiresense-web-i7sv.onrender.com/jobs) · [Swagger UI](https://hiresense-web-i7sv.onrender.com/api/docs/)

Use synthetic data only. This demo does not advertise real vacancies. Records may persist after your visit. Please do not upload private documents. Free hosting may take a moment to start.

![HireSense landing page](docs/screenshots/landing.png)

### What a match score means

In a demo with 15 recognized requirements, the parser found evidence for 13. That gives 86.7% skill coverage. Python and FastAPI were not detected in that document. The percentage measures evidence for a particular listing and does not estimate model accuracy or a person's ability.

## Architecture

```mermaid
flowchart LR
    C[Candidate browser] --> R[React UI]
    H[Recruiter browser] --> R
    A[Admin browser] --> R
    R -->|Same-origin Axios REST / JSON + JWT cookie| N[Express API]
    N -->|Mongoose| M[(MongoDB Atlas)]
    N -->|Authenticated HTTP| P[FastAPI NLP service]
    P -->|PDF / DOCX parsing and skill concept matching| N
```

Production: the Node service serves the built React assets and the API at a single public URL. The separate Python web service requires a shared service key; only its health endpoint is public. This avoids CORS configuration and keeps browser access to MongoDB and Python blocked by design. On free Render plans, Python uses the external HTTPS endpoint rather than the private network.

## What's included

| Candidate | Recruiter | Administrator |
| --- | --- | --- |
| Register, login, profile | Register, login, company profile | Seeded administrator login |
| Search/filter/sort jobs | Admin verification | Candidate & recruiter management |
| Save jobs | Job create, update, close, archive | Verify/revoke recruiters |
| PDF/DOCX resume upload and parsing | Applicant review and authorized resume download | Block/unblock accounts |
| Apply & track status history | Skill evidence ranking | Job/ application moderation views |
| Skill gap, resume feedback, recommendations | Human-led status updates | Platform analytics |
| Technical/HR question practice | Interview scheduling/questions | Activity logs |
| Notifications & interviews | Notifications & metrics | Notifications |

## Quick deploy (no local file editing required)

Follow [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Create a MongoDB Atlas database and connect your GitHub repository to a Render Blueprint. Render builds both services from `render.yaml` and generates a JWT signing secret and shared Python service key. You supply your own Atlas URI and admin credentials privately in Render. No code changes are required for the intended deployment.

> Free Render instances are suitable for portfolio demos, not production SLAs. Two services may cold-start independently; consult current plan and quota information before deploying.

## Project tree

```
HireSense/
├── frontend/
│   ├── src/
│   │   ├── api.js
│   │   ├── main.jsx
│   │   └── style.css
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── backend/
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── models.js
│   │   ├── security.js
│   │   ├── routes.js
│   │   └── ai.js
│   ├── tests/
│   │   ├── fixtures/resume.pdf
│   │   ├── security.test.js
│   │   └── integration.test.js
│   ├── .env.example
│   └── package.json
├── ai-service/
│   ├── main.py
│   ├── skills_catalog.py
│   ├── requirements.txt
│   ├── .env.example
│   └── tests/test_ai.py
├── docs/
│   ├── DEPLOYMENT.md
│   ├── ARCHITECTURE.md
│   ├── TESTING.md
│   ├── INTERVIEW.md
│   ├── VERIFICATION.md
│   ├── openapi.json
│   ├── HireSense.postman_collection.json
│   └── screenshots/
├── scripts/generate_api_docs.py
├── .github/workflows/ci.yml
├── .gitignore
├── package.json
├── package-lock.json
├── render.yaml
└── README.md
```

## Run locally, if needed (Windows PowerShell)

Install Node.js 22 LTS, Python 3.12, Git and VS Code. MongoDB Atlas (recommended) or a genuine local MongoDB server, Postman and Compass are useful for learning.

Open the extracted **HireSense** folder in VS Code. In its PowerShell terminal:

```powershell
npm ci
Copy-Item backend\.env.example backend\.env
Copy-Item ai-service\.env.example ai-service\.env
```

Edit the two .env files (not the examples). Put the same random service key in both; choose a different random JWT secret. Use the MongoDB URI of your actual database. Choose your initial admin email and strong password. Example command to **generate**, not hardcode, a secret:
```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Terminal 1:
```powershell
cd ai-service
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Terminal 2 (project root):
```powershell
npm run dev
```

This starts both frontend and backend in one command. The Python service is separate by design. Open http://localhost:5173. API at http://localhost:5000/api, docs at http://localhost:5000/api/docs, database health at http://localhost:5000/health.

Expected backend startup: `MongoDB connected: hiresense` (database name depends on MONGO_URI), admin initialization only on first run, and `HireSense listening on port 5000`. AI health returns `{"status":"ok"}` at http://127.0.0.1:8000/health. Admin login uses the environment-provided email/password, never a hardcoded credential. Remove both initial admin configuration variables once created.

Production-style local build:
```powershell
npm run build
npm start
```
Browse http://localhost:5000. Keep the AI service running.

## Tests and API documentation

- `npm test` runs Node tests; the integration test is skipped unless explicit test database and AI env variables are provided.
- In `ai-service/`, run `python -m unittest discover -s tests -v`.
- `npm run build` compiles React.
- GitHub Actions provisions real MongoDB and starts the AI service before executing the integration test.
- Import `docs/HireSense.postman_collection.json` into Postman.
- Swagger UI: `/api/docs`; OpenAPI JSON: `/api/openapi.json`.
- [Testing instructions and expected responses](docs/TESTING.md), [verification results](docs/VERIFICATION.md).
- [Architecture, database diagram, technology rationale](docs/ARCHITECTURE.md).
- [Internship interview preparation](docs/INTERVIEW.md).

## Design and limitations

The AI service performs deterministic, explainable NLP. PDF/DOCX text extraction and rule-based sections may miss data; image-only/scanned PDFs need OCR before uploading. Skill aliases map semantic equivalents (React.js -> React); only recognized skill concepts contribute to a percentage. Unknown skills require manual review. It is not a transformer/embedding model or an LLM. No inference of qualification from personal characteristics, no automatic rejection/selection, and no claims of a validated hiring model. Scores are advisory and self-reported evidence. Candidate ranking applies to an application page; recommendations cover at most the 100 newest open jobs.

This is a portfolio-grade implementation, not a commercially certified production recruitment system. Use fictional test resumes for demonstrations. Before collecting real applicant data, arrange appropriate privacy notices/retention/consent, robust malware scanning, object storage, email verification/password recovery, stronger audit guarantees, load testing, external penetration testing and domain-specific fairness evaluation. There is no email/meeting provider; notifications are in-app and interviews record scheduling details only. Job delete is an archive to preserve historical applications. Resume files are limited to 5 MB and stored as private MongoDB documents; linked resume records cannot be deleted through the UI. A production system should add lifecycle cleanup and retention controls.
