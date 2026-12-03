"use client";

import { useState } from "react";
import { useRouter, useParams } from "next/navigation";
import api from "@/lib/axios";
import Toast from "@/components/Toast";

export default function ResetPasswordPage() {
  const router = useRouter();
  const { token } = useParams() as { token: string };

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);

    if (password.length < 6) {
      setToast({ type: "error", message: "Password must be at least 6 characters" });
      return;
    }

    if (password !== confirmPassword) {
      setToast({ type: "error", message: "Passwords do not match" });
      return;
    }

    setLoading(true);

    try {
      const { data } = await api.post(`/api/auth/reset-password/${token}`, {
        password,
      });

      setSuccess(true);
      setToast({ type: "success", message: data.message || "Password reset successful" });
    } catch (err: any) {
      setToast({
        type: "error",
        message: err?.response?.data?.message || "Something went wrong. The link may have expired.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-72px)] bg-gradient-to-b from-sky-50 via-white to-white flex items-center justify-center px-4">
      {toast && (
        <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />
      )}

      <div className="w-full max-w-md rounded-2xl border border-sky-100 bg-white p-6 shadow-sm sm:p-8">
        {!success ? (
          <>
            <h2 className="text-xl font-semibold text-slate-900">Reset your password</h2>
            <p className="mt-1 text-sm text-slate-600">
              Enter your new password below.
            </p>

            <form onSubmit={onSubmit} className="mt-6 space-y-4">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">New Password</span>
                <input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  type="password"
                  placeholder="••••••••"
                  required
                  minLength={6}
                  className="w-full rounded-xl border border-sky-200 bg-white px-3.5 py-3 text-[0.95rem] text-slate-900 outline-none placeholder:text-slate-400 focus:border-sky-400 focus:ring-4 focus:ring-sky-200/35"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Confirm Password</span>
                <input
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  type="password"
                  placeholder="••••••••"
                  required
                  minLength={6}
                  className="w-full rounded-xl border border-sky-200 bg-white px-3.5 py-3 text-[0.95rem] text-slate-900 outline-none placeholder:text-slate-400 focus:border-sky-400 focus:ring-4 focus:ring-sky-200/35"
                />
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? "Resetting..." : "Reset password"}
              </button>
            </form>
          </>
        ) : (
          <div className="text-center py-4">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-100">
              <svg className="h-7 w-7 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-slate-900">Password reset successful!</h2>
            <p className="mt-2 text-sm text-slate-600">
              Your password has been updated. You can now log in with your new password.
            </p>
            <button
              onClick={() => router.push("/login")}
              className="mt-6 rounded-xl bg-sky-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700"
            >
              Go to login
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
