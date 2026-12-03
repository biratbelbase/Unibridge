"use client";

import { useMemo, useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import api from "@/lib/axios";
import Toast from "@/components/Toast";

type CreatePostResponse = {
  success: boolean;
  message: string;
  post?: {
    _id: string;
    type: "post";
    title: string;
    content: string;
    tags?: string[];
    createdAt: string;
  };
};

const POST_TITLE_MIN = 5;
const POST_TITLE_MAX = 120;

const POST_MAX_CHARS = 30000;
const POST_MAX_LINES = 400;

// Suggested tags (frontend only)
const SUGGESTED_TAGS: string[] = [
  "AI",
  "Machine Learning",
  "Data Science",
  "Web Dev",
  "Frontend",
  "Backend",
  "Full Stack",
  "React",
  "Next.js",
  "Node.js",
  "MongoDB",
  "DBMS",
  "DSA",
  "OOP",
  "Operating System",
  "Computer Networks",
  "Cyber Security",
  "Cloud",
  "DevOps",
  "UI/UX",
  "Mobile Dev",
  "Flutter",
  "IoT",
  "Robotics",
  "Embedded",
  "Electronics",
  "Electrical",
  "Civil",
  "Structural",
  "Mechanical",
  "Thermodynamics",
  "Project Help",
];

const normalizeTag = (t: string) => t.trim().replace(/^#/, "").replace(/\s+/g, " ");

export default function EditPostPage() {
  const router = useRouter();
  const { id } = useParams() as { id: string };

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState("");

  const [loading, setLoading] = useState(false);

  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
  };

  useEffect(() => {
    const fetchPost = async () => {
      try {
        const cached = sessionStorage.getItem(`edit-post-${id}`);
        if (cached) {
          const postData = JSON.parse(cached);
          if (postData._id === id && postData.type === "post") {
            setTitle(postData.title);
            setContent(postData.content);
            if (postData.tags) {
              setSelectedTags(postData.tags.map((t: any) => t.name));
            }
            return;
          } else {
            sessionStorage.removeItem(`edit-post-${id}`);
          }
        }

        const { data } = await api.get(`/api/posts/${id}`);
        if (data.success && data.post) {
          setTitle(data.post.title);
          setContent(data.post.content);
          if (data.post.tags) {
            setSelectedTags(data.post.tags.map((t: any) => t.name));
          }
        }
      } catch (err) {
        showToast("error", "Failed to load post data");
      }
    };
    if (id) {
      fetchPost();
    }
  }, [id]);

  const titleLen = title.trim().length;
  const contentLen = content.length;
  const lines = useMemo(() => content.split(/\r\n|\r|\n/).length, [content]);

  const canSubmit = useMemo(() => {
    const t = title.trim();
    const c = content.trim();
    return (
      t.length >= POST_TITLE_MIN &&
      t.length <= POST_TITLE_MAX &&
      c.length > 0 &&
      c.length <= POST_MAX_CHARS &&
      lines <= POST_MAX_LINES
    );
  }, [title, content, lines]);

  const toggleTag = (tag: string) => {
    const clean = normalizeTag(tag);
    if (!clean) return;

    setSelectedTags((prev) => {
      const exists = prev.some((t) => t.toLowerCase() === clean.toLowerCase());
      if (exists) return prev.filter((t) => t.toLowerCase() !== clean.toLowerCase());
      return [...prev, clean];
    });
  };

  const removeTag = (tag: string) => {
    setSelectedTags((prev) => prev.filter((t) => t.toLowerCase() !== tag.toLowerCase()));
  };

  const addCustomTag = () => {
    const t = normalizeTag(customTag);
    if (!t) return;

    // Must match your backend: 2–30 chars (recommended)
    if (t.length < 2 || t.length > 30) {
      showToast("error", "Tag must be 2–30 characters.");
      return;
    }

    const exists = selectedTags.some((x) => x.toLowerCase() === t.toLowerCase());
    if (!exists) setSelectedTags((prev) => [...prev, t]);

    setCustomTag("");
  };

  const onCustomTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addCustomTag();
    }
  };

  const clearAll = () => {
    setTitle("");
    setContent("");
    setSelectedTags([]);
    setCustomTag("");
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);

    const t = title.trim();
    const c = content.trim();

    // Frontend validation (matches backend behavior)
    if (t.length < POST_TITLE_MIN || t.length > POST_TITLE_MAX) {
      showToast("error", `Title must be ${POST_TITLE_MIN}-${POST_TITLE_MAX} characters.`);
      return;
    }
    if (!c) {
      showToast("error", "Content cannot be empty.");
      return;
    }
    if (c.length > POST_MAX_CHARS) {
      showToast("error", `Post is too long. Max ${POST_MAX_CHARS} characters.`);
      return;
    }
    if (lines > POST_MAX_LINES) {
      showToast("error", `Post is too long. Max ${POST_MAX_LINES} lines.`);
      return;
    }

    // Optional: require at least 1 tag
    if (selectedTags.length === 0) {
      showToast("error", "Please select at least one tag.");
      return;
    }

    // Optional: limit tags count (matches backend suggestion)
    if (selectedTags.length > 10) {
      showToast("error", "You can select up to 10 tags.");
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.put<CreatePostResponse>(`/api/posts/${id}`, {
        type: "post",
        title: t,
        content: c,
        tags: selectedTags, // ✅ string[] -> backend creates Tag docs & stores ObjectIds
      });

      showToast("success", data.message || "Post updated successfully");
      clearAll();
      sessionStorage.removeItem(`edit-post-${id}`);

      window.setTimeout(() => router.push("/"), 800);
    } catch (err: any) {
      showToast("error", err?.response?.data?.message || "Failed to create post.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className='min-h-[calc(100vh-64px)] bg-gradient-to-b from-sky-50 via-white to-white'>
      {toast && (
        <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />
      )}

      <main className='mx-auto w-full max-w-3xl px-4 py-10'>
        <div className='rounded-3xl border border-sky-100 bg-white p-6 shadow-sm sm:p-8'>
          <div className='flex items-start justify-between gap-4'>
            <div>
              <h1 className='text-2xl font-semibold text-slate-900'>Edit Post</h1>
              <p className='mt-1 text-sm text-slate-600'>
                Update the title and content of your post.
              </p>
            </div>

            <button
              type='button'
              onClick={() => router.back()}
              className='rounded-xl border border-sky-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-sky-50'
            >
              Back
            </button>
          </div>

          <form onSubmit={onSubmit} className='mt-6 space-y-5'>
            {/* Title */}
            <label className='block'>
              <div className='flex items-center justify-between'>
                <span className='mb-2 block text-sm font-medium text-slate-700'>
                  Title
                </span>
                <span
                  className={[
                    "text-xs",
                    titleLen > POST_TITLE_MAX ? "text-red-600" : "text-slate-500",
                  ].join(" ")}
                >
                  {titleLen}/{POST_TITLE_MAX}
                </span>
              </div>

              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder='e.g., Need help with AI mini project idea'
                className='w-full rounded-2xl border border-sky-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-200/60'
                required
              />

              <p className='mt-2 text-xs text-slate-500'>
                Keep it short and searchable ({POST_TITLE_MIN}-{POST_TITLE_MAX}{" "}
                characters).
              </p>
            </label>

            {/* Tags */}
            <div>
              <div className='flex items-center justify-between'>
                <p className='text-sm font-medium text-slate-700'>Tags</p>
                <p className='text-xs text-slate-500'>{selectedTags.length} selected</p>
              </div>

              {selectedTags.length > 0 && (
                <div className='mt-3 flex flex-wrap gap-2'>
                  {selectedTags.map((t) => (
                    <span
                      key={t.toLowerCase()}
                      className='inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-sm font-semibold text-sky-800'
                    >
                      {t}
                      <button
                        type='button'
                        onClick={() => removeTag(t)}
                        className='cursor-pointer rounded-full px-1 text-sky-700 hover:text-sky-900'
                        aria-label={`Remove ${t}`}
                        title='Remove'
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className='mt-4 flex gap-2'>
                <input
                  value={customTag}
                  onChange={(e) => setCustomTag(e.target.value)}
                  onKeyDown={onCustomTagKeyDown}
                  placeholder='Type a custom tag (optional) and press Enter'
                  className='flex-1 rounded-2xl border border-sky-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-200/60'
                />
                <button
                  type='button'
                  onClick={addCustomTag}
                  className='rounded-2xl border border-sky-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-sky-50'
                >
                  Add
                </button>
              </div>

              <p className='mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500'>
                Suggested
              </p>

              <div className='mt-2 flex flex-wrap gap-2'>
                {SUGGESTED_TAGS.map((tag) => {
                  const active = selectedTags.some(
                    (t) => t.toLowerCase() === tag.toLowerCase(),
                  );
                  return (
                    <button
                      key={tag}
                      type='button'
                      onClick={() => toggleTag(tag)}
                      className={[
                        "rounded-full px-4 py-2 text-sm font-semibold transition border",
                        active
                          ? "border-sky-300 bg-sky-100 text-sky-800"
                          : "border-sky-200 bg-white text-slate-700 hover:bg-sky-50",
                      ].join(" ")}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Content */}
            <label className='block'>
              <div className='flex items-center justify-between'>
                <span className='mb-2 block text-sm font-medium text-slate-700'>
                  Content
                </span>
                <span
                  className={[
                    "text-xs",
                    contentLen > POST_MAX_CHARS || lines > POST_MAX_LINES
                      ? "text-red-600"
                      : "text-slate-500",
                  ].join(" ")}
                >
                  {contentLen}/{POST_MAX_CHARS} · {lines}/{POST_MAX_LINES} lines
                </span>
              </div>

              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder='Write your post here...'
                className='w-full rounded-2xl border border-sky-200 bg-white p-4 text-sm text-slate-900 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-200/60'
                rows={10}
                required
              />
            </label>

            <div className='flex items-center justify-end gap-2'>
              <button
                type='button'
                onClick={clearAll}
                disabled={loading}
                className='rounded-xl border border-sky-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-60'
              >
                Clear
              </button>

              <button
                type='submit'
                disabled={loading || !canSubmit}
                className='rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-70'
              >
                {loading ? "Updating..." : "Update Post"}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
