"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import CommentsSection, { CommentItem } from "@/components/CommentsSection";
import { FeedItem } from "@/components/PostCard";
import ReportModal from "@/components/ReportModal";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/axios";

export default function PostPage() {
  const { id } = useParams() as { id: string };
  const [post, setPost] = useState<FeedItem | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const { user } = useAuth();
  const [likes, setLikes] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  useEffect(() => {
    const fetchPost = async () => {
      try {
        const res = await fetch(
          `/api/posts/${id}`,
          { cache: "no-store" },
        );
        const data = await res.json();
        if (data.success) {
          setPost(data.post);
          setLikes(data.post.likesCount || 0);
        }

        const commentsRes = await fetch(
          `/api/posts/${id}/comments`,
          { cache: "no-store" },
        );
        const commentsData = await commentsRes.json();
        if (commentsData.success) {
          setComments(commentsData.comments);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchPost();
  }, [id]);

  useEffect(() => {
    if (post && user) {
      setIsLiked(post.likedBy?.includes(user._id) || false);
    }
  }, [post, user]);

  const handleUpvote = async () => {
    if (!user) return alert("Please login to upvote");
    setIsLiked(!isLiked);
    setLikes((prev) => (isLiked ? Math.max(0, prev - 1) : prev + 1));
    try {
      const res = await api.post(`/api/posts/${id}/upvote`);
      const data = res.data;
      if (data.success) {
        setLikes(data.likesCount);
        setIsLiked(data.isLiked);
      }
    } catch (err) {}
  };

  const handleDeletePost = async () => {
    if (!confirm("Are you sure you want to delete this post?")) return;
    try {
      const res = await api.delete(`/api/posts/${id}`);
      if (res.data.success) {
        router.push("/");
      }
    } catch (err) {
      alert("Failed to delete post");
    }
  };

  if (loading)
    return (
      <div className="p-10 text-center text-slate-500 font-bold animate-pulse">
        Loading post...
      </div>
    );
  if (!post)
    return (
      <div className="p-10 text-center text-slate-500 font-bold">
        Post not found
      </div>
    );

  return (
    <div className="min-h-[calc(100vh-64px)] w-full pb-10">
      <div className="mx-auto max-w-3xl px-4 mt-6">
        {/* Back tracking */}
        <button
          onClick={() => router.back()}
          className="mb-6 flex items-center text-sm font-bold text-slate-400 hover:text-slate-600 transition"
        >
          <svg
            className="w-4 h-4 mr-1"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15 19l-7-7 7-7"
            />
          </svg>
          Back
        </button>

        {/* Original Post Main Segment */}
        <div className="bg-white rounded-3xl border border-sky-100 p-4 sm:p-8 shadow-sm overflow-hidden">
          <div className="flex items-start justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full border border-slate-200 bg-slate-100 flex items-center justify-center overflow-hidden">
                {post.author?.avatar ? (
                  <img
                    src={post.author.avatar}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="font-bold text-slate-400">
                    {post.author?.name?.charAt(0)}
                  </span>
                )}
              </div>
              <div>
                <p className="font-bold text-slate-900">
                  {post.author?.name || "Anonymous"}
                </p>
                <p className="text-xs text-slate-400 font-semibold">
                  {new Date(post.createdAt || "").toLocaleDateString()} •{" "}
                  {post.type === "blog" ? "Blog" : "Post"}
                </p>
              </div>
            </div>

            {user?._id === post.author?._id && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const cacheData = {
                      _id: post._id,
                      title: post.title,
                      content: post.content,
                      tags: post.tags,
                      type: post.type,
                      author: post.author,
                      ...(post as any).image && { image: (post as any).image },
                      ...(post as any).category && { category: (post as any).category }
                    };
                    sessionStorage.setItem(`edit-${post.type}-${post._id}`, JSON.stringify(cacheData));
                    router.push(`/edit/${post.type}/${post._id}`);
                  }}
                  className="text-xs font-bold text-slate-500 hover:text-sky-600 bg-slate-100 hover:bg-sky-50 px-3 py-1.5 rounded-lg transition"
                >
                  Edit
                </button>
                <button
                  onClick={handleDeletePost}
                  className="text-xs font-bold text-rose-500 hover:text-white bg-rose-50 hover:bg-rose-500 px-3 py-1.5 rounded-lg transition"
                >
                  Delete
                </button>
              </div>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-6 leading-tight">
            {post.title}
          </h1>

          {post.type === "blog" ? (
            <div
              className="prose prose-sky max-w-none text-slate-700 leading-relaxed break-words overflow-hidden [&_*]:max-w-full [&_img]:h-auto [&_pre]:overflow-x-auto [&_code]:break-words"
              dangerouslySetInnerHTML={{ __html: post.content }}
            />
          ) : (
            <p className="text-slate-700 leading-relaxed whitespace-pre-wrap break-words overflow-hidden">
              {post.content}
            </p>
          )}

          {post.tags?.length ? (
            <div className="mt-8 flex flex-wrap gap-2 pt-6 border-t border-slate-100">
              {post.tags.map((t) => (
                <span
                  key={t._id}
                  className="rounded-full border border-sky-200 bg-sky-50/50 px-4 py-1.5 text-xs font-bold text-sky-700"
                >
                  #{t.name}
                </span>
              ))}
            </div>
          ) : (
            <div className="mt-8 pt-6 border-t border-slate-100"></div>
          )}

          {/* Upvotes bar purely interactive */}
          <div className="mt-6 flex items-center gap-4">
            <button
              onClick={handleUpvote}
              className={[
                "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border transition",
                isLiked
                  ? "border-rose-200 bg-rose-50 text-rose-500"
                  : "border-slate-200 text-slate-500 hover:bg-slate-50",
              ].join(" ")}
            >
              <svg
                className={isLiked ? "fill-current w-5 h-5" : "w-5 h-5"}
                viewBox={isLiked ? "0 0 20 20" : "0 0 24 24"}
                fill="none"
                stroke="currentColor"
                strokeWidth={isLiked ? 0 : 2}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {isLiked ? (
                  <path d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" />
                ) : (
                  <path d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                )}
              </svg>
              {likes} {likes === 1 ? "Like" : "Likes"}
            </button>
            <button
              onClick={() => {
                if (!user) return alert("Please log in to report");
                setIsReportModalOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition ml-auto"
              title="Report Post"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              Report
            </button>
          </div>
        </div>

        <CommentsSection
          postId={post._id}
          postAuthorId={post.author?._id || ""}
          initialComments={comments}
        />
      </div>

      {post && (
        <ReportModal 
          postId={post._id} 
          isOpen={isReportModalOpen} 
          onClose={() => setIsReportModalOpen(false)} 
        />
      )}
    </div>
  );
}
