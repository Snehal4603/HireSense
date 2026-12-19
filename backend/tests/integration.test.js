import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { createApp } from "../src/app.js";
import { User } from "../src/models.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
test(
  "Real DB + Python service: full candidate, recruiter, admin workflow",
  {
    skip: !process.env.TEST_MONGO_URI || !process.env.TEST_AI_URL,
    timeout: 120000,
  },
  async () => {
    // Always a fresh uniquely named test DB; never drops the configured app DB.
    const dbName =
      "hiresense_test_" +
      Date.now() +
      "_" +
      Math.random().toString(36).slice(2, 8);
    process.env.NODE_ENV = "test";
    process.env.JWT_SECRET = "integration-test-only-" + "a".repeat(32);
    process.env.AI_URL = process.env.TEST_AI_URL;
    process.env.AI_SERVICE_KEY = process.env.TEST_AI_KEY;
    assert.ok(process.env.AI_SERVICE_KEY?.length >= 32, "Set TEST_AI_KEY");
    await mongoose.connect(process.env.TEST_MONGO_URI, {
      dbName,
      serverSelectionTimeoutMS: 10000,
    });
    try {
      await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
      const app = createApp();
      const candidate = request.agent(app),
        other = request.agent(app),
        recruiter = request.agent(app),
        admin = request.agent(app);
      const pw = "integration-password-2026";
      const register = (agent, name, email, role) =>
        agent
          .post("/api/auth/register")
          .send({ name, email, password: pw, role })
          .expect(201);
      const candidateUser = (
        await register(
          candidate,
          "Candidate Test",
          "candidate@example.invalid",
          "candidate",
        )
      ).body;
      await register(other, "Other Test", "other@example.invalid", "candidate");
      const rec = (
        await register(
          recruiter,
          "Recruiter Test",
          "rec@example.invalid",
          "recruiter",
        )
      ).body;
      await User.create({
        name: "Administrator Test",
        email: "admin@example.invalid",
        passwordHash: await bcrypt.hash(pw, 4),
        role: "admin",
        verified: true,
      });
      await admin
        .post("/api/auth/login")
        .send({ email: "admin@example.invalid", password: pw })
        .expect(200);
      await request(app)
        .post("/api/auth/login")
        .send({ email: "admin@example.invalid", password: "wrong" })
        .expect(401);
      await candidate.get("/api/admin/users").expect(403);
      await candidate
        .put("/api/profile")
        .send({
          headline: "Developer",
          location: "Pune",
          skills: ["React"],
          education: "B.Tech",
          experience: "",
          bio: "",
        })
        .expect(200);
      await recruiter
        .put("/api/company")
        .send({
          name: "Test Company",
          website: "",
          location: "Pune",
          description: "Integration test company",
          title: "Recruiter",
        })
        .expect(200);
      const fields = {
        title: "React Intern",
        description:
          "Develop practical React applications and REST APIs with a team.",
        skills: ["React", "Python"],
        location: "Pune",
        type: "Internship",
        workplace: "Remote",
        salary: "",
        status: "open",
      };
      await recruiter.post("/api/recruiter/jobs").send(fields).expect(403);
      await admin
        .patch("/api/admin/users/" + rec._id)
        .send({ verified: true })
        .expect(200);
      const job = (
        await recruiter.post("/api/recruiter/jobs").send(fields).expect(201)
      ).body;
      await recruiter
        .put("/api/recruiter/jobs/" + job._id)
        .send({ ...fields, title: "React Developer Intern" })
        .expect(200);
      const browse = (
        await request(app)
          .get("/api/jobs?search=React&type=Internship&limit=1")
          .expect(200)
      ).body;
      assert.equal(browse.total, 1);
      await candidate.post("/api/saved-jobs/" + job._id).expect(201);
      assert.equal(
        (await candidate.get("/api/saved-jobs").expect(200)).body.total,
        1,
      );
      await candidate.delete("/api/saved-jobs/" + job._id).expect(204);
      await candidate
        .post("/api/resumes")
        .attach("file", Buffer.from("bad"), "bad.pdf")
        .expect(415);
      const fixture = fs.readFileSync(
        path.join(root, "backend/tests/fixtures/resume.pdf"),
      );
      const resume = (
        await candidate
          .post("/api/resumes")
          .attach("file", fixture, "resume.pdf")
          .expect(201)
      ).body;
      assert.ok(resume.parsed.skills.includes("React"));
      await other.get("/api/resumes/" + resume._id + "/download").expect(403);
      await recruiter
        .get("/api/resumes/" + resume._id + "/download")
        .expect(403);
      const appRow = (
        await candidate
          .post("/api/applications")
          .send({ jobId: job._id, resumeId: resume._id })
          .expect(201)
      ).body;
      await candidate
        .post("/api/applications")
        .send({ jobId: job._id, resumeId: resume._id })
        .expect(409);
      await candidate.delete("/api/resumes/" + resume._id).expect(409);
      await recruiter
        .get("/api/resumes/" + resume._id + "/download")
        .expect(200);
      assert.equal(
        (
          await candidate
            .post("/api/ai/match")
            .send({ jobId: job._id, resumeId: resume._id })
            .expect(200)
        ).body.score,
        50,
      );
      await candidate
        .post("/api/ai/resume-analysis")
        .send({ resumeId: resume._id })
        .expect(200);
      await candidate
        .post("/api/ai/questions")
        .send({ resumeId: resume._id, jobId: job._id })
        .expect(200);
      await candidate
        .get("/api/ai/recommendations?resumeId=" + resume._id)
        .expect(200);
      const ranked = (
        await recruiter
          .get("/api/recruiter/jobs/" + job._id + "/ranking")
          .expect(200)
      ).body;
      assert.equal(ranked.items[0].score, 50);
      await recruiter
        .patch("/api/recruiter/applications/" + appRow._id + "/status")
        .send({ status: "selected" })
        .expect(409);
      await recruiter
        .patch("/api/recruiter/applications/" + appRow._id + "/status")
        .send({ status: "shortlisted" })
        .expect(200);
      const interview = (
        await recruiter
          .post("/api/recruiter/applications/" + appRow._id + "/interviews")
          .send({
            scheduledAt: new Date(Date.now() + 86400000).toISOString(),
            mode: "Online",
            details: "Test meeting",
          })
          .expect(201)
      ).body;
      await recruiter
        .patch("/api/recruiter/applications/" + appRow._id + "/status")
        .send({ status: "interview" })
        .expect(200);
      await recruiter
        .patch("/api/interviews/" + interview._id)
        .send({ status: "completed" })
        .expect(200);
      await recruiter
        .patch("/api/recruiter/applications/" + appRow._id + "/status")
        .send({ status: "selected" })
        .expect(200);
      assert.equal(
        (await candidate.get("/api/applications").expect(200)).body.items[0]
          .status,
        "selected",
      );
      assert.ok(
        (await candidate.get("/api/notifications").expect(200)).body.total > 0,
      );
      await candidate.patch("/api/notifications/read-all").expect(200);
      await admin.get("/api/admin/logs").expect(200);
      await admin.get("/api/admin/applications").expect(200);
      await admin.get("/api/analytics").expect(200);
      await admin
        .patch("/api/admin/users/" + candidateUser._id)
        .send({ blocked: true })
        .expect(200);
      await candidate.get("/api/auth/me").expect(401);
      await admin
        .patch("/api/admin/users/" + candidateUser._id)
        .send({ blocked: false })
        .expect(200);
      await candidate
        .post("/api/auth/login")
        .send({ email: "candidate@example.invalid", password: pw })
        .expect(200);
      await recruiter.delete("/api/recruiter/jobs/" + job._id).expect(204);
      assert.equal(
        (await request(app).get("/api/jobs").expect(200)).body.total,
        0,
      );
    } finally {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  },
);
