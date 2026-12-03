import { useEffect, useState, useRef } from "react";
import { useChat } from "../../context/ChatContext";
import { useAuth } from "../../context/AuthContext";
import MessageInput from "./MessageInput";
import clsx from "clsx";
import { ArrowLeft, Trash2 } from "lucide-react";
import api from "@/lib/axios";

type Message = {
  _id: string;
  senderId: string | { _id: string; name: string; avatar: string };
  content: string;
  messageType?: string; // image, file, text
  createdAt: string;
};

export default function ChatWindow() {
  const {
    activeConversationId,
    setActiveConversationId, // <-- Added this to clear the active chat
    socket,
    typingUsers,
    onlineUsers,
    activeConversationData,
  } = useChat();
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const CURRENT_USER_ID = user?._id || "";
  const [groupAdminId, setGroupAdminId] = useState<string | null>(null);
  // NOTE: conversationDbId removed — DMs now delivered via personal rooms, no room join needed

  useEffect(() => {
    if (!activeConversationId) return;

    const fetchMessages = async () => {
      try {
        // Reset pagination state on conversation switch
        setCursor(null);
        setHasMore(true);
        setGroupAdminId(null);

        let responseData;
        if (activeConversationId.startsWith("group_")) {
          const rawId = activeConversationId.replace("group_", "");
          if (socket) socket.emit("join_group", rawId);
          const { data } = await api.get(`/api/chat/group/${rawId}?limit=20`);
          responseData = data;
          if (data.group?.adminId) {
            setGroupAdminId(
              typeof data.group.adminId === "object"
                ? data.group.adminId._id
                : data.group.adminId
            );
          }
        } else {
          const { data } = await api.get(
            `/api/chat/messages/${activeConversationId}?limit=20`,
          );
          responseData = data;
          // No need to emit join_conversation — DMs are delivered via personal rooms
        }

        let initialMessages = Array.isArray(responseData)
          ? responseData
          : responseData.messages || [];
        setMessages(initialMessages.reverse());

        if (
          responseData.nextCursor === undefined ||
          responseData.nextCursor === null
        ) {
          setHasMore(false);
        } else {
          setCursor(responseData.nextCursor);
          setHasMore(true);
        }

        setTimeout(
          () => scrollRef.current?.scrollIntoView({ behavior: "smooth" }),
          100,
        );
      } catch (err) {
        console.error("Failed to fetch messages", err);
      }
    };
    fetchMessages();
  }, [activeConversationId, socket]);

  useEffect(() => {
    if (!socket || !activeConversationId) return;

    const handleReceive = (msg: Message) => {
      const isGroupConversation = activeConversationId.startsWith("group_");

      if (isGroupConversation) {
        // For groups: only append if the message belongs to the active group
        const activeGroupId = activeConversationId.replace("group_", "");
        if ((msg as any).groupId !== activeGroupId) return;
      } else {
        // For DMs: only append if message belongs to the active conversation partner
        if ((msg as any).groupId) return; // ignore group messages in DM view

        const senderId = typeof msg.senderId === "string" ? msg.senderId : msg.senderId._id;
        const receiverId = (msg as any).receiverId;
        const partnerId = activeConversationId;

        const belongsHere =
          senderId === partnerId ||
          (senderId === CURRENT_USER_ID && receiverId === partnerId) ||
          (receiverId === CURRENT_USER_ID && senderId === partnerId);

        if (!belongsHere) return; // message is for a different conversation — ignore
      }

      // Determine if user is functionally at the bottom already before autoscrolling
      const container = chatContainerRef.current;
      const isNearBottom = container
        ? container.scrollHeight -
            container.scrollTop -
            container.clientHeight <
          150
        : true;

      // Deduplicate: don't add if message with same _id already exists
      setMessages((prev) => {
        if (msg._id && prev.some((m) => m._id === msg._id)) return prev;
        return [...prev, msg];
      });

      if (isNearBottom) {
        setTimeout(
          () => scrollRef.current?.scrollIntoView({ behavior: "smooth" }),
          100,
        );
      }
    };

    socket.on("receive_message", handleReceive);

    return () => {
      socket.off("receive_message", handleReceive);
    };
  }, [socket, activeConversationId, CURRENT_USER_ID]);

  if (!activeConversationId || !user) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-white backdrop-blur-sm">
        <div className="w-24 h-24 mb-6 rounded-full bg-sky-100 flex items-center justify-center">
          <svg
            className="w-12 h-12 text-sky-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
            />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-slate-700 mb-2">
          Select a Conversation
        </h2>
        <p className="text-slate-500 max-w-md text-center px-4">
          Choose an existing chat from the left sidebar or start a new
          conversation.
        </p>
      </div>
    );
  }

  const isActiveUserOnline =
    onlineUsers.has(activeConversationId) &&
    onlineUsers.get(activeConversationId)?.isOnline;

  const loadMoreMessages = async () => {
    if (!cursor || isLoadingMore || !hasMore) return;

    setIsLoadingMore(true);
    try {
      let responseData;
      if (activeConversationId.startsWith("group_")) {
        const rawId = activeConversationId.replace("group_", "");
        const { data } = await api.get(
          `/api/chat/group/${rawId}?cursor=${cursor}&limit=20`,
        );
        responseData = data;
      } else {
        const { data } = await api.get(
          `/api/chat/messages/${activeConversationId}?cursor=${cursor}&limit=20`,
        );
        responseData = data;
      }

      let newMessages = Array.isArray(responseData)
        ? responseData
        : responseData.messages || [];
      if (newMessages.length === 0) {
        setHasMore(false);
        setIsLoadingMore(false);
        return;
      }

      const container = chatContainerRef.current;
      const prevHeight = container ? container.scrollHeight : 0;

      setMessages((prev) => [...newMessages.reverse(), ...prev]);
      setCursor(responseData.nextCursor);
      if (!responseData.nextCursor) setHasMore(false);

      // Restore scroll position
      setTimeout(() => {
        if (container) {
          const newHeight = container.scrollHeight;
          container.scrollTop = newHeight - prevHeight;
        }
      }, 0);
    } catch (err) {
      console.error("Failed to load more messages", err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (e.currentTarget.scrollTop === 0 && hasMore && !isLoadingMore) {
      loadMoreMessages();
    }
  };

  const isGroupAdmin =
    activeConversationId?.startsWith("group_") &&
    groupAdminId === CURRENT_USER_ID;

  const handleDeleteGroup = async () => {
    if (!activeConversationId?.startsWith("group_")) return;
    if (!confirm("Delete this group and all its messages? This cannot be undone.")) return;
    const rawId = activeConversationId.replace("group_", "");
    try {
      await api.delete(`/api/chat/group/${rawId}`);
      setActiveConversationId(null);
      // Signal Sidebar to refresh
      window.dispatchEvent(new Event("group-deleted"));
    } catch (err: any) {
      alert(err?.response?.data?.message || "Failed to delete group.");
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-white">
      {/* Header */}
      <div className="h-16 px-4 md:px-6 flex items-center justify-between border-b border-blue-50 bg-white/70 backdrop-blur-md flex-shrink-0 z-10">
        <div className="flex items-center gap-3">
          {/* Mobile Back Button */}
          <button
            onClick={() => setActiveConversationId(null)}
            className="md:hidden p-2 -ml-2 mr-1 rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
            aria-label="Back to messages"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <img
            src={activeConversationData?.avatar || "/default-avatar.png"}
            alt="Avatar"
            className="w-10 h-10 rounded-full object-cover bg-white ring-1 ring-blue-100"
          />
          <div>
            <h3 className="font-semibold text-slate-700">
              {activeConversationData?.name || "User / Group"}
            </h3>
            <p
              className={clsx(
                "text-xs font-medium tracking-wide",
                isActiveUserOnline ? "text-emerald-500" : "text-blue-400",
              )}
            >
              {isActiveUserOnline ? "Online" : "Offline / Last seen"}
            </p>
          </div>
        </div>

        {/* Admin Delete Button */}
        {isGroupAdmin && (
          <button
            onClick={handleDeleteGroup}
            title="Delete group"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium text-red-600 bg-red-50 border border-red-100 hover:bg-red-100 transition"
          >
            <Trash2 className="w-4 h-4" />
            <span className="hidden sm:inline">Delete Group</span>
          </button>
        )}
      </div>

      {/* Messages Thread */}
      <div
        ref={chatContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50 border border-slate-100"
      >
        {isLoadingMore && (
          <div className="flex justify-center py-2">
            <span className="text-xs font-medium text-slate-500 bg-blue-50 px-4 py-1.5 rounded-full animate-pulse shadow-sm">
              Loading older messages...
            </span>
          </div>
        )}

        {messages.map((msg, idx) => {
          const isMe =
            typeof msg.senderId === "string"
              ? msg.senderId === CURRENT_USER_ID
              : msg.senderId._id === CURRENT_USER_ID;

          return (
            <div
              key={msg._id || idx}
              className={clsx(
                "flex flex-col",
                isMe ? "items-end" : "items-start",
              )}
            >
              <div
                className={clsx(
                  "max-w-[70%] px-5 py-3 rounded-2xl overflow-hidden",
                  isMe
                    ? "bg-sky-200 text-slate-700 rounded-br-sm"
                    : "bg-sky-100 text-slate-600 rounded-bl-sm",
                )}
              >
                {!isMe && activeConversationId?.startsWith("group_") && typeof msg.senderId === "object" && (
                  <div className="text-xs font-bold text-sky-700 mb-1">
                    {msg.senderId.name}
                  </div>
                )}
                {msg.messageType === "image" ? (
                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <img
                      src={msg.content}
                      alt="Uploaded attachment"
                      className="max-h-[260px] w-auto object-cover"
                    />
                  </div>
                ) : msg.messageType === "file" ? (
                  <a
                    href={msg.content}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition"
                  >
                    <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-slate-100">
                      <svg
                        className="w-5 h-5 text-current opacity-80 shrink-0"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeWidth={2}
                          d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                      </svg>
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-medium text-slate-700 truncate">
                        Document
                      </span>
                      <span className="text-xs text-slate-400">
                        Click to open
                      </span>
                    </div>
                  </a>
                ) : (
                  <p className="text-sm leading-relaxed break-words">
                    {msg.content}
                  </p>
                )}
              </div>
              <span className="text-xs text-slate-500 mt-1.5 px-1 flex items-center gap-1">
                {new Date(msg.createdAt || Date.now()).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                {isMe && (
                  <svg
                    className="w-4 h-4 text-slate-500"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                )}
              </span>
            </div>
          );
        })}

        {Array.from(typingUsers).some((t) => {
          if (activeConversationId.startsWith("group_")) {
            return t.startsWith(`${activeConversationId}:`);
          } else {
            return t === `dm:${activeConversationId}`; // In DMs, active ID is the remote user's ID
          }
        }) && (
          <div className="flex items-start">
            <div className="bg-blue-50 px-4 py-3 rounded-2xl rounded-bl-sm text-blue-400 flex items-center gap-1 animate-pulse">
              <span
                className="w-2 h-2 rounded-full bg-blue-300 animate-bounce"
                style={{ animationDelay: "0ms" }}
              ></span>
              <span
                className="w-2 h-2 rounded-full bg-blue-300 animate-bounce"
                style={{ animationDelay: "150ms" }}
              ></span>
              <span
                className="w-2 h-2 rounded-full bg-blue-300 animate-bounce"
                style={{ animationDelay: "300ms" }}
              ></span>
            </div>
          </div>
        )}
        <div ref={scrollRef} />
      </div>

      {/* Input */}
      <MessageInput />
    </div>
  );
}
