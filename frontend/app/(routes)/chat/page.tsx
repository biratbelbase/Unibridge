"use client";

import { useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Sidebar from "../../../components/chat/Sidebar";
import ChatWindow from "../../../components/chat/ChatWindow";
import { useChat } from "../../../context/ChatContext";

function ChatInitializer() {
  const searchParams = useSearchParams();
  const { setActiveConversationId, setActiveConversationData } = useChat();

  useEffect(() => {
    const userId = searchParams.get("userId");
    const name = searchParams.get("name");
    const avatar = searchParams.get("avatar");

    if (userId) {
      setActiveConversationId(userId);
      setActiveConversationData({
        name: name || "User",
        avatar: avatar || "/default-avatar.png",
      });
      // No router.replace — that was resetting ChatContext state (re-render wiped activeConversationId)
    }
  }, [
    searchParams,
    setActiveConversationId,
    setActiveConversationData,
  ]);

  return null;
}

export default function ChatPage() {
  const { activeConversationId } = useChat();

  return (
    <main className="w-full max-w-7xl mx-auto h-[100dvh] sm:h-full bg-white sm:shadow-2xs sm:rounded-3xl border border-slate-100 overflow-hidden flex flex-row relative z-10 transition-all">
      <Suspense fallback={null}>
        <ChatInitializer />
      </Suspense>

      {/* SIDEBAR CONTAINER */}
      <div
        className={`w-full md:w-80 md:flex-shrink-0 md:border-r md:border-slate-100 
        ${activeConversationId ? "hidden md:block" : "block"}`}
      >
        <Sidebar />
      </div>

      {/* CHAT WINDOW CONTAINER */}
      <div
        className={`flex-1 w-full min-w-0 min-h-0 
        ${!activeConversationId ? "hidden md:flex" : "flex"}`}
      >
        <ChatWindow />
      </div>
    </main>
  );
}
