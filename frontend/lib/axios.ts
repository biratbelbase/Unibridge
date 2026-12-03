import axios from "axios";

const api = axios.create({
  baseURL: "", // Requests will now hit /api on the Vercel domain, which proxies to Render
  withCredentials: true, // IMPORTANT for cookies/JWT
  timeout: 15000, // 15 second timeout — prevents infinite loading if backend hangs
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Token missing, expired, or invalid
      if (typeof window !== "undefined") {
        const pathname = window.location.pathname;
        // Prevent infinite loops if already on auth pages
        const isAuthPage =
          pathname.startsWith("/login") ||
          pathname.startsWith("/signup") ||
          pathname.startsWith("/verify-email") ||
          pathname.startsWith("/forgot-password") ||
          pathname.startsWith("/reset-password");

        if (!isAuthPage) {
          const currentPath = encodeURIComponent(pathname);
          window.location.href = `/login?redirect=${currentPath}`;
        }
      }
    } else if (error.response?.status === 403) {
      const message = String(error.response?.data?.message || "");

      if (typeof window !== "undefined") {
        const isSuspended = message.toLowerCase().includes("suspended");

        if (isSuspended) {
          try {
            await fetch(`/api/auth/logout`, {
              method: "POST",
              credentials: "include",
            });
          } catch (_) {
            // no-op
          }

          window.alert(message || "Your account has been suspended.");
          window.location.href = "/login";
        }
        // Do NOT redirect for other 403s (chat access denied, follow blocked, etc.)
      }
    }
    return Promise.reject(error);
  },
);

export default api;
