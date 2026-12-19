import jwt from "jsonwebtoken";
import { User } from "./models.js";
import { z } from "zod";
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export const fail = (status, msg) => {
  throw new ApiError(status, msg);
};
export const oid = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID");
export const id = (v) => oid.parse(v);
export const text = (min = 1, max = 500) => z.string().trim().min(min).max(max);
export const skills = z
  .array(text(1, 80))
  .min(1)
  .max(40)
  .transform((s) => [...new Set(s)]);
export const parse = (s, v) => s.parse(v);
export const email = z.string().trim().email().max(254).toLowerCase();
export const password = z
  .string()
  .min(12)
  .max(72)
  .refine(
    (v) => Buffer.byteLength(v, "utf8") <= 72,
    "Password maximum is 72 UTF-8 bytes",
  );
export const page = (q) => {
  const { page, limit, sort } = z
    .object({
      page: z.coerce.number().int().min(1).max(10000).default(1),
      limit: z.coerce.number().int().min(1).max(50).default(12),
      sort: z.enum(["newest", "oldest"]).default("newest"),
    })
    .parse(q);
  return {
    page,
    limit,
    skip: (page - 1) * limit,
    sort: sort === "oldest" ? 1 : -1,
  };
};
export async function paginate(model, filter, q, decorate = (x) => x) {
  const p = page(q);
  const [items, total] = await Promise.all([
    decorate(
      model
        .find(filter)
        .sort({ createdAt: p.sort, _id: p.sort })
        .skip(p.skip)
        .limit(p.limit),
    ).lean(),
    model.countDocuments(filter),
  ]);
  return {
    items,
    total,
    page: p.page,
    limit: p.limit,
    pages: Math.max(1, Math.ceil(total / p.limit)),
  };
}
export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const publicUser = (u) => ({
  _id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  verified: u.verified,
  blocked: u.blocked,
});
export function tokenFor(u) {
  return jwt.sign(
    { sub: String(u._id), ver: u.tokenVersion || 0 },
    process.env.JWT_SECRET,
    {
      issuer: "hiresense",
      audience: "hiresense",
      expiresIn: "8h",
      algorithm: "HS256",
    },
  );
}
export const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/",
});
export function loginCookie(res, u) {
  res.cookie("hs_session", tokenFor(u), {
    ...cookieOptions(),
    maxAge: 8 * 3600000,
  });
}
export async function auth(req, res, next) {
  const token =
    req.cookies.hs_session ||
    (req.get("authorization")?.startsWith("Bearer ")
      ? req.get("authorization").slice(7)
      : null);
  if (!token) fail(401, "Please sign in.");
  let claims;
  try {
    claims = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: "hiresense",
      audience: "hiresense",
      algorithms: ["HS256"],
    });
  } catch {
    fail(401, "Session expired or invalid.");
  }
  const user = await User.findById(claims.sub).select("+tokenVersion");
  if (!user || user.tokenVersion !== claims.ver)
    fail(401, "Session no longer valid.");
  if (user.blocked) fail(403, "This account is blocked.");
  req.user = user;
  next();
}
export const roles =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user.role))
      fail(403, "You do not have permission.");
    next();
  };
export const verified = (req, res, next) => {
  if (!req.user.verified) fail(403, "Recruiter verification is required.");
  next();
};
export function originGuard(req, res, next) {
  const origin = req.get("origin");
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && origin) {
    let valid = false;
    try {
      valid =
        new URL(origin).host === req.get("host") ||
        origin === process.env.APP_ORIGIN;
    } catch {}
    if (!valid) fail(403, "Cross-origin request denied.");
  }
  next();
}
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof z.ZodError)
    return res
      .status(400)
      .json({
        message: "Validation failed",
        details: err.issues.map((i) => ({
          field: i.path.join("."),
          message: i.message,
        })),
      });
  if (err.code === 11000)
    return res.status(409).json({ message: "This record already exists." });
  if (err.name === "MulterError")
    return res
      .status(err.code === "LIMIT_FILE_SIZE" ? 413 : 400)
      .json({
        message:
          err.code === "LIMIT_FILE_SIZE"
            ? "Resume exceeds 5 MB."
            : "Invalid upload.",
      });
  if (err.name === "CastError" || err.name === "ValidationError")
    return res.status(400).json({ message: "Invalid data." });
  const status = err.status || 500;
  if (status >= 500)
    console.error(
      "Request failed:",
      err.name,
      err.code || "",
      req.method,
      req.path,
    );
  return res
    .status(status)
    .json({
      message: status === 500 ? "Unexpected server error." : err.message,
    });
}
