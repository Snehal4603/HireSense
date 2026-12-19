# Deploy HireSense (GitHub + Render)

You do not need to run every file. The repository contains complete source, package lock, build commands and a Render Blueprint. The following setup is necessary because only you can create private cloud credentials and grant access to your GitHub repo.

## 1. Extract and push to GitHub

Extract the ZIP. Open the **HireSense** directory containing `render.yaml`, `package.json`, and the three app folders in VS Code.

Create a new empty GitHub repository named **HireSense** (do not initialize README, license, or gitignore). Private or public works if Render has permission to connect. Do not upload real .env files, real applicant resumes or credentials.

In PowerShell, with current directory set to the extracted HireSense directory:

```powershell
git init
git add .
git commit -m "Initial HireSense full-stack recruitment platform"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/HireSense.git
git push -u origin main
```

Check that the repository root displays `render.yaml`, `frontend`, `backend`, `ai-service`, `docs` and `package-lock.json`. If Git asks for user identity, configure your name and email locally using git config. If it asks to authenticate, follow GitHub's official sign-in flow.

## 2. Prepare MongoDB Atlas

1. Open https://cloud.mongodb.com/ and create or select a project.
2. Create a cluster under the available plan appropriate to you (a free tier may be offered). Check pricing before confirming.
3. Database Access: create a dedicated database user with read/write permission on the `hiresense` database only. This is not your Atlas login.
4. Network Access: allow the outbound IP addresses of the Render Node service (available in the Render dashboard networking information). If deployment cannot initialize until this is set, add them and retry.
5. Connect > Drivers > Node.js. Copy the actual connection string, add database name `hiresense` in the path, and privately replace the password placeholder. URL-encode special characters in passwords. Never print the actual connection string in chat, GitHub or screenshots.

The MONGO_URI structure resembles:
```text
mongodb+srv://DATABASE_USER:ENCODED_PASSWORD@CLUSTER_HOST/hiresense?retryWrites=true&w=majority
```
Use the real values from Atlas privately. Avoid broad public network allowlists, especially for real data.

## 3. Recommended: Render Blueprint

1. Login at https://dashboard.render.com/.
2. Select **New > Blueprint**, connect GitHub, choose the HireSense repository.
3. Render reads the root `render.yaml`: two web services, `hiresense-ai` (Python) and `hiresense-web` (Express + React).
4. For prompted variables, enter:
    - `MONGO_URI`: private Atlas connection string.
    - `ADMIN_EMAIL`: your chosen admin email (not a candidate/recruiter account).
    - `ADMIN_PASSWORD`: unique long password, minimum 12 and maximum 72 UTF-8 bytes.
5. The Blueprint creates `JWT_SECRET` and a shared `AI_SERVICE_KEY` automatically. `AI_URL` references the Python service's Render external URL. If the service reference is not resolved, set AI_URL manually to the actual HTTPS service URL from the Render dashboard.
6. Review the presented plan and cost before deploying. Wait for both services to be Live (free services may cold-start).
7. Open the Node service's external URL. This is your portfolio link. Don't share the AI service as your website.
8. Verify `/health` on both services. The Node health also verifies MongoDB connectivity.
9. Sign in with your chosen admin credentials. After successful initialization, remove ADMIN_EMAIL and ADMIN_PASSWORD from the Node service's environment dashboard; the user remains in MongoDB. On redeploy, do not re-expose credentials.
10. Sign up a recruiter, complete company profile, admin verifies recruiter, sign back in as recruiter and publish a job. Sign up a candidate, upload a synthetic/test resume, apply and run the workflow.

Reference: https://render.com/docs/blueprints and https://render.com/docs/blueprint-spec . Free limitations: https://render.com/docs/free .

## Manual service creation fallback

If you prefer creating services individually, deploy Python **first**.

| Setting | Python service | Node + React service |
|---|---|---|
| Service type | Web Service | Web Service |
| Runtime | Python | Node |
| Root Directory | ai-service | Leave blank (repository root) |
| Build Command | pip install -r requirements.txt | npm ci --include=dev && npm run build |
| Start Command | uvicorn main:app --host 0.0.0.0 --port $PORT | npm start |
| Health Check | /health | /health |
| Plan | Free (if available) | Free (if available) |

Generate two independent random secrets locally with `python -c "import secrets; print(secrets.token_urlsafe(48))"` (run twice). Store only in Render environment fields. For Python: `AI_SERVICE_KEY` (shared secret) and optionally `PYTHON_VERSION=3.12.12`. For Node: `NODE_ENV=production`, `NODE_VERSION=22.16.0`, `MONGO_URI`, `JWT_SECRET`, `AI_URL` (copy Python service's actual HTTPS URL), `AI_SERVICE_KEY` (same shared key), `ADMIN_EMAIL`, `ADMIN_PASSWORD`. Render sets PORT itself. Do not add a custom fixed PORT.

The Node service hosts the frontend as static built files; no third Render static service is needed. Axios uses relative API paths so no frontend environment variables are required.

## Troubleshooting

| Symptom | Check |
|---|---|
| Build fails before Vite | Repository root is correct; npm ci includes dev dependencies; Node version 22+; package-lock is committed. |
| Python dependency install fails | Check version and pip logs. Verify specified Python version is available in Render. |
| MongoServerSelectionError | Atlas Network Access, database user, URI path and password encoding. |
| Server startup says missing variables | Inspect environment settings, not code. |
| 503 from AI endpoints | Wake/check Python /health, verify actual AI_URL and shared service key; free-service cold starts may take time. |
| 403 for posting jobs | Admin must verify recruiter after company profile completion. |
| 401 after a deployment | Check cookies, JWT secret has not been regenerated, and sign in again. |
| GitHub Actions integration failure | Inspect CI logs; tests need the isolated MongoDB and Python service ready. |
| Resume 422 | Use text-readable PDF/DOCX, not encrypted/scanned files. |
| Build is Live but login impossible | Check /health and database logs; test registration from browser. |

**Never include secrets in screenshots.** Live deployment is not executed by this ZIP; verify after your GitHub/Render steps.
