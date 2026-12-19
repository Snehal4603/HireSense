import axios from "axios";
export const api = axios.create({
  baseURL: "/api",
  timeout: 130000,
  withCredentials: true,
});
export const message = (e) => {
  const data = e.response?.data;
  if (data?.details?.length)
    return data.details
      .map((x) => [x.field, x.message].filter(Boolean).join(": "))
      .join("; ");
  return data?.message || e.message || "Request failed. Please retry.";
};
