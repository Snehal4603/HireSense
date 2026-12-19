import { Router } from "express";
import bcrypt from "bcryptjs";
import multer from "multer";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import {
  User,
  CandidateProfile,
  Company,
  RecruiterProfile,
  Job,
  Resume,
  Application,
  Interview,
  Notification,
  SavedJob,
  ActivityLog,
} from "./models.js";
import {
  auth,
  roles,
  verified,
  fail,
  id,
  text,
  skills,
  email,
  password,
  parse,
  paginate,
  escapeRegex,
  publicUser,
  loginCookie,
  cookieOptions,
} from "./security.js";
import { ai, parseResume, score } from "./ai.js";
const r = Router(),
  candidate = [auth, roles("candidate")],
  recruiter = [auth, roles("recruiter")],
  verifiedRecruiter = [...recruiter, verified],
  admin = [auth, roles("admin")];
const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many sign-in attempts. Try again later." },
});
const aiLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  keyGenerator: (req) => String(req.user._id),
  message: { message: "AI request limit reached; retry shortly." },
});
const log = (actor, action, target = "") =>
  ActivityLog.create({ actor, action, target: String(target) }).catch(() =>
    console.error("Activity log write failed"),
  );
const notify = (user, message) =>
  Notification.create({ user, message }).catch(() =>
    console.error("Notification write failed"),
  );
const get = async (Model, filter, msg = "Record not found.") => {
  const item = await Model.findOne(filter);
  if (!item) fail(404, msg);
  return item;
};
const jobFields = z
  .object({
    title: text(2, 120),
    description: text(20, 6000),
    skills,
    location: text(2, 120),
    type: z.enum(["Full-time", "Part-time", "Internship", "Contract"]),
    workplace: z.enum(["Remote", "Hybrid", "On-site"]),
    salary: text(0, 100).optional(),
    status: z.enum(["open", "closed"]).optional(),
  })
  .strict();
const jobPopulate = (q) => q.populate("company", "name location website");
const appPopulate = (q) =>
  q
    .populate({
      path: "job",
      select: "title recruiter company status",
      populate: { path: "company", select: "name" },
    })
    .populate("candidate", "name email")
    .populate("resume", "filename parsed");
const ownedJob = async (req, jobId) =>
  get(Job, { _id: id(jobId), recruiter: req.user._id });
