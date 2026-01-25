import { http } from "./http";

const USE_MOCK = true; // 🔥 cuando tengas FastAPI ponlo en false

export type RegisterPayload = {
  email: string;
  firstName: string;
  lastName: string;
};

export type VerifyPayload = {
  code: string;
};

export type LoginPayload = {
  email: string;
  code: string;
};

export const authService = {
  async register(payload: RegisterPayload) {
    if (USE_MOCK) {
      console.log("[MOCK] register", payload);
      return { ok: true };
    }
    // FastAPI (ejemplo)
    const res = await http.post("/auth/register", payload);
    return res.data;
  },

  async verify(payload: VerifyPayload) {
    if (USE_MOCK) {
      console.log("[MOCK] verify", payload);
      return { ok: true };
    }
    const res = await http.post("/auth/verify", payload);
    return res.data;
  },

  async sendLoginOtp(email: string) {
    if (USE_MOCK) {
      console.log("[MOCK] sendLoginOtp", email);
      return { ok: true };
    }
    const res = await http.post("/auth/login/send-otp", { email });
    return res.data;
  },

  async resendRegisterOtp() {
    if (USE_MOCK) {
      console.log("[MOCK] resendRegisterOtp");
      return { ok: true };
    }
    const res = await http.post("/auth/resend-otp");
    return res.data;
  },

  async login(payload: LoginPayload) {
    if (USE_MOCK) {
      console.log("[MOCK] login", payload);
      // Aquí podrías guardar token si luego lo agregan
      // localStorage.setItem("token", "mock-token");
      return { ok: true };
    }
    const res = await http.post("/auth/login", payload);
    return res.data;
  },
};
