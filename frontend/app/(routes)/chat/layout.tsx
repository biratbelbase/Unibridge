"use client";
import Navbar from "@/components/Navbar";
import { ChatProvider } from "@/context/ChatContext";

export default function ChatLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      {/* Top Navbar */}
      <Navbar />
      {/* Main Layout */}
      <ChatProvider>
        <div className="h-[calc(100vh-72px)] w-full overflow-hidden bg-slate-100 flex sm:p-4 md:p-8">
          {children}
        </div>
      </ChatProvider>
    </div>
  );
}
