"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import api from "@/lib/axios";
import Toast from "@/components/Toast";
import { useAuth } from "@/context/AuthContext";

type Role = "student" | "teacher" | "alumni" | "superadmin";

type LoginPayload = {
  email: string;
  password: string;
};

type LoginResponse = {
  success: boolean;
  message: string;
  user: {
    _id: string;
    email: string;
    name: string;
    role: Role;
    department?: string;
    graduationYear?: string;
    isVerified?: boolean;
  };
};

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser } = useAuth();

  // read ?redirect=/some/protected/path or ?next=
  const nextPath = searchParams.get("redirect") || searchParams.get("next") || "/";

  const [form, setForm] = useState<LoginPayload>({
    email: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);

  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
  };

  const onChange =
    (key: keyof LoginPayload) => (e: React.ChangeEvent<HTMLInputElement>) => {
      setForm((prev) => ({ ...prev, [key]: e.target.value }));
    };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);
    setLoading(true);

    try {
      const payload: LoginPayload = {
        email: form.email.trim(),
        password: form.password,
      };

      const { data } = await api.post<LoginResponse>("/api/auth/login", payload);

      setUser(data.user);
      showToast("success", data.message || "Logged in successfully");

      // small safety: allow only internal redirects
      const safeNext = nextPath.startsWith("/") ? nextPath : "/";

      window.setTimeout(() => {
        router.push(safeNext);
      }, 700);
    } catch (err: any) {
      showToast("error", err?.response?.data?.message || "Login failed. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className='h-[calc(100vh-72px)] overflow-hidden bg-gradient-to-b from-sky-50 via-white to-white'>
      {toast && (
        <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />
      )}

      <main className='mx-auto grid h-full max-w-6xl grid-cols-1 items-center gap-10 px-4 lg:grid-cols-2'>
        {/* Left Side */}
        <section className='flex flex-col justify-center'>
          <div className='inline-flex w-fit items-center gap-2 rounded-full bg-sky-100 px-3 py-1 text-sm font-medium text-sky-800'>
            <span className='h-2 w-2 rounded-full bg-sky-500' />
            University Collaboration Platform
          </div>

          <h1 className='mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl'>
            Welcome back to <span className='text-red-700'>UniBridge</span>
          </h1>

          <p className='mt-3 max-w-xl text-slate-600'>
            Sign in to continue connecting with your campus community, posts, blogs, and
            collaboration spaces.
          </p>
        </section>

        {/* Login Form */}
        <section className='flex items-center justify-center'>
          <div className='w-full max-w-md rounded-2xl border border-sky-100 bg-white p-6 shadow-sm sm:p-8'>
            <h2 className='text-xl font-semibold text-slate-900'>Welcome back</h2>

            <p className='mt-1 text-sm text-slate-600'>
              Sign in to continue to Unibridge.
            </p>

            <form onSubmit={onSubmit} className='mt-6 space-y-4'>
              <label className='block'>
                <span className='mb-1 block text-sm font-medium text-slate-700'>
                  Email
                </span>
                <input
                  value={form.email}
                  onChange={onChange("email")}
                  type='email'
                  placeholder='you@college.edu'
                  className='input'
                  required
                />
              </label>

              <label className='block'>
                <span className='mb-1 block text-sm font-medium text-slate-700'>
                  Password
                </span>
                <input
                  value={form.password}
                  onChange={onChange("password")}
                  type='password'
                  placeholder='••••••••'
                  className='input'
                  required
                />
              </label>

              <div className='flex justify-end'>
                <button
                  type='button'
                  onClick={() => router.push("/forgot-password")}
                  className='text-sm font-medium text-sky-600 hover:text-sky-800 transition'
                >
                  Forgot password?
                </button>
              </div>

              <button
                type='submit'
                disabled={loading}
                className='mt-2 w-full rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-70'
              >
                {loading ? "Signing in..." : "Log in"}
              </button>

              <p className='pt-2 text-center text-sm text-slate-600'>
                Don’t have an account?{" "}
                <button
                  type='button'
                  onClick={() =>
                    router.push(`/signup?next=${encodeURIComponent(nextPath)}`)
                  }
                  className='cursor-pointer font-semibold text-sky-700 hover:text-sky-800'
                >
                  Sign up
                </button>
              </p>
            </form>
          </div>
        </section>
      </main>

      <style jsx global>{`
        .input {
          width: 100%;
          border-radius: 0.75rem;
          border: 1px solid rgb(186 230 253);
          background: white;
          padding: 0.75rem 0.875rem;
          font-size: 0.95rem;
          color: rgb(15 23 42);
          outline: none;
        }

        .input::placeholder {
          color: rgb(148 163 184);
        }

        .input:focus {
          border-color: rgb(56 189 248);
          box-shadow: 0 0 0 4px rgba(125, 211, 252, 0.35);
        }
      `}</style>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className='h-screen w-full flex items-center justify-center bg-sky-50/50'>
          Loading...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
