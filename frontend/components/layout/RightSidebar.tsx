"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/axios";

export default function RightSidebar() {
  const [suggestedUsers, setSuggestedUsers] = useState<any[]>([]);
  const [loadingFollow, setLoadingFollow] = useState<Record<string, boolean>>({});
  const router = useRouter();
  const { user } = useAuth();

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const { data } = await api.get("/api/users");
        if (data?.success) {
          // Shuffle or select top 5 (currently we just slice first 5)
          setSuggestedUsers(data.users.slice(0, 5));
        }
      } catch (err) {
        console.error("Error fetching recommended users:", err);
      }
    };
    fetchUsers();
  }, []);

  const toggleFollow = async (userId: string, e: React.MouseEvent) => {
    e.stopPropagation(); // prevent clicking through to routing!
    try {
      setLoadingFollow(prev => ({ ...prev, [userId]: true }));
      const { data } = await api.patch(`/api/users/${userId}/follow`);
      if (data.success) {
        setSuggestedUsers(prev => prev.map(u => 
          u._id === userId ? { ...u, isFollowing: data.isFollowing } : u
        ));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingFollow(prev => ({ ...prev, [userId]: false }));
    }
  };

  return (
    <div className='sticky flex flex-col justify-between top-[72px] h-[calc(100vh-72px)] py-6'>
      {/* Suggested */}
      <section>
        <div className='mb-3 border-b border-slate-200 pb-3'>
          <p className='text-sm font-semibold text-slate-900'>Suggested</p>
          <p className='text-xs text-slate-500'>Creators to follow</p>
        </div>

        <div className='space-y-2'>
          {suggestedUsers.map((u) => (
            <div
              key={u._id}
              onClick={() => router.push(`/profile/${u._id}`)}
              className='flex items-center gap-3 rounded-2xl px-3 py-2 hover:bg-sky-50/60 cursor-pointer transition'
            >
              {u.avatar ? (
                <img src={u.avatar} alt={u.name} className='h-10 w-10 text-[10px] rounded-2xl object-cover bg-sky-100 ring-1 ring-sky-200' />
              ) : (
                <div className='h-10 w-10 flex items-center justify-center rounded-2xl bg-sky-100 text-sky-800 font-bold uppercase ring-1 ring-sky-200'>
                   {u.name.charAt(0)}
                </div>
              )}
              <div className='min-w-0 flex-1'>
                <p className='truncate text-sm font-semibold text-slate-900'>{u.name}</p>
                <p className='text-xs text-slate-500 capitalize'>{u.role || 'Member'}</p>
              </div>
              <button 
                onClick={(e) => toggleFollow(u._id, e)}
                disabled={loadingFollow[u._id]}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold shrink-0 transition-colors ${
                  u.isFollowing 
                    ? 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200' 
                    : 'border-sky-200 bg-white text-sky-900 hover:bg-sky-50'
                } disabled:opacity-50`}
              >
                {loadingFollow[u._id] ? "..." : u.isFollowing ? "Following" : "Follow"}
              </button>
            </div>
          ))}
        </div>
      </section>
      
      <div className="flex-1" />
    </div>
  );
}
