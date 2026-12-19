import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { createApp } from "../src/app.js";
import {
  escapeRegex,
  page,
  roles,
  tokenFor,
  password,
  id,
} from "../src/security.js";
import { User, Application, SavedJob } from "../src/models.js";
process.env.JWT_SECRET = "test-secret-not-for-deployment-" + "x".repeat(32);
const app = createApp();
test("signed JWT contains identity/version, not password or personal claims", () => {
  const token = tokenFor({
    _id: "123456789012345678901234",
    tokenVersion: 3,
    passwordHash: "secret",
  });
  const claims = jwt.verify(token, process.env.JWT_SECRET, {
    audience: "hiresense",
    issuer: "hiresense",
    algorithms: ["HS256"],
  });
  assert.equal(claims.sub, "123456789012345678901234");
  assert.equal(claims.ver, 3);
  assert.equal(claims.passwordHash, undefined);
});
test("bcrypt hashes and checks passwords", async () => {
  const hash = await bcrypt.hash("test-password-12", 4);
  assert.notEqual(hash, "test-password-12");
  assert.ok(await bcrypt.compare("test-password-12", hash));
  assert.equal(await bcrypt.compare("wrong", hash), false);
});
test("IDs, pagination, password byte length and search escaping", () => {
  assert.throws(() => id("invalid"));
  assert.throws(() => page({ limit: 1000 }));
  assert.throws(() => password.parse("🌍".repeat(20)));
  assert.equal(page({ page: "3", limit: "10" }).skip, 20);
  assert.ok(new RegExp(escapeRegex("a.*[b]")).test("a.*[b]"));
  assert.ok(!new RegExp(escapeRegex("a.*[b]")).test("axxb"));
});
test("RBAC denies wrong role", () =>
  assert.throws(
    () => roles("admin")({ user: { role: "candidate" } }, {}, () => {}),
    { status: 403 },
  ));
test("missing authentication on protected APIs is 401", async () => {
  for (const endpoint of [
    "/api/auth/me",
    "/api/admin/users",
    "/api/recruiter/jobs",
    "/api/resumes",
    "/api/applications",
    "/api/analytics",
  ])
    await request(app).get(endpoint).expect(401);
});
test("invalid JWT returns 401 before accessing DB", () =>
  request(app)
    .get("/api/auth/me")
    .set("Authorization", "Bearer tampered")
    .expect(401));
test("public registration cannot set admin or injection fields", async () => {
  await request(app)
    .post("/api/auth/register")
    .send({
      name: "Test User",
      email: "tester@example.invalid",
      password: "test-password-12",
      role: "admin",
    })
    .expect(400);
  await request(app)
    .post("/api/auth/register")
    .send({
      name: "Test User",
      email: "tester@example.invalid",
      password: "test-password-12",
      role: "candidate",
      verified: true,
    })
    .expect(400);
});
test("foreign-origin mutation denied", () =>
  request(app)
    .post("/api/auth/logout")
    .set("Origin", "https://invalid.example")
    .expect(403));
test("invalid JSON and invalid search rejected", async () => {
  await request(app)
    .post("/api/auth/register")
    .type("json")
    .send("{")
    .expect(400);
  await request(app).get("/api/jobs?page=0").expect(400);
  await request(app).get("/api/jobs?type=invalid").expect(400);
});
test("unknown API route 404, OpenAPI JSON, health and logout", async () => {
  await request(app).get("/api/nope").expect(404);
  const spec = await request(app).get("/api/openapi.json").expect(200);
  assert.ok(spec.body.paths["/auth/register"]);
  await request(app).get("/health").expect(503);
  const logout = await request(app).post("/api/auth/logout").expect(200);
  assert.match(logout.headers["set-cookie"][0], /hs_session=/);
});
test("private fields and duplicate indexes defined", () => {
  assert.equal(User.schema.path("passwordHash").options.select, false);
  assert.ok(
    Application.schema
      .indexes()
      .some(
        ([keys, opt]) => keys.job === 1 && keys.candidate === 1 && opt.unique,
      ),
  );
  assert.ok(
    SavedJob.schema
      .indexes()
      .some(
        ([keys, opt]) => keys.job === 1 && keys.candidate === 1 && opt.unique,
      ),
  );
});
