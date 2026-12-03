"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function SuperadminIndexPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/superadmin/users");
  }, [router]);

  return (
    <div className='min-h-[calc(100vh-72px)] flex items-center justify-center text-slate-500'>
      Redirecting...
    </div>
  );
}
