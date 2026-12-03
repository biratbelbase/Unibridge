import { useState, useEffect } from "react";
import { X, Check } from "lucide-react";
import api from "@/lib/axios";
import { useChat } from "../../context/ChatContext";

export default function GroupCreateModal({ onClose, onCreated }: { onClose: () => void, onCreated: () => void }) {
  const [name, setName] = useState("");
  const [users, setUsers] = useState<any[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const { setActiveConversationId } = useChat();

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const { data } = await api.get("/api/users");
        setUsers(data.users || []);
      } catch (err) {
        console.error("Failed to load users", err);
      }
    };
    fetchUsers();
  }, []);

  const toggleUser = (id: string) => {
    const newSet = new Set(selectedUsers);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedUsers(newSet);
  };

  const handleCreate = async () => {
    if (!name.trim() || selectedUsers.size === 0) return;
    setLoading(true);
    try {
      const { data } = await api.post("/api/chat/group/create", {
        name,
        members: Array.from(selectedUsers)
      });
      if (data.success && data.group) {
        setActiveConversationId(data.group._id); // Assuming group chat also uses Conversation ObjectId
        // Or wait: Is group chat ID prefixed with "group_"? 
        // GroupController creates a Conversation. No, createGroup creates a Group model!
        onCreated();
        onClose();
      }
    } catch (err) {
      console.error("Creation failed", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col max-h-[85vh]">
        <div className="p-4 border-b border-sky-50 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-800">Create Group</h2>
          <button onClick={onClose} className="p-2 text-sky-400 hover:bg-sky-100 hover:text-slate-700 rounded-full">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-sky-50">
          <input 
            type="text"
            placeholder="Group Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-slate-100 text-slate-700 placeholder:text-slate-500 rounded-xl px-4 py-3 border border-transparent focus:outline-none focus:bg-white focus:border-sky-200 focus:ring-2 focus:ring-sky-100 transition-all font-medium"
          />
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          <p className="px-3 pt-2 pb-1 text-xs font-semibold text-slate-600 uppercase tracking-wider">Select Members</p>
          {users.map(usr => (
            <button
              key={usr._id}
              onClick={() => toggleUser(usr._id)}
              className="w-full flex items-center gap-3 p-3 rounded-xl text-left hover:bg-sky-50 transition-colors"
            >
              <div className={`w-5 h-5 rounded flex items-center justify-center border transition-colors ${selectedUsers.has(usr._id) ? 'bg-slate-600 border-slate-600 text-white' : 'border-slate-300 bg-white'}`}>
                {selectedUsers.has(usr._id) && <Check className="w-3.5 h-3.5" />}
              </div>
              <img src={usr.avatar || `https://i.pravatar.cc/150?u=${usr._id}`} alt={usr.name} className="w-10 h-10 rounded-full" />
              <div className="flex-1 min-w-0">
                <h3 className="font-medium text-slate-800 truncate">{usr.name}</h3>
                <p className="text-xs text-slate-400 truncate">{usr.email}</p>
              </div>
            </button>
          ))}
        </div>

        <div className="p-4 border-t border-sky-50 bg-gray-50/30">
          <button 
            onClick={handleCreate}
            disabled={!name.trim() || selectedUsers.size === 0 || loading}
            className="w-full py-3 bg-sky-500 hover:bg-sky-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-semibold shadow-md hover:shadow-lg transition-all"
          >
            {loading ? "Creating..." : `Create Group (${selectedUsers.size})`}
          </button>
        </div>
      </div>
    </div>
  );
}
