"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/axios";
import Toast from "@/components/Toast";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);
    setLoading(true);

    try {
      const { data } = await api.post("/api/auth/forgot-password", {
        email: email.trim().toLowerCase(),
      });

      setSent(true);
      setToast({ type: "success", message: data.message || "Reset link sent to your email" });
    } catch (err: any) {
      setToast({
        type: "error",
        message: err?.response?.data?.message || "Something went wrong. Try again.",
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
        {!sent ? (
          <>
            <button
              onClick={() => router.push("/login")}
              className="mb-4 flex items-center text-sm font-bold text-slate-400 hover:text-slate-600 transition"
            >
              <svg className="w-4 h-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
              Back to login
            </button>

            <h2 className="text-xl font-semibold text-slate-900">Forgot your password?</h2>
            <p className="mt-1 text-sm text-slate-600">
              Enter your email address and we&apos;ll send you a link to reset your password.
            </p>

            <form onSubmit={onSubmit} className="mt-6 space-y-4">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Email</span>
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  type="email"
                  placeholder="you@college.edu"
                  required
                  className="w-full rounded-xl border border-sky-200 bg-white px-3.5 py-3 text-[0.95rem] text-slate-900 outline-none placeholder:text-slate-400 focus:border-sky-400 focus:ring-4 focus:ring-sky-200/35"
                />
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? "Sending..." : "Send reset link"}
              </button>
            </form>
          </>
        ) : (
          <div className="text-center py-4">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-sky-100">
              <svg className="h-7 w-7 text-sky-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-slate-900">Check your email</h2>
            <p className="mt-2 text-sm text-slate-600">
              We&apos;ve sent a password reset link to <span className="font-semibold text-sky-700">{email}</span>. 
              Check your inbox and click the link to reset your password.
            </p>
            <p className="mt-4 text-xs text-slate-400">
              Didn&apos;t receive it? Check your spam folder or try again.
            </p>
            <div className="mt-6 flex gap-3 justify-center">
              <button
                onClick={() => { setSent(false); setToast(null); }}
                className="rounded-xl border border-sky-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-sky-50"
              >
                Try again
              </button>
              <button
                onClick={() => router.push("/login")}
                className="rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700"
              >
                Back to login
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
