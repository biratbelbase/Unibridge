"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import api from "@/lib/axios";
import { useAuth } from "@/context/AuthContext";

type AdminUser = {
  _id: string;
  name: string;
  email: string;
  role: string;
  isSuspended: boolean;
  createdAt: string;
};

export default function SuperadminUsersPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [pageLoading, setPageLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user && user.role !== "superadmin") {
      router.replace("/");
    }
  }, [loading, user, router]);

  const fetchUsers = async () => {
    try {
      setPageLoading(true);
      const res = await api.get("/api/admin/users");
      if (res.data.success) {
        setUsers(res.data.users || []);
      }
    } catch (error) {
      console.error("Failed to fetch users", error);
      alert("Failed to load users.");
    } finally {
      setPageLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === "superadmin") {
      fetchUsers();
    }
  }, [user]);

  const doSuspend = async (id: string) => {
    if (!confirm("Suspend this user?")) return;
    setActionLoadingId(id);
    try {
      const res = await api.put(`/api/admin/users/${id}/suspend`);
      if (res.data.success) {
        setUsers((prev) =>
          prev.map((u) => (u._id === id ? { ...u, isSuspended: true } : u)),
        );
      }
    } catch (error: any) {
      alert(error?.response?.data?.message || "Failed to suspend user");
    } finally {
      setActionLoadingId(null);
    }
  };

  const doUnsuspend = async (id: string) => {
    if (!confirm("Unsuspend this user?")) return;
    setActionLoadingId(id);
    try {
      const res = await api.put(`/api/admin/users/${id}/unsuspend`);
      if (res.data.success) {
        setUsers((prev) =>
          prev.map((u) => (u._id === id ? { ...u, isSuspended: false } : u)),
        );
      }
    } catch (error: any) {
      alert(error?.response?.data?.message || "Failed to unsuspend user");
    } finally {
      setActionLoadingId(null);
    }
  };

  const doDelete = async (id: string) => {
    if (!confirm("Delete this user? This will also remove related posts/comments."))
      return;
    setActionLoadingId(id);
    try {
      const res = await api.delete(`/api/admin/users/${id}`);
      if (res.data.success) {
        setUsers((prev) => prev.filter((u) => u._id !== id));
      }
    } catch (error: any) {
      alert(error?.response?.data?.message || "Failed to delete user");
    } finally {
      setActionLoadingId(null);
    }
  };

  const stats = useMemo(() => {
    return {
      total: users.length,
      suspended: users.filter((u) => u.isSuspended).length,
      active: users.filter((u) => !u.isSuspended).length,
    };
  }, [users]);

  if (loading || pageLoading) {
    return (
      <div className='min-h-[calc(100vh-72px)] flex items-center justify-center text-slate-500'>
        Loading users...
      </div>
    );
  }

  return (
    <div className='min-h-[calc(100vh-72px)] bg-slate-50/50 px-4 py-8 sm:px-6 lg:px-8'>
      <div className='mx-auto max-w-6xl'>
        <div className='mb-6 flex flex-wrap items-center justify-between gap-4'>
          <div>
            <h1 className='text-2xl font-black text-slate-900'>Superadmin Dashboard</h1>
            <p className='text-sm text-slate-500'>Manage users</p>
          </div>

          <div className='flex items-center gap-2'>
            <Link
              href='/superadmin/users'
              className='rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white'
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
              className='rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700'
            >
              Reports
            </Link>
          </div>
        </div>

        <div className='mb-4 flex gap-3 text-sm'>
          <span className='rounded-full bg-white px-3 py-1 border border-slate-200'>
            Total: {stats.total}
          </span>
          <span className='rounded-full bg-white px-3 py-1 border border-slate-200'>
            Active: {stats.active}
          </span>
          <span className='rounded-full bg-white px-3 py-1 border border-slate-200'>
            Suspended: {stats.suspended}
          </span>
        </div>

        <div className='overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm'>
          <table className='min-w-full text-sm'>
            <thead className='bg-slate-100 text-left text-slate-700'>
              <tr>
                <th className='px-4 py-3'>Name</th>
                <th className='px-4 py-3'>Email</th>
                <th className='px-4 py-3'>Role</th>
                <th className='px-4 py-3'>Status</th>
                <th className='px-4 py-3'>Created</th>
                <th className='px-4 py-3'>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isSelf = u._id === user?._id;
                const isSuperadmin = u.role === "superadmin";
                const disableActions =
                  isSelf || isSuperadmin || actionLoadingId === u._id;

                return (
                  <tr key={u._id} className='border-t border-slate-100'>
                    <td className='px-4 py-3 font-semibold text-slate-900'>{u.name}</td>
                    <td className='px-4 py-3 text-slate-600'>{u.email}</td>
                    <td className='px-4 py-3 uppercase text-xs font-bold text-slate-500'>
                      {u.role}
                    </td>
                    <td className='px-4 py-3'>
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-bold ${u.isSuspended ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"}`}
                      >
                        {u.isSuspended ? "Suspended" : "Active"}
                      </span>
                    </td>
                    <td className='px-4 py-3 text-slate-500'>
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className='px-4 py-3'>
                      <div className='flex flex-wrap gap-2'>
                        {!u.isSuspended ? (
                          <button
                            onClick={() => doSuspend(u._id)}
                            disabled={disableActions}
                            className='rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700 disabled:opacity-50'
                          >
                            Suspend
                          </button>
                        ) : (
                          <button
                            onClick={() => doUnsuspend(u._id)}
                            disabled={disableActions}
                            className='rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 disabled:opacity-50'
                          >
                            Unsuspend
                          </button>
                        )}

                        <button
                          onClick={() => doDelete(u._id)}
                          disabled={disableActions}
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

          {users.length === 0 && (
            <div className='p-6 text-center text-slate-500'>No users found.</div>
          )}
        </div>
      </div>
    </div>
  );
}
