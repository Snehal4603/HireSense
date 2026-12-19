# Software architecture and database

## Request flow

Browser -> React Router -> Axios -> Express routing -> validation -> authentication and role/ownership authorization -> Mongoose -> MongoDB. When resume intelligence is requested, Express calls FastAPI over authenticated HTTP with a service key. The service parses PDF/DOCX bytes (upload only) or receives structured required/candidate skill evidence. Express returns JSON to React. The recruiter, not the system, decides every shortlist, rejection and selection.

```mermaid
sequenceDiagram
 participant U as Candidate UI
 participant B as Node REST API
 participant D as MongoDB
 participant P as FastAPI
 U->>B: POST /api/resumes (multipart, JWT cookie)
 B->>B: role, type, magic bytes, size validation
 B->>P: POST /parse (shared key)
 P->>P: extract and tokenize text
 P-->>B: heuristic parsed JSON
 B->>D: save private binary + metadata
 D-->>B: ID
 B-->>U: 201, parsed metadata
 U->>B: POST /api/ai/match {resumeId,jobId}
 B->>D: check owner and retrieve job
 B->>P: candidate skills, required skills
 P-->>B: coverage, evidence, gaps
 B-->>U: 200 JSON
```

## Data model (11 collections)

```mermaid
erDiagram
 USERS ||--o| CANDIDATE_PROFILES : has
 USERS ||--o| RECRUITER_PROFILES : has
 USERS ||--o| COMPANIES : owns
 COMPANIES ||--o{ JOBS : lists
 COMPANIES ||--o| RECRUITER_PROFILES : linked
 USERS ||--o{ JOBS : publishes
 USERS ||--o{ RESUMES : uploads
 USERS ||--o{ APPLICATIONS : submits
 RESUMES ||--o{ APPLICATIONS : attaches
 JOBS ||--o{ APPLICATIONS : receives
 APPLICATIONS ||--o{ INTERVIEWS : schedules
 USERS ||--o{ INTERVIEWS : organizes
 USERS ||--o{ NOTIFICATIONS : receives
 USERS ||--o{ SAVED_JOBS : saves
 JOBS ||--o{ SAVED_JOBS : referenced
 USERS ||--o{ ACTIVITY_LOGS : performs
 USERS {
   ObjectId _id PK
   string email UK
   string passwordHash
   string role
   boolean verified
   boolean blocked
   number tokenVersion
 }
 CANDIDATE_PROFILES {
   ObjectId user FK
   string headline
   string location
   string[] skills
   string education
   string experience
 }
 RECRUITER_PROFILES {
   ObjectId user FK
   ObjectId company FK
   string title
 }
 COMPANIES {
   ObjectId owner FK
   string name
   string website
   string location
 }
 JOBS {
   ObjectId recruiter FK
   ObjectId company FK
   string title
   string description
   string[] skills
   string status
 }
 RESUMES {
   ObjectId candidate FK
   string filename
   binary data
   object parsed
 }
 APPLICATIONS {
   ObjectId job FK
   ObjectId candidate FK
   ObjectId resume FK
   string status
   array history
 }
 INTERVIEWS {
   ObjectId application FK
   ObjectId organizer FK
   date scheduledAt
   string mode
   string status
 }
 NOTIFICATIONS {
   ObjectId user FK
   string message
   boolean read
 }
 SAVED_JOBS {
   ObjectId candidate FK
   ObjectId job FK
 }
 ACTIVITY_LOGS {
   ObjectId actor FK
   string action
   string target
 }
```

Unique indexes: Users.email; CandidateProfiles.user; RecruiterProfiles.user; Companies.owner; Applications(job,candidate); SavedJobs(candidate,job). Compound indexes support owner/status filtering and chronological pagination. Mongoose reference population joins related records when required. MongoDB stores documents rather than SQL rows; relational concepts like unique constraints, references, and indexing still apply.

## Technology decisions / interview rationale

- React components and Router: reusable pages, client navigation and state. Axios handles HTTP requests, errors and same-origin credentials.
- Express 5: REST API, async route handling, role-specific authorization middleware, centralized errors. Explicit Zod schemas for write input and filtering; all database queries constructed by server.
- MongoDB + Mongoose: structured schemas for heterogeneous resumes and application history. Private binary storage avoids losing files on ephemeral hosting, but 5 MB capped and not optimal at scale.
- bcrypt: salt + one-way password hash. JWT uses HS256 and issuer/audience/expiry checks; HttpOnly, SameSite Strict cookie (Secure on HTTPS). No token/password in localStorage. Middleware reloads user status and revokes prior tokens by version when accounts are blocked.
- FastAPI: separate language/service boundary; Python PDF/DOCX extraction and curated skill concept NLP. Service-to-service secret and HTTPS; no external model or paid key required.
- Admin verification is manual. Company information is self-reported; there is no third-party identity verification.
- Job archiving preserves historical data (DELETE is soft deletion).
- Analytics computes actual MongoDB counts and grouped statuses, never fabricated activity.
- Postman tests HTTP contracts; Swagger exposes the interface. GitHub CI performs a build, unit/security tests, and a real database + AI integration test.

## AI method

Pypdf extracts PDF text, python-docx extracts paragraphs and table text. Regular expressions look for email and phone, section headings collect education/experience/projects and curated aliases detect skills. Name is heuristic. OCR is not implemented.

Skill matching maps spelling variants and known equivalents to canonical catalog concepts. For the recognized required concept set R and recognized resume evidence set C:

Score = 100 × |R ∩ C| / |R|.

If no requirement is recognized, score is unavailable (null). Unknown required terms are returned in unscored for human review. Missing = R minus C. The result contains matching evidence and learning topics. Skills are self-reported evidence, not validated abilities. Name, email, phone, geographic location, educational institution and other unrelated characteristics are not inputs to matching. No model is trained, no neural embedding similarity is claimed. Update `ai-service/skills_catalog.py` with vetted job-specific aliases to extend coverage; test changes before deployment. Job rankings and recommendations have explicit scope limits. Review score alongside the original description and resume, never solely by score.

Resume analysis detects the presence of readable sections and recommends improvements (not a quality judgment). Interview questions are templates conditioned on job requirements and candidate evidence. Templates are not LLM-generated.

## Roadmap and phases mapped

1. Plan architecture, technologies and Git structure.
2. Build React routes, navigation, reusable components and three dashboards.
3. Configure Node REST server, API docs, JSON and health.
4. Define eleven MongoDB models and indexes.
5. Register/login with salted hash and JWT.
6. RBAC, recruiter verification, ownership checks.
7. Job lifecycle and query filters.
8. Resume storage and FastAPI parsing.
9. Application transitions, interview records and recruiter access.
10. NLP skill insights, questions and ranking.
11. Notifications, analytics, security and tests.
12. CI, README, GitHub and Render deployment.
