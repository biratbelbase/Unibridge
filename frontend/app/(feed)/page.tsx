"use client";

import { useEffect, useRef, useState } from "react";
import PostCard, { FeedItem } from "@/components/PostCard";

type FeedResponse = {
  success: boolean;
  posts: FeedItem[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
};


export default function HomePage() {
  const LIMIT = 10;
  const [items, setItems] = useState<FeedItem[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const [error, setError] = useState<string | null>(null);

  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const fetchPage = async (p: number) => {
    const res = await fetch(`/api/posts/feed?page=${p}&limit=${LIMIT}`, {
      cache: "no-store",
    });

    if (!res.ok) throw new Error("Failed to load feed");
    const data = (await res.json()) as FeedResponse;

    if (!data?.success) throw new Error("Feed error");
    return data;
  };

  const loadMore = async () => {
    if (loading || !hasMore) return;

    setLoading(true);
    setError(null);

    try {
      const data = await fetchPage(page);

      setItems((prev) => {
        const seen = new Set(prev.map((x) => x._id));
        const next = data.posts.filter((x) => !seen.has(x._id));
        return [...prev, ...next];
      });

      setHasMore(Boolean(data.hasMore));
      setPage((prev) => prev + 1);
    } catch (e: any) {
      setError(e?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  // Initial load
  useEffect(() => {
    loadMore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Infinite scroll observer
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;

    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMore();
      },
      { root: null, rootMargin: "400px", threshold: 0 },
    );

    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, hasMore, page]);

  return (
    <div className='min-h-[calc(100vh-64px)]'>
      <div className='mx-auto max-w-4xl px-4'>
        <div className=''>
          <div>
            <p className='text-sm font-semibold text-slate-900'>Home</p>
            <p className='mt-1 text-sm text-slate-500'>
              Latest posts and blogs from the community
            </p>
          </div>

          <div className='mt-6 grid gap-4 sm:grid-cols-1'>
            {items.map((p) => (
              <PostCard key={p._id} post={p} />
            ))}
          </div>

          {/* Empty */}
          {!loading && items.length === 0 && !error && (
            <div className='mt-10 rounded-2xl border border-sky-100 bg-sky-50 p-6 text-sm text-slate-600'>
              No posts yet.
            </div>
          )}

          {/* Error */}
          {error && (
            <div className='mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700'>
              {error}
              <button
                onClick={loadMore}
                className='ml-3 rounded-lg border border-red-200 bg-white px-3 py-1 text-xs font-bold text-red-700 hover:bg-red-100'
              >
                Retry
              </button>
            </div>
          )}

          {/* Loading skeletons */}
          {loading && (
            <div className='mt-6 grid gap-4 sm:grid-cols-1'>
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className='min-h-[160px] animate-pulse rounded-3xl border border-sky-100 bg-sky-50'
                />
              ))}
            </div>
          )}

          {/* End */}
          {!hasMore && items.length > 0 && (
            <div className='mt-8 rounded-2xl border border-sky-100 bg-sky-50 p-4 text-center text-sm font-semibold text-slate-600'>
              You’ve reached the end.
            </div>
          )}

          {/* Sentinel */}
          <div ref={sentinelRef} className='h-1 w-full' />
        </div>
      </div>
    </div>
  );
}
