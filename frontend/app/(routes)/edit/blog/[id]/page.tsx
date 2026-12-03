"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import api from "@/lib/axios";
import Toast from "@/components/Toast";

import "react-quill-new/dist/quill.snow.css";

// react-quill-new typings often miss `ref` typing
const ReactQuill = dynamic(() => import("react-quill-new"), { ssr: false }) as any;

type CreateBlogResponse = {
  success: boolean;
  message: string;
  post?: unknown;
};

type UploadImageResponse = {
  success: boolean;
  url: string;
  message?: string;
};

const BLOG_TITLE_MIN = 10;
const BLOG_TITLE_MAX = 200;

const DRAFT_KEY = "unibridge_blog_draft_v3";

const SUGGESTED_TAGS: string[] = [
  "AI",
  "Machine Learning",
  "Deep Learning",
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
  "Civil",
  "Structural",
  "Mechanical",
  "Thermodynamics",
  "Project Help",
];

const normalizeTag = (t: string) => t.trim().replace(/^#/, "").replace(/\s+/g, " ");

const stripHtml = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const countWords = (text: string) => {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
};

type ImageAlign = "left" | "center" | "right";

export default function EditBlogPage() {
  const router = useRouter();
  const { id } = useParams() as { id: string };

  const quillRef = useRef<unknown>(null);

  const [quillReady, setQuillReady] = useState(false);

  // module availability flags (ONLY true if Quill.import returns a constructor)
  const [hasImageResize, setHasImageResize] = useState(false);
  const [hasBlotFormatter, setHasBlotFormatter] = useState(false);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState(""); // HTML
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState("");

  const [publishing, setPublishing] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  // floating image toolbar
  const [imgUI, setImgUI] = useState<{
    open: boolean;
    top: number;
    left: number;
  }>({ open: false, top: 0, left: 0 });

  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const showToast = (type: "success" | "error", message: string) =>
    setToast({ type, message });

  const getEditor = () => {
    const rq = quillRef.current as { getEditor?: () => any } | null;
    return rq?.getEditor?.();
  };

  const getActiveImage = () => {
    const editor = getEditor();
    if (!editor) return null;
    const root = editor.root as HTMLElement;

    // blot-formatter adds classes on selection
    const img =
      (root.querySelector("img.blot-formatter__image") as HTMLImageElement | null) ||
      (root.querySelector("img[data-unibridge-img='1']") as HTMLImageElement | null);

    return img;
  };

  // ✅ Register Quill modules on the SAME Quill instance used by react-quill-new
  useEffect(() => {
    let alive = true;

    const unwrap = (m: any) => m?.default?.default ?? m?.default ?? m;

    (async () => {
      try {
        const RQ = await import("react-quill-new");
        const Quill = (RQ as any).Quill;

        if (!Quill) {
          throw new Error("react-quill-new Quill instance not found.");
        }

        // Try to import and register modules
        try {
          const ImageResizeImport = await import("quill-image-resize-module-ts");
          const ImageResize = unwrap(ImageResizeImport);

          // register if not present
          if (!(Quill as any).imports?.["modules/imageResize"]) {
            Quill.register("modules/imageResize", ImageResize);
          }
        } catch (e) {
          console.warn("ImageResize module failed to import/register:", e);
        }

        try {
          const BlotFormatterImport = await import("quill-blot-formatter");
          const BlotFormatter = unwrap(BlotFormatterImport);

          if (!(Quill as any).imports?.["modules/blotFormatter"]) {
            Quill.register("modules/blotFormatter", BlotFormatter);
          }
        } catch (e) {
          console.warn("BlotFormatter module failed to import/register:", e);
        }

        // ✅ Validate modules are actually constructors before enabling them
        const safeIsCtor = (mod: any) => typeof mod === "function";

        let okResize = false;
        let okBlot = false;

        try {
          const mod = Quill.import("modules/imageResize");
          okResize = safeIsCtor(mod);
        } catch {
          okResize = false;
        }

        try {
          const mod = Quill.import("modules/blotFormatter");
          okBlot = safeIsCtor(mod);
        } catch {
          okBlot = false;
        }

        if (!alive) return;

        setHasImageResize(okResize);
        setHasBlotFormatter(okBlot);
        setQuillReady(true);
      } catch (e) {
        console.error("Failed to init Quill modules:", e);
        if (!alive) return;

        // Render editor with only core toolbar if anything goes wrong
        setHasImageResize(false);
        setHasBlotFormatter(false);
        setQuillReady(true);
      }
    })();

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const fetchBlog = async () => {
      try {
        const cached = sessionStorage.getItem(`edit-blog-${id}`);
        if (cached) {
          const postData = JSON.parse(cached);
          if (postData._id === id && postData.type === "blog") {
            setTitle(postData.title);
            setContent(postData.content);
            if (postData.tags) {
              setSelectedTags(postData.tags.map((t: any) => t.name));
            }
            return;
          } else {
            sessionStorage.removeItem(`edit-blog-${id}`);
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
        showToast("error", "Failed to load blog data");
      }
    };
    if (id) {
      fetchBlog();
    }
  }, [id]);

  // Removed draft autosave for edit page
  

  const plainText = useMemo(() => stripHtml(content), [content]);
  const words = useMemo(() => countWords(plainText), [plainText]);
  const readMinutes = useMemo(() => Math.max(1, Math.ceil(words / 200)), [words]);

  const canPublish = useMemo(() => {
    const t = title.trim();
    const okTitle = t.length >= BLOG_TITLE_MIN && t.length <= BLOG_TITLE_MAX;
    const okContent = plainText.length > 0;
    const okTags = selectedTags.length > 0 && selectedTags.length <= 10;
    return okTitle && okContent && okTags && !publishing && !uploadingImage;
  }, [title, plainText, selectedTags, publishing, uploadingImage]);

  const toggleTag = (tag: string) => {
    const clean = normalizeTag(tag);
    if (!clean) return;

    setSelectedTags((prev) => {
      const exists = prev.some((t) => t.toLowerCase() === clean.toLowerCase());
      if (exists) return prev.filter((t) => t.toLowerCase() !== clean.toLowerCase());
      if (prev.length >= 10) {
        showToast("error", "You can select up to 10 tags.");
        return prev;
      }
      return [...prev, clean];
    });
  };

  const removeTag = (tag: string) => {
    setSelectedTags((prev) => prev.filter((t) => t.toLowerCase() !== tag.toLowerCase()));
  };

  const addCustomTag = () => {
    const t = normalizeTag(customTag);
    if (!t) return;

    if (t.length < 2 || t.length > 30) {
      showToast("error", "Tag must be 2–30 characters.");
      return;
    }

    toggleTag(t);
    setCustomTag("");
  };

  // Upload image to backend
  const uploadImageToServer = useCallback(async (file: File) => {
    const formData = new FormData();
    formData.append("image", file);

    const { data } = await api.post<UploadImageResponse>(
      "/api/posts/upload-image",
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    );

    if (!data?.success || !data?.url) {
      throw new Error(data?.message || "Image upload failed.");
    }
    return data.url;
  }, []);

  const insertImageUrlIntoEditor = useCallback((url: string) => {
    const editor = getEditor();
    if (!editor) {
      showToast("error", "Editor not ready.");
      return;
    }

    const range = editor.getSelection(true);
    const index = range ? range.index : editor.getLength();

    editor.insertEmbed(index, "image", url);

    // mark inserted image (helps when formatter class isn't present)
    setTimeout(() => {
      const root = editor.root as HTMLElement;
      const imgs = Array.from(root.querySelectorAll("img"));
      const last = imgs[imgs.length - 1];
      if (last) last.setAttribute("data-unibridge-img", "1");
    }, 0);

    editor.setSelection(index + 1);
  }, []);

  const handleImageInsert = useCallback(async () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.click();

    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;

      if (!file.type.startsWith("image/")) {
        showToast("error", "Please select an image file.");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        showToast("error", "Image too large. Max 5MB.");
        return;
      }

      try {
        setUploadingImage(true);
        setToast(null);

        const url = await uploadImageToServer(file);
        insertImageUrlIntoEditor(url);

        showToast("success", "Image inserted.");
      } catch (err: any) {
        showToast("error", err?.message || "Upload failed.");
      } finally {
        setUploadingImage(false);
      }
    };
  }, [insertImageUrlIntoEditor, uploadImageToServer]);

  // Open floating toolbar on image click and update its position
  useEffect(() => {
    const editor = getEditor();
    if (!editor) return;

    const root = editor.root as HTMLElement;

    const close = () => setImgUI({ open: false, top: 0, left: 0 });

    const updatePosition = () => {
      const img = getActiveImage();
      if (!img) return close();

      const rect = img.getBoundingClientRect();
      setImgUI({
        open: true,
        top: window.scrollY + rect.top - 46,
        left: window.scrollX + rect.left + rect.width / 2,
      });
    };

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.tagName === "IMG") updatePosition();
      else close();
    };

    const onScrollOrResize = () => {
      setTimeout(() => {
        if (!imgUI.open) return;
        updatePosition();
      }, 0);
    };

    root.addEventListener("click", onClick);
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);

    return () => {
      root.removeEventListener("click", onClick);
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imgUI.open, quillReady]);

  const removeSelectedImage = () => {
    const editor = getEditor();
    const img = getActiveImage();
    if (!editor || !img) return;

    const range = editor.getSelection(true);
    if (range) editor.deleteText(range.index, 1, "user");

    setImgUI({ open: false, top: 0, left: 0 });
    showToast("success", "Image removed.");
  };

  const alignSelectedImage = (align: ImageAlign) => {
    const img = getActiveImage();
    if (!img) return;

    img.style.display = "block";
    img.style.marginLeft = "";
    img.style.marginRight = "";

    if (align === "left") {
      img.style.marginLeft = "0";
      img.style.marginRight = "auto";
    } else if (align === "center") {
      img.style.marginLeft = "auto";
      img.style.marginRight = "auto";
    } else {
      img.style.marginLeft = "auto";
      img.style.marginRight = "0";
    }

    showToast("success", `Image aligned ${align}.`);
  };

  const modules = useMemo(() => {
    const base: any = {
      toolbar: {
        container: [
          [{ header: [1, 2, 3, false] }],
          ["bold", "italic", "underline", "strike", "blockquote"],
          [{ list: "ordered" }, { list: "bullet" }],
          [{ align: [] }],
          ["link", "image"],
          ["clean"],
        ],
        handlers: { image: handleImageInsert },
      },
    };

    // ✅ Only attach if Quill.import validated they are constructors
    if (hasImageResize)
      base.imageResize = { modules: ["Resize", "DisplaySize", "Toolbar"] };
    if (hasBlotFormatter) base.blotFormatter = {};

    return base;
  }, [handleImageInsert, hasImageResize, hasBlotFormatter]);

  const clearDraft = () => {
    setTitle("");
    setContent("");
    setSelectedTags([]);
    setCustomTag("");
    showToast("success", "Cleared form.");
  };

  const onPublish = async () => {
    setToast(null);

    const t = title.trim();
    if (t.length < BLOG_TITLE_MIN || t.length > BLOG_TITLE_MAX) {
      showToast("error", `Title must be ${BLOG_TITLE_MIN}–${BLOG_TITLE_MAX} characters.`);
      return;
    }
    if (!plainText) {
      showToast("error", "Blog content cannot be empty.");
      return;
    }
    if (selectedTags.length === 0) {
      showToast("error", "Select at least one tag.");
      return;
    }

    setPublishing(true);
    try {
      const payload = { type: "blog", title: t, content, tags: selectedTags };
      const { data } = await api.put<CreateBlogResponse>(`/api/posts/${id}`, payload);

      showToast("success", data.message || "Blog updated successfully");
      sessionStorage.removeItem(`edit-blog-${id}`);

      window.setTimeout(() => router.push("/"), 900);
    } catch (err: any) {
      showToast("error", err?.response?.data?.message || "Publish failed.");
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className='min-h-[calc(100vh-64px)] bg-gradient-to-b from-sky-50 to-white'>
      {toast && (
        <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />
      )}

      {/* Floating image toolbar */}
      {imgUI.open && (
        <div
          className='fixed z-[60] -translate-x-1/2 rounded-xl border border-sky-200 bg-white/95 px-2 py-2 shadow-lg backdrop-blur'
          style={{ top: imgUI.top, left: imgUI.left }}
        >
          <div className='flex items-center gap-2'>
            <button
              type='button'
              onClick={() => alignSelectedImage("left")}
              className='rounded-lg border border-sky-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-sky-50'
              title='Align left'
            >
              Left
            </button>
            <button
              type='button'
              onClick={() => alignSelectedImage("center")}
              className='rounded-lg border border-sky-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-sky-50'
              title='Align center'
            >
              Center
            </button>
            <button
              type='button'
              onClick={() => alignSelectedImage("right")}
              className='rounded-lg border border-sky-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-sky-50'
              title='Align right'
            >
              Right
            </button>

            <div className='mx-1 h-5 w-px bg-sky-100' />

            <button
              type='button'
              onClick={removeSelectedImage}
              className='rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-100'
              title='Remove image'
            >
              Remove
            </button>
          </div>
        </div>
      )}

      {/* Sticky action bar */}
      <div className='sticky top-0 z-30 border-b border-sky-100 bg-white/80 backdrop-blur'>
        <div className='mx-auto flex max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <p className='text-sm font-semibold text-slate-900'>Edit Blog</p>
            <p className='text-xs text-slate-500'>
              {words} words · ~{readMinutes} min read
              {uploadingImage ? " · uploading image…" : ""}
            </p>
          </div>

          <div className='flex flex-wrap gap-2'>
            <button
              onClick={() => router.back()}
              className='rounded-xl border border-sky-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-sky-50'
            >
              Back
            </button>

            <button
              type='button'
              onClick={clearDraft}
              className='rounded-xl border border-sky-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-sky-50'
            >
              Clear
            </button>

            <button
              disabled={!canPublish}
              onClick={onPublish}
              className='rounded-xl bg-sky-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-70'
            >
              {publishing ? "Updating..." : "Update"}
            </button>
          </div>
        </div>
      </div>

      <main className='mx-auto max-w-5xl px-4 py-8'>
        <div className='rounded-3xl border border-sky-100 bg-white p-6 shadow-sm sm:p-8'>
          {/* Title */}
          <div>
            <div className='flex items-center justify-between'>
              <label className='text-sm font-medium text-slate-700'>Title</label>
              <span
                className={[
                  "text-xs",
                  title.trim().length > BLOG_TITLE_MAX
                    ? "text-red-600"
                    : "text-slate-500",
                ].join(" ")}
              >
                {title.trim().length}/{BLOG_TITLE_MAX}
              </span>
            </div>

            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder='Write a title for your blog'
              className='mt-2 w-full rounded-2xl border border-sky-200 bg-white px-4 py-3 text-sm text-black outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-200/60'
            />
          </div>

          {/* Tags */}
          <div className='mt-7'>
            <div className='flex items-center justify-between'>
              <p className='text-sm font-medium text-slate-700'>Tags</p>
              <p className='text-xs text-slate-500'>{selectedTags.length}/10 selected</p>
            </div>

            {selectedTags.length > 0 && (
              <div className='mt-3 flex flex-wrap gap-2'>
                {selectedTags.map((t) => (
                  <span
                    key={t.toLowerCase()}
                    className='inline-flex items-center gap-2 rounded-full border border-sky-300 bg-sky-100 px-3 py-1.5 text-sm font-semibold text-sky-900'
                  >
                    {t}
                    <button
                      type='button'
                      onClick={() => removeTag(t)}
                      className='cursor-pointer rounded-full px-1 text-sky-800 hover:text-sky-950'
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
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomTag();
                  }
                }}
                placeholder='Type a custom tag and press Enter'
                className='flex-1 rounded-2xl border border-sky-200 bg-white px-4 py-2.5 text-sm text-black outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-200/60'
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
                        ? "border-sky-300 bg-sky-100 text-sky-900"
                        : "border-sky-200 bg-white text-slate-700 hover:bg-sky-50",
                    ].join(" ")}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editor */}
          <div className='mt-8'>
            <div className='flex items-center justify-between'>
              <p className='text-sm font-medium text-slate-700'>Content</p>
              <p className='text-xs text-slate-500'>
                Click image to resize, align, or remove.
              </p>
            </div>

            <div className='mt-3 overflow-hidden rounded-2xl border border-sky-100'>
              {!quillReady ? (
                <div className='min-h-[560px] bg-sky-50/40 p-5 relative'>
                  <div className='absolute inset-0 animate-pulse bg-white/50 z-10 pointer-events-none'></div>
                  {content ? (
                    <div 
                      className='prose prose-sky max-w-none opacity-40 blur-[1px] select-none'
                      dangerouslySetInnerHTML={{ __html: content }}
                    />
                  ) : (
                    <div className='h-full w-full flex items-center justify-center text-sm font-semibold text-sky-600/50'>
                      Loading editor...
                    </div>
                  )}
                </div>
              ) : (
                <ReactQuill
                  ref={quillRef}
                  theme='snow'
                  value={content}
                  onChange={setContent}
                  modules={modules}
                  placeholder='Start writing your blog...'
                />
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Quill styling */}
      <style jsx global>{`
        .ql-editor {
          min-height: 560px;
          color: #000000;
          font-size: 1rem;
          line-height: 1.75;
          padding: 1.25rem;
        }
        .ql-toolbar {
          border: none !important;
          border-bottom: 1px solid rgb(224 242 254) !important;
        }
        .ql-container {
          border: none !important;
        }
        .ql-editor p {
          margin-bottom: 0.75rem;
        }
        .ql-editor img {
          max-width: 100%;
          height: auto;
          border-radius: 12px;
        }
      `}</style>
    </div>
  );
}
