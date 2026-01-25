// interview-filter-ui/services/admin-auth.service.ts
const TOKEN_KEY = "admin_token";

const USE_MOCK = (process.env.NEXT_PUBLIC_ADMIN_AUTH_MOCK ?? "true") === "true";

// ✅ credenciales por ENV (no quemadas)
const ADMIN_EMAIL = (process.env.NEXT_PUBLIC_ADMIN_EMAIL ?? "").trim();
const ADMIN_PASS = (process.env.NEXT_PUBLIC_ADMIN_PASSWORD ?? "").trim();

export const adminAuthService = {
  isLoggedIn() {
    if (typeof window === "undefined") return false;
    return Boolean(localStorage.getItem(TOKEN_KEY));
  },

  async login(payload: { email: string; password: string }) {
    if (USE_MOCK) {
      if (!ADMIN_EMAIL || !ADMIN_PASS) {
        throw new Error("Faltan credenciales admin en .env.local (NEXT_PUBLIC_ADMIN_EMAIL/PASSWORD).");
      }

      if (payload.email === ADMIN_EMAIL && payload.password === ADMIN_PASS) {
        localStorage.setItem(TOKEN_KEY, "mock-admin-token");
        return { ok: true };
      }
      throw new Error("Credenciales inválidas");
    }

    // TODO: si luego implementas auth real en FastAPI
    return { ok: true };
  },

  logout() {
    if (typeof window === "undefined") return;
    localStorage.removeItem(TOKEN_KEY);
  },
};
