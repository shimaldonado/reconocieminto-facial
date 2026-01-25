import axios from "axios";

export const http = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000",
  timeout: 20000,
});

// token opcional
http.interceptors.request.use((config) => {
  return config;
});

http.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err?.response?.status;
    const detail =
      err?.response?.data?.detail ??
      err?.message ??
      "Network Error";

    const e: any = new Error(detail);
    e.status = status;
    throw e;
  }
);
