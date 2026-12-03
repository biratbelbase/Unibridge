"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { useSocket } from "./SocketContext";
import { Socket } from "socket.io-client";

type UserStatus = {
  isOnline: boolean;
  lastSeen?: Date;
};

type ChatContextType = {
  socket: Socket | null;
  onlineUsers: Map<string, UserStatus>;
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  activeConversationData: { name: string; avatar: string } | null;
  setActiveConversationData: (data: { name: string; avatar: string } | null) => void;
  typingUsers: Set<string>;
};

const ChatContext = createContext<ChatContextType | null>(null);

export function ChatProvider({ children }: { children: ReactNode }) {
  const { socket } = useSocket();
  const [onlineUsers, setOnlineUsers] = useState<Map<string, UserStatus>>(new Map());
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [activeConversationData, setActiveConversationData] = useState<{ name: string; avatar: string } | null>(null);
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!socket) return;
    
    // Request current online users as component mounts
    socket.emit("get_online_users");
    
    const handleUserOnlineStatus = ({ userId: uId, isOnline, lastSeen }: any) => {
      setOnlineUsers((prev) => {
        const next = new Map(prev);
        if (isOnline) {
          next.set(uId, { isOnline });
        } else {
          next.set(uId, { isOnline: false, lastSeen: lastSeen || new Date() });
        }
        return next;
      });
    };

    const handleInitialOnlineUsers = (users: any[]) => {
      setOnlineUsers((prev) => {
        const next = new Map(prev);
        users.forEach((u) => {
          next.set(u.userId, { isOnline: u.isOnline, lastSeen: u.lastSeen });
        });
        return next;
      });
    };

    const handleUserTyping = ({ userId: typingUserId, groupId }: any) => {
      setTypingUsers((prev) => {
        const newSet = new Set(prev);
        newSet.add(groupId ? `group_${groupId}:${typingUserId}` : `dm:${typingUserId}`);
        return newSet;
      });
    };

    const handleUserStoppedTyping = ({ userId: typingUserId, groupId }: any) => {
      setTypingUsers((prev) => {
        const newSet = new Set(prev);
        newSet.delete(groupId ? `group_${groupId}:${typingUserId}` : `dm:${typingUserId}`);
        return newSet;
      });
    };

    socket.on("user_online_status", handleUserOnlineStatus);
    socket.on("initial_online_users", handleInitialOnlineUsers);
    socket.on("user_typing", handleUserTyping);
    socket.on("user_stopped_typing", handleUserStoppedTyping);

    return () => {
      socket.off("user_online_status", handleUserOnlineStatus);
      socket.off("initial_online_users", handleInitialOnlineUsers);
      socket.off("user_typing", handleUserTyping);
      socket.off("user_stopped_typing", handleUserStoppedTyping);
    };
  }, [socket]);

  return (
    <ChatContext.Provider
      value={{
        socket,
        onlineUsers,
        activeConversationId,
        setActiveConversationId,
        activeConversationData,
        setActiveConversationData,
        typingUsers,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChat must be used within ChatProvider");
  return ctx;
}
