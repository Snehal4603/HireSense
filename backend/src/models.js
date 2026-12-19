import mongoose from "mongoose";
const { Schema, model } = mongoose;
const ref = (name, required = true) => ({
  type: Schema.Types.ObjectId,
  ref: name,
  required,
});
const opts = { timestamps: true };
const User = model(
  "User",
  new Schema(
    {
      name: { type: String, required: true },
      email: { type: String, unique: true, required: true, lowercase: true },
      passwordHash: { type: String, required: true, select: false },
      role: {
        type: String,
        enum: ["candidate", "recruiter", "admin"],
        required: true,
      },
      blocked: { type: Boolean, default: false },
      verified: { type: Boolean, default: false },
      tokenVersion: { type: Number, default: 0, select: false },
    },
    opts,
  ),
);
const CandidateProfile = model(
  "CandidateProfile",
  new Schema(
    {
      user: { ...ref("User"), unique: true },
      headline: { type: String, default: "" },
      location: { type: String, default: "" },
      skills: [String],
      education: { type: String, default: "" },
      experience: { type: String, default: "" },
      bio: { type: String, default: "" },
    },
    opts,
  ),
);
const Company = model(
  "Company",
  new Schema(
    {
      owner: { ...ref("User"), unique: true },
      name: { type: String, required: true },
      website: { type: String, default: "" },
      location: { type: String, default: "" },
      description: { type: String, default: "" },
    },
    opts,
  ),
);
const RecruiterProfile = model(
  "RecruiterProfile",
  new Schema(
    {
      user: { ...ref("User"), unique: true },
      title: { type: String, default: "" },
      company: ref("Company", false),
    },
    opts,
  ),
);
const Job = model(
  "Job",
  new Schema(
    {
      recruiter: ref("User"),
      company: ref("Company"),
      title: { type: String, required: true },
      description: { type: String, required: true },
      skills: { type: [String], required: true },
      location: { type: String, required: true },
      type: {
        type: String,
        enum: ["Full-time", "Part-time", "Internship", "Contract"],
        required: true,
      },
      workplace: {
        type: String,
        enum: ["Remote", "Hybrid", "On-site"],
        required: true,
      },
      salary: { type: String, default: "" },
      status: {
        type: String,
        enum: ["open", "closed", "archived"],
        default: "open",
      },
    },
    opts,
  )
    .index({ status: 1, createdAt: -1 })
    .index({ recruiter: 1, createdAt: -1 }),
);
const Resume = model(
  "Resume",
  new Schema(
    {
      candidate: ref("User"),
      filename: { type: String, required: true },
      mime: { type: String, required: true },
      bytes: Number,
      data: { type: Buffer, required: true, select: false },
      parsed: { type: Schema.Types.Mixed, required: true },
    },
    opts,
  ).index({ candidate: 1, createdAt: -1 }),
);
const Application = model(
  "Application",
  new Schema(
    {
      job: ref("Job"),
      candidate: ref("User"),
      resume: ref("Resume"),
      coverLetter: { type: String, default: "" },
      status: {
        type: String,
        enum: [
          "submitted",
          "reviewing",
          "shortlisted",
          "interview",
          "selected",
          "rejected",
          "withdrawn",
        ],
        default: "submitted",
      },
      history: [{ status: String, at: Date }],
    },
    opts,
  )
    .index({ job: 1, candidate: 1 }, { unique: true })
    .index({ candidate: 1, createdAt: -1 }),
);
const Interview = model(
  "Interview",
  new Schema(
    {
      application: ref("Application"),
      organizer: ref("User"),
      scheduledAt: { type: Date, required: true },
      mode: {
        type: String,
        enum: ["Online", "On-site", "Phone"],
        required: true,
      },
      details: { type: String, required: true },
      status: {
        type: String,
        enum: ["scheduled", "cancelled", "completed"],
        default: "scheduled",
      },
    },
    opts,
  ).index({ application: 1, scheduledAt: 1 }),
);
const Notification = model(
  "Notification",
  new Schema(
    {
      user: ref("User"),
      message: { type: String, required: true },
      read: { type: Boolean, default: false },
    },
    opts,
  ).index({ user: 1, createdAt: -1 }),
);
const SavedJob = model(
  "SavedJob",
  new Schema({ candidate: ref("User"), job: ref("Job") }, opts).index(
    { candidate: 1, job: 1 },
    { unique: true },
  ),
);
const ActivityLog = model(
  "ActivityLog",
  new Schema(
    { actor: ref("User", false), action: String, target: String },
    opts,
  ).index({ createdAt: -1 }),
);
export {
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
};
