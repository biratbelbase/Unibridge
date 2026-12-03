"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import { useAuth } from "@/context/AuthContext";
import { usePathname, useSearchParams } from "next/navigation";
import api from "@/lib/axios";

function LeftSidebarContent() {
  const router = useRouter();
  const { user } = useAuth();
  const [bookmarks, setBookmarks] = useState<any[]>([]);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const type = searchParams.get("type");

  useEffect(() => {
    if (!user) return;
    const fetchBookmarks = async () => {
      try {
        const { data } = await api.get("/api/users/me/bookmarks");
        if (data.success) {
          setBookmarks(data.bookmarks?.slice(0, 5) || []);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchBookmarks();
  }, [user]);

  return (
    <aside className="sticky top-[72px] h-[calc(100vh-72px)] py-6 flex flex-col justify-between">
      {/* TOP SECTION */}
      <div className="flex flex-col justify-between">
        <div className="mb-10">
          <p className="text-sm font-semibold text-slate-900">Explore</p>
          <p className="text-xs text-slate-500">Navigate & discover</p>
          {/* faint divider */}
          <div className="my-3 h-px bg-slate-200" />
        </div>
        <nav className="space-y-2 flex flex-col justify-between">
          <Link
            href="/"
            className={`block rounded-2xl px-3 py-2 text-sm font-semibold transition ${
              pathname === "/"
                ? "bg-sky-100 text-sky-600 ring-1 ring-sky-200"
                : "text-slate-700 hover:bg-sky-50"
            }`}
          >
            Home
          </Link>

          <button
            onClick={() => router.push("/search?type=blog")}
            className={`w-full text-left rounded-2xl px-3 py-2 text-sm font-semibold transition ${
              pathname==="/search" &&
              type==="blog"
                ? "bg-sky-100 text-sky-600 ring-1 ring-sky-200"
                : "text-slate-700 hover:bg-sky-50"
            }`}
          >
            Blogs
          </button>

          <button
            onClick={() => router.push("/search?type=post")}
            className={`w-full text-left rounded-2xl px-3 py-2 text-sm font-semibold transition ${
              pathname==="/search" &&
              type==="post"
                ? "bg-sky-100 text-sky-600 ring-1 ring-sky-200"
                : "text-slate-700 hover:bg-sky-50"
            }`}
          >
            Posts
          </button>
        </nav>
      </div>
      {/* MIDDLE SPACER (push bottom section down) */}
      <div className="flex-1" />
      {/* BOTTOM SECTION */}
      <div className="space-y-4 pt-4 border-t border-slate-200">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-900">
            Recent Bookmarks
          </p>
        </div>

        <div className="space-y-1">
          {bookmarks.length > 0 ? (
            bookmarks.map((b) => (
              <button
                key={b._id}
                onClick={() => router.push(`/post/${b._id}`)}
                className="w-full text-left rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-sky-50 transition"
              >
                <p className="truncate text-slate-800">{b.title}</p>
              </button>
            ))
          ) : (
            <p className="text-xs text-slate-500 px-3">No bookmarks yet</p>
          )}

          {bookmarks.length > 0 && (
            <Link
              href="/profile/me?tab=bookmarks"
              className="block text-xs font-semibold text-sky-600 mt-2 px-3 hover:underline"
            >
              View all
            </Link>
          )}
        </div>
      </div>
    </aside>
  );
}

export default function LeftSidebar() {
  return (
    <Suspense fallback={<div className="w-[260px]" />}>
      <LeftSidebarContent />
    </Suspense>
  );
}
