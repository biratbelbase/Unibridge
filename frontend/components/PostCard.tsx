"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/axios";
import ReportModal from "./ReportModal";

type Tag = { _id: string; name: string };
type Author = { _id?: string; name?: string; avatar?: string; role?: string; };

export type FeedItem = {
  _id: string;
  type: "post" | "blog";
  title: string;
  content: string; // post: plain text, blog: html
  tags?: Tag[];
  author?: Author;
  likesCount?: number;
  commentsCount?: number;
  likedBy?: string[];
  createdAt?: string;
};

const stripHtml = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const toPlainText = (post: FeedItem) => {
  if (post.type === "blog") return stripHtml(post.content);
  return String(post.content || "").trim();
};

const getExcerpt = (text: string, max = 220) => {
  const cleaned = text.trim().replace(/\s+/g, " ");
  if (cleaned.length <= max) return cleaned;
  return cleaned.slice(0, max).trim() + "…";
};

const minutesToRead = (text: string) => {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
};

export default function PostCard({ post }: { post: FeedItem }) {
  const { user, setUser } = useAuth();
  const router = useRouter();
  
  const [likes, setLikes] = useState(post.likesCount || 0);
  const [isLiked, setIsLiked] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  useEffect(() => {
    setLikes(post.likesCount || 0);
    if (user && post.likedBy) {
      setIsLiked(post.likedBy.includes(user._id));
    } else {
      setIsLiked(false);
    }

    if (user && user.bookmarks) {
      setIsBookmarked(user.bookmarks.includes(post._id));
    } else {
      setIsBookmarked(false);
    }
  }, [user, post]);

  const handleBookmark = async (e: React.MouseEvent) => {
    e.preventDefault(); // prevent link navigation
    e.stopPropagation();
    if (!user) return alert("Please log in to bookmark");

    const prev = isBookmarked;
    setIsBookmarked(!prev);
    
    // Optimistic context update
    const newBookmarks = prev 
      ? (user.bookmarks || []).filter(b => b !== post._id)
      : [...(user.bookmarks || []), post._id];
    
    setUser({ ...user, bookmarks: newBookmarks });

    try {
       await api.post(`/api/posts/${post._id}/bookmark`);
    } catch {
       setIsBookmarked(prev);
       const revertBookmarks = prev 
         ? [...(user.bookmarks || []), post._id]
         : (user.bookmarks || []).filter(b => b !== post._id);
       setUser({ ...user, bookmarks: revertBookmarks });
    }
  };

  const plain = toPlainText(post);
  const excerpt = getExcerpt(plain, post.type === "blog" ? 260 : 180);
  const readMin = minutesToRead(plain);

  const href = post.type === "blog" ? `/blog/${post._id}` : `/post/${post._id}`;

  return (
    <>
      <Link
        href={href}
        className='group block rounded-3xl border border-sky-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md'
      >
      <div className='flex items-center justify-between gap-3'>
        <span
          className={[
            "rounded-full px-3 py-1 text-xs font-bold border",
            post.type === "blog"
              ? "bg-sky-100 text-sky-900 border-sky-200"
              : "bg-slate-100 text-slate-800 border-slate-200",
          ].join(" ")}
        >
          {post.type === "blog" ? "Blog" : "Post"}
        </span>

        <span className='text-xs font-semibold text-slate-500'>~{readMin} min read</span>
      </div>

      <h3 className='mt-3 line-clamp-2 text-lg font-extrabold text-slate-900 group-hover:text-sky-700'>
        {post.title}
      </h3>

      <p className='mt-2 line-clamp-3 text-sm leading-6 text-slate-600'>{excerpt}</p>

      {post.tags?.length ? (
        <div className='mt-4 flex flex-wrap gap-2'>
          {post.tags.slice(0, 4).map((t) => (
            <span
              key={t._id}
              className='rounded-full border border-sky-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700'
            >
              {t.name}
            </span>
          ))}
          {post.tags.length > 4 && (
            <span className='text-xs font-semibold text-slate-500'>
              +{post.tags.length - 4}
            </span>
          )}
        </div>
      ) : null}

      <div className='mt-4 flex flex-wrap items-center justify-between border-t border-slate-100 pt-4 gap-4'>
        <div className="flex items-center gap-3">
            {/* Author */}
            <div 
              onClick={(e) => {
                 e.preventDefault();
                 e.stopPropagation();
                 if (post.author?._id) router.push(`/profile/${post.author._id}`);
              }}
              className='flex items-center gap-2 cursor-pointer group/author'
            >
              <div className="w-6 h-6 rounded-full overflow-hidden bg-slate-100 flex-shrink-0 ring-2 ring-transparent transition group-hover/author:ring-sky-200">
                {(post.author?._id === user?._id && user?.avatar) ? (
                   <img src={user.avatar} className="w-full h-full object-cover" alt="avatar" />
                ) : post.author?.avatar ? (
                   <img src={post.author.avatar} className="w-full h-full object-cover" alt="avatar" />
                ) : (
                   <span className="flex items-center justify-center w-full h-full text-[10px] font-bold text-slate-400">
                     {post.author?.name?.[0] || "?"}
                   </span>
                )}
              </div>
              <p className='text-xs font-semibold text-slate-500 bg-slate-50 px-2 py-1 rounded-md border border-slate-100 truncate max-w-[120px] sm:max-w-none transition group-hover/author:border-sky-200 group-hover/author:bg-sky-50 group-hover/author:text-sky-700'>
                {post.author?.name || "Anonymous"}
              </p>
            </div>
            
            {/* Engagement Icons */}
            <div className="flex items-center gap-3">
              <div 
                className={["flex items-center gap-1.5 text-xs font-bold", isLiked ? "text-rose-500" : "text-slate-400"].join(" ")}
              >
                  <svg className={isLiked ? "fill-current w-[18px] h-[18px]" : "w-[18px] h-[18px]"} viewBox={isLiked ? "0 0 20 20" : "0 0 24 24"} fill="none" stroke="currentColor" strokeWidth={isLiked ? 0 : 2} strokeLinecap="round" strokeLinejoin="round">
                      {isLiked ? (
                      <path d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" />
                      ) : (
                      <path d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                      )}
                  </svg>
                  {likes}
              </div>
              <div className="flex items-center gap-1 text-slate-400 text-xs font-bold hover:text-slate-600 transition">
                  <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  {post.commentsCount || 0}
              </div>

              <button 
                onClick={handleBookmark}
                className={["flex items-center gap-1 text-xs font-bold transition", isBookmarked ? "text-sky-500" : "text-slate-400 hover:text-sky-500"].join(" ")}
              >
                 <svg className={isBookmarked ? "fill-current w-[18px] h-[18px]" : "w-[18px] h-[18px]"} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={isBookmarked ? 0 : 2} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                 </svg>
              </button>

              <button 
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!user) return alert("Please log in to report");
                  setIsReportModalOpen(true);
                }}
                className="flex items-center gap-1 text-xs font-bold transition text-slate-400 hover:text-rose-500"
                title="Report Post"
              >
                 <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                 </svg>
              </button>
            </div>
        </div>

        <span className='text-xs font-bold text-sky-600 bg-sky-50 px-4 py-1.5 rounded-full group-hover:bg-sky-500 group-hover:text-white transition'>
          Read Details
        </span>
      </div>
      </Link>

      <ReportModal 
        postId={post._id} 
        isOpen={isReportModalOpen} 
        onClose={() => setIsReportModalOpen(false)} 
      />
    </>
  );
}
