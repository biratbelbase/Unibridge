"use client";

import { Search, Plus, MessageSquare, Users } from "lucide-react";
import { useChat } from "../../context/ChatContext";
import { useAuth } from "../../context/AuthContext";
import clsx from "clsx";
import { useEffect, useState } from "react";
import api from "@/lib/axios";
import GroupCreateModal from "./GroupCreateModal";

type Conversation = {
  _id: string;
  name: string;
  avatar: string | null;
  lastMessage: string | null;
  unread: number;
  deleted?: boolean;
};

export default function Sidebar() {
  const {
    activeConversationId,
    setActiveConversationId,
    setActiveConversationData,
    onlineUsers,
    socket,
  } = useChat();

  const { user } = useAuth();
  const CURRENT_USER_ID = user?._id;

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  const [showAllUsers, setShowAllUsers] = useState(false);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  // ================= FETCH CONVERSATIONS =================
  const fetchConversations = async () => {
    try {
      const { data } = await api.get("/api/chat/conversations");
      const convList = Array.isArray(data) ? data : data.conversations || [];

      setConversations(
        convList.map((c: any) => {
          if (c.members) {
            return {
              _id: "group_" + c._id,
              name: c.name || "Unknown Group",
              avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(c.name || "GR")}&background=e0f2fe&color=0369a1&size=150`,
              lastMessage: "Tap to chat",
              unread: 0,
            };
          }

          // Guard: p can be null if the user was deleted (populate returns null)
          const partner = c.participants?.find(
            (p: any) => p && p._id && p._id !== CURRENT_USER_ID,
          );

          const isDeleted = !partner || partner.deleted === true;

          return {
            _id: isDeleted ? `deleted_${c._id}` : partner._id,
            name: isDeleted ? "Deleted User" : partner.name,
            avatar: isDeleted ? null : (partner?.avatar || null),
            lastMessage: isDeleted ? "This user is no longer available" : (c.lastMessage?.content || "No messages yet"),
            unread: 0,
            deleted: isDeleted,
          };
        }).filter((conv: any) => !conv.deleted)
      );
    } catch (err) {
      console.error("Failed to load conversations", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (CURRENT_USER_ID) fetchConversations();
  }, [CURRENT_USER_ID]);

  // Refresh sidebar when a group is deleted by its admin
  useEffect(() => {
    const handler = () => fetchConversations();
    window.addEventListener("group-deleted", handler);
    return () => window.removeEventListener("group-deleted", handler);
  }, []);

  // Real-time: update lastMessage preview when a new message arrives
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (msg: any) => {
      const senderId = typeof msg.senderId === "string" ? msg.senderId : msg.senderId?._id;

      if (msg.groupId) {
        // Group message — find the group conversation by its prefixed ID
        const groupConvId = `group_${msg.groupId}`;
        setConversations((prev) => {
          const idx = prev.findIndex((c) => c._id === groupConvId);
          if (idx === -1) {
            fetchConversations(); // new group not yet in list
            return prev;
          }
          const updated = [...prev];
          const conv = { ...updated[idx], lastMessage: msg.content };
          updated.splice(idx, 1);
          return [conv, ...updated];
        });
      } else {
        // DM — find the conversation by the partner's user ID
        const receiverId = msg.receiverId;
        const partnerId = senderId === CURRENT_USER_ID ? receiverId : senderId;

        setConversations((prev) => {
          const idx = prev.findIndex((c) => c._id === partnerId);
          if (idx === -1) {
            fetchConversations(); // new conversation not yet in list
            return prev;
          }
          const updated = [...prev];
          const conv = { ...updated[idx], lastMessage: msg.content };
          updated.splice(idx, 1);
          return [conv, ...updated];
        });
      }
    };

    socket.on("receive_message", handleNewMessage);
    return () => {
      socket.off("receive_message", handleNewMessage);
    };
  }, [socket, CURRENT_USER_ID]);

  // ================= FETCH USERS =================
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const { data } = await api.get(`/api/users?search=${searchQuery}`);
        setUsersList(data.users || []);
      } catch {}
    };

    if (showAllUsers) {
      const timeout = setTimeout(fetchUsers, 300);
      return () => clearTimeout(timeout);
    }
  }, [showAllUsers, searchQuery]);

  return (
    // Changed w-80 to w-full here!
    <div className="w-full h-full bg-white border-r border-slate-200 flex flex-col">
      {/* ================= HEADER ================= */}
      <div className="p-4 flex items-center justify-between border-b border-slate-200 bg-white/80 backdrop-blur">
        <h2 className="text-lg font-semibold text-slate-800 tracking-tight">
          {showAllUsers ? "New Chat" : "Messages"}
        </h2>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowGroupModal(true)}
            className="p-2 hover:bg-slate-100 rounded-full transition"
          >
            <Users className="w-5 h-5 text-slate-600" />
          </button>

          <button
            onClick={() => {
              setShowAllUsers(!showAllUsers);
              setSearchQuery("");
            }}
            className="p-2 hover:bg-slate-100 rounded-full transition"
          >
            {showAllUsers ? (
              <MessageSquare className="w-5 h-5 text-slate-600" />
            ) : (
              <Plus className="w-5 h-5 text-slate-600" />
            )}
          </button>
        </div>
      </div>

      {/* ================= SEARCH ================= */}
      <div className="p-4">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              showAllUsers ? "Search users..." : "Search messages..."
            }
            className="w-full bg-slate-100 text-slate-700 placeholder:text-slate-400 rounded-xl pl-9 pr-4 py-2 border border-transparent focus:outline-none focus:bg-white focus:border-blue-200 focus:ring-2 focus:ring-blue-100 transition"
          />
        </div>
      </div>

      {/* ================= LIST ================= */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {/* ===== USERS LIST ===== */}
        {showAllUsers ? (
          usersList.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              No users found
            </div>
          ) : (
            usersList.map((usr) => (
              <button
                key={usr._id}
                onClick={() => {
                  setActiveConversationId(usr._id);
                  setActiveConversationData({
                    name: usr.name,
                    avatar: usr.avatar || "/default-avatar.png",
                  });
                  setShowAllUsers(false);
                  setSearchQuery("");
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition hover:bg-slate-100"
              >
                <img
                  src={usr.avatar || "/default-avatar.png"}
                  className="w-11 h-11 rounded-full object-cover ring-1 ring-slate-200"
                />

                <div className="flex-1 min-w-0 border-b border-slate-100 pb-2">
                  <h3 className="font-semibold truncate text-slate-800">
                    {usr.name}
                  </h3>
                  <p className="text-sm truncate text-slate-500">
                    {usr.role || usr.email}
                  </p>
                </div>
              </button>
            ))
          )
        ) : loading ? (
          <div className="p-6 text-center text-sm text-slate-500">
            Loading...
          </div>
        ) : conversations.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            No conversations yet 👋
          </div>
        ) : (
          conversations.map((conv) => {
            const isOnline =
              onlineUsers.has(conv._id) && onlineUsers.get(conv._id)?.isOnline;

            return (
              <div key={conv._id} className="relative">
                <button
                  onClick={() => {
                    // Don't open chat for deleted users
                    if (conv.deleted) return;
                    setActiveConversationId(conv._id);
                    setActiveConversationData({
                      name: conv.name,
                      avatar: conv.avatar || "/default-avatar.png",
                    });
                  }}
                  className={clsx(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition",
                    conv.deleted
                      ? "opacity-50 cursor-not-allowed"
                      : activeConversationId === conv._id
                      ? "bg-blue-50 border border-blue-100"
                      : "hover:bg-slate-100",
                  )}
                >
                  {/* AVATAR */}
                  <div className="relative">
                    {conv.avatar ? (
                      <img
                        src={conv.avatar}
                        className="w-11 h-11 rounded-full object-cover ring-1 ring-slate-200"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-slate-200 flex items-center justify-center ring-1 ring-slate-300">
                        <span className="text-slate-400 text-lg">?</span>
                      </div>
                    )}

                    {!conv.deleted && isOnline && (
                      <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-400 border-2 border-white rounded-full" />
                    )}
                  </div>

                  {/* TEXT */}
                  <div className="flex-1 min-w-0 border-b border-slate-100 pb-2">
                    <div className="flex justify-between items-center">
                      <h3 className={clsx("font-semibold truncate", conv.deleted ? "text-slate-400" : "text-slate-800")}>
                        {conv.name}
                      </h3>
                    </div>

                    <p className="text-sm truncate text-slate-400 italic">
                      {conv.lastMessage}
                    </p>
                  </div>
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* ================= MODAL ================= */}
      {showGroupModal && (
        <GroupCreateModal
          onClose={() => setShowGroupModal(false)}
          onCreated={fetchConversations}
        />
      )}
    </div>
  );
}
