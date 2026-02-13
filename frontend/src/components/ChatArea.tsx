import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { getSocket } from '../services/socket';
import type { Group, Message } from '../types';
import { Send, Hash, UserPlus, Menu } from 'lucide-react';

interface ChatAreaProps {
  activeGroup: Group | null;
  onAddMember: () => void;
  isAdmin: boolean;
  onToggleSidebar: () => void;
  sidebarOpen: boolean;
}

const ChatArea = ({ activeGroup, onAddMember, isAdmin, onToggleSidebar, sidebarOpen }: ChatAreaProps) => {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const previousGroupRef = useRef<string | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Fetch messages when group changes
  useEffect(() => {
    if (!activeGroup) {
      setMessages([]);
      return;
    }

    const fetchMessages = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/groups/${activeGroup._id}/messages?limit=50`);
        setMessages(res.data);
      } catch (err) {
        console.error('Failed to fetch messages:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchMessages();
  }, [activeGroup?._id]);

  // Socket.IO: join/leave group rooms and listen for messages
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !activeGroup) return;

    // Leave previous group room
    if (previousGroupRef.current && previousGroupRef.current !== activeGroup._id) {
      socket.emit('leave_group', previousGroupRef.current);
    }

    // Join new group room
    socket.emit('join_group', activeGroup._id, (response: any) => {
      if (response?.error) {
        console.error('Failed to join group:', response.error);
      }
    });
    previousGroupRef.current = activeGroup._id;

    // Listen for new messages
    const handleMessage = (message: Message) => {
      if (message.groupId === activeGroup._id) {
        setMessages((prev) => {
          // Avoid duplicates
          if (prev.some((m) => m._id === message._id)) return prev;
          return [...prev, message];
        });
      }
    };

    socket.on('receive_message', handleMessage);

    return () => {
      socket.off('receive_message', handleMessage);
    };
  }, [activeGroup?._id]);

  // Scroll to bottom when messages change
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !activeGroup) return;

    const content = newMessage.trim();
    setNewMessage('');

    try {
      // Send via REST (socket broadcast is handled server-side)
      await api.post(`/groups/${activeGroup._id}/messages`, { content });
    } catch (err) {
      console.error('Failed to send message:', err);
      setNewMessage(content); // Restore message on failure
    }
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  };

  // Group messages by date
  const groupedMessages: { date: string; messages: Message[] }[] = [];
  messages.forEach((msg) => {
    const dateStr = formatDate(msg.createdAt);
    const existing = groupedMessages.find((g) => g.date === dateStr);
    if (existing) {
      existing.messages.push(msg);
    } else {
      groupedMessages.push({ date: dateStr, messages: [msg] });
    }
  });

  if (!activeGroup) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-900">
        <div className="text-center text-gray-500">
          <button
            onClick={onToggleSidebar}
            className="md:hidden mb-4 text-gray-400 hover:text-white absolute top-4 left-4"
          >
            <Menu className="w-6 h-6" />
          </button>
          <Hash className="w-16 h-16 mx-auto mb-4 opacity-30" />
          <p className="text-xl font-medium">Select a channel</p>
          <p className="text-sm mt-1">Choose a channel from the sidebar to start messaging</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-gray-900 min-w-0">
      {/* Header */}
      <div className="h-14 border-b border-gray-700 flex items-center justify-between px-4 flex-shrink-0">
        <div className="flex items-center gap-2">
          {!sidebarOpen && (
            <button onClick={onToggleSidebar} className="text-gray-400 hover:text-white mr-2">
              <Menu className="w-5 h-5" />
            </button>
          )}
          <Hash className="w-5 h-5 text-gray-400" />
          <h2 className="font-semibold truncate">{activeGroup.name}</h2>
        </div>
        {isAdmin && (
          <button
            onClick={onAddMember}
            className="flex items-center gap-1 text-sm text-gray-400 hover:text-white transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Member</span>
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-gray-500">Loading messages...</div>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center text-gray-500">
              <p className="text-lg font-medium">No messages yet</p>
              <p className="text-sm">Be the first to send a message in #{activeGroup.name}</p>
            </div>
          </div>
        ) : (
          groupedMessages.map((group) => (
            <div key={group.date}>
              {/* Date separator */}
              <div className="flex items-center my-4">
                <div className="flex-1 border-t border-gray-700" />
                <span className="mx-3 text-xs text-gray-500 font-medium">{group.date}</span>
                <div className="flex-1 border-t border-gray-700" />
              </div>

              {/* Messages */}
              {group.messages.map((msg) => {
                const isOwn = msg.senderId._id === user?.id;
                return (
                  <div key={msg._id} className={`flex py-1 px-2 -mx-2 ${isOwn ? 'justify-end' : 'justify-start'}`}>
                    <div className={`flex gap-3 max-w-[75%] ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
                      {/* Avatar */}
                      <div
                        className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-sm font-medium ${
                          isOwn ? 'bg-indigo-600' : 'bg-emerald-700'
                        }`}
                      >
                        {msg.senderId.name?.charAt(0).toUpperCase()}
                      </div>

                      <div className={`min-w-0 ${isOwn ? 'text-right' : 'text-left'}`}>
                        <div className={`flex items-baseline gap-2 ${isOwn ? 'justify-end' : 'justify-start'}`}>
                          <span className={`font-medium text-sm ${isOwn ? 'text-indigo-400' : 'text-emerald-400'}`}>
                            {isOwn ? 'You' : msg.senderId.name}
                          </span>
                          <span className="text-xs text-gray-500">{formatTime(msg.createdAt)}</span>
                        </div>
                        <div
                          className={`inline-block px-3 py-1.5 rounded-lg text-sm break-words ${
                            isOwn
                              ? 'bg-indigo-600/30 text-gray-100 rounded-tr-none'
                              : 'bg-gray-700/60 text-gray-200 rounded-tl-none'
                          }`}
                        >
                          {msg.content}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form onSubmit={sendMessage} className="p-4 border-t border-gray-700 flex-shrink-0">
        <div className="flex gap-2">
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            className="flex-1 bg-gray-800 text-white rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            placeholder={`Message #${activeGroup.name}`}
          />
          <button
            type="submit"
            disabled={!newMessage.trim()}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-30 text-white p-2.5 rounded-lg transition-colors"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </form>
    </div>
  );
};

export default ChatArea;
