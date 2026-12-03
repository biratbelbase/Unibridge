"use client";

import { Send, FileImage, Paperclip, Smile, Loader2, X } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useChat } from "../../context/ChatContext";
import api from "@/lib/axios";

export default function MessageInput() {
  const [text, setText] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  
  const { socket, activeConversationId } = useChat();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null); // To manage typing debounce

  // Cleanup the preview URL from memory when it changes or component unmounts
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    if (file.type.startsWith("image/")) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl(null);
    }
    
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault(); // Prevent page reload if submitted via form

    if ((!text.trim() && !selectedFile) || !activeConversationId || !socket) return;
    if (isUploading) return;
    
    const isGroup = activeConversationId.startsWith("group_");
    const rawId = isGroup ? activeConversationId.replace("group_", "") : activeConversationId;
    
    setIsUploading(true);

    try {
      // 1. If file is selected, upload and emit file message
      if (selectedFile) {
        const formData = new FormData();
        formData.append("file", selectedFile);
        
        const { data } = await api.post("/api/chat/upload", formData, {
           headers: { "Content-Type": "multipart/form-data" },
        });

        if (data.success) {
           const messageType = selectedFile.type.startsWith("image/") ? "image" : "file";
           socket.emit("send_message", {
              receiverId: !isGroup ? rawId : null,
              groupId: isGroup ? rawId : null,
              content: data.url,
              messageType
           });
        }
      }

      // 2. If text exists, emit text message
      if (text.trim()) {
        socket.emit("send_message", {
          receiverId: !isGroup ? rawId : null,
          groupId: isGroup ? rawId : null,
          content: text,
          messageType: "text"
        });
      }
      
      // Cleanup locally
      setText("");
      setSelectedFile(null);
      setPreviewUrl(null);
      
      socket.emit("typing_stop", { 
         receiverId: !isGroup ? rawId : null,
         groupId: isGroup ? rawId : null
      });
      
    } catch (err) {
      console.error("Failed to send message/file", err);
    } finally {
      setIsUploading(false);
    }
  };

  const handleTyping = (e: React.ChangeEvent<HTMLInputElement>) => {
    setText(e.target.value);
    
    if (socket && activeConversationId) {
      const isGrp = activeConversationId.startsWith("group_");
      const rId = isGrp ? activeConversationId.replace("group_", "") : activeConversationId;
      
      socket.emit("typing_start", { 
         receiverId: !isGrp ? rId : null,
         groupId: isGrp ? rId : null
      });

      // Clear the previous timeout
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      // Set a timer to automatically stop typing indicator after 2 seconds of inactivity
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit("typing_stop", { 
          receiverId: !isGrp ? rId : null,
          groupId: isGrp ? rId : null
       });
      }, 2000);
    }
  };

  if (!activeConversationId) return null;

  return (
    // Changed main wrapper from <div> to <form>
    <form onSubmit={handleSend} className="p-4 bg-white backdrop-blur-md w-full flex items-center gap-2">
      <input 
         type="file" 
         className="hidden" 
         ref={fileInputRef} 
         accept="image/*,application/pdf,.doc,.docx"
         onChange={handleFileUpload}
      />
      
      <button 
         type="button" // Important: prevents this button from submitting the form
         onClick={() => fileInputRef.current?.click()}
         disabled={isUploading}
         className="p-2.5 text-slate-600 hover:text-slate-700 hover:bg-sky-50 rounded-full transition-colors disabled:opacity-50"
      >
        {isUploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Paperclip className="w-5 h-5" />}
      </button>
      
      <button 
         type="button" 
         onClick={() => fileInputRef.current?.click()}
         disabled={isUploading}
         className="p-2.5 text-slate-600 hover:text-slate-700 hover:bg-sky-50 rounded-full transition-colors hidden sm:block disabled:opacity-50"
      >
        <FileImage className="w-5 h-5" />
      </button>

      <div className="flex-1 relative">
        {selectedFile && (
           <div className="absolute bottom-[calc(100%+12px)] left-0 bg-white shadow-lg border border-blue-50 rounded-2xl p-2 pr-4 flex items-center justify-between gap-4 animate-in fade-in slide-in-from-bottom-2 z-20">
             <div className="flex items-center gap-3">
               {previewUrl ? (
                 <img src={previewUrl} alt="Preview" className="w-12 h-12 rounded-lg object-cover bg-blue-50" />
               ) : (
                 <div className="w-12 h-12 bg-blue-50 text-slate-500 rounded-lg flex items-center justify-center">
                   <FileImage className="w-6 h-6" />
                 </div>
               )}
               <div className="flex flex-col max-w-[140px] sm:max-w-[200px]">
                 <span className="text-sm font-semibold text-slate-800 truncate">{selectedFile.name}</span>
                 <span className="text-xs text-slate-400">{(selectedFile.size / 1024).toFixed(1)} KB</span>
               </div>
             </div>
             <button 
               type="button"
               onClick={() => { setSelectedFile(null); setPreviewUrl(null); }} 
               className="p-1.5 text-slate-600 bg-blue-50 hover:text-slate-800 hover:bg-sky-100 rounded-full transition-colors"
             >
               <X className="w-4 h-4" />
             </button>
           </div>
        )}
        
        <input 
          type="text"
          value={text}
          onChange={handleTyping}
          // Removed onKeyDown={handleKeyDown} as the form handles Enter naturally now
          placeholder="Type a message..."
          className="w-full bg-slate-100 text-slate-800 placeholder:text-slate-400 rounded-full pl-4 pr-12 py-3 focus:outline-none focus:ring-2 focus:ring-blue-300 transition-shadow"
        />
        <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600">
          <Smile className="w-5 h-5" />
        </button>
      </div>

      <button 
        type="submit" // Form submit button
        disabled={isUploading || (!text.trim() && !selectedFile)}
        className="p-3 bg-slate-100 disabled:bg-slate-100 disabled:cursor-not-allowed text-slate-600 rounded-full hover:bg-sky-100 transition-all hover:scale-105 active:scale-95"
      >
        {isUploading ? <Loader2 className="w-5 h-5 ml-1 animate-spin" /> : <Send className="w-5 h-5" />}
      </button>
    </form>
  );
}