"use client";

import { useEffect } from "react";

type ToastProps = {
  message: string;
  type: "success" | "error";
  duration?: number; // ms
  onClose: () => void;
};

export default function Toast({ message, type, duration = 3000, onClose }: ToastProps) {
  useEffect(() => {
    const t = window.setTimeout(onClose, duration);
    return () => window.clearTimeout(t);
  }, [duration, onClose]);

  return (
    <div className='fixed left-1/2 top-6 z-50 -translate-x-1/2'>
      <div
        className={[
          "rounded-xl px-4 py-3 text-sm font-medium shadow-lg ring-1 backdrop-blur",
          type === "success"
            ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
            : "bg-red-50 text-red-800 ring-red-200",
        ].join(" ")}
        role='status'
        aria-live='polite'
      >
        {message}
      </div>
    </div>
  );
}
