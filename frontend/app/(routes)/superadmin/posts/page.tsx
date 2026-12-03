"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import api from "@/lib/axios";
import { useAuth } from "@/context/AuthContext";

type AdminPost = {
  _id: string;
  title: string;
  type: "post" | "blog";
  createdAt: string;
  commentsCount: number;
  author?: {
    _id?: string;
    name?: string;
    email?: string;
  } | null;
};

export default function SuperadminPostsPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [posts, setPosts] = useState<AdminPost[]>([]);
  const [pageLoading, setPageLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user && user.role !== "superadmin") {
      router.replace("/");
    }
  }, [loading, user, router]);

  const fetchPosts = async () => {
    try {
      setPageLoading(true);
      const res = await api.get("/api/admin/posts");
      if (res.data.success) {
        setPosts(res.data.posts || []);
      }
    } catch (error) {
      console.error("Failed to fetch posts", error);
      alert("Failed to load posts.");
    } finally {
      setPageLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === "superadmin") {
      fetchPosts();
    }
  }, [user]);

  const doDeletePost = async (postId: string) => {
    if (!confirm("Delete this post/blog and its comments?")) return;

    setActionLoadingId(postId);
    try {
      const res = await api.delete(`/api/admin/posts/${postId}`);
      if (res.data.success) {
        setPosts((prev) => prev.filter((p) => p._id !== postId));
      }
    } catch (error: any) {
      alert(error?.response?.data?.message || "Failed to delete post");
    } finally {
      setActionLoadingId(null);
    }
  };

  if (loading || pageLoading) {
    return (
      <div className='min-h-[calc(100vh-72px)] flex items-center justify-center text-slate-500'>
        Loading posts...
      </div>
    );
  }

  return (
    <div className='min-h-[calc(100vh-72px)] bg-slate-50/50 px-4 py-8 sm:px-6 lg:px-8'>
      <div className='mx-auto max-w-6xl'>
        <div className='mb-6 flex flex-wrap items-center justify-between gap-4'>
          <div>
            <h1 className='text-2xl font-black text-slate-900'>Superadmin Dashboard</h1>
            <p className='text-sm text-slate-500'>Manage posts and blogs</p>
          </div>

          <div className='flex items-center gap-2'>
            <Link
              href='/superadmin/users'
              className='rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700'
            >
              Users
            </Link>
            <Link
              href='/superadmin/posts'
              className='rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white'
            >
              Posts
            </Link>
            <Link
              href='/superadmin/reports'
              className='rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700'
            >
              Reports
            </Link>
          </div>
        </div>

        <div className='overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm'>
          <table className='min-w-full text-sm'>
            <thead className='bg-slate-100 text-left text-slate-700'>
              <tr>
                <th className='px-4 py-3'>Title</th>
                <th className='px-4 py-3'>Type</th>
                <th className='px-4 py-3'>Author</th>
                <th className='px-4 py-3'>Created</th>
                <th className='px-4 py-3'>Comments</th>
                <th className='px-4 py-3'>Actions</th>
              </tr>
            </thead>
            <tbody>
              {posts.map((p) => {
                const href = p.type === "blog" ? `/blog/${p._id}` : `/post/${p._id}`;
                return (
                  <tr key={p._id} className='border-t border-slate-100'>
                    <td className='px-4 py-3 font-semibold text-slate-900'>{p.title}</td>
                    <td className='px-4 py-3 uppercase text-xs font-bold text-slate-500'>
                      {p.type}
                    </td>
                    <td className='px-4 py-3 text-slate-600'>
                      <div className='font-semibold'>
                        {p.author?.name || "Deleted User"}
                      </div>
                      <div className='text-xs text-slate-500'>
                        {p.author?.email || "No email"}
                      </div>
                    </td>
                    <td className='px-4 py-3 text-slate-500'>
                      {new Date(p.createdAt).toLocaleDateString()}
                    </td>
                    <td className='px-4 py-3 text-slate-700'>{p.commentsCount || 0}</td>
                    <td className='px-4 py-3'>
                      <div className='flex flex-wrap gap-2'>
                        <Link
                          href={href}
                          className='rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700'
                        >
                          View
                        </Link>
                        <button
                          onClick={() => doDeletePost(p._id)}
                          disabled={actionLoadingId === p._id}
                          className='rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 disabled:opacity-50'
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {posts.length === 0 && (
            <div className='p-6 text-center text-slate-500'>No posts or blogs found.</div>
          )}
        </div>
      </div>
    </div>
  );
}
