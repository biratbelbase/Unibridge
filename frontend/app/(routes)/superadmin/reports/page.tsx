"use client";

import { useState, useEffect, useMemo } from "react";
import api from "@/lib/axios";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Link from "next/link";

type Report = {
  _id: string;
  post: {
    _id: string;
    title: string;
    type: string;
  };
  reportedBy: {
    _id: string;
    name: string;
    email: string;
    avatar: string;
  };
  reason: string;
  details: string;
  status: "pending" | "reviewed";
  createdAt: string;
};

export default function AdminReportsPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "pending" | "reviewed">("pending");
  const router = useRouter();
  const { user } = useAuth();

  useEffect(() => {
    if (user && user.role !== "superadmin") {
      router.replace("/");
    }
  }, [user, router]);

  const fetchReports = async () => {
    try {
      setLoading(true);
      const res = await api.get("/api/admin/reports");
      if (res.data.success) {
        setReports(res.data.reports);
      }
    } catch (error) {
      console.error("Failed to fetch reports", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === "superadmin") {
      fetchReports();
    }
  }, [user]);

  const handleMarkReviewed = async (id: string) => {
    try {
      const res = await api.put(`/api/admin/reports/${id}/reviewed`);
      if (res.data.success) {
        setReports((prev) =>
          prev.map((r) => (r._id === id ? { ...r, status: "reviewed" } : r)),
        );
      }
    } catch (error) {
      console.error("Failed to mark reviewed", error);
      alert("Failed to mark as reviewed");
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!confirm("Are you sure you want to delete this content and all its comments?"))
      return;
    try {
      const res = await api.delete(`/api/admin/posts/${postId}`);
      if (res.data.success) {
        setReports((prev) =>
          prev.map((r) => (r.post?._id === postId ? { ...r, status: "reviewed" } : r)),
        );
        alert("Post deleted successfully.");
      }
    } catch (error) {
      console.error("Failed to delete post", error);
      alert("Failed to delete post");
    }
  };

  const stats = useMemo(() => {
    return {
      total: reports.length,
      pending: reports.filter((r) => r.status === "pending").length,
      reviewed: reports.filter((r) => r.status === "reviewed").length,
    };
  }, [reports]);

  const filteredReports = useMemo(() => {
    if (filter === "all") return reports;
    return reports.filter((r) => r.status === filter);
  }, [reports, filter]);

  if (loading) {
    return (
      <div className='flex min-h-[calc(100vh-72px)] items-center justify-center bg-slate-50/50'>
        <div className='flex flex-col items-center gap-4'>
          <div className='w-10 h-10 rounded-full border-4 border-sky-500 border-t-transparent animate-spin' />
          <p className='text-sm font-bold text-slate-500 tracking-wide uppercase'>
            Loading Reports...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className='min-h-[calc(100vh-72px)] bg-slate-50/50 pb-20'>
      {/* Header Section */}
      <div className='bg-white border-b border-slate-200 px-4 py-8 sm:px-6 lg:px-8 shadow-sm'>
        <div className='mx-auto max-w-5xl flex flex-col md:flex-row md:items-center justify-between gap-6'>
          <div>
            <div className='inline-flex items-center gap-2 px-3 py-1 bg-rose-50 text-rose-600 rounded-full text-xs font-bold uppercase tracking-wider mb-3'>
              <svg
                className='w-4 h-4'
                fill='none'
                viewBox='0 0 24 24'
                stroke='currentColor'
                strokeWidth={2}
              >
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  d='M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z'
                />
              </svg>
              Moderation Dashboard
            </div>
            <h1 className='text-3xl font-black text-slate-900 tracking-tight'>
              Community Reports
            </h1>
            <p className='mt-2 text-sm text-slate-500 max-w-xl leading-relaxed'>
              Monitor and moderate content reports from the community. Review flagged
              posts and take necessary actions to maintain community guidelines.
            </p>
          </div>

          {/* Stats Cards */}
          <div className='flex items-center gap-3'>
            <div className='bg-rose-50 border border-rose-100 rounded-2xl px-5 py-4 flex flex-col items-center min-w-28 shadow-sm'>
              <span className='text-3xl font-black text-rose-600'>{stats.pending}</span>
              <span className='text-[10px] font-bold text-rose-500 uppercase tracking-wider mt-1'>
                Pending
              </span>
            </div>
            <div className='bg-emerald-50 border border-emerald-100 rounded-2xl px-5 py-4 flex flex-col items-center min-w-28 shadow-sm'>
              <span className='text-3xl font-black text-emerald-600'>
                {stats.reviewed}
              </span>
              <span className='text-[10px] font-bold text-emerald-500 uppercase tracking-wider mt-1'>
                Reviewed
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className='mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8'>
        <div className='mb-6 flex items-center gap-2'>
          <Link
            href='/superadmin/users'
            className='rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700'
          >
            Users
          </Link>
          <Link
            href='/superadmin/posts'
            className='rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700'
          >
            Posts
          </Link>
          <Link
            href='/superadmin/reports'
            className='rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white'
          >
            Reports
          </Link>
        </div>

        {/* Tabs */}
        <div className='flex gap-2 mb-8 bg-slate-200/50 p-1.5 rounded-xl w-fit border border-slate-200 shadow-inner'>
          {(["pending", "reviewed", "all"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-6 py-2 rounded-lg text-sm font-bold capitalize transition-all duration-200 ${
                filter === tab
                  ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/50 transform scale-100"
                  : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Content */}
        {filteredReports.length === 0 ? (
          <div className='rounded-3xl border border-dashed border-slate-300 bg-white/50 p-16 text-center shadow-sm flex flex-col items-center justify-center'>
            <div className='w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mb-4'>
              <span className='text-4xl opacity-50'>🎉</span>
            </div>
            <h3 className='text-xl font-bold text-slate-800 mb-2'>
              No {filter !== "all" ? filter : ""} reports found
            </h3>
            <p className='text-slate-500 text-sm max-w-sm'>
              {filter === "pending"
                ? "You're all caught up! There are no pending reports requiring your attention right now."
                : "It looks like there's nothing to show here."}
            </p>
          </div>
        ) : (
          <div className='space-y-6'>
            {filteredReports.map((report) => (
              <div
                key={report._id}
                className={`rounded-3xl border p-6 shadow-sm transition-all duration-200 ${
                  report.status === "reviewed"
                    ? "border-emerald-100 bg-emerald-50/20 opacity-80"
                    : "border-slate-200 bg-white hover:shadow-md"
                }`}
              >
                <div className='flex flex-col gap-6 md:flex-row md:items-start md:justify-between'>
                  {/* Left Column: Report Info */}
                  <div className='flex-1 min-w-0'>
                    <div className='flex items-center gap-3 mb-4'>
                      {report.status === "pending" ? (
                        <span className='inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-rose-700 border border-rose-200'>
                          <span className='w-1.5 h-1.5 rounded-full bg-rose-500'></span>
                          Pending
                        </span>
                      ) : (
                        <span className='inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-700 border border-emerald-200'>
                          <svg
                            className='w-3 h-3'
                            fill='none'
                            viewBox='0 0 24 24'
                            stroke='currentColor'
                            strokeWidth={3}
                          >
                            <path
                              strokeLinecap='round'
                              strokeLinejoin='round'
                              d='M5 13l4 4L19 7'
                            />
                          </svg>
                          Reviewed
                        </span>
                      )}
                      <span className='text-xs font-semibold text-slate-400 flex items-center gap-1'>
                        <svg
                          className='w-3 h-3'
                          fill='none'
                          viewBox='0 0 24 24'
                          stroke='currentColor'
                          strokeWidth={2}
                        >
                          <path
                            strokeLinecap='round'
                            strokeLinejoin='round'
                            d='M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z'
                          />
                        </svg>
                        {new Date(report.createdAt).toLocaleString()}
                      </span>
                    </div>

                    <h3 className='text-xl font-bold text-slate-900 mb-2'>
                      Reason:{" "}
                      <span className='text-rose-600 underline decoration-rose-200 underline-offset-4'>
                        {report.reason}
                      </span>
                    </h3>

                    {report.details && (
                      <div className='text-sm text-slate-700 mb-6 bg-slate-50/80 p-4 rounded-2xl border border-slate-100'>
                        <span className='font-bold text-slate-900 mb-1.5 flex items-center gap-2'>
                          <svg
                            className='w-4 h-4 text-slate-400'
                            fill='none'
                            viewBox='0 0 24 24'
                            stroke='currentColor'
                            strokeWidth={2}
                          >
                            <path
                              strokeLinecap='round'
                              strokeLinejoin='round'
                              d='M4 6h16M4 12h16M4 18h7'
                            />
                          </svg>
                          Additional Details:
                        </span>
                        <p className='leading-relaxed'>{report.details}</p>
                      </div>
                    )}

                    <div className='grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6 pt-6 border-t border-slate-100'>
                      {/* Reported By */}
                      <div>
                        <p className='text-xs font-bold text-slate-400 uppercase tracking-wider mb-2'>
                          Reported By
                        </p>
                        <div className='flex items-center gap-3'>
                          <div className='w-10 h-10 rounded-full bg-slate-200 overflow-hidden shrink-0 border border-slate-300'>
                            {report.reportedBy?.avatar ? (
                              <img
                                src={report.reportedBy.avatar}
                                alt={report.reportedBy.name}
                                className='w-full h-full object-cover'
                              />
                            ) : (
                              <span className='flex items-center justify-center h-full w-full text-slate-500 font-bold'>
                                {report.reportedBy?.name?.[0]}
                              </span>
                            )}
                          </div>
                          <div className='min-w-0'>
                            <p className='text-sm font-bold text-slate-900 truncate'>
                              {report.reportedBy?.name}
                            </p>
                            <p className='text-xs text-slate-500 truncate'>
                              {report.reportedBy?.email}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Target Content */}
                      <div>
                        <p className='text-xs font-bold text-slate-400 uppercase tracking-wider mb-2'>
                          Target Content
                        </p>
                        {report.post ? (
                          <Link
                            href={
                              report.post.type === "blog"
                                ? `/blog/${report.post._id}`
                                : `/post/${report.post._id}`
                            }
                            className='group flex flex-col items-start gap-1 p-2 -ml-2 rounded-xl hover:bg-sky-50 transition-colors'
                          >
                            <span className='inline-block px-2 py-0.5 rounded-md bg-sky-100 text-sky-700 text-[10px] font-bold uppercase tracking-wider'>
                              {report.post.type}
                            </span>
                            <span className='text-sm font-bold text-slate-800 group-hover:text-sky-700 transition-colors line-clamp-1'>
                              {report.post.title}
                            </span>
                          </Link>
                        ) : (
                          <div className='flex items-center gap-2 p-2 -ml-2 text-slate-400 italic text-sm'>
                            <svg
                              className='w-4 h-4'
                              fill='none'
                              viewBox='0 0 24 24'
                              stroke='currentColor'
                              strokeWidth={2}
                            >
                              <path
                                strokeLinecap='round'
                                strokeLinejoin='round'
                                d='M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16'
                              />
                            </svg>
                            Content was deleted
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Actions */}
                  <div className='flex flex-col gap-3 min-w-40 pt-2'>
                    {report.status === "pending" && (
                      <button
                        onClick={() => handleMarkReviewed(report._id)}
                        className='w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-600 hover:shadow transition-all active:scale-95'
                      >
                        <svg
                          className='w-4 h-4'
                          fill='none'
                          viewBox='0 0 24 24'
                          stroke='currentColor'
                          strokeWidth={2.5}
                        >
                          <path
                            strokeLinecap='round'
                            strokeLinejoin='round'
                            d='M5 13l4 4L19 7'
                          />
                        </svg>
                        Mark Reviewed
                      </button>
                    )}

                    {report.post && (
                      <>
                        {report.status === "pending" && (
                          <button
                            onClick={() => handleDeletePost(report.post._id)}
                            className='w-full flex items-center justify-center gap-2 rounded-xl bg-white border border-rose-200 px-4 py-3 text-sm font-bold text-rose-600 shadow-sm hover:bg-rose-50 hover:border-rose-300 transition-all active:scale-95'
                          >
                            <svg
                              className='w-4 h-4'
                              fill='none'
                              viewBox='0 0 24 24'
                              stroke='currentColor'
                              strokeWidth={2}
                            >
                              <path
                                strokeLinecap='round'
                                strokeLinejoin='round'
                                d='M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16'
                              />
                            </svg>
                            Delete Post
                          </button>
                        )}

                        <Link
                          href={
                            report.post.type === "blog"
                              ? `/blog/${report.post._id}`
                              : `/post/${report.post._id}`
                          }
                          className='w-full flex items-center justify-center gap-2 rounded-xl bg-white border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-50 transition-all active:scale-95 text-center mt-auto'
                        >
                          <svg
                            className='w-4 h-4'
                            fill='none'
                            viewBox='0 0 24 24'
                            stroke='currentColor'
                            strokeWidth={2}
                          >
                            <path
                              strokeLinecap='round'
                              strokeLinejoin='round'
                              d='M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14'
                            />
                          </svg>
                          View Content
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
