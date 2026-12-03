"use client";

import { useState, useRef } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import api from "@/lib/axios";
import Toast from "@/components/Toast";

type Role = "student" | "teacher" | "alumni" | "superadmin";

type SignupPayload = {
  name: string;
  email: string;
  password: string;
  role: Role;
  department?: string;
  graduationYear?: string;
};

type SignupResponse = {
  success: boolean;
  message: string;
  user: {
    _id: string;
    email: string;
    name: string;
    role: Role;
    department?: string;
    graduationYear?: string;
  };
};

export default function SignupPage() {
  const router = useRouter();

  const [form, setForm] = useState<SignupPayload>({
    name: "",
    email: "",
    password: "",
    role: "student",
    department: "",
    graduationYear: "",
  });

  const [loading, setLoading] = useState(false);
  const isSubmittingRef = useRef(false); // guard against double-clicks

  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
  };

  const onChange =
    (key: keyof SignupPayload) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setForm((prev) => ({ ...prev, [key]: e.target.value }));
    };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Prevent double submission
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;

    setToast(null);
    setLoading(true);

    try {
      const normalizedEmail = form.email.trim().toLowerCase();
      
      if (!normalizedEmail.endsWith("@wrc.edu.np")) {
        showToast("error", "Only WRC college email addresses are allowed for signup.");
        return;
      }

      const payload: SignupPayload = {
        name: form.name.trim(),
        email: normalizedEmail,
        password: form.password,
        role: form.role,
        department: form.department?.trim() || undefined,
        graduationYear: form.graduationYear?.trim() || undefined,
      };

      const { data } = await api.post<SignupResponse>("/api/auth/signup", payload, {
        timeout: 30000, // 30s — signup involves DB write + email, give it more time
      });

      showToast("success", data.message || "Signup successful.");

      window.setTimeout(() => {
        router.push("/verify-email");
      }, 1000);
    } catch (err: any) {
      const isTimeout = err.code === "ECONNABORTED" || err.message?.includes("timeout");
      showToast(
        "error",
        isTimeout
          ? "Server is slow right now. Your account may have been created — check your email or try logging in."
          : err?.response?.data?.message || "Signup failed. Please try again.",
      );
    } finally {
      setLoading(false);
      isSubmittingRef.current = false;
    }
  };

  return (
    <div className='h-screen overflow-hidden flex items-center justify-center bg-gradient-to-b from-sky-50 to-white'>
      {toast && (
        <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />
      )}
      {/* Page */}
      <main className='w-full max-w-6xl grid grid-cols-1 gap-10 px-4 lg:grid-cols-2'>
        {/* Left Side */}
        <section className='flex flex-col justify-center'>
          <div className='inline-flex w-fit items-center gap-2 rounded-full bg-sky-100 px-3 py-1 text-sm font-medium text-sky-800'>
            <span className='h-2 w-2 rounded-full bg-sky-500' />
            University Collaboration Platform
          </div>

          <h1 className='mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl'>
            Join <span className='text-sky-700'>UniBridge</span>
          </h1>

          {/* Professional text (no features list) */}
          <p className='mt-3 max-w-xl text-slate-600'>
            A unified space for your campus community—designed to keep communication
            clear, organized, and reliable.
          </p>
        </section>

        {/* Form */}
        <section className='flex items-center justify-center'>
          <div className='w-full max-w-md rounded-2xl border border-sky-100 bg-white p-6 shadow-sm sm:p-8'>
            <h2 className='text-xl font-semibold text-slate-900'>Create your account</h2>
            <p className='mt-1 text-sm text-slate-600'>
              We’ll send an OTP to verify your email.
            </p>

            <form onSubmit={onSubmit} className='mt-6 space-y-4'>
              <Field label='Full Name'>
                <input
                  value={form.name}
                  onChange={onChange("name")}
                  type='text'
                  placeholder='Your name'
                  className='input'
                  required
                />
              </Field>

              <Field label='Email'>
                <input
                  value={form.email}
                  onChange={onChange("email")}
                  type='email'
                  placeholder='you@college.edu'
                  className='input'
                  required
                />
              </Field>

              <Field label='Password'>
                <input
                  value={form.password}
                  onChange={onChange("password")}
                  type='password'
                  placeholder='••••••••'
                  className='input'
                  required
                  minLength={6}
                />
              </Field>

              <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                <Field label='Role'>
                  <select
                    value={form.role}
                    onChange={onChange("role")}
                    className='input'
                    required
                  >
                    <option value='student'>Student</option>
                    <option value='teacher'>Teacher</option>
                    <option value='alumni'>Alumni</option>
                  </select>
                </Field>

                <Field label='Graduation Year (optional)'>
                  <input
                    value={form.graduationYear}
                    onChange={onChange("graduationYear")}
                    type='text'
                    placeholder='2027'
                    className='input'
                  />
                </Field>
              </div>

              <Field label='Department (optional)'>
                <input
                  value={form.department}
                  onChange={onChange("department")}
                  type='text'
                  placeholder='Computer Engineering'
                  className='input'
                />
              </Field>

              <button
                type='submit'
                disabled={loading}
                className='mt-2 w-full rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-70'
              >
                {loading ? "Creating account..." : "Sign up"}
              </button>

              <p className='pt-2 text-center text-sm text-slate-600'>
                Already have an account?{" "}
                <button
                  type='button'
                  onClick={() => router.push("/login")}
                  className='font-semibold text-sky-700 hover:text-sky-800 '
                >
                  Log in
                </button>
              </p>
            </form>
          </div>
        </section>
      </main>

      {/* Input styles */}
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
        .input:focus {
          border-color: rgb(56 189 248);
          box-shadow: 0 0 0 4px rgba(125, 211, 252, 0.35);
        }
      `}</style>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className='block'>
      <span className='mb-1 block text-sm font-medium text-slate-700'>{label}</span>
      {children}
    </label>
  );
}
