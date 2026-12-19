import express from "express";
import mongoose from "mongoose";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import swaggerUi from "swagger-ui-express";
import routes from "./routes.js";
import { errorHandler, originGuard } from "./security.js";
const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const spec = JSON.parse(
  fs.readFileSync(path.join(root, "docs/openapi.json"), "utf8"),
);
export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:"],
          connectSrc: ["'self'"],
          upgradeInsecureRequests:
            process.env.NODE_ENV === "production" ? [] : null,
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
  );
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());
  app.use(originGuard);
  app.get("/health", (req, res) =>
    res
      .status(mongoose.connection.readyState === 1 ? 200 : 503)
      .json({
        status:
          mongoose.connection.readyState === 1 ? "ok" : "database unavailable",
      }),
  );
  app.get("/api/openapi.json", (req, res) => res.json(spec));
  app.use(
    "/api/docs",
    swaggerUi.serve,
    swaggerUi.setup(spec, { swaggerOptions: { persistAuthorization: false } }),
  );
  app.use(
    "/api",
    rateLimit({
      windowMs: 60000,
      limit: 180,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: { message: "Too many requests." },
    }),
    routes,
  );
  app.use("/api", (req, res) =>
    res.status(404).json({ message: "API endpoint not found." }),
  );
  const dist = path.join(root, "frontend/dist");
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get("/{*path}", (req, res) =>
      res.sendFile(path.join(dist, "index.html")),
    );
  } else
    app.get("/", (req, res) =>
      res.json({ service: "HireSense API", docs: "/api/docs" }),
    );
  app.use((req, res) => res.status(404).json({ message: "Not found." }));
  app.use(errorHandler);
  return app;
}
