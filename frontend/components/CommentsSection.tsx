"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import api from "@/lib/axios";
import { useAuth } from "@/context/AuthContext";
import clsx from "clsx";

type User = {
  _id: string;
  name: string;
  avatar: string;
  role: string;
};

export type CommentItem = {
  _id: string;
  content: string;
  user: User;
  replies: CommentItem[];
  createdAt: string;
};

export default function CommentsSection({
  postId,
  postAuthorId,
  initialComments,
}: {
  postId: string;
  postAuthorId: string;
  initialComments: CommentItem[];
}) {
  const { user: currentUser } = useAuth();

  const [comments, setComments] = useState<CommentItem[]>(initialComments);
  const [content, setContent] = useState("");
  const [replyBoxId, setReplyBoxId] = useState<string | null>(null);

  // FIXED: per-comment reply state
  const [replyContentMap, setReplyContentMap] = useState<Record<string, string>>(
    {}
  );

  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editContentMap, setEditContentMap] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setComments(initialComments);
  }, [initialComments]);

  const submitComment = async (
    parentCommentId: string | null = null,
    localContent: string
  ) => {
    if (!localContent.trim() || !currentUser || loading) return;

    setLoading(true);

    try {
      const res = await api.post(
        `/api/posts/${postId}/comments`,
        {
          content: localContent.trim(),
          parentCommentId,
        }
      );

      const data = res.data;

      if (data.success) {
        if (!parentCommentId) {
          setComments((prev) => [data.comment, ...prev]);
          setContent("");
        } else {
          const addReply = (list: CommentItem[]): CommentItem[] => {
            return list.map((c) => {
              if (c._id === parentCommentId) {
                return {
                  ...c,
                  replies: [data.comment, ...(c.replies || [])],
                };
              }

              if (c.replies?.length) {
                return {
                  ...c,
                  replies: addReply(c.replies),
                };
              }

              return c;
            });
          };

          setComments((prev) => addReply(prev));

          setReplyBoxId(null);

          setReplyContentMap((prev) => ({
            ...prev,
            [parentCommentId]: "",
          }));
        }
      }
    } catch (err) {
      console.error("submitComment error:", err);
    } finally {
      setLoading(false);
    }
  };

  const removeCommentFromState = (list: CommentItem[], idToRemove: string[]): CommentItem[] => {
    return list
      .filter((c) => !idToRemove.includes(c._id))
      .map((c) => ({
        ...c,
        replies: c.replies ? removeCommentFromState(c.replies, idToRemove) : [],
      }));
  };

  const updateCommentInState = (
    list: CommentItem[],
    idToUpdate: string,
    newContent: string
  ): CommentItem[] => {
    return list.map((c) => {
      if (c._id === idToUpdate) {
        return { ...c, content: newContent };
      }
      if (c.replies?.length) {
        return {
          ...c,
          replies: updateCommentInState(c.replies, idToUpdate, newContent),
        };
      }
      return c;
    });
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!confirm("Are you sure you want to delete this comment?")) return;
    try {
      // Determine if it's admin delete or normal delete
      const endpoint = currentUser?.role === "superadmin" 
        ? `/api/admin/posts/${postId}/comments/${commentId}`
        : `/api/posts/${postId}/comments/${commentId}`;

      const res = await api.delete(endpoint);
      if (res.data.success) {
        // backend returns deletedIds array (comment + its replies)
        setComments((prev) => removeCommentFromState(prev, res.data.deletedIds));
      }
    } catch (err) {
      console.error("deleteComment error", err);
    }
  };

  const handleEditComment = async (commentId: string) => {
    const newContent = editContentMap[commentId];
    if (!newContent?.trim() || loading) return;

    setLoading(true);
    try {
      const res = await api.put(`/api/posts/${postId}/comments/${commentId}`, {
        content: newContent.trim(),
      });
      if (res.data.success) {
        setComments((prev) => updateCommentInState(prev, commentId, res.data.comment.content));
        setEditingCommentId(null);
      }
    } catch (err) {
      console.error("updateComment error", err);
    } finally {
      setLoading(false);
    }
  };

  // FIX: safe recursive count
  const countComments = (list: CommentItem[]): number => {
    return list.reduce((acc, c) => {
      return acc + 1 + (c.replies ? countComments(c.replies) : 0);
    }, 0);
  };

  const CommentNode = ({
    c,
    isReply = false,
    depth = 0,
  }: {
    c: CommentItem;
    isReply?: boolean;
    depth?: number;
  }) => {
    if (depth > 3) return null; // prevent deep nesting crash

    const isAuthor = c.user?._id === postAuthorId;
    const isCommentOwner = c.user?._id === currentUser?._id;

    return (
      <div
        className={clsx(
          "flex gap-3",
          isReply ? "mt-4" : "mt-6 border-t border-slate-100 pt-6"
        )}
      >
        {/* Avatar */}
        <Link href={`/profile/${c.user._id}`} className="relative flex-shrink-0 block hover:opacity-80 transition cursor-pointer">
          <div className="w-10 h-10 rounded-full bg-slate-200 overflow-hidden border border-slate-300 flex items-center justify-center">
            {c.user?._id === currentUser?._id && currentUser?.avatar ? (
              <img
                src={currentUser.avatar}
                className="w-full h-full object-cover"
                alt={c.user?.name}
              />
            ) : c.user?.avatar ? (
              <img
                src={c.user.avatar}
                className="w-full h-full object-cover"
                alt={c.user?.name}
              />
            ) : (
              <span className="text-sm font-bold text-slate-500">
                {c.user?.name?.[0] || "?"}
              </span>
            )}
          </div>

          {/* badge */}
          {isAuthor ? (
            <span className="absolute -top-1 -right-2 px-1 py-0.5 rounded text-[8px] font-bold bg-sky-100 text-sky-600">
              Author
            </span>
          ) : (
            c.user?.role && (
              <span className="absolute -top-1 -right-2 px-1 py-0.5 rounded text-[8px] font-bold bg-slate-100 text-slate-500">
                {c.user.role}
              </span>
            )
          )}
        </Link>

        {/* Content */}
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <Link href={`/profile/${c.user._id}`} className="font-bold text-sm hover:text-sky-600 transition decoration-sky-500 hover:underline">
               {c.user?.name}
            </Link>

            <span className="text-xs text-slate-400 ml-auto">
              {new Date(c.createdAt).toLocaleDateString()}
            </span>
          </div>

          {editingCommentId === c._id ? (
            <div className="mt-2">
              <textarea
                value={editContentMap[c._id] ?? c.content}
                onChange={(e) =>
                  setEditContentMap((prev) => ({
                    ...prev,
                    [c._id]: e.target.value,
                  }))
                }
                className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                rows={2}
              />
              <div className="flex gap-2 mt-2">
                <button
                  onClick={() => handleEditComment(c._id)}
                  disabled={loading}
                  className="px-3 py-1 bg-sky-500 text-white rounded text-xs font-bold"
                >
                  Save
                </button>
                <button
                  onClick={() => setEditingCommentId(null)}
                  className="px-3 py-1 bg-slate-200 text-slate-700 rounded text-xs font-bold"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-700 whitespace-pre-wrap">
              {c.content}
            </p>
          )}

          <div className="flex items-center gap-3 mt-2">
            {/* Reply button */}
            {depth < 2 && (
              <button
                onClick={() =>
                  setReplyBoxId(replyBoxId === c._id ? null : c._id)
                }
                className="text-xs font-bold text-slate-400 hover:text-sky-500"
              >
                Reply
              </button>
            )}

            {isCommentOwner && (
              <button
                onClick={() => {
                  setEditingCommentId(c._id);
                  setEditContentMap((prev) => ({ ...prev, [c._id]: c.content }));
                }}
                className="text-xs font-bold text-slate-400 hover:text-sky-500"
              >
                Edit
              </button>
            )}

            {(isCommentOwner || currentUser?.role === "superadmin") && (
              <button
                onClick={() => handleDeleteComment(c._id)}
                className="text-xs font-bold text-slate-400 hover:text-rose-500"
              >
                Delete
              </button>
            )}
          </div>

          {/* Reply box (FIXED INPUT BUG HERE) */}
          {replyBoxId === c._id && depth < 2 && (
            <div className="mt-3 flex gap-2">
              <input
                value={replyContentMap[c._id] ?? ""}
                onChange={(e) =>
                  setReplyContentMap((prev) => ({
                    ...prev,
                    [c._id]: e.target.value,
                  }))
                }
                type="text"
                placeholder={`Reply to ${c.user?.name}...`}
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-3xl"
              />

              <button
                disabled={loading || !replyContentMap[c._id]?.trim()}
                onClick={() =>
                  submitComment(c._id, replyContentMap[c._id] || "")
                }
                className="px-5 py-2 bg-sky-500 text-white rounded-3xl text-sm disabled:opacity-50"
              >
                Send
              </button>
            </div>
          )}

          {/* replies */}
          {c.replies?.length > 0 && (
            <div className="pl-4 border-l-2 border-slate-100 mt-2">
              {c.replies.map((r) => (
                <div key={r._id}>
                  {CommentNode({
                    c: r,
                    isReply: true,
                    depth: depth + 1,
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="mt-8">
      <h3 className="text-lg font-bold mb-6">
        Comments ({countComments(comments)})
      </h3>

      {/* main comment */}
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Share your thoughts..."
        rows={3}
        className="w-full border border-slate-300 rounded-2xl p-4 text-sm"
      />

      <div className="flex justify-end mt-2">
        <button
          onClick={() => submitComment(null, content)}
          disabled={loading || !content.trim() || !currentUser}
          className="bg-sky-500 text-white px-6 py-2 rounded-full text-sm font-bold disabled:opacity-50"
        >
          {loading ? "Posting..." : "Comment"}
        </button>
      </div>

      {/* comments */}
      <div>
        {comments.length === 0 ? (
          <p className="text-sm text-slate-400 mt-6 text-center">
            Be the first to comment!
          </p>
        ) : (
          comments.map((c) => (
            <div key={c._id}>
              {CommentNode({ c })}
            </div>
          ))
        )}
      </div>
    </div>
  );
}