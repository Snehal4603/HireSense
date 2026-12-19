# HireSense internship interview preparation

Use these answers as a guide, not memorized claims. After the real deployment and successful CI, show your repository and demonstrate actual workflow.

**1. Introduce your project.**
HireSense is a full-stack recruitment and talent intelligence platform with candidate, recruiter and admin workspaces. React communicates with an Express REST API. MongoDB stores application records, users and private resumes. A separate Python FastAPI service performs text extraction and explainable skill analysis. Recruiters make final decisions. Marathi: candidate jobs शोधतो, recruiter applications review करतो आणि admin access manage करतो.

**2. Why React?**
React breaks the interface into reusable components. HireSense shares buttons, layouts, query loading, error states and job cards while React Router provides client-side navigation. State updates rerender the necessary UI.

**3. What is an API / REST API?**
An API is a contract between software components. REST uses resource-oriented URLs, methods and HTTP responses. For example, GET /api/jobs lists jobs, POST /api/recruiter/jobs creates a job.
Marathi: frontend request पाठवतो; backend validation करून JSON response देतो.

**4. Why Node.js?**
Node runs JavaScript outside the browser. Its asynchronous I/O is suitable for API requests and databases. Express adds routing and middleware. Node sends AI requests to Python instead of running document algorithms inside the Node event loop.

**5. Explain GET, POST, PUT, PATCH, DELETE.**
GET reads; POST creates or triggers an operation; PUT replaces validated editable fields; PATCH changes selected fields/state; DELETE removes or archives a record. In HireSense DELETE job archives to preserve applications.

**6. Explain routes and middleware.**
Express routes map method/URL to async handlers. Middleware executes first for parsing, limits, auth, RBAC, origin validation, and centralized errors. Authorization is always checked on the server.

**7. What is authentication vs authorization?**
Authentication identifies a user. Authorization checks what that user may do. Candidate credentials cannot verify recruiters or moderate jobs. Ownership checks prevent one recruiter from downloading another recruiter's applicants' resumes.

**8. How does JWT work?**
On login, bcrypt verifies the stored password hash. The server signs a JWT with subject, token version, expiry, issuer and audience. JWT is signed, not encrypted. It is in an HttpOnly same-site cookie; protected middleware verifies it and reloads account role and block status.

**9. Why bcrypt?**
It salts and hashes passwords with an adjustable cost. The DB stores the hash, not plaintext. A hash is not reversible encryption.

**10. Why MongoDB?**
MongoDB uses BSON documents. Mongoose gives reusable schemas and model validation. References link applications to jobs, users and resumes. Unique indexes enforce no duplicate applications and saved jobs.

**11. What is pagination?**
The API validates page and limit; uses sorted results, skip and limit plus countDocuments. It reduces response size. At large scale use index-friendly cursor pagination instead.

**12. How is your data secured?**
Passwords hashed, JWT secrets in environment variables, role/owner checks, upload size/type/magic checks, private storage, same-origin cookie restrictions, Helmet and request rate limits. Explain limits honestly: malware scanning, recovery, audit and retention are production follow-ups.

**13. How do Node and Python communicate?**
Node submits a JSON or multipart HTTPS request to the FastAPI service with a private shared header. It returns JSON. Timeout and error mapping prevent exposing private Python errors.

**14. Explain resume parsing.**
PDF text extraction uses pypdf; DOCX uses python-docx. Regex and heading detection extract name/contact/skills/sections heuristically. It does not OCR images. Word variations are normalized to curated skill concepts.

**15. How does semantic matching work?**
Known synonyms such as ReactJS and React.js map to React. Score is the proportion of recognized required concepts found in resume evidence. Unknown requirements are manual review; no score if none recognized. It is explainable rule-based NLP, not dense vector semantic similarity or an LLM. Protected characteristics are excluded from scoring. A reviewer makes independent decisions.

**16. How do you generate interview questions?**
Template-based questions are selected for recognized matched and missing job skills, plus unscored requirements and role-related HR questions. No paid model is called. In a future enhancement, evaluate a local embedding or language model, latency, quality, fairness and cost.

**17. What is a microservice?**
An isolated service with its own interface, runtime and deployment. Python can be updated independently of JavaScript software. This adds network latency and failure modes.

**18. How did you test?**
Node tests exercise JWT, bcrypt, validation, role middleware, API error handling and indexes. Python tests send real synthetic PDF/DOCX bytes and validate skill scores. Real end-to-end Mongo + Python integration is in GitHub Actions; only claim pass after checking its run. Use Postman to demonstrate API requests.

**19. How do HTTP status codes support debugging?**
401 authentication, 403 permissions, 400 validation, 409 duplicate/conflict, 422 parsing failure, 503 dependency temporarily unavailable. Inspect browser Network tab, Render logs, request parameters and Postman response. Never log credentials.

**20. How did you deploy / Git?**
The intended architecture is two Render web services defined in a Blueprint, one building React and hosting Express, one running FastAPI. MongoDB Atlas provides storage. GitHub version controls source; package-lock pins Node installations, and CI builds and tests each push. Verify health and live URL before making claims.

**Optional SQL comparison:** SQL tables use explicit relational constraints and joins. PostgreSQL can use relational foreign keys and transactions. MongoDB references plus application validation support the current design. PostgreSQL is intentionally not included.
