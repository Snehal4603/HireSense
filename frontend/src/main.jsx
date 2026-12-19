import React, {
  useState,
  useEffect,
  useCallback,
  createContext,
  useContext,
} from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  Navigate,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  ArrowUpRight,
  ArrowRight,
  BriefcaseBusiness,
  LayoutDashboard,
  FileText,
  Bookmark,
  Users,
  ShieldCheck,
  CalendarDays,
  Bell,
  Settings,
  LogOut,
  Menu,
  X,
  Search,
  Sparkles,
  Building2,
  ClipboardList,
  Activity,
  CheckCircle2,
  TrendingUp,
  Upload,
  Download,
  Globe,
  MapPin,
  Plus,
  ChevronLeft,
  ChevronRight,
  Mail,
  SlidersHorizontal,
  UserRound,
  Layers3,
  ScanText,
  GraduationCap,
} from "lucide-react";
import { api, message } from "./api";
import "./style.css";
const AuthContext = createContext(null),
  ToastContext = createContext(null);
const useAuth = () => useContext(AuthContext);
const useToast = () => useContext(ToastContext);
const split = (v) =>
  v
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
const date = (v) =>
  v
    ? new Date(v).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";
const format = (s) =>
  String(s || "")
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (c) => c.toUpperCase());
function useQuery(url, params = {}) {
  const key = JSON.stringify(params),
    [data, setData] = useState(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(!!url),
    [version, setVersion] = useState(0);
  useEffect(() => {
    if (!url) {
      setData(null);
      setLoading(false);
      setError("");
      return;
    }
    const controller = new AbortController();
    setData(null);
    setLoading(true);
    setError("");
    api
      .get(url, { params: JSON.parse(key), signal: controller.signal })
      .then((r) => setData(r.data))
      .catch((e) => {
        if (!controller.signal.aborted) setError(message(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [url, key, version]);
  return { data, error, loading, reload: () => setVersion((v) => v + 1) };
}
function useAction() {
  const toast = useToast(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const run = async (fn, success = "") => {
    setBusy(true);
    setError("");
    try {
      const r = await fn();
      if (success) toast(success);
      return r?.data ?? true;
    } catch (e) {
      setError(message(e));
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run, clear: () => setError("") };
}
function Button({
  children,
  variant = "primary",
  busy = false,
  disabled = false,
  ...p
}) {
  return (
    <button className={"btn " + variant} disabled={busy || disabled} {...p}>
      {busy ? "Working…" : children}
    </button>
  );
}
function Field({ label, children, ...p }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children || <input {...p} />}
    </label>
  );
}
function Select({ label, children, ...p }) {
  return (
    <Field label={label}>
      <select {...p}>{children}</select>
    </Field>
  );
}
function ErrorBox({ error }) {
  return error ? (
    <div role="alert" className="alert error">
      {error}
    </div>
  ) : null;
}
function Empty({
  title = "Nothing here yet",
  text = "Records will appear here as you use HireSense.",
  icon: Icon = ClipboardList,
}) {
  return (
    <div className="empty">
      <Icon size={32} />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}
function Loading() {
  return (
    <div className="loading">
      <div className="spinner" />
      Loading…
    </div>
  );
}
function Load({ query, children }) {
  return query.loading ? (
    <Loading />
  ) : query.error ? (
    <>
      <ErrorBox error={query.error} />
      <Button variant="secondary" onClick={query.reload}>
        Retry
      </Button>
    </>
  ) : query.data ? (
    children(query.data)
  ) : null;
}
function Pill({ value }) {
  return (
    <span
      className={"pill " + String(value).toLowerCase().replaceAll(" ", "-")}
    >
      {format(value)}
    </span>
  );
}
function Tags({ values = [] }) {
  return (
    <div className="tags">
      {values.map((s, i) => (
        <span key={i}>{s}</span>
      ))}
    </div>
  );
}
function Page({ title, subtitle, action, children }) {
  return (
    <>
      <div className="page-title">
        <div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        {action}
      </div>
      {children}
    </>
  );
}
function Pager({ data, page, setPage }) {
  return data.pages > 1 ? (
    <div className="pager">
      <span>
        {data.total} records · Page {page} of {data.pages}
      </span>
      <div>
        <Button
          type="button"
          variant="secondary"
          disabled={page <= 1}
          onClick={() => setPage(page - 1)}
        >
          <ChevronLeft size={16} /> Previous
        </Button>{" "}
        <Button
          type="button"
          variant="secondary"
          disabled={page >= data.pages}
          onClick={() => setPage(page + 1)}
        >
          Next <ChevronRight size={16} />
        </Button>
      </div>
    </div>
  ) : null;
}
function Modal({ title, close, children }) {
  useEffect(() => {
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = old;
      window.removeEventListener("keydown", key);
    };
  }, [close]);
  return (
    <div className="overlay" onClick={close}>
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2>{title}</h2>
          <button
            aria-label="Close dialog"
            className="icon-button"
            onClick={close}
          >
            <X size={22} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
function Brand() {
  return (
    <Link className="brand" to="/">
      <span className="brand-icon">
        <Layers3 size={23} />
      </span>
      <span>
        hire<span className="brand-highlight">sense</span>
        <small>TALENT INTELLIGENCE</small>
      </span>
    </Link>
  );
}
function AuthPage({ register = false }) {
  const { user, setUser } = useAuth(),
    action = useAction(),
    nav = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "candidate",
  });
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  if (user) return <Navigate to="/app" replace />;
  async function submit(e) {
    e.preventDefault();
    const body = register
      ? form
      : { email: form.email, password: form.password };
    const data = await action.run(() =>
      api.post("/auth/" + (register ? "register" : "login"), body),
    );
    if (data) {
      setUser(data);
      nav("/app");
    }
  }
  return (
    <main className="auth-layout">
      <div className="auth-panel">
        <Brand />
        <div className="auth-inner">
          <Link className="back" to="/">
            <ChevronLeft size={16} /> Back to home
          </Link>
          <h1>{register ? "Create your workspace" : "Welcome back"}</h1>
          <p>
            {register
              ? "Join HireSense as a candidate or recruiter."
              : "Sign in to your HireSense workspace."}
          </p>
          <form onSubmit={submit}>
            <ErrorBox error={action.error} />
            {register && (
              <>
                <div className="role-choice">
                  {["candidate", "recruiter"].map((role) => (
                    <button
                      key={role}
                      type="button"
                      className={form.role === role ? "selected" : ""}
                      onClick={() => setForm({ ...form, role })}
                    >
                      {role === "candidate" ? <UserRound /> : <Building2 />}
                      <strong>{format(role)}</strong>
                    </button>
                  ))}
                </div>
                <Field
                  label="Full name"
                  name="name"
                  value={form.name}
                  onChange={update}
                  required
                  maxLength={100}
                />
              </>
            )}
            <Field
              label="Email address"
              name="email"
              type="email"
              value={form.email}
              onChange={update}
              required
              autoComplete="email"
            />
            <Field
              label="Password"
              name="password"
              type="password"
              value={form.password}
              onChange={update}
              required
              minLength={register ? 12 : undefined}
              maxLength={72}
              autoComplete={register ? "new-password" : "current-password"}
            />
            {register && (
              <p className="hint">
                Use a unique password of at least 12 characters. Recruiters need
                admin verification.
              </p>
            )}
            <Button busy={action.busy} className="btn primary wide">
              {register ? "Create account" : "Sign in"} <ArrowRight size={18} />
            </Button>
          </form>
          <p className="auth-link">
            {register ? "Already have an account?" : "New to HireSense?"}{" "}
            <Link to={register ? "/login" : "/register"}>
              {register ? "Sign in" : "Create account"}
            </Link>
          </p>
        </div>
      </div>
      <div className="auth-visual">
        <div className="visual-content">
          <div className="visual-mark">
            <Sparkles size={42} />
          </div>
          <h2>
            Find the right opportunity.
            <br />
            Make informed decisions.
          </h2>
          <p>
            One connected workspace for hiring, applications and skill-based
            insights.
          </p>
          <div className="visual-list">
            <span>
              <CheckCircle2 /> Secure, role-based access
            </span>
            <span>
              <CheckCircle2 /> Explainable skill matching
            </span>
            <span>
              <CheckCircle2 /> Real application workflows
            </span>
          </div>
        </div>
      </div>
    </main>
  );
}
function Landing() {
  const { user } = useAuth();
  return (
    <div className="landing">
      <header className="landing-nav">
        <Brand />
        <nav>
          <a href="#features">Platform</a>
          <Link to="/jobs">Explore jobs</Link>
        </nav>
        <div className="landing-actions">
          {user ? (
            <Link className="btn primary" to="/app">
              Dashboard <ArrowRight size={16} />
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn secondary">
                Sign in
              </Link>
              <Link className="btn primary" to="/register">
                Get started <ArrowRight size={16} />
              </Link>
            </>
          )}
        </div>
      </header>
      <section className="hero">
        <div>
          <div className="eyebrow">
            <span /> Recruitment & talent intelligence
          </div>
          <h1>
            Hire with insight.
            <br />
            <em>Grow with purpose.</em>
          </h1>
          <p>
            Connect real talent with real opportunities. Organize the hiring
            journey, understand skill gaps and use explainable NLP to make
            better-informed decisions.
          </p>
          <div className="hero-actions">
            <Link className="btn primary big" to={user ? "/app" : "/register"}>
              Start your journey <ArrowRight size={19} />
            </Link>
            <Link to="/jobs" className="btn secondary big">
              Browse jobs
            </Link>
          </div>
          <div className="hero-note">
            <ShieldCheck size={17} /> Human-led hiring. Private resumes.
            Transparent scores.
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-visual-top">
            <span className="eyebrow">
              <Sparkles size={18} /> SKILL INTELLIGENCE
            </span>
            <span className="hero-orbit" />
          </div>
          <h2>
            From application
            <br />
            to opportunity
          </h2>
          <div className="pipeline">
            {[
              [ScanText, "Resume", "Extract resume skill evidence"],
              [Sparkles, "Skill insights", "Compare relevant skills"],
              [Users, "Human review", "Review, shortlist and interview"],
            ].map(([Icon, title, description], i) => (
              <div className="pipeline-row" key={title}>
                <div className="pipeline-icon">
                  <Icon size={22} />
                </div>
                <div>
                  <strong>{title}</strong>
                  <small>{description}</small>
                </div>
                {i < 2 && <ArrowRight size={18} />}
              </div>
            ))}
          </div>
        </div>
      </section>
      <section id="features" className="landing-features">
        <div className="section-title">
          <h2>Built for every stage of hiring</h2>
          <p>Three workspaces, connected by one secure platform.</p>
        </div>
        <div className="feature-grid">
          {[
            [
              UserRound,
              "Candidates",
              "Discover jobs, upload your resume, track applications and practice interviews.",
            ],
            [
              Building2,
              "Recruiters",
              "Manage openings, review applicants, compare skills and schedule interviews.",
            ],
            [
              ShieldCheck,
              "Administrators",
              "Verify recruiters, manage users and monitor platform activity.",
            ],
          ].map(([Icon, t, d]) => (
            <article className="feature-card" key={t}>
              <div className="feature-icon">
                <Icon />
              </div>
              <h3>{t}</h3>
              <p>{d}</p>
            </article>
          ))}
        </div>
      </section>
      <footer>
        <Brand />
        <p>HireSense • Recruitment and talent intelligence</p>
        <Link to="/jobs">
          Explore jobs <ArrowUpRight size={15} />
        </Link>
      </footer>
    </div>
  );
}
const menus = {
  candidate: [
    ["Overview", "", LayoutDashboard],
    ["Find jobs", "jobs", Search],
    ["Saved jobs", "saved", Bookmark],
    ["My applications", "applications", ClipboardList],
    ["My resumes", "resumes", FileText],
    ["AI career tools", "intelligence", Sparkles],
    ["Interviews", "interviews", CalendarDays],
    ["Notifications", "notifications", Bell],
    ["My profile", "profile", Settings],
  ],
  recruiter: [
    ["Overview", "", LayoutDashboard],
    ["Manage jobs", "jobs", BriefcaseBusiness],
    ["Applicants", "applicants", Users],
    ["Interviews", "interviews", CalendarDays],
    ["Notifications", "notifications", Bell],
    ["Company profile", "profile", Building2],
  ],
  admin: [
    ["Overview", "", LayoutDashboard],
    ["Candidates", "candidates", UserRound],
    ["Recruiters", "recruiters", Users],
    ["Job moderation", "jobs", BriefcaseBusiness],
    ["Applications", "applications", ClipboardList],
    ["Activity logs", "logs", Activity],
    ["Notifications", "notifications", Bell],
  ],
};
function Dashboard() {
  const { user, setUser } = useAuth(),
    [open, setOpen] = useState(false),
    nav = useNavigate(),
    action = useAction(),
    notifications = useQuery("/notifications", { limit: 10 });
  const signout = async () => {
    if (await action.run(() => api.post("/auth/logout"))) {
      setUser(null);
      nav("/");
    }
  };
  return (
    <div className="dashboard">
      <aside className={"sidebar " + (open ? "mobile-open" : "")}>
        <Brand />
        <div className="workspace">
          <div className="workspace-symbol">
            {user.role === "admin" ? (
              <ShieldCheck size={18} />
            ) : user.role === "recruiter" ? (
              <Building2 size={18} />
            ) : (
              <UserRound size={18} />
            )}
          </div>
          <div>
            <strong>{format(user.role)}</strong>
            <small>Workspace</small>
          </div>
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav>
          {menus[user.role].map(([label, to, Icon]) => (
            <NavLink
              key={label}
              end={!to}
              to={"/app" + (to ? "/" + to : "")}
              onClick={() => setOpen(false)}
            >
              <Icon size={19} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Link className="side-link" to="/">
            <Globe size={18} /> Public site
          </Link>
          <button
            className="side-link"
            onClick={signout}
            disabled={action.busy}
          >
            <LogOut size={18} /> Sign out
          </button>
          <ErrorBox error={action.error} />
        </div>
      </aside>
      <div className="dashboard-main">
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            onClick={() => setOpen(!open)}
            aria-label="Toggle menu"
          >
            <Menu />
          </button>
          <span className="top-label">Talent intelligence workspace</span>
          <div className="top-right">
            <Link
              className="icon-button notify-icon"
              aria-label="Notifications"
              to="/app/notifications"
            >
              <Bell size={20} />
              {notifications.data?.items.some((n) => !n.read) && <i />}
            </Link>
            <div className="identity">
              <div className="avatar">
                {user.name?.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <strong>{user.name}</strong>
                <small>{format(user.role)}</small>
              </div>
            </div>
          </div>
        </header>
        <main className="content">
          {user.role === "recruiter" && !user.verified && (
            <div className="alert warning">
              <ShieldCheck size={20} /> Account verification pending. Complete
              your company profile and ask the administrator to verify your
              account. Sign out and back in after approval.
            </div>
          )}
          <Routes>
            <Route index element={<Overview />} />
            <Route
              path="profile"
              element={
                user.role === "admin" ? <Navigate to="/app" /> : <Profile />
              }
            />
            <Route path="notifications" element={<Notifications />} />
            {user.role === "candidate" && (
              <>
                <Route path="jobs" element={<JobBoard />} />
                <Route path="saved" element={<Saved />} />
                <Route
                  path="applications"
                  element={<CandidateApplications />}
                />
                <Route path="resumes" element={<Resumes />} />
                <Route path="intelligence" element={<Intelligence />} />
                <Route path="interviews" element={<Interviews />} />
              </>
            )}
            {user.role === "recruiter" && (
              <>
                <Route path="jobs" element={<RecruiterJobs />} />
                <Route path="applicants" element={<Applicants />} />
                <Route path="applicants/:jobId" element={<Applicants />} />
                <Route path="interviews" element={<Interviews />} />
              </>
            )}
            {user.role === "admin" && (
              <>
                <Route
                  path="candidates"
                  element={<AdminUsers role="candidate" />}
                />
                <Route
                  path="recruiters"
                  element={<AdminUsers role="recruiter" />}
                />
                <Route path="jobs" element={<AdminJobs />} />
                <Route path="applications" element={<AdminApplications />} />
                <Route path="logs" element={<Logs />} />
              </>
            )}
            <Route path="*" element={<Navigate to="/app" replace />} />
          </Routes>
        </main>
        <footer className="dash-footer">
          HireSense &nbsp;·&nbsp; Talent intelligence
        </footer>
      </div>
    </div>
  );
}
function Overview() {
  const { user } = useAuth(),
    query = useQuery("/analytics");
  const icons = {
    applications: ClipboardList,
    jobs: BriefcaseBusiness,
    saved: Bookmark,
    resumes: FileText,
    candidates: Users,
    recruiters: Building2,
    pendingRecruiters: ShieldCheck,
  };
  const actions =
    user.role === "candidate"
      ? [
          ["Find jobs", "Browse active openings", "jobs", Search],
          ["Upload a resume", "Build your resume library", "resumes", Upload],
          [
            "AI career tools",
            "Explore skill insight",
            "intelligence",
            Sparkles,
          ],
        ]
      : user.role === "recruiter"
        ? [
            [
              "Manage jobs",
              "Create and manage vacancies",
              "jobs",
              BriefcaseBusiness,
            ],
            [
              "Review applicants",
              "Inspect candidate submissions",
              "applicants",
              Users,
            ],
            [
              "Company profile",
              "Update your organization",
              "profile",
              Building2,
            ],
          ]
        : [
            [
              "Verify recruiters",
              "Review recruiter accounts",
              "recruiters",
              ShieldCheck,
            ],
            [
              "Moderate jobs",
              "Manage published vacancies",
              "jobs",
              BriefcaseBusiness,
            ],
            ["Activity logs", "Review important changes", "logs", Activity],
          ];
  return (
    <Page
      title={"Welcome, " + user.name.split(" ")[0]}
      subtitle="Here is what is happening in your workspace."
    >
      <div className="welcome-banner">
        <div>
          <div className="banner-kicker">
            <Sparkles size={16} /> HIRE SMARTER
          </div>
          <h2>
            {user.role === "candidate"
              ? "Your next opportunity starts here."
              : user.role === "recruiter"
                ? "Build your talent pipeline."
                : "Keep the platform trustworthy."}
          </h2>
          <p>Manage every step with a clear view of your data.</p>
        </div>
        <div className="banner-icon">
          <Layers3 size={95} />
        </div>
      </div>
      <Load query={query}>
        {(data) => (
          <>
            <div className="stats">
              {Object.entries(data.totals).map(([key, value]) => {
                const Icon = icons[key] || TrendingUp;
                return (
                  <article className="stat" key={key}>
                    <div className="stat-heading">
                      <span>{format(key)}</span>
                      <div>
                        <Icon size={20} />
                      </div>
                    </div>
                    <strong>{value}</strong>
                  </article>
                );
              })}
            </div>
            <section className="card">
              <div className="card-title">
                <h2>Application pipeline</h2>
                <span className="muted">Live database totals</span>
              </div>
              {data.statuses.length ? (
                <div className="chart">
                  {data.statuses.map((x) => (
                    <div key={x._id} className="bar-row">
                      <span>{format(x._id)}</span>
                      <div className="bar-track">
                        <div
                          style={{
                            width:
                              (x.count /
                                Math.max(data.totals.applications, 1)) *
                                100 +
                              "%",
                          }}
                        />
                      </div>
                      <strong>{x.count}</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <Empty
                  text="Application activity will appear after the first submission."
                  icon={Activity}
                />
              )}
            </section>
          </>
        )}
      </Load>
      <h2 className="sub-heading">Quick actions</h2>
      <div className="quick-grid">
        {actions.map(([title, description, path, Icon]) => (
          <Link className="quick-card" to={"/app/" + path} key={path}>
            <div className="feature-icon">
              <Icon size={22} />
            </div>
            <div>
              <strong>{title}</strong>
              <p>{description}</p>
            </div>
            <ArrowUpRight size={18} />
          </Link>
        ))}
      </div>
    </Page>
  );
}
function JobCard({ job, actions }) {
  return (
    <article className="job-card">
      <div className="job-top">
        <div className="company-icon">
          <Building2 size={25} />
        </div>
        <Pill value={job.status || "open"} />
      </div>
      <h3>{job.title}</h3>
      <div className="muted">{job.company?.name || "Company"}</div>
      <div className="job-meta">
        <span>
          <MapPin size={15} />
          {job.location}
        </span>
        <span>
          <BriefcaseBusiness size={15} />
          {job.type}
        </span>
        <span>
          <Globe size={15} />
          {job.workplace}
        </span>
      </div>
      <p className="job-description">{job.description}</p>
      <Tags values={job.skills?.slice(0, 6)} />
      {job.salary && <p className="salary">{job.salary}</p>}
      <div className="job-bottom">{actions}</div>
    </article>
  );
}
function JobBoard({ publicMode = false }) {
  const { user } = useAuth(),
    [filters, setFilters] = useState({
      search: "",
      type: "",
      workplace: "",
      location: "",
      sort: "newest",
    }),
    [applied, setApplied] = useState(filters),
    [page, setPage] = useState(1),
    [detail, setDetail] = useState(null);
  const query = useQuery("/jobs", {
    page,
    limit: 12,
    ...Object.fromEntries(Object.entries(applied).filter(([, v]) => v)),
  });
  return (
    <div className={publicMode ? "public-jobs" : ""}>
      {publicMode && (
        <header className="landing-nav">
          <Brand />
          <Link className="btn secondary" to={user ? "/app" : "/login"}>
            {user ? "Dashboard" : "Sign in"}
          </Link>
        </header>
      )}
      <div className={publicMode ? "public-jobs-inner" : ""}>
        <Page
          title="Discover opportunities"
          subtitle="Search active jobs by title, skills, location and work preferences."
        >
          <form
            className="filters"
            onSubmit={(e) => {
              e.preventDefault();
              setApplied({ ...filters });
              setPage(1);
            }}
          >
            <Field
              label="Search"
              value={filters.search}
              placeholder="Job title or skill"
              onChange={(e) =>
                setFilters({ ...filters, search: e.target.value })
              }
            />
            <Field
              label="Location"
              value={filters.location}
              placeholder="City"
              onChange={(e) =>
                setFilters({ ...filters, location: e.target.value })
              }
            />
            <Select
              label="Job type"
              value={filters.type}
              onChange={(e) => setFilters({ ...filters, type: e.target.value })}
            >
              <option value="">All types</option>
              {["Full-time", "Part-time", "Internship", "Contract"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
            <Select
              label="Workplace"
              value={filters.workplace}
              onChange={(e) =>
                setFilters({ ...filters, workplace: e.target.value })
              }
            >
              <option value="">All workplaces</option>
              {["Remote", "Hybrid", "On-site"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
            <Select
              label="Sort"
              value={filters.sort}
              onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
            </Select>
            <Button>
              <Search size={16} /> Search
            </Button>
          </form>
          <Load query={query}>
            {(data) => (
              <>
                <p className="result-count">
                  {data.total}{" "}
                  {data.total === 1 ? "opportunity" : "opportunities"} found
                </p>
                {data.items.length ? (
                  <div className="jobs-grid">
                    {data.items.map((job) => (
                      <JobCard
                        key={job._id}
                        job={job}
                        actions={
                          <Button
                            variant="secondary"
                            onClick={() => setDetail(job)}
                          >
                            View details <ArrowUpRight size={16} />
                          </Button>
                        }
                      />
                    ))}
                  </div>
                ) : (
                  <Empty
                    title="No open jobs found"
                    text="Try changing your filters or check again later."
                    icon={BriefcaseBusiness}
                  />
                )}
                <Pager data={data} page={page} setPage={setPage} />
              </>
            )}
          </Load>
        </Page>
      </div>
      {detail && <JobDetail job={detail} close={() => setDetail(null)} />}
    </div>
  );
}
function JobDetail({ job, close }) {
  const { user } = useAuth(),
    action = useAction(),
    resumes = useQuery(user?.role === "candidate" ? "/resumes" : null, {
      limit: 50,
    }),
    [resumeId, setResumeId] = useState(""),
    [coverLetter, setCoverLetter] = useState("");
  const apply = async (e) => {
    e.preventDefault();
    if (
      await action.run(
        () =>
          api.post("/applications", { jobId: job._id, resumeId, coverLetter }),
        "Application submitted.",
      )
    )
      close();
  };
  return (
    <Modal title={job.title} close={close}>
      <div className="detail-head">
        <Building2 />
        <strong>{job.company?.name}</strong>
        <span className="muted">
          {job.location} · {job.type} · {job.workplace}
        </span>
      </div>
      <h3>Job description</h3>
      <p className="preline">{job.description}</p>
      <h3>Required skills</h3>
      <Tags values={job.skills} />
      {job.salary && (
        <p>
          <strong>Compensation:</strong> {job.salary}
        </p>
      )}
      <ErrorBox error={action.error} />
      {!user ? (
        <Link to="/login" className="btn primary">
          Sign in to apply
        </Link>
      ) : user.role === "candidate" && job.status === "open" ? (
        <>
          <div className="row-actions">
            <Button
              variant="secondary"
              busy={action.busy}
              onClick={() =>
                action.run(
                  () => api.post("/saved-jobs/" + job._id),
                  "Job saved.",
                )
              }
            >
              <Bookmark size={17} /> Save job
            </Button>
          </div>
          <form onSubmit={apply}>
            <h3>Apply for this job</h3>
            <Load query={resumes}>
              {(data) =>
                data.items.length ? (
                  <>
                    <Select
                      required
                      label="Attach resume"
                      value={resumeId}
                      onChange={(e) => setResumeId(e.target.value)}
                    >
                      <option value="">Select a resume</option>
                      {data.items.map((r) => (
                        <option key={r._id} value={r._id}>
                          {r.filename}
                        </option>
                      ))}
                    </Select>
                    <Field label="Cover letter (optional)">
                      <textarea
                        value={coverLetter}
                        onChange={(e) => setCoverLetter(e.target.value)}
                        maxLength={2000}
                        rows={4}
                      />
                    </Field>
                    <p className="hint">
                      Your selected resume and contact information will be
                      shared with the verified recruiter for this job.
                    </p>
                    <Button busy={action.busy}>Submit application</Button>
                  </>
                ) : (
                  <Link to="/app/resumes" className="btn primary">
                    Upload a resume first
                  </Link>
                )
              }
            </Load>
          </form>
        </>
      ) : null}
    </Modal>
  );
}
function Saved() {
  const [page, setPage] = useState(1),
    q = useQuery("/saved-jobs", { page }),
    action = useAction(),
    [detail, setDetail] = useState(null);
  return (
    <Page
      title="Saved jobs"
      subtitle="Keep track of roles you are interested in."
    >
      <ErrorBox error={action.error} />
      <Load query={q}>
        {(data) => (
          <>
            {data.items.length ? (
              <div className="jobs-grid">
                {data.items
                  .filter((x) => x.job)
                  .map(({ job }) => (
                    <JobCard
                      key={job._id}
                      job={job}
                      actions={
                        <>
                          <Button
                            variant="secondary"
                            onClick={() => setDetail(job)}
                          >
                            Details
                          </Button>
                          <Button
                            variant="ghost"
                            busy={action.busy}
                            onClick={async () => {
                              if (
                                await action.run(
                                  () => api.delete("/saved-jobs/" + job._id),
                                  "Removed saved job.",
                                )
                              )
                                q.reload();
                            }}
                          >
                            Remove
                          </Button>
                        </>
                      }
                    />
                  ))}
              </div>
            ) : (
              <Empty title="No saved jobs" icon={Bookmark} />
            )}
            <Pager data={data} page={page} setPage={setPage} />
          </>
        )}
      </Load>
      {detail && <JobDetail job={detail} close={() => setDetail(null)} />}
    </Page>
  );
}
function Profile() {
  const { user } = useAuth(),
    query = useQuery("/profile"),
    action = useAction(),
    [form, setForm] = useState(null);
  useEffect(() => {
    if (query.data) {
      let d = query.data;
      setForm(
        user.role === "candidate"
          ? {
              headline: d.headline || "",
              location: d.location || "",
              skills: (d.skills || []).join(", "),
              education: d.education || "",
              experience: d.experience || "",
              bio: d.bio || "",
            }
          : {
              name: d.company?.name || "",
              website: d.company?.website || "",
              location: d.company?.location || "",
              description: d.company?.description || "",
              title: d.title || "",
            },
      );
    }
  }, [query.data, user.role]);
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    const body =
      user.role === "candidate"
        ? { ...form, skills: split(form.skills) }
        : form;
    await action.run(
      () => api.put(user.role === "candidate" ? "/profile" : "/company", body),
      "Profile saved.",
    );
  }
  return (
    <Page
      title={user.role === "candidate" ? "My profile" : "Company profile"}
      subtitle="Keep your information accurate and up to date."
    >
      <Load query={query}>
        {() =>
          form && (
            <section className="card form-card">
              <div className="profile-identity">
                <div className="avatar large">{user.name[0]}</div>
                <div>
                  <h2>{user.name}</h2>
                  <p>{user.email}</p>
                </div>
                <Pill value={user.verified ? "verified" : "pending"} />
              </div>
              <form onSubmit={submit}>
                <ErrorBox error={action.error} />
                <div className="form-grid">
                  {(user.role === "candidate"
                    ? [
                        ["headline", "Professional headline"],
                        ["location", "Location"],
                        ["skills", "Skills (comma separated)"],
                      ]
                    : [
                        ["name", "Company name"],
                        ["website", "Website (https://…)"],
                        ["location", "Company location"],
                        ["title", "Your job title"],
                      ]
                  ).map(([name, label]) => (
                    <Field
                      key={name}
                      label={label}
                      name={name}
                      value={form[name]}
                      onChange={change}
                      required={name === "name"}
                    />
                  ))}
                </div>
                {(user.role === "candidate"
                  ? [
                      ["education", "Education"],
                      ["experience", "Experience"],
                      ["bio", "About me"],
                    ]
                  : [["description", "Company description"]]
                ).map(([name, label]) => (
                  <Field label={label} key={name}>
                    <textarea
                      name={name}
                      value={form[name]}
                      onChange={change}
                      rows={4}
                    />
                  </Field>
                ))}
                <Button busy={action.busy}>Save profile</Button>
              </form>
            </section>
          )
        }
      </Load>
    </Page>
  );
}
function Resumes() {
  const [page, setPage] = useState(1),
    q = useQuery("/resumes", { page }),
    action = useAction(),
    [file, setFile] = useState(null),
    [selected, setSelected] = useState(null);
  async function upload(e) {
    e.preventDefault();
    if (!file) return;
    const body = new FormData();
    body.append("file", file);
    const result = await action.run(
      () => api.post("/resumes", body),
      "Resume uploaded and parsed.",
    );
    if (result) {
      setFile(null);
      e.target.reset();
      q.reload();
      setSelected(result);
    }
  }
  return (
    <Page
      title="My resumes"
      subtitle="Upload a text-based PDF or DOCX to extract skills and resume information."
    >
      <form className="upload-card" onSubmit={upload}>
        <div className="upload-icon">
          <Upload size={30} />
        </div>
        <h2>Upload a resume</h2>
        <p>PDF or DOCX · up to 5 MB · text-based files only</p>
        <input
          type="file"
          aria-label="Resume file"
          accept=".pdf,.docx"
          required
          onChange={(e) => setFile(e.target.files[0])}
        />
        <Button disabled={!file} busy={action.busy}>
          <Upload size={16} /> Upload and parse
        </Button>
        <p className="hint">
          Files are private until attached to an application. Parsing is
          heuristic; review extracted information.
        </p>
      </form>
      <ErrorBox error={action.error} />
      <Load query={q}>
        {(data) => (
          <>
            <section className="card">
              <h2>Resume library</h2>
              {data.items.length ? (
                data.items.map((r) => (
                  <div className="list-row" key={r._id}>
                    <div className="list-icon">
                      <FileText size={23} />
                    </div>
                    <div className="grow">
                      <strong>{r.filename}</strong>
                      <p>
                        {Math.ceil(r.bytes / 1024)} KB · {date(r.createdAt)}
                      </p>
                      <Tags values={r.parsed?.skills?.slice(0, 5)} />
                    </div>
                    <div className="row-actions">
                      <Button
                        variant="secondary"
                        onClick={() => setSelected(r)}
                      >
                        Parsed details
                      </Button>
                      <a
                        className="btn ghost"
                        href={"/api/resumes/" + r._id + "/download"}
                      >
                        <Download size={17} />
                      </a>
                      <Button
                        variant="danger"
                        busy={action.busy}
                        onClick={async () => {
                          if (
                            confirm("Remove this resume?") &&
                            (await action.run(
                              () => api.delete("/resumes/" + r._id),
                              "Resume removed.",
                            ))
                          )
                            q.reload();
                        }}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <Empty title="No resumes uploaded" icon={FileText} />
              )}
            </section>
            <Pager data={data} page={page} setPage={setPage} />
          </>
        )}
      </Load>
      {selected && (
        <Modal title="Parsed resume" close={() => setSelected(null)}>
          <Parsed data={selected.parsed} />
        </Modal>
      )}
    </Page>
  );
}
function Parsed({ data = {} }) {
  return (
    <>
      <p className="hint">
        Heuristic extraction. Review the original file before relying on these
        fields.
      </p>
      <div className="detail-grid">
        {["name", "email", "phone"].map((key) => (
          <div key={key}>
            <small>{format(key)}</small>
            <strong>{data[key] || "Not detected"}</strong>
          </div>
        ))}
      </div>
      <h3>Detected skills</h3>
      <Tags values={data.skills || []} />
      {["education", "experience", "projects"].map((key) => (
        <div key={key}>
          <h3>{format(key)}</h3>
          <p className="preline">{data[key] || "Not detected"}</p>
        </div>
      ))}
    </>
  );
}
function CandidateApplications() {
  const [page, setPage] = useState(1),
    q = useQuery("/applications", { page }),
    action = useAction(),
    [detail, setDetail] = useState(null);
  return (
    <Page
      title="My applications"
      subtitle="Follow each application from submission to outcome."
    >
      <ErrorBox error={action.error} />
      <Load query={q}>
        {(data) => (
          <>
            <section className="card">
              {data.items.length ? (
                data.items.map((a) => (
                  <div key={a._id} className="list-row">
                    <div className="list-icon">
                      <BriefcaseBusiness />
                    </div>
                    <div className="grow">
                      <strong>{a.job?.title || "Unavailable job"}</strong>
                      <p>
                        {a.job?.company?.name} · Applied {date(a.createdAt)}
                      </p>
                    </div>
                    <Pill value={a.status} />
                    <Button variant="secondary" onClick={() => setDetail(a)}>
                      History
                    </Button>
                    {!["selected", "rejected", "withdrawn"].includes(
                      a.status,
                    ) && (
                      <Button
                        variant="ghost"
                        busy={action.busy}
                        onClick={async () => {
                          if (
                            confirm("Withdraw this application?") &&
                            (await action.run(
                              () =>
                                api.patch(
                                  "/applications/" + a._id + "/withdraw",
                                ),
                              "Application withdrawn.",
                            ))
                          )
                            q.reload();
                        }}
                      >
                        Withdraw
                      </Button>
                    )}
                  </div>
                ))
              ) : (
                <Empty
                  title="No applications yet"
                  text="Browse opportunities and apply using a resume."
                  icon={ClipboardList}
                />
              )}
            </section>
            <Pager data={data} page={page} setPage={setPage} />
          </>
        )}
      </Load>
      {detail && (
        <Modal
          title={detail.job?.title || "Application history"}
          close={() => setDetail(null)}
        >
          {detail.history.map((h, i) => (
            <div className="list-row" key={i}>
              <CheckCircle2 size={19} />
              <Pill value={h.status} />
              <span>{date(h.at)}</span>
            </div>
          ))}
        </Modal>
      )}
    </Page>
  );
}
function Score({ data }) {
  return (
    <div className="match-result">
      <div className="score-line">
        <div className="score-circle">
          {data.score == null ? "—" : data.score + "%"}
        </div>
        <div>
          <h3>Required skill evidence</h3>
          <p>
            {data.matched.length} matched · {data.missing.length} not detected
          </p>
          <div className="bar-track">
            <div style={{ width: (data.score ?? 0) + "%" }} />
          </div>
        </div>
      </div>
      <h3>Matched skills</h3>
      <Tags values={data.matched} />
      <h3>Skills to explore</h3>
      <Tags values={data.missing} />
      {data.unscored?.length > 0 && (
        <>
          <h3>Requirements for manual review (not scored)</h3>
          <Tags values={data.unscored} />
        </>
      )}
      {data.learning_topics?.length > 0 && (
        <ul>
          {data.learning_topics.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      )}
      <p className="hint">
        {data.method} {data.disclaimer}
      </p>
    </div>
  );
}
function Questions({ data }) {
  return (
    <>
      <p className="hint">{data.method}</p>
      <h3>Technical questions</h3>
      {data.technical.map((q, i) => (
        <div className="question" key={i}>
          <strong>
            {i + 1}. {q.skill}
          </strong>
          <p>{q.question}</p>
          <p className="muted">{q.follow_up}</p>
        </div>
      ))}
      <h3>HR questions</h3>
      <ol>
        {data.hr.map((q) => (
          <li key={q}>{q}</li>
        ))}
      </ol>
    </>
  );
}
function Intelligence() {
  const resumes = useQuery("/resumes", { limit: 50 }),
    [jobPage, setJobPage] = useState(1),
    jobs = useQuery("/jobs", { limit: 50, page: jobPage }),
    [resumeId, setResume] = useState(""),
    [jobId, setJob] = useState(""),
    [tab, setTab] = useState("analysis"),
    [result, setResult] = useState(null),
    action = useAction();
  const tabs = [
    ["analysis", "Resume analysis", ScanText],
    ["match", "Skill gap & match", Sparkles],
    ["recommendations", "Job recommendations", BriefcaseBusiness],
    ["questions", "Interview practice", GraduationCap],
  ];
  const selectTab = (t) => {
    setTab(t);
    setResult(null);
    action.clear();
  };
  async function run(e) {
    e.preventDefault();
    setResult(null);
    const r = await action.run(() =>
      tab === "recommendations"
        ? api.get("/ai/recommendations", { params: { resumeId } })
        : api.post(
            "/ai/" +
              {
                analysis: "resume-analysis",
                match: "match",
                questions: "questions",
              }[tab],
            { resumeId, jobId },
          ),
    );
    if (r) setResult(r);
  }
  return (
    <Page
      title="AI career tools"
      subtitle="Explainable resume insights, skill matching and targeted interview preparation."
    >
      <div className="tab-list">
        {tabs.map(([k, t, Icon]) => (
          <button
            key={k}
            disabled={action.busy}
            className={tab === k ? "active" : ""}
            onClick={() => selectTab(k)}
          >
            <Icon size={18} />
            {t}
          </button>
        ))}
      </div>
      <section className="card form-card">
        <h2>{tabs.find((t) => t[0] === tab)[1]}</h2>
        <p className="muted">
          Uses extracted resume terms and curated skill synonyms. No paid AI API
          or automatic hiring decisions.
        </p>
        <form onSubmit={run}>
          <Load query={resumes}>
            {(data) => (
              <Select
                label="Choose resume"
                required
                value={resumeId}
                onChange={(e) => {
                  setResume(e.target.value);
                  setResult(null);
                }}
              >
                <option value="">Select a resume</option>
                {data.items.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.filename}
                  </option>
                ))}
              </Select>
            )}
          </Load>
          {["match", "questions"].includes(tab) && (
            <Load query={jobs}>
              {(data) => (
                <>
                  <Select
                    label="Choose job"
                    required
                    value={jobId}
                    onChange={(e) => {
                      setJob(e.target.value);
                      setResult(null);
                    }}
                  >
                    <option value="">Select a job</option>
                    {data.items.map((j) => (
                      <option key={j._id} value={j._id}>
                        {j.title} — {j.company?.name}
                      </option>
                    ))}
                  </Select>
                  <Pager
                    data={data}
                    page={jobPage}
                    setPage={(p) => {
                      setJobPage(p);
                      setJob("");
                      setResult(null);
                    }}
                  />
                </>
              )}
            </Load>
          )}
          <ErrorBox error={action.error} />
          <Button
            busy={action.busy}
            disabled={
              !resumeId || (["match", "questions"].includes(tab) && !jobId)
            }
          >
            <Sparkles size={18} /> Generate insights
          </Button>
        </form>
      </section>
      {result && (
        <section className="card result-panel">
          {tab === "analysis" ? (
            <>
              <h2>Resume analysis</h2>
              {["strengths", "weaknesses", "suggestions"].map((key) => (
                <div key={key}>
                  <h3>{format(key)}</h3>
                  {result[key].length ? (
                    <ul>
                      {result[key].map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>No items detected.</p>
                  )}
                </div>
              ))}
              <Tags values={result.detected_skills} />
              <p className="hint">{result.disclaimer}</p>
            </>
          ) : tab === "match" ? (
            <Score data={result} />
          ) : tab === "questions" ? (
            <Questions data={result} />
          ) : (
            <>
              <h2>Recommended jobs</h2>
              <p className="hint">{result.scope}</p>
              {result.items.length ? (
                result.items.map((x) => (
                  <div key={x.id} className="list-row">
                    <div className="grow">
                      <strong>{x.job.title}</strong>
                      <p>
                        {x.job.company?.name} · {x.job.location}
                      </p>
                      <Tags values={x.matched} />
                    </div>
                    <div className="score-mini">
                      {x.score == null ? "—" : x.score + "%"}
                    </div>
                    <Link className="btn secondary" to="/app/jobs">
                      Browse jobs
                    </Link>
                  </div>
                ))
              ) : (
                <Empty title="No open jobs" />
              )}
            </>
          )}
        </section>
      )}
    </Page>
  );
}
const defaultJob = {
  title: "",
  description: "",
  skills: "",
  location: "",
  type: "Full-time",
  workplace: "On-site",
  salary: "",
  status: "open",
};
function RecruiterJobs() {
  const { user } = useAuth(),
    [page, setPage] = useState(1),
    q = useQuery("/recruiter/jobs", { page }),
    action = useAction(),
    [edit, setEdit] = useState(null);
  const start = (j) =>
    setEdit(
      j
        ? {
            ...Object.fromEntries(
              Object.keys(defaultJob).map((k) => [k, j[k] ?? defaultJob[k]]),
            ),
            skills: j.skills.join(", "),
            _id: j._id,
          }
        : { ...defaultJob },
    );
  async function submit(e) {
    e.preventDefault();
    const { _id, ...form } = edit;
    const body = { ...form, skills: split(form.skills) };
    const result = await action.run(
      () =>
        _id
          ? api.put("/recruiter/jobs/" + _id, body)
          : api.post("/recruiter/jobs", body),
      _id ? "Job updated." : "Job published.",
    );
    if (result) {
      setEdit(null);
      q.reload();
    }
  }
  return (
    <Page
      title="Manage jobs"
      subtitle="Create and maintain vacancies for your company."
      action={
        <Button disabled={!user.verified} onClick={() => start(null)}>
          <Plus size={18} /> Create job
        </Button>
      }
    >
      <ErrorBox error={action.error} />
      <Load query={q}>
        {(data) => (
          <>
            {data.items.length ? (
              <div className="jobs-grid">
                {data.items.map((j) => (
                  <JobCard
                    job={j}
                    key={j._id}
                    actions={
                      <>
                        <Link
                          className="btn secondary"
                          to={"/app/applicants/" + j._id}
                        >
                          Applicants
                        </Link>
                        <Button
                          variant="ghost"
                          disabled={!user.verified}
                          onClick={() => start(j)}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="danger"
                          disabled={!user.verified}
                          busy={action.busy}
                          onClick={async () => {
                            if (
                              confirm(
                                "Archive this job? Existing applications are retained.",
                              ) &&
                              (await action.run(
                                () => api.delete("/recruiter/jobs/" + j._id),
                                "Job archived.",
                              ))
                            )
                              q.reload();
                          }}
                        >
                          Archive
                        </Button>
                      </>
                    }
                  />
                ))}
              </div>
            ) : (
              <Empty
                title="No jobs published"
                text="Complete your company profile and receive admin verification before publishing."
                icon={BriefcaseBusiness}
              />
            )}
            <Pager data={data} page={page} setPage={setPage} />
          </>
        )}
      </Load>
      {edit && (
        <Modal
          title={edit._id ? "Edit job" : "Create job"}
          close={() => setEdit(null)}
        >
          <form onSubmit={submit}>
            <ErrorBox error={action.error} />
            <Field
              label="Job title"
              required
              value={edit.title}
              onChange={(e) => setEdit({ ...edit, title: e.target.value })}
            />
            <Field label="Description">
              <textarea
                required
                minLength={20}
                maxLength={6000}
                rows={5}
                value={edit.description}
                onChange={(e) =>
                  setEdit({ ...edit, description: e.target.value })
                }
              />
            </Field>
            <Field
              label="Required skills (comma separated)"
              required
              value={edit.skills}
              onChange={(e) => setEdit({ ...edit, skills: e.target.value })}
            />
            <div className="form-grid">
              <Field
                label="Location"
                required
                value={edit.location}
                onChange={(e) => setEdit({ ...edit, location: e.target.value })}
              />
              <Field
                label="Salary range (optional)"
                value={edit.salary}
                onChange={(e) => setEdit({ ...edit, salary: e.target.value })}
              />
              {[
                [
                  "type",
                  "Job type",
                  ["Full-time", "Part-time", "Internship", "Contract"],
                ],
                ["workplace", "Workplace", ["Remote", "Hybrid", "On-site"]],
                ["status", "Status", ["open", "closed"]],
              ].map(([k, l, values]) => (
                <Select
                  key={k}
                  label={l}
                  value={edit[k]}
                  onChange={(e) => setEdit({ ...edit, [k]: e.target.value })}
                >
                  {values.map((v) => (
                    <option key={v} value={v}>
                      {format(v)}
                    </option>
                  ))}
                </Select>
              ))}
            </div>
            <Button busy={action.busy}>
              {edit._id ? "Update job" : "Publish job"}
            </Button>
          </form>
        </Modal>
      )}
    </Page>
  );
}
const transitions = {
  submitted: ["reviewing", "shortlisted", "rejected"],
  reviewing: ["shortlisted", "rejected"],
  shortlisted: ["interview", "selected", "rejected"],
  interview: ["selected", "rejected"],
  selected: [],
  rejected: [],
  withdrawn: [],
};
function Applicants() {
  const { user } = useAuth(),
    { jobId: routeJob } = useParams(),
    [jobId, setJobId] = useState(routeJob || ""),
    [jobPage, setJobPage] = useState(1),
    [page, setPage] = useState(1),
    [status, setStatus] = useState(""),
    [ranking, setRanking] = useState(null),
    [selected, setSelected] = useState(null),
    [schedule, setSchedule] = useState(null),
    [questions, setQuestions] = useState(null),
    action = useAction();
  const jobs = useQuery("/recruiter/jobs", { page: jobPage, limit: 50 });
  const q = useQuery(
    jobId && user.verified
      ? "/recruiter/jobs/" + jobId + "/applications"
      : null,
    { page, limit: 12, ...(status ? { status } : {}) },
  );
  useEffect(() => {
    if (routeJob) {
      setJobId(routeJob);
      setPage(1);
      setRanking(null);
    }
  }, [routeJob]);
  const job = jobs.data?.items.find((j) => j._id === jobId);
  async function changeStatus(a, value) {
    if (!value) return;
    if (
      ["selected", "rejected"].includes(value) &&
      !confirm(
        "Confirm your own human review and mark this application " +
          value +
          "?",
      )
    )
      return;
    if (
      await action.run(
        () =>
          api.patch("/recruiter/applications/" + a._id + "/status", {
            status: value,
          }),
        "Application status updated.",
      )
    ) {
      q.reload();
      setRanking(null);
      setSelected(null);
    }
  }
  async function generate(a) {
    const data = await action.run(() =>
      api.post("/ai/questions", { jobId, applicationId: a?._id }),
    );
    if (data) setQuestions(data);
  }
  async function saveInterview(e) {
    e.preventDefault();
    const result = await action.run(
      () =>
        api.post("/recruiter/applications/" + schedule.id + "/interviews", {
          scheduledAt: new Date(schedule.scheduledAt).toISOString(),
          mode: schedule.mode,
          details: schedule.details,
        }),
      "Interview scheduled.",
    );
    if (result) setSchedule(null);
  }
  return (
    <Page
      title="Applicants"
      subtitle="Review application evidence and make your own hiring decisions."
    >
      <div className="card">
        <Load query={jobs}>
          {(data) => (
            <>
              <Select
                label="Choose a job"
                value={jobId}
                onChange={(e) => {
                  setJobId(e.target.value);
                  setPage(1);
                  setRanking(null);
                }}
              >
                <option value="">Select a job</option>
                {data.items.map((j) => (
                  <option key={j._id} value={j._id}>
                    {j.title}
                  </option>
                ))}
                {jobId && !job && <option value={jobId}>Selected job</option>}
              </Select>
              <Pager data={data} page={jobPage} setPage={setJobPage} />
            </>
          )}
        </Load>
        {jobId && user.verified && (
          <div className="row-actions">
            <Select
              label="Application status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
                setRanking(null);
              }}
            >
              <option value="">All active applications</option>
              {[
                "submitted",
                "reviewing",
                "shortlisted",
                "interview",
                "selected",
                "rejected",
              ].map((s) => (
                <option key={s} value={s}>
                  {format(s)}
                </option>
              ))}
            </Select>
            <Button
              variant="secondary"
              busy={action.busy}
              onClick={() => generate(null)}
            >
              <Sparkles size={17} /> Job interview questions
            </Button>
            <Button
              busy={action.busy}
              disabled={!!status}
              onClick={async () => {
                const data = await action.run(() =>
                  api.get("/recruiter/jobs/" + jobId + "/ranking", {
                    params: { page, limit: 12 },
                  }),
                );
                if (data) setRanking(data);
              }}
            >
              <Sparkles size={17} /> Rank this page by skill evidence
            </Button>
          </div>
        )}
        <ErrorBox error={action.error} />
      </div>
      {!jobId ? (
        <Empty title="Select a job to see applicants" icon={Users} />
      ) : !user.verified ? (
        <Empty title="Verification required" icon={ShieldCheck} />
      ) : (
        <Load query={q}>
          {(data) => (
            <>
              <section className="card">
                <div className="card-title">
                  <h2>
                    {ranking ? "Skill evidence ranking" : "Application list"}
                  </h2>
                  {ranking && (
                    <Button
                      variant="secondary"
                      onClick={() => setRanking(null)}
                    >
                      Original order
                    </Button>
                  )}
                </div>
                {ranking && (
                  <div className="alert warning">
                    {ranking.scope} No protected characteristics are included in
                    scoring; independently verify qualifications.
                  </div>
                )}
                {(ranking ? ranking.items : data.items).length ? (
                  (ranking
                    ? ranking.items.map((x) => ({ ...x.application, match: x }))
                    : data.items
                  ).map((a) => (
                    <div className="applicant" key={a._id}>
                      <div className="list-row">
                        <div className="avatar">
                          {a.candidate?.name?.[0] || "?"}
                        </div>
                        <div className="grow">
                          <strong>{a.candidate?.name}</strong>
                          <p>
                            {a.candidate?.email} · {date(a.createdAt)}
                          </p>
                          <Tags
                            values={a.resume?.parsed?.skills?.slice(0, 8)}
                          />
                        </div>
                        {a.match && (
                          <div className="score-mini">
                            {a.match.score == null ? "—" : a.match.score + "%"}
                          </div>
                        )}
                        <Pill value={a.status} />
                      </div>
                      <div className="row-actions">
                        <Button
                          variant="secondary"
                          onClick={() => setSelected(a)}
                        >
                          Review
                        </Button>
                        {a.resume && (
                          <a
                            className="btn secondary"
                            href={"/api/resumes/" + a.resume._id + "/download"}
                          >
                            <Download size={15} /> Resume
                          </a>
                        )}
                        <Button
                          variant="ghost"
                          busy={action.busy}
                          onClick={() => generate(a)}
                        >
                          Questions
                        </Button>
                        {["shortlisted", "interview"].includes(a.status) && (
                          <Button
                            variant="secondary"
                            onClick={() =>
                              setSchedule({
                                id: a._id,
                                scheduledAt: "",
                                mode: "Online",
                                details: "",
                              })
                            }
                          >
                            <CalendarDays size={15} /> Schedule
                          </Button>
                        )}
                        {transitions[a.status]?.length > 0 && (
                          <select
                            className="status-select"
                            aria-label={
                              "Update status for " + a.candidate?.name
                            }
                            value=""
                            disabled={action.busy}
                            onChange={(e) => changeStatus(a, e.target.value)}
                          >
                            <option value="">Change status…</option>
                            {transitions[a.status].map((s) => (
                              <option key={s} value={s}>
                                {format(s)}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <Empty title="No applications for this job" icon={Users} />
                )}
              </section>
              <Pager
                data={data}
                page={page}
                setPage={(p) => {
                  setPage(p);
                  setRanking(null);
                }}
              />
            </>
          )}
        </Load>
      )}
      {selected && (
        <Modal
          title={"Review " + selected.candidate?.name}
          close={() => setSelected(null)}
        >
          <Pill value={selected.status} />
          <h3>Cover letter</h3>
          <p className="preline">{selected.coverLetter || "Not provided"}</p>
          <Parsed data={selected.resume?.parsed} />
          {selected.match && <Score data={selected.match} />}
        </Modal>
      )}
      {schedule && (
        <Modal title="Schedule interview" close={() => setSchedule(null)}>
          <form onSubmit={saveInterview}>
            <ErrorBox error={action.error} />
            <Field
              label="Date and time (your local timezone)"
              type="datetime-local"
              required
              value={schedule.scheduledAt}
              onChange={(e) =>
                setSchedule({ ...schedule, scheduledAt: e.target.value })
              }
            />
            <Select
              label="Mode"
              value={schedule.mode}
              onChange={(e) =>
                setSchedule({ ...schedule, mode: e.target.value })
              }
            >
              {["Online", "On-site", "Phone"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
            <Field label="Meeting instructions or venue">
              <textarea
                required
                value={schedule.details}
                onChange={(e) =>
                  setSchedule({ ...schedule, details: e.target.value })
                }
                rows={4}
              />
            </Field>
            <Button busy={action.busy}>Schedule interview</Button>
          </form>
        </Modal>
      )}
      {questions && (
        <Modal
          title="Interview question guide"
          close={() => setQuestions(null)}
        >
          <Questions data={questions} />
        </Modal>
      )}
    </Page>
  );
}
function Interviews() {
  const { user } = useAuth(),
    [page, setPage] = useState(1),
    q = useQuery("/interviews", { page }),
    action = useAction();
  return (
    <Page
      title="Interviews"
      subtitle="Review upcoming and past interview schedules."
    >
      <ErrorBox error={action.error} />
      <Load query={q}>
        {(data) => (
          <>
            <section className="card">
              {data.items.length ? (
                data.items.map((i) => (
                  <div className="list-row interview" key={i._id}>
                    <div className="list-icon">
                      <CalendarDays />
                    </div>
                    <div className="grow">
                      <strong>
                        {i.application?.job?.title || "Interview"}
                        {user.role === "recruiter" &&
                          " — " +
                            (i.application?.candidate?.name || "Candidate")}
                      </strong>
                      <p>
                        {date(i.scheduledAt)} · {i.mode}
                      </p>
                      <p className="preline">{i.details}</p>
                    </div>
                    <Pill value={i.status} />
                    {user.role === "recruiter" &&
                      user.verified &&
                      i.status === "scheduled" && (
                        <div className="row-actions">
                          {["completed", "cancelled"].map((status) => (
                            <Button
                              key={status}
                              variant={
                                status === "cancelled" ? "danger" : "secondary"
                              }
                              busy={action.busy}
                              onClick={async () => {
                                if (
                                  await action.run(
                                    () =>
                                      api.patch("/interviews/" + i._id, {
                                        status,
                                      }),
                                    "Interview updated.",
                                  )
                                )
                                  q.reload();
                              }}
                            >
                              {format(status)}
                            </Button>
                          ))}
                        </div>
                      )}
                  </div>
                ))
              ) : (
                <Empty title="No interviews scheduled" icon={CalendarDays} />
              )}
            </section>
            <Pager data={data} page={page} setPage={setPage} />
          </>
        )}
      </Load>
    </Page>
  );
}
function Notifications() {
  const [page, setPage] = useState(1),
    q = useQuery("/notifications", { page }),
    action = useAction();
  return (
    <Page
      title="Notifications"
      subtitle="Stay informed about account, application and interview updates."
      action={
        <Button
          variant="secondary"
          busy={action.busy}
          onClick={async () => {
            if (
              await action.run(
                () => api.patch("/notifications/read-all"),
                "Notifications marked read.",
              )
            )
              q.reload();
          }}
        >
          Mark all as read
        </Button>
      }
    >
      <ErrorBox error={action.error} />
      <Load query={q}>
        {(data) => (
          <>
            <section className="card">
              {data.items.length ? (
                data.items.map((n) => (
                  <div
                    className={
                      "list-row notification " + (!n.read ? "unread" : "")
                    }
                    key={n._id}
                  >
                    <div className="list-icon">
                      <Bell />
                    </div>
                    <div className="grow">
                      <strong>{n.message}</strong>
                      <p>{date(n.createdAt)}</p>
                    </div>
                    {!n.read && (
                      <Button
                        variant="ghost"
                        busy={action.busy}
                        onClick={async () => {
                          if (
                            await action.run(() =>
                              api.patch("/notifications/" + n._id + "/read"),
                            )
                          )
                            q.reload();
                        }}
                      >
                        Mark read
                      </Button>
                    )}
                  </div>
                ))
              ) : (
                <Empty title="No notifications yet" icon={Bell} />
              )}
            </section>
            <Pager data={data} page={page} setPage={setPage} />
          </>
        )}
      </Load>
    </Page>
  );
}
function AdminUsers({ role }) {
  const [page, setPage] = useState(1),
    [search, setSearch] = useState(""),
    [applied, setApplied] = useState(""),
    action = useAction(),
    q = useQuery("/admin/users", { page, role, search: applied || undefined });
  useEffect(() => {
    setPage(1);
    setSearch("");
    setApplied("");
  }, [role]);
  async function update(u, body) {
    if (
      confirm("Update account status for " + u.name + "?") &&
      (await action.run(
        () => api.patch("/admin/users/" + u._id, body),
        "Account updated.",
      ))
    )
      q.reload();
  }
  return (
    <Page
      title={
        role === "candidate" ? "Candidate management" : "Recruiter verification"
      }
      subtitle="Manage user access and review registration details."
    >
      <form
        className="filters"
        onSubmit={(e) => {
          e.preventDefault();
          setApplied(search);
          setPage(1);
        }}
      >
        <Field
          label="Search users"
          placeholder="Name or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Button>
          <Search size={17} /> Search
        </Button>
      </form>
      <ErrorBox error={action.error} />
      <Load query={q}>
        {(data) => (
          <>
            <section className="card">
              {data.items.length ? (
                data.items.map((u) => (
                  <div className="list-row" key={u._id}>
                    <div className="avatar">{u.name[0]}</div>
                    <div className="grow">
                      <strong>{u.name}</strong>
                      <p>
                        {u.email} · Joined {date(u.createdAt)}
                      </p>
                      {role === "recruiter" && (
                        <p>
                          {u.company
                            ? u.company.name +
                              " · " +
                              (u.company.website || "No website provided") +
                              " · " +
                              (u.company.location || "No location provided")
                            : "Company profile not completed"}
                        </p>
                      )}
                    </div>
                    {role === "recruiter" && (
                      <Pill value={u.verified ? "verified" : "pending"} />
                    )}
                    <Pill value={u.blocked ? "blocked" : "active"} />
                    <div className="row-actions">
                      {role === "recruiter" && (
                        <Button
                          variant="secondary"
                          busy={action.busy}
                          onClick={() => update(u, { verified: !u.verified })}
                        >
                          {u.verified
                            ? "Revoke verification"
                            : "Verify recruiter"}
                        </Button>
                      )}
                      <Button
                        variant={u.blocked ? "secondary" : "danger"}
                        busy={action.busy}
                        onClick={() => update(u, { blocked: !u.blocked })}
                      >
                        {u.blocked ? "Unblock" : "Block"}
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <Empty title="No matching users" icon={Users} />
              )}
            </section>
            <Pager data={data} page={page} setPage={setPage} />
          </>
        )}
      </Load>
    </Page>
  );
}
function AdminJobs() {
  const [page, setPage] = useState(1),
    q = useQuery("/admin/jobs", { page }),
    action = useAction();
  return (
    <Page
      title="Job moderation"
      subtitle="Review all published, closed and archived listings."
    >
      <ErrorBox error={action.error} />
      <Load query={q}>
        {(data) => (
          <>
            <div className="jobs-grid">
              {data.items.map((j) => (
                <JobCard
                  key={j._id}
                  job={j}
                  actions={
                    j.status === "archived" ? null : (
                      <>
                        {j.status === "open" && (
                          <Button
                            variant="secondary"
                            busy={action.busy}
                            onClick={async () => {
                              if (
                                await action.run(
                                  () =>
                                    api.patch("/admin/jobs/" + j._id, {
                                      status: "closed",
                                    }),
                                  "Job closed.",
                                )
                              )
                                q.reload();
                            }}
                          >
                            Close
                          </Button>
                        )}
                        <Button
                          variant="danger"
                          busy={action.busy}
                          onClick={async () => {
                            if (
                              confirm("Archive this listing?") &&
                              (await action.run(
                                () =>
                                  api.patch("/admin/jobs/" + j._id, {
                                    status: "archived",
                                  }),
                                "Job archived.",
                              ))
                            )
                              q.reload();
                          }}
                        >
                          Archive
                        </Button>
                      </>
                    )
                  }
                />
              ))}
            </div>
            {!data.items.length && <Empty title="No job listings" />}
            <Pager data={data} page={page} setPage={setPage} />
          </>
        )}
      </Load>
    </Page>
  );
}
function AdminApplications() {
  const [page, setPage] = useState(1),
    q = useQuery("/admin/applications", { page });
  return (
    <Page
      title="Platform applications"
      subtitle="Monitor submission and hiring workflow status."
    >
      <Load query={q}>
        {(data) => (
          <>
            <section className="card">
              {data.items.length ? (
                data.items.map((a) => (
                  <div className="list-row" key={a._id}>
                    <div className="list-icon">
                      <ClipboardList />
                    </div>
                    <div className="grow">
                      <strong>{a.job?.title || "Job"}</strong>
                      <p>
                        {a.candidate?.name || "Candidate"} · {date(a.createdAt)}
                      </p>
                    </div>
                    <Pill value={a.status} />
                  </div>
                ))
              ) : (
                <Empty title="No applications yet" />
              )}
            </section>
            <Pager data={data} page={page} setPage={setPage} />
          </>
        )}
      </Load>
    </Page>
  );
}
function Logs() {
  const [page, setPage] = useState(1),
    q = useQuery("/admin/logs", { page, limit: 20 });
  return (
    <Page
      title="Activity logs"
      subtitle="Review registration, login and important platform changes."
    >
      <Load query={q}>
        {(data) => (
          <>
            <section className="card table-wrap">
              {data.items.length ? (
                <table>
                  <thead>
                    <tr>
                      <th>Actor</th>
                      <th>Action</th>
                      <th>Target</th>
                      <th>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((l) => (
                      <tr key={l._id}>
                        <td>
                          {l.actor?.name || "System"}{" "}
                          <small>{l.actor?.role}</small>
                        </td>
                        <td>{l.action}</td>
                        <td className="mono">{l.target || "—"}</td>
                        <td>{date(l.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <Empty title="No recorded activities" icon={Activity} />
              )}
            </section>
            <Pager data={data} page={page} setPage={setPage} />
          </>
        )}
      </Load>
    </Page>
  );
}
function Root() {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true),
    [toast, setToast] = useState("");
  useEffect(() => {
    api
      .get("/auth/me")
      .then((r) => setUser(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    const n = api.interceptors.response.use(
      (r) => r,
      (e) => {
        if (e.response?.status === 401 && e.config?.url !== "/auth/login")
          setUser(null);
        return Promise.reject(e);
      },
    );
    return () => api.interceptors.response.eject(n);
  }, []);
  if (loading)
    return (
      <div className="full-loading">
        <Brand />
        <Loading />
      </div>
    );
  return (
    <AuthContext.Provider value={{ user, setUser }}>
      <ToastContext.Provider value={setToast}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/jobs" element={<JobBoard publicMode />} />
          <Route path="/login" element={<AuthPage key="login" />} />
          <Route
            path="/register"
            element={<AuthPage key="register" register />}
          />
          <Route
            path="/app/*"
            element={
              user ? (
                <Dashboard key={user._id} />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        {toast && (
          <div className="toast" role="status">
            <CheckCircle2 size={20} />
            {toast}
            <button
              onClick={() => setToast("")}
              aria-label="Dismiss notification"
            >
              <X size={17} />
            </button>
          </div>
        )}
      </ToastContext.Provider>
    </AuthContext.Provider>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <Root />
  </BrowserRouter>,
);
