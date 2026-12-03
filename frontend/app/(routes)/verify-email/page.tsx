"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/axios";
import Toast from "@/components/Toast";

type VerifyResponse = {
  success: boolean;
  message: string;
  user?: {
    _id: string;
    email: string;
    name: string;
    role: "student" | "teacher" | "alumni" | "superadmin";
    isVerified?: boolean;
  };
};

const OTP_LEN = 6;

export default function VerifyEmailPage() {
  const router = useRouter();

  const [digits, setDigits] = useState<string[]>(Array(OTP_LEN).fill(""));
  const [loading, setLoading] = useState(false);

  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);

  const code = useMemo(() => digits.join(""), [digits]);
  const isComplete = useMemo(() => /^\d{6}$/.test(code), [code]);

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
  };

  useEffect(() => {
    // focus first box on mount
    inputsRef.current[0]?.focus();
  }, []);

  const setDigitAt = (index: number, value: string) => {
    setDigits((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  const handleChange = (index: number, raw: string) => {
    // Only allow digits
    const val = raw.replace(/\D/g, "");

    if (!val) {
      setDigitAt(index, "");
      return;
    }

    // If user types/pastes multiple digits into one box, spread them across
    const chars = val.split("").slice(0, OTP_LEN - index);
    setDigits((prev) => {
      const next = [...prev];
      for (let i = 0; i < chars.length; i++) {
        next[index + i] = chars[i];
      }
      return next;
    });

    const nextIndex = Math.min(index + chars.length, OTP_LEN - 1);
    inputsRef.current[nextIndex]?.focus();
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      if (digits[index]) {
        // clear current if exists
        setDigitAt(index, "");
      } else if (index > 0) {
        // move back and clear previous
        inputsRef.current[index - 1]?.focus();
        setDigitAt(index - 1, "");
      }
    }

    if (e.key === "ArrowLeft" && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }

    if (e.key === "ArrowRight" && index < OTP_LEN - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, OTP_LEN);
    if (!text) return;

    const chars = text.split("");
    setDigits((prev) => {
      const next = [...prev];
      for (let i = 0; i < OTP_LEN; i++) next[i] = chars[i] || "";
      return next;
    });

    const lastFilled = Math.min(text.length, OTP_LEN) - 1;
    inputsRef.current[Math.max(lastFilled, 0)]?.focus();
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);

    if (!isComplete) {
      showToast("error", "Please enter the 6-digit code.");
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post<VerifyResponse>("/api/auth/verify-email", {
        code,
      });

      showToast("success", data.message || "Email verified successfully");

      window.setTimeout(() => {
        router.push("/login");
      }, 900);
    } catch (err: any) {
      showToast(
        "error",
        err?.response?.data?.message || "Invalid or expired verification code",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className='min-h-screen bg-gradient-to-b from-sky-50 via-white to-white'>
      {toast && (
        <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />
      )}

   

      <main className='mx-auto flex max-w-6xl items-center justify-center px-4 py-14'>
        <div className='w-full max-w-md'>
          {/* Card */}
          <div className='rounded-3xl border border-sky-100 bg-white p-6 shadow-sm sm:p-8'>
            <div className='flex items-center gap-3'>
              <div className='flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-100 text-sky-700 ring-1 ring-sky-200'>
                {/* simple dot icon */}
                <span className='text-lg font-bold'>✓</span>
              </div>
              <div>
                <h1 className='text-xl font-semibold text-slate-900'>
                  Verify your email
                </h1>
                <p className='mt-0.5 text-sm text-slate-600'>
                  Enter the 6-digit code sent to your email.
                </p>
              </div>
            </div>

            <form onSubmit={onSubmit} className='mt-7 space-y-5'>
              {/* OTP boxes */}
              <div className='flex items-center justify-between gap-2'>
                {digits.map((d, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      inputsRef.current[idx] = el;
                    }}
                    value={d}
                    onChange={(e) => handleChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    onPaste={handlePaste}
                    inputMode='numeric'
                    pattern='[0-9]*'
                    maxLength={1}
                    aria-label={`Digit ${idx + 1}`}
                    className={[
                      "h-12 w-12 rounded-2xl border text-center text-lg font-semibold",
                      "outline-none transition",
                      "border-sky-200 bg-white text-slate-900",
                      "focus:border-sky-400 focus:ring-4 focus:ring-sky-200/60",
                      d ? "shadow-sm" : "",
                    ].join(" ")}
                  />
                ))}
              </div>

              <button
                type='submit'
                disabled={loading}
                className='w-full rounded-2xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-70'
              >
                {loading ? "Verifying..." : "Verify Email"}
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