const ownedApp = async (req, appId) => {
  const app = await get(Application, { _id: id(appId) });
  await ownedJob(req, String(app.job));
  return app;
};
const transitions = {
  submitted: ["reviewing", "shortlisted", "rejected"],
  reviewing: ["shortlisted", "rejected"],
  shortlisted: ["interview", "selected", "rejected"],
  interview: ["selected", "rejected"],
  selected: [],
  rejected: [],
  withdrawn: [],
};
async function setStatus(app, status) {
  const previous = app.status;
  const result = await Application.findOneAndUpdate(
    { _id: app._id, status: previous },
    { $set: { status }, $push: { history: { status, at: new Date() } } },
    { returnDocument: "after", runValidators: true },
  );
  if (!result) fail(409, "Application changed. Refresh and retry.");
  await notify(
    app.candidate,
    "Your application status changed to " + status + ".",
  );
  return result;
}
r.post("/auth/register", authLimit, async (req, res) => {
  const body = parse(
    z
      .object({
        name: text(2, 100),
        email,
        password,
        role: z.enum(["candidate", "recruiter"]),
      })
      .strict(),
    req.body,
  );
  const user = await User.create({
    name: body.name,
    email: body.email,
    passwordHash: await bcrypt.hash(body.password, 12),
    role: body.role,
    verified: body.role === "candidate",
  });
  await log(user._id, "registered", user._id);
  loginCookie(res, user);
  res.status(201).json(publicUser(user));
});
r.post("/auth/login", authLimit, async (req, res) => {
  const body = parse(
    z.object({ email, password: z.string().min(1).max(72) }).strict(),
    req.body,
  );
  const user = await User.findOne({ email: body.email }).select(
    "+passwordHash +tokenVersion",
  );
  if (!user || !(await bcrypt.compare(body.password, user.passwordHash)))
    fail(401, "Invalid email or password.");
  if (user.blocked) fail(403, "This account is blocked.");
  loginCookie(res, user);
  await log(user._id, "signed in");
  res.json(publicUser(user));
});
r.get("/auth/me", auth, (req, res) => res.json(publicUser(req.user)));
r.post("/auth/logout", async (req, res) => {
  res.clearCookie("hs_session", cookieOptions());
  res.json({ message: "Signed out." });
});
r.get("/profile", auth, async (req, res) => {
  if (req.user.role === "candidate")
    return res.json(
      (await CandidateProfile.findOne({ user: req.user._id })) || {},
    );
  if (req.user.role === "recruiter")
    return res.json(
      (await RecruiterProfile.findOne({ user: req.user._id }).populate(
        "company",
      )) || {},
    );
  res.json({});
});
r.put("/profile", ...candidate, async (req, res) => {
  const body = parse(
    z
      .object({
        headline: text(0, 120),
        location: text(0, 120),
        skills: z.array(text(1, 80)).max(40),
        education: text(0, 1500),
        experience: text(0, 2000),
        bio: text(0, 1500),
      })
      .strict(),
    req.body,
  );
  res.json(
    await CandidateProfile.findOneAndUpdate(
      { user: req.user._id },
      { $set: body },
      { returnDocument: "after", upsert: true, runValidators: true },
    ),
  );
});
r.put("/company", ...recruiter, async (req, res) => {
  const body = parse(
    z
      .object({
        name: text(2, 120),
        website: z.union([
          z.literal(""),
          z
            .string()
            .url()
            .max(300)
            .refine((s) => /^https?:\/\//i.test(s)),
        ]),
        location: text(0, 120),
        description: text(0, 3000),
        title: text(0, 100),
      })
      .strict(),
    req.body,
  );
  const { title, ...companyData } = body;
  const company = await Company.findOneAndUpdate(
    { owner: req.user._id },
    { $set: companyData },
    { returnDocument: "after", upsert: true, runValidators: true },
  );
  const profile = await RecruiterProfile.findOneAndUpdate(
    { user: req.user._id },
    { $set: { title, company: company._id } },
    { returnDocument: "after", upsert: true, runValidators: true },
  ).populate("company");
  res.json(profile);
});
r.get("/jobs", async (req, res) => {
  const q = parse(
    z.object({
      search: text(0, 100).optional(),
      type: z
        .enum(["Full-time", "Part-time", "Internship", "Contract"])
        .optional(),
      workplace: z.enum(["Remote", "Hybrid", "On-site"]).optional(),
      location: text(0, 100).optional(),
    }),
    req.query,
  );
  const filter = { status: "open" };
  if (q.search) {
    const re = new RegExp(escapeRegex(q.search), "i");
    filter.$or = [{ title: re }, { description: re }, { skills: re }];
  }
  if (q.type) filter.type = q.type;
  if (q.workplace) filter.workplace = q.workplace;
  if (q.location) filter.location = new RegExp(escapeRegex(q.location), "i");
  res.json(await paginate(Job, filter, req.query, jobPopulate));
});
r.get("/jobs/:id", async (req, res) =>
  res.json(
    await get(Job, { _id: id(req.params.id), status: "open" }).then((j) =>
      j.populate("company", "name location website description"),
    ),
  ),
);
r.get("/recruiter/jobs", ...recruiter, async (req, res) =>
  res.json(
    await paginate(
      Job,
      { recruiter: req.user._id, status: { $ne: "archived" } },
      req.query,
      jobPopulate,
    ),
  ),
);
r.post("/recruiter/jobs", ...verifiedRecruiter, async (req, res) => {
  const company = await get(
    Company,
    { owner: req.user._id },
    "Complete your company profile first.",
  );
  const job = await Job.create({
    ...parse(jobFields, req.body),
    recruiter: req.user._id,
    company: company._id,
  });
  await log(req.user._id, "created job", job._id);
  res.status(201).json(job);
});
r.put("/recruiter/jobs/:id", ...verifiedRecruiter, async (req, res) => {
  const job = await ownedJob(req, req.params.id);
  if (job.status === "archived") fail(409, "Archived job cannot be edited.");
  Object.assign(job, parse(jobFields, req.body));
  await job.save();
  res.json(job);
});
r.delete("/recruiter/jobs/:id", ...verifiedRecruiter, async (req, res) => {
  const job = await ownedJob(req, req.params.id);
  job.status = "archived";
  await job.save();
  await log(req.user._id, "archived job", job._id);
  res.status(204).end();
});
r.get("/saved-jobs", ...candidate, async (req, res) =>
  res.json(
    await paginate(SavedJob, { candidate: req.user._id }, req.query, (q) =>
      q.populate({
        path: "job",
        populate: { path: "company", select: "name" },
      }),
    ),
  ),
);
r.post("/saved-jobs/:id", ...candidate, async (req, res) => {
  const job = await get(Job, { _id: id(req.params.id), status: "open" });
  const item = await SavedJob.findOneAndUpdate(
    { candidate: req.user._id, job: job._id },
    { $setOnInsert: { candidate: req.user._id, job: job._id } },
    { upsert: true, returnDocument: "after" },
  );
  res.status(201).json(item);
});
r.delete("/saved-jobs/:id", ...candidate, async (req, res) => {
  await SavedJob.deleteOne({ candidate: req.user._id, job: id(req.params.id) });
  res.status(204).end();
});
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0, parts: 2 },
});
r.post(
  "/resumes",
  ...candidate,
  aiLimit,
  upload.single("file"),
  async (req, res) => {
    const f = req.file;
    if (!f) fail(400, "Choose a PDF or DOCX file.");
    const pdf =
      f.buffer.subarray(0, 5).toString() === "%PDF-" &&
      /\.pdf$/i.test(f.originalname);
    const docx =
      f.buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 3, 4])) &&
      /\.docx$/i.test(f.originalname);
    if (!pdf && !docx) fail(415, "Only valid PDF and DOCX files are accepted.");
    f.mimetype = pdf
      ? "application/pdf"
      : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    f.originalname = f.originalname
      .replace(/[^\p{L}\p{N}._ -]/gu, "_")
      .slice(-150);
    const parsed = await parseResume(f);
    const item = await Resume.create({
      candidate: req.user._id,
      filename: f.originalname,
      mime: f.mimetype,
      bytes: f.size,
      data: f.buffer,
      parsed,
    });
    await log(req.user._id, "uploaded resume", item._id);
    res
      .status(201)
      .json({
        _id: item._id,
        filename: item.filename,
        bytes: item.bytes,
        parsed: item.parsed,
        createdAt: item.createdAt,
      });
  },
);
r.get("/resumes", ...candidate, async (req, res) =>
  res.json(await paginate(Resume, { candidate: req.user._id }, req.query)),
);
r.delete("/resumes/:id", ...candidate, async (req, res) => {
  const resume = await get(Resume, {
    _id: id(req.params.id),
    candidate: req.user._id,
  });
  if (await Application.exists({ resume: resume._id }))
    fail(409, "This resume is linked to an application and cannot be removed.");
  await resume.deleteOne();
  res.status(204).end();
});
r.get("/resumes/:id/download", auth, async (req, res) => {
  const resume = await Resume.findById(id(req.params.id)).select("+data");
  if (!resume) fail(404, "Resume not found.");
  if (req.user.role === "candidate") {
    if (String(resume.candidate) !== String(req.user._id))
      fail(403, "Not your resume.");
  } else if (req.user.role === "recruiter" && req.user.verified) {
    const jobs = await Job.find({ recruiter: req.user._id }).distinct("_id");
    if (
      !(await Application.exists({
        resume: resume._id,
        job: { $in: jobs },
        status: { $ne: "withdrawn" },
      }))
    )
      fail(403, "Resume is not shared with you.");
  } else fail(403, "Resume access denied.");
  res
    .set("Content-Type", resume.mime)
    .set("Cache-Control", "no-store")
    .attachment(resume.filename)
    .send(resume.data);
});
r.post("/applications", ...candidate, async (req, res) => {
  const body = parse(
    z
      .object({
        jobId: z.string(),
        resumeId: z.string(),
        coverLetter: text(0, 2000).optional(),
      })
      .strict(),
    req.body,
  );
  const job = await get(
    Job,
    { _id: id(body.jobId), status: "open" },
    "Job is no longer open.",
  );
  const resume = await get(Resume, {
    _id: id(body.resumeId),
    candidate: req.user._id,
  });
  const app = await Application.create({
    job: job._id,
    candidate: req.user._id,
    resume: resume._id,
    coverLetter: body.coverLetter,
    history: [{ status: "submitted", at: new Date() }],
  });
  await notify(job.recruiter, "A candidate applied for " + job.title + ".");
  await log(req.user._id, "submitted application", app._id);
  res.status(201).json(app);
});
r.get("/applications", ...candidate, async (req, res) =>
  res.json(
    await paginate(Application, { candidate: req.user._id }, req.query, (q) =>
      q
        .populate({
          path: "job",
          populate: { path: "company", select: "name" },
        })
        .populate("resume", "filename"),
    ),
  ),
);
r.patch("/applications/:id/withdraw", ...candidate, async (req, res) => {
  const app = await get(Application, {
    _id: id(req.params.id),
    candidate: req.user._id,
  });
  if (["selected", "rejected", "withdrawn"].includes(app.status))
    fail(409, "Application is already final.");
  res.json(await setStatus(app, "withdrawn"));
});
r.get(
  "/recruiter/jobs/:id/applications",
  ...verifiedRecruiter,
  async (req, res) => {
    const job = await ownedJob(req, req.params.id);
    const st = z
      .enum([
        "submitted",
        "reviewing",
        "shortlisted",
        "interview",
        "selected",
        "rejected",
      ])
      .optional()
      .parse(req.query.status);
    res.json(
      await paginate(
        Application,
        { job: job._id, status: st || { $ne: "withdrawn" } },
        req.query,
        appPopulate,
      ),
    );
  },
);
r.patch(
  "/recruiter/applications/:id/status",
  ...verifiedRecruiter,
  async (req, res) => {
    const app = await ownedApp(req, req.params.id);
    const status = z
      .enum(["reviewing", "shortlisted", "interview", "selected", "rejected"])
      .parse(req.body.status);
    if (!transitions[app.status]?.includes(status))
      fail(409, "Invalid application status transition.");
    if (
      status === "interview" &&
      !(await Interview.exists({ application: app._id, status: "scheduled" }))
    )
      fail(409, "Schedule an interview first.");
    const updated = await setStatus(app, status);
    await log(req.user._id, "updated application status", app._id);
    res.json(updated);
  },
);
r.post(
  "/recruiter/applications/:id/interviews",
  ...verifiedRecruiter,
  async (req, res) => {
    const app = await ownedApp(req, req.params.id);
    if (!["shortlisted", "interview"].includes(app.status))
      fail(409, "Shortlist the candidate before scheduling.");
    const body = parse(
      z
        .object({
          scheduledAt: z
            .string()
            .datetime({ offset: true })
            .refine((s) => Date.parse(s) > Date.now(), "Choose a future time"),
          mode: z.enum(["Online", "On-site", "Phone"]),
          details: text(3, 500),
        })
        .strict(),
      req.body,
    );
    const interview = await Interview.create({
      ...body,
      application: app._id,
      organizer: req.user._id,
    });
    await notify(
      app.candidate,
      "Interview scheduled for " + new Date(body.scheduledAt).toISOString(),
    );
    res.status(201).json(interview);
  },
);
r.get(
  "/interviews",
  auth,
  roles("candidate", "recruiter"),
  async (req, res) => {
    const filter =
      req.user.role === "candidate"
        ? {
            application: {
              $in: await Application.find({
                candidate: req.user._id,
                status: { $ne: "withdrawn" },
              }).distinct("_id"),
            },
          }
        : { organizer: req.user._id };
    res.json(
      await paginate(Interview, filter, req.query, (q) =>
        q.populate({
          path: "application",
          select: "job candidate status",
          populate: [
            { path: "job", select: "title" },
            { path: "candidate", select: "name" },
          ],
        }),
      ),
    );
  },
);
r.patch("/interviews/:id", ...verifiedRecruiter, async (req, res) => {
  const item = await get(Interview, {
    _id: id(req.params.id),
    organizer: req.user._id,
  });
  if (item.status !== "scheduled") fail(409, "Interview is already final.");
  item.status = z.enum(["cancelled", "completed"]).parse(req.body.status);
  await item.save();
  const app = await Application.findById(item.application);
  if (app) await notify(app.candidate, "An interview was " + item.status + ".");
  res.json(item);
});
r.post("/ai/resume-analysis", ...candidate, aiLimit, async (req, res) => {
  const resume = await get(Resume, {
    _id: id(req.body.resumeId),
    candidate: req.user._id,
  });
  res.json(await ai("/analyze", { parsed: resume.parsed }));
});
r.post("/ai/match", ...candidate, aiLimit, async (req, res) => {
  const resume = await get(Resume, {
    _id: id(req.body.resumeId),
    candidate: req.user._id,
  });
  const job = await get(Job, { _id: id(req.body.jobId), status: "open" });
  res.json(await score(resume.parsed, job));
});
r.post(
  "/ai/questions",
  auth,
  roles("candidate", "recruiter"),
  aiLimit,
  async (req, res) => {
    const job =
      req.user.role === "recruiter"
        ? await ownedJob(req, req.body.jobId)
        : await get(Job, { _id: id(req.body.jobId), status: "open" });
    let candidateSkills = [];
    if (req.user.role === "candidate" && req.body.resumeId) {
      const resume = await get(Resume, {
        _id: id(req.body.resumeId),
        candidate: req.user._id,
      });
      candidateSkills = resume.parsed.skills || [];
    }
    if (req.user.role === "recruiter" && req.body.applicationId) {
      if (!req.user.verified) fail(403, "Verification required.");
      const app = await ownedApp(req, req.body.applicationId);
      if (String(app.job) !== String(job._id) || app.status === "withdrawn")
        fail(403, "Application not available.");
      const resume = await get(Resume, { _id: app.resume });
      candidateSkills = resume.parsed.skills || [];
    }
    res.json(
      await ai("/questions", {
        title: job.title,
        required_skills: job.skills,
        candidate_skills: candidateSkills,
      }),
    );
  },
);
r.get("/ai/recommendations", ...candidate, aiLimit, async (req, res) => {
  const resume = await get(Resume, {
    _id: id(req.query.resumeId),
    candidate: req.user._id,
  });
  const jobs = await Job.find({ status: "open" })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate("company", "name")
    .lean();
  const result = await ai("/batch-match", {
    candidate_skills: resume.parsed.skills || [],
    jobs: jobs.map((j) => ({ id: String(j._id), required_skills: j.skills })),
  });
  const items = result.items
    .map((m) => ({ ...m, job: jobs.find((j) => String(j._id) === m.id) }))
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  res.json({
    items,
    scope: "Up to 100 newest open jobs; scores are advisory.",
  });
});
r.get(
  "/recruiter/jobs/:id/ranking",
  ...verifiedRecruiter,
  aiLimit,
  async (req, res) => {
    const job = await ownedJob(req, req.params.id);
    const p = await paginate(
      Application,
      { job: job._id, status: { $ne: "withdrawn" } },
      req.query,
      appPopulate,
    );
    const result = await ai("/rank", {
      required_skills: job.skills,
      candidates: p.items.map((a) => ({
        id: String(a._id),
        candidate_skills: a.resume?.parsed?.skills || [],
      })),
    });
    const items = result.items
      .map((m) => ({
        ...m,
        application: p.items.find((a) => String(a._id) === m.id),
      }))
      .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    res.json({
      ...p,
      items,
      scope:
        "Ranking applies to this page only. Advisory skill evidence, not a hiring decision.",
    });
  },
);
r.get("/notifications", auth, async (req, res) =>
  res.json(await paginate(Notification, { user: req.user._id }, req.query)),
);
r.patch("/notifications/:id/read", auth, async (req, res) => {
  const item = await get(Notification, {
    _id: id(req.params.id),
    user: req.user._id,
  });
  item.read = true;
  await item.save();
  res.json(item);
});
r.patch("/notifications/read-all", auth, async (req, res) => {
  await Notification.updateMany(
    { user: req.user._id },
    { $set: { read: true } },
  );
  res.json({ message: "All notifications marked read." });
});
r.get("/analytics", auth, async (req, res) => {
  const user = req.user,
    isCandidate = user.role === "candidate",
    isAdmin = user.role === "admin";
  let filter = isCandidate ? { candidate: user._id } : {};
  let jf = {};
  if (user.role === "recruiter") {
    jf = { recruiter: user._id };
    filter = { job: { $in: await Job.find(jf).distinct("_id") } };
  }
  const statuses = await Application.aggregate([
    { $match: filter },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  const totals = {
    applications: statuses.reduce((s, x) => s + x.count, 0),
    jobs: await Job.countDocuments(isCandidate ? { status: "open" } : jf),
  };
  if (isCandidate) {
    totals.saved = await SavedJob.countDocuments({ candidate: user._id });
    totals.resumes = await Resume.countDocuments({ candidate: user._id });
  }
  if (isAdmin) {
    totals.candidates = await User.countDocuments({ role: "candidate" });
    totals.recruiters = await User.countDocuments({ role: "recruiter" });
    totals.pendingRecruiters = await User.countDocuments({
      role: "recruiter",
      verified: false,
    });
  }
  res.json({ totals, statuses });
});
r.get("/admin/users", ...admin, async (req, res) => {
  const filter = { role: { $ne: "admin" } };
  if (req.query.role)
    filter.role = z.enum(["candidate", "recruiter"]).parse(req.query.role);
  if (req.query.search) {
    const re = new RegExp(
      escapeRegex(text(1, 100).parse(req.query.search)),
      "i",
    );
    filter.$or = [{ name: re }, { email: re }];
  }
  const result = await paginate(User, filter, req.query);
  const companies = await Company.find({
    owner: {
      $in: result.items.filter((u) => u.role === "recruiter").map((u) => u._id),
    },
  })
    .select("owner name website location description")
    .lean();
  result.items = result.items.map((u) => ({
    ...u,
    company: companies.find((c) => String(c.owner) === String(u._id)) || null,
  }));
  res.json(result);
});
r.patch("/admin/users/:id", ...admin, async (req, res) => {
  const body = z
    .object({
      blocked: z.boolean().optional(),
      verified: z.boolean().optional(),
    })
    .strict()
    .refine((x) => Object.keys(x).length > 0)
    .parse(req.body);
  const user = await get(User, {
    _id: id(req.params.id),
    role: { $ne: "admin" },
  });
  if (body.verified !== undefined && user.role !== "recruiter")
    fail(400, "Only recruiters require verification.");
  if (body.verified === true && !(await Company.exists({ owner: user._id })))
    fail(409, "Recruiter must complete a company profile before verification.");
  if (body.blocked !== undefined && user.blocked !== body.blocked) {
    user.blocked = body.blocked;
    await User.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } });
  }
  if (body.verified !== undefined) user.verified = body.verified;
  await user.save();
  if (user.role === "recruiter" && (user.blocked || !user.verified))
    await Job.updateMany(
      { recruiter: user._id, status: "open" },
      { $set: { status: "closed" } },
    );
  await log(req.user._id, "updated user", user._id);
  await notify(user._id, "An administrator updated your account status.");
  res.json(publicUser(user));
});
r.get("/admin/jobs", ...admin, async (req, res) =>
  res.json(await paginate(Job, {}, req.query, jobPopulate)),
);
r.patch("/admin/jobs/:id", ...admin, async (req, res) => {
  const job = await get(Job, { _id: id(req.params.id) });
  job.status = z.enum(["closed", "archived"]).parse(req.body.status);
  await job.save();
  await log(req.user._id, "moderated job", job._id);
  res.json(job);
});
r.get("/admin/applications", ...admin, async (req, res) =>
  res.json(
    await paginate(Application, {}, req.query, (q) =>
      q
        .populate("job", "title")
        .populate("candidate", "name email")
        .select("-coverLetter -resume"),
    ),
  ),
);
r.get("/admin/logs", ...admin, async (req, res) =>
  res.json(
    await paginate(ActivityLog, {}, req.query, (q) =>
      q.populate("actor", "name role"),
    ),
  ),
);
export default r;
