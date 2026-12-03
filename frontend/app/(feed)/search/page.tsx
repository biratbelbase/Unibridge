"use client";

import { useEffect, useRef, useState, useCallback, Suspense } from "react";
import PostCard, { FeedItem } from "@/components/PostCard";
import { useSearchParams, useRouter } from "next/navigation";
import clsx from "clsx";

type FeedResponse = {
  success: boolean;
  posts: FeedItem[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
};

const LIMIT = 10;

function SearchContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const queryRaw = searchParams?.get("q") || "";
  const typeRaw = searchParams?.get("type") || "all";
  const tagRaw = searchParams?.get("tag") || "";

  const [items, setItems] = useState<FeedItem[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const loadingRef = useRef(false);
  const hasMoreRef = useRef(true);
  const pageRef = useRef(1);

  // Fetch a specific page, with current filter params baked in
  const fetchPage = useCallback(
    async (pageNum: number, replace: boolean) => {
      if (loadingRef.current) return;
      loadingRef.current = true;
      setLoading(true);
      setError(null);

      try {
        let url = `/api/posts/feed?page=${pageNum}&limit=${LIMIT}`;
        if (queryRaw) url += `&q=${encodeURIComponent(queryRaw)}`;
        if (typeRaw && typeRaw !== "all") url += `&type=${encodeURIComponent(typeRaw)}`;
        if (tagRaw) url += `&tag=${encodeURIComponent(tagRaw)}`;

        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error("Failed to load search results");
        const data = (await res.json()) as FeedResponse;
        if (!data?.success) throw new Error("Search API error");

        const nextPage = pageNum + 1;
        const more = Boolean(data.hasMore);

        setItems((prev) => {
          if (replace) return data.posts;
          const seen = new Set(prev.map((x) => x._id));
          return [...prev, ...data.posts.filter((x) => !seen.has(x._id))];
        });
        setHasMore(more);
        setPage(nextPage);
        hasMoreRef.current = more;
        pageRef.current = nextPage;
      } catch (e: any) {
        setError(e?.message || "Something went wrong during search");
      } finally {
        setLoading(false);
        loadingRef.current = false;
      }
    },
    [queryRaw, typeRaw, tagRaw]
  );

  // When filters change: reset and immediately fetch page 1
  useEffect(() => {
    setItems([]);
    setPage(1);
    setHasMore(true);
    setError(null);
    hasMoreRef.current = true;
    pageRef.current = 1;
    loadingRef.current = false;
    fetchPage(1, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryRaw, typeRaw, tagRaw]);

  // Infinite scroll: observe sentinel to load subsequent pages
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;

    const io = new IntersectionObserver(
      (entries) => {
        if (
          entries[0]?.isIntersecting &&
          !loadingRef.current &&
          hasMoreRef.current
        ) {
          fetchPage(pageRef.current, false);
        }
      },
      { root: null, rootMargin: "400px", threshold: 0 }
    );

    io.observe(el);
    return () => io.disconnect();
  }, [fetchPage]);

  // Handle Tab Change
  const setType = (t: string) => {
    const params = new URLSearchParams(searchParams?.toString() || "");
    params.set("type", t);
    router.push(`/search?${params.toString()}`);
  };

  // Handle Tag Selection
  const setTag = (t: string) => {
    const params = new URLSearchParams(searchParams?.toString() || "");
    if (t === tagRaw) {
      params.delete("tag");
    } else {
      params.set("tag", t);
    }
    router.push(`/search?${params.toString()}`);
  };

  const popularTags = [
    "machine learning", "dbms", "structural", "programming",
    "react", "nextjs", "AI", "web dev", "engineering",
  ];

  return (
    <div className="min-h-[calc(100vh-64px)] w-full">
      <div className="mx-auto max-w-4xl px-2">
        <div className="mb-6 pt-4">
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Search Results
          </h1>
          {queryRaw ? (
            <p className="mt-2 text-slate-500">
              Showing matches for{" "}
              <span className="font-bold text-sky-600 bg-sky-50 px-2 py-0.5 rounded-md">
                &quot;{queryRaw}&quot;
              </span>
            </p>
          ) : (
            <p className="mt-2 text-slate-500">
              Discover content, blogs, and posts based on your filters.
            </p>
          )}
        </div>

        {/* Filters Area */}
        <div className="mb-8 flex flex-col lg:flex-row gap-6 border-b border-slate-200 pb-6">
          {/* Tabs */}
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
              Content Type
            </p>
            <div className="flex bg-slate-100 p-1 rounded-xl w-max ring-1 ring-slate-200/60 shadow-inner">
              {["all", "post", "blog"].map((t) => (
                <button
                  key={t}
                  onClick={() => setType(t)}
                  className={clsx(
                    "px-6 py-2 rounded-lg text-sm font-semibold capitalize transition-all duration-200",
                    typeRaw === t
                      ? "bg-white text-sky-600 shadow-sm ring-1 ring-slate-200/50"
                      : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
                  )}
                >
                  {t === "all" ? "All" : t + "s"}
                </button>
              ))}
            </div>
          </div>

          {/* Tags */}
          <div className="flex-1">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
              Filter By Custom Tag
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const cTag = formData.get("customTag") as string;
                setTag(cTag.trim());
              }}
              className="flex items-center gap-2 mb-3"
            >
              <input
                name="customTag"
                placeholder="Search specific tag..."
                defaultValue={tagRaw || ""}
                className="flex-1 px-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-200 focus:border-sky-400 transition"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-sky-500 text-white font-semibold rounded-lg text-sm hover:bg-sky-600 transition shadow-sm"
              >
                Apply
              </button>
            </form>

            <div className="flex flex-wrap gap-2">
              {popularTags.map((t) => (
                <button
                  key={t}
                  onClick={() => setTag(t)}
                  className={clsx(
                    "px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 border",
                    tagRaw === t
                      ? "bg-sky-500 text-white border-sky-500 shadow-md shadow-sky-200"
                      : "bg-white text-slate-600 border-slate-200 hover:border-sky-300 hover:bg-sky-50"
                  )}
                >
                  #{t}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Initial loading skeletons */}
        {loading && items.length === 0 && (
          <div className="mt-6 grid gap-4 sm:grid-cols-1">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="min-h-[160px] animate-pulse rounded-3xl border border-sky-100 bg-sky-50/70"
              />
            ))}
          </div>
        )}

        {/* Feed */}
        {items.length > 0 && (
          <div className="mt-6 grid gap-4 sm:grid-cols-1">
            {items.map((p) => (
              <PostCard key={p._id} post={p} />
            ))}
          </div>
        )}

        {/* Load more skeletons */}
        {loading && items.length > 0 && (
          <div className="mt-4 grid gap-4 sm:grid-cols-1">
            {Array.from({ length: 2 }).map((_, i) => (
              <div
                key={i}
                className="min-h-[160px] animate-pulse rounded-3xl border border-sky-100 bg-sky-50/70"
              />
            ))}
          </div>
        )}

        {/* Empty state — only after loading finishes */}
        {!loading && items.length === 0 && !error && (
          <div className="mt-10 rounded-3xl border border-dashed border-sky-200 bg-sky-50/50 p-10 flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 bg-sky-100 rounded-full flex items-center justify-center mb-4">
              <svg className="w-8 h-8 text-sky-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-slate-800">No results found</h3>
            <p className="text-sm text-slate-500 mt-2 max-w-sm leading-relaxed">
              We couldn&apos;t find anything matching your currently applied filters. Try adjusting your search query, content type, or clearing tags.
            </p>
            {(queryRaw || typeRaw !== "all" || tagRaw) && (
              <button
                onClick={() => router.push("/search")}
                className="mt-6 px-6 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl text-sm font-bold shadow-sm hover:bg-slate-50 transition"
              >
                Clear all filters
              </button>
            )}
          </div>
        )}

        {/* Error state */}
        {error && (
          <div className="mt-10 text-center text-red-500 font-medium">{error}</div>
        )}

        {/* End of results */}
        {!hasMore && items.length > 0 && (
          <div className="mt-12 mb-8 py-4 flex items-center justify-center gap-4 opacity-50">
            <div className="h-px bg-slate-200 flex-1" />
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">
              End of results
            </span>
            <div className="h-px bg-slate-200 flex-1" />
          </div>
        )}

        {/* Sentinel for infinite scroll */}
        <div ref={sentinelRef} className="h-10 w-full" />
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center space-x-2 animate-pulse">
          <div className="w-3 h-3 bg-sky-400 rounded-full" />
          <div className="w-3 h-3 bg-sky-400 rounded-full" />
          <div className="w-3 h-3 bg-sky-400 rounded-full" />
        </div>
      }
    >
      <SearchContent />
    </Suspense>
  );
}
