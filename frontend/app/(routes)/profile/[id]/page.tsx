"use client";

import { useEffect, useState, Suspense } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import api from "@/lib/axios";
import { useAuth } from "@/context/AuthContext";
import { useSocket } from "@/context/SocketContext";
import PostCard, { FeedItem } from "@/components/PostCard";
import Navbar from "@/components/Navbar";

type ProfileUser = {
  _id: string;
  name: string;
  email: string;
  role: string;
  avatar: string;
  bio: string;
  department?: string;
  graduationYear?: number;
  totalPosts: number;
  bookmarksCount: number;
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  createdAt: string;
};

function ProfileContent() {
  const { id } = useParams() as { id: string };
  const { user: currentUser, refresh } = useAuth();
  const { socket } = useSocket();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [profile, setProfile] = useState<ProfileUser | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);

  // Sync profile counters via Sockets
  useEffect(() => {
    if (!socket) return;
    const handleFollowChange = (data: any) => {
      console.log("Socket: Follow change received", data);
      if (!data) return;
      setProfile((prev) => {
        if (!prev) return prev;
        let update = false;
        const newProfile = { ...prev };
        
        // Use String() mapping to guarantee type-safety on ObjectIds crossing JSON
        if (String(data.targetId) === String(prev._id)) { 
           newProfile.followersCount = data.targetFollowersCount; 
           update = true; 
        }
        if (String(data.sourceId) === String(prev._id)) { 
           newProfile.followingCount = data.sourceFollowingCount; 
           update = true; 
        }
        
        if (update) console.log("Socket: Synchronized internal profile stats successfully!");
        return update ? newProfile : prev;
      });
    };
    socket.on("user_follow_change", handleFollowChange);
    return () => { socket.off("user_follow_change", handleFollowChange); };
  }, [socket]);

  const initialTab = searchParams.get("tab") === "bookmarks" ? "bookmarks" : "posts";
  const [activeTab, setActiveTab] = useState<"posts" | "bookmarks">(initialTab);
  
  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab === "bookmarks" || tab === "posts") {
      setActiveTab(tab);
    }
  }, [searchParams]);

  const [items, setItems] = useState<FeedItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [itemsError, setItemsError] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [editBio, setEditBio] = useState("");
  const [editAvatarFile, setEditAvatarFile] = useState<File | null>(null);
  const [editAvatarPreview, setEditAvatarPreview] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [showModal, setShowModal] = useState<"followers" | "following" | null>(null);
  const [modalUsers, setModalUsers] = useState<any[]>([]);
  const [loadingModal, setLoadingModal] = useState(false);
  const [followLoading, setFollowLoading] = useState<Record<string, boolean>>({});

  const fetchFollowData = async (type: "followers" | "following") => {
    setShowModal(type);
    setLoadingModal(true);
    setModalUsers([]);
    try {
      const { data } = await api.get(`/api/users/${id}/${type}`);
      setModalUsers(data[type]);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingModal(false);
    }
  };

  const handleToggleFollow = async (targetId: string, isProfileToggle = false) => {
    if (!currentUser) return alert("Please login to follow");
    try {
      setFollowLoading(prev => ({ ...prev, [targetId]: true }));
      const { data } = await api.patch(`/api/users/${targetId}/follow`);
      
      if (data.success) {
        if (isProfileToggle) {
          setProfile(prev => prev ? { 
            ...prev, 
            isFollowing: data.isFollowing,
            followersCount: data.targetFollowersCount 
          } : null);
        } else {
          setModalUsers(prev => prev.map(u => 
            u._id === targetId ? { ...u, isFollowing: data.isFollowing } : u
          ));
          if (targetId === profile?._id) { 
             setProfile(prev => prev ? { 
               ...prev, 
               isFollowing: data.isFollowing,
               followersCount: data.targetFollowersCount 
             } : null);
          }
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setFollowLoading(prev => ({ ...prev, [targetId]: false }));
    }
  };

  useEffect(() => {
    if (!id && !currentUser) return; // wait

    const fetchProfile = async () => {
      try {
        setLoadingProfile(true);
        const { data } = await api.get(`/api/users/${id}`);
        setProfile(data.user);
      } catch (err: any) {
        console.error(err);
      } finally {
        setLoadingProfile(false);
      }
    };

    fetchProfile();
  }, [id, currentUser]);

  useEffect(() => {
    if (!profile) return;

    const fetchItems = async () => {
      try {
        setLoadingItems(true);
        setItemsError(null);
        if (activeTab === "posts") {
          const { data } = await api.get(`/api/users/${id}/posts`);
          setItems(data.posts);
        } else {
          const { data } = await api.get(`/api/users/${id}/bookmarks`);
          setItems(data.bookmarks);
        }
      } catch (err: any) {
        setItemsError(err?.response?.data?.message || `Failed to fetch ${activeTab}`);
      } finally {
        setLoadingItems(false);
      }
    };

    fetchItems();
  }, [id, activeTab, profile?._id]);

  const handleEditClick = () => {
    setEditBio(profile?.bio || "");
    setEditAvatarPreview(profile?.avatar || null);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditAvatarFile(null);
    setEditAvatarPreview(null);
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setEditAvatarFile(file);
      setEditAvatarPreview(URL.createObjectURL(file));
    }
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      const formData = new FormData();
      formData.append("bio", editBio);
      if (editAvatarFile) {
        formData.append("avatar", editAvatarFile);
      }
      const { data } = await api.put("/api/users/profile", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      setProfile(prev => prev ? { ...prev, bio: data.user.bio, avatar: data.user.avatar } : data.user);
      setIsEditing(false);
      setEditAvatarFile(null);
      await refresh();
    } catch (err: any) {
      console.error(err);
      alert("Failed to update profile");
    } finally {
      setIsSaving(false);
    }
  };

  if (loadingProfile) {
    return (
      <div className="w-full min-h-[50vh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-sky-500 border-t-transparent animate-spin" />
          <p className="text-sm font-semibold text-slate-400">Loading profile...</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="p-10 text-center">
        <p className="text-lg font-bold text-slate-800">User not found</p>
        <button onClick={() => router.push("/")} className="mt-4 text-sm font-bold text-sky-600 hover:text-sky-500">Go Home</button>
      </div>
    );
  }

  const isMe = id === "me" || currentUser?._id === profile._id;

  return (
    <div className="flex flex-col">
      {/* Navbar */}
      <Navbar />
      {/* Profile Header */}
        <div className="w-full max-w-5xl mx-auto pb-20 px-4 mt-8">
      {/* HEADER SECTION */}
      <div className="bg-white rounded-3xl border border-sky-100 p-8 shadow-sm mb-6 flex flex-col items-center relative">
        {isMe && !isEditing && (
          <button 
            onClick={handleEditClick}
            className="absolute top-4 right-4 px-4 py-2 bg-sky-50 text-sky-600 font-bold text-sm rounded-full hover:bg-sky-100 transition-colors"
          >
            Edit Profile
          </button>
        )}

        <div className="relative mb-4">
          <div className="w-24 h-24 rounded-full border-4 border-slate-50 bg-slate-100 flex items-center justify-center overflow-hidden shadow-sm relative">
            {isEditing ? (
              editAvatarPreview ? (
                <img src={editAvatarPreview} className="w-full h-full object-cover" alt="Avatar preview" />
              ) : (isMe && currentUser?.avatar) ? (
                <img src={currentUser.avatar} className="w-full h-full object-cover" alt="Avatar" />
              ) : profile.avatar ? (
                <img src={profile.avatar} className="w-full h-full object-cover" alt="Avatar" />
              ) : (
                <span className="text-3xl font-bold text-slate-400">{profile.name.charAt(0)}</span>
              )
            ) : (
              (isMe && currentUser?.avatar) ? (
                <img src={currentUser.avatar} className="w-full h-full object-cover" alt="Avatar" />
              ) : profile.avatar ? (
                <img src={profile.avatar} className="w-full h-full object-cover" alt="Avatar" />
              ) : (
                <span className="text-3xl font-bold text-slate-400">{profile.name.charAt(0)}</span>
              )
            )}
            {!isEditing && <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-green-500 border-2 border-white"></span>}
          </div>
          
          {isEditing && (
            <label className="absolute bottom-0 right-0 p-2 bg-sky-500 rounded-full text-white cursor-pointer hover:bg-sky-600 shadow-md">
              <span className="text-xs">✏️</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
            </label>
          )}
        </div>

        <h1 className="text-2xl font-extrabold text-slate-900">{profile.name}</h1>
        <div className="flex items-center gap-2 mt-1 mb-4">
           {profile.role && (
             <span className="px-3 py-1 bg-sky-50 text-sky-700 text-xs font-bold rounded-full border border-sky-100 uppercase tracking-wide">
               {profile.role}
             </span>
           )}
           {profile.department && (
             <span className="text-xs font-semibold text-slate-500">
               {profile.department} {profile.graduationYear ? `'${profile.graduationYear.toString().slice(2)}` : ""}
             </span>
           )}
        </div>

        {isEditing ? (
          <div className="w-full max-w-md flex flex-col items-center mt-2">
            <textarea
              className="w-full p-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none"
              rows={3}
              placeholder="Tell us about yourself..."
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
              maxLength={300}
            />
            <div className="flex items-center gap-3 mt-4">
              <button 
                onClick={handleCancelEdit} 
                className="px-5 py-2 text-sm font-bold text-slate-500 hover:text-slate-700 bg-slate-100 rounded-full hover:bg-slate-200"
                disabled={isSaving}
              >
                Cancel
              </button>
              <button 
                onClick={handleSave} 
                className="px-5 py-2 text-sm font-bold text-white bg-sky-500 rounded-full hover:bg-sky-600 disabled:opacity-50"
                disabled={isSaving}
              >
                {isSaving ? "Saving..." : "Save Profile"}
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-600 max-w-md text-center">
            {profile.bio || "No bio added yet."}
          </p>
        )}

        {!isMe && profile.role !== "superadmin" && (
          <div className="mt-4 flex items-center gap-3">
             <button
               onClick={() => handleToggleFollow(profile._id, true)}
               disabled={followLoading[profile._id]}
               className={`px-6 py-2.5 rounded-full text-sm font-bold shadow-sm transition-all active:scale-95 disabled:opacity-50 ${
                 profile.isFollowing 
                   ? 'bg-slate-100 text-slate-700 border border-slate-300 hover:bg-slate-200' 
                   : 'bg-indigo-500 text-white hover:bg-indigo-600 hover:shadow-md'
               }`}
             >
               {followLoading[profile._id] ? "..." : profile.isFollowing ? "Following" : "Follow"}
             </button>
             
             <button
               onClick={() => router.push(`/chat?userId=${profile._id}&name=${encodeURIComponent(profile.name)}&avatar=${encodeURIComponent(profile.avatar)}`)}
               className="flex items-center gap-2 px-6 py-2.5 bg-sky-500 text-white rounded-full text-sm font-bold shadow-sm hover:bg-sky-600 hover:shadow-md transition-all active:scale-95"
             >
               <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                 <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
               </svg>
               Message
             </button>
          </div>
        )}

        <div className="flex items-center gap-6 mt-6 pt-6 border-t border-slate-100 w-full justify-center">
           <div className="text-center">
             <p className="text-xl font-black text-slate-900">{profile.totalPosts}</p>
             <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Posts</p>
           </div>
           
           <div className="w-px h-8 bg-slate-200" />
           
           <div className="text-center cursor-pointer hover:opacity-75 transition-opacity" onClick={() => fetchFollowData("followers")}>
             <p className="text-xl font-black text-slate-900">{profile.followersCount}</p>
             <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Followers</p>
           </div>
           
           <div className="w-px h-8 bg-slate-200" />
           
           <div className="text-center cursor-pointer hover:opacity-75 transition-opacity" onClick={() => fetchFollowData("following")}>
             <p className="text-xl font-black text-slate-900">{profile.followingCount}</p>
             <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Following</p>
           </div>

           {isMe && (
             <>
               <div className="w-px h-8 bg-slate-200" />
               <div className="text-center">
                 <p className="text-xl font-black text-slate-900">{currentUser?.bookmarks?.length || 0}</p>
                 <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Bookmarks</p>
               </div>
             </>
           )}
        </div>
      </div>

      {/* TABS */}
      <div className="flex items-center gap-1 mb-6 border-b border-slate-200 pb-px">
         <button 
           onClick={() => setActiveTab("posts")}
           className={["px-6 py-3 font-bold text-sm border-b-2 transition-colors", activeTab === "posts" ? "border-sky-500 text-sky-600" : "border-transparent text-slate-400 hover:text-slate-600"].join(" ")}
         >
            Posts
         </button>
         {isMe && (
           <button 
             onClick={() => setActiveTab("bookmarks")}
             className={["px-6 py-3 font-bold text-sm border-b-2 transition-colors", activeTab === "bookmarks" ? "border-sky-500 text-sky-600" : "border-transparent text-slate-400 hover:text-slate-600"].join(" ")}
           >
              Bookmarks
           </button>
         )}
      </div>

      {/* RENDER ITEMS */}
      <div className="grid gap-4 sm:grid-cols-1">
         {loadingItems ? (
           Array.from({ length: 3 }).map((_, i) => (
             <div key={i} className="min-h-[160px] animate-pulse rounded-3xl border border-slate-100 bg-white" />
           ))
         ) : itemsError ? (
            <div className="p-6 bg-red-50 border border-red-100 rounded-2xl text-center text-sm font-semibold text-red-600">
               {itemsError}
            </div>
         ) : items.length > 0 ? (
           items.map((item) => (
             <PostCard key={item._id} post={item} />
           ))
         ) : (
           <div className="p-10 bg-slate-50 border border-slate-100 rounded-3xl text-center flex flex-col items-center justify-center">
              <span className="text-4xl mb-3 opacity-50">📂</span>
              <p className="text-sm font-bold text-slate-500">
                {activeTab === "posts" ? "No posts published yet." : "No bookmarks saved yet."}
              </p>
           </div>
         )}
       </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm overflow-hidden flex flex-col shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold capitalize">{showModal}</h3>
              <button onClick={() => setShowModal(null)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>
            
            <div className="p-4 overflow-y-auto max-h-[60vh] min-h-[200px]">
              {loadingModal ? (
               <div className="flex justify-center items-center h-40">
                 <div className="w-8 h-8 rounded-full border-2 border-sky-500 border-t-transparent animate-spin" />
               </div>
              ) : modalUsers.length === 0 ? (
                <div className="text-center text-slate-500 my-10 text-sm">
                  {showModal === "followers" ? "No followers yet." : "Not following anyone yet."}
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {modalUsers.map(u => (
                    <div key={u._id} className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-slate-200 overflow-hidden shrink-0 cursor-pointer" onClick={() => { setShowModal(null); router.push(`/profile/${u._id}`); }}>
                        {u.avatar ? <img src={u.avatar} className="w-full h-full object-cover" /> : <span className="flex items-center justify-center h-full text-slate-500 font-bold">{u.name[0]}</span>}
                      </div>
                      <div className="flex-1 min-w-0 cursor-pointer" onClick={() => { setShowModal(null); router.push(`/profile/${u._id}`); }}>
                        <p className="text-sm font-bold text-slate-900 truncate hover:underline">{u.name}</p>
                        <p className="text-xs text-slate-500 capitalize">{u.role}</p>
                      </div>
                      {currentUser?._id !== u._id && u.role !== "superadmin" && (
                        <button
                          onClick={() => handleToggleFollow(u._id)}
                          disabled={followLoading[u._id]}
                          className={`px-4 py-1.5 rounded-full text-xs font-bold border transition-colors disabled:opacity-50 shrink-0 ${
                            u.isFollowing 
                              ? 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200' 
                              : 'border-sky-500 bg-sky-500 text-white hover:bg-sky-600'
                          }`}
                        >
                          {followLoading[u._id] ? "..." : u.isFollowing ? "Following" : "Follow"}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
      
    </div>
  
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="w-8 h-8 rounded-full border-2 border-sky-500 border-t-transparent animate-spin" /></div>}>
      <ProfileContent />
    </Suspense>
  );
}
