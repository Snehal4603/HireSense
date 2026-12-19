import axios from "axios";
import { ApiError } from "./security.js";
export async function ai(path, payload, form = false) {
  try {
    const response = await axios.post(
      new URL(path, process.env.AI_URL).href,
      payload,
      {
        headers: {
          "X-Service-Key": process.env.AI_SERVICE_KEY,
          ...(form ? {} : { "Content-Type": "application/json" }),
        },
        timeout: 120000,
        maxBodyLength: 6 * 1024 * 1024,
        maxContentLength: 2 * 1024 * 1024,
      },
    );
    return response.data;
  } catch (e) {
    if (
      e.response?.status === 422 ||
      e.response?.status === 400 ||
      e.response?.status === 413
    )
      throw new ApiError(
        422,
        typeof e.response.data?.detail === "string"
          ? e.response.data.detail
          : "AI service could not process this input.",
      );
    throw new ApiError(503, "AI service unavailable. Try again shortly.");
  }
}
export async function parseResume(file) {
  const form = new FormData();
  form.append(
    "file",
    new Blob([file.buffer], { type: file.mimetype }),
    file.originalname,
  );
  return ai("/parse", form, true);
}
export const score = (parsed, job) =>
  ai("/match", {
    candidate_skills: parsed.skills || [],
    required_skills: job.skills,
  });
