import { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageCircle, Send, Search, ArrowLeft, Phone, Video, MoreVertical, Image as ImageIcon, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getConversations, getMessages, sendMessage } from '../../api/messages.api';
import { useAuthStore } from '../../store/authStore';
import { useSocketStore, usePresenceStore, useChatUnreadStore } from '../../store/socketStore';
import { formatDistanceToNow } from 'date-fns';

function Avatar({ initial, src, size = 'md' }) {
  const sz = size === 'sm' ? 'w-9 h-9 text-sm' : 'w-11 h-11 text-base';
  return (
    <div className={`${sz} bg-brand-500 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0 overflow-hidden`}>
      {src ? <img src={src} alt="Avatar" className="w-full h-full object-cover" /> : initial}
    </div>
  );
}

function ConversationItem({ convo, isActive, onClick, isOnline }) {
  const dateStr = convo.updatedAt ? formatDistanceToNow(new Date(convo.updatedAt), { addSuffix: true }) : '';
  const initial = convo.name ? convo.name[0].toUpperCase() : 'U';

  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
        isActive
          ? 'bg-brand-50 dark:bg-brand-950/20'
          : 'hover:bg-gray-50 dark:hover:bg-gray-800/50'
      }`}
    >
      <div className="relative flex-shrink-0">
        <Avatar initial={initial} src={convo.avatarUrl} />
        {isOnline && (
          <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white dark:border-gray-900 rounded-full" />
        )}
        {convo.unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-brand-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
            {convo.unreadCount}
          </span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-baseline">
          <p className={`text-sm font-semibold truncate ${isActive ? 'text-brand-600 dark:text-brand-400' : 'text-gray-900 dark:text-white'}`}>
            {convo.name || 'Unknown User'}
          </p>
          <span className="text-xs text-gray-400 flex-shrink-0 ml-2">{dateStr.replace('about ', '')}</span>
        </div>
        <p className={`text-xs truncate ${convo.unreadCount > 0 ? 'font-medium text-gray-700 dark:text-gray-300' : 'text-gray-400'}`}>
          {convo.lastMessage?.content || 'No messages yet'}
        </p>
      </div>
    </button>
  );
}

// Typing dots + label animation
function TypingIndicator({ name }) {
  return (
    <div className="flex items-center gap-2 px-4 py-2.5 bg-gray-100 dark:bg-gray-800 rounded-2xl rounded-bl-md w-fit max-w-[200px]">
      <div className="flex gap-1 items-center flex-shrink-0">
        <motion.div className="w-1.5 h-1.5 bg-gray-400 rounded-full" animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 0.7, delay: 0 }} />
        <motion.div className="w-1.5 h-1.5 bg-gray-400 rounded-full" animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 0.7, delay: 0.15 }} />
        <motion.div className="w-1.5 h-1.5 bg-gray-400 rounded-full" animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 0.7, delay: 0.3 }} />
      </div>
      {name && (
        <span className="text-xs text-gray-500 dark:text-gray-400 truncate">
          {name} is typing
        </span>
      )}
    </div>
  );
}

export default function ChatPage() {
  const user = useAuthStore(s => s.user);
  const socket = useSocketStore(s => s.socket);
  const onlineUsers = usePresenceStore(s => s.onlineUsers);
  
  const location = useLocation();
  const queryClient = useQueryClient();

  const [selected, setSelected] = useState(location.state?.selected || null);
  const [inputText, setInputText] = useState('');
  const [showChat, setShowChat] = useState(!!location.state?.selected);
  const [typingUsers, setTypingUsers] = useState(new Set());
  const [showMenu, setShowMenu] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  
  const fileInputRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const messagesEndRef = useRef(null);

  const { data: convosData, isLoading: convosLoading } = useQuery({
    queryKey: ['conversations'],
    queryFn: getConversations,
  });

  const conversations = convosData?.data?.data?.conversations || [];
  
  const { setTotal, clearFor } = useChatUnreadStore();
  
  const totalUnreadCount = convosData?.data?.data?.conversations
    ? convosData.data.data.conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0)
    : 0;

  useEffect(() => {
    setTotal(totalUnreadCount);
  }, [totalUnreadCount, setTotal]);

  const activeConvo = conversations.find(c => c.id === selected);
  const otherUserId = activeConvo?.otherUserId;
  const isOtherUserOnline = otherUserId ? onlineUsers.includes(otherUserId) : false;
  const isOtherUserTyping = otherUserId ? typingUsers.has(otherUserId) : false;

  const {
    data: messagesData,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading: messagesLoading,
  } = useInfiniteQuery({
    queryKey: ['messages', selected],
    queryFn: ({ pageParam }) => getMessages(selected, { cursor: pageParam }),
    getNextPageParam: (last) => last.data?.data?.hasMore ? last.data?.data?.nextCursor : undefined,
    enabled: !!selected,
  });

  const messages = messagesData?.pages.flatMap(p => p.data?.data?.messages ?? []).reverse() ?? [];

  // Scroll to bottom when messages or typing status changes
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isOtherUserTyping]);

  // Join socket room and handle socket events
  useEffect(() => {
    if (socket && selected) {
      socket.emit('join_conversation', { conversationId: selected });
      socket.emit('mark_seen', { conversationId: selected });
      
      const handleTypingStatus = ({ userId, isTyping }) => {
        setTypingUsers(prev => {
          const next = new Set(prev);
          if (isTyping) next.add(userId);
          else next.delete(userId);
          return next;
        });
      };

      socket.on('typing_status', handleTypingStatus);

      return () => {
        socket.emit('leave_conversation', { conversationId: selected });
        socket.off('typing_status', handleTypingStatus);
        setTypingUsers(new Set()); // reset typing
      };
    }
  }, [socket, selected]);

  const handleSelect = (id) => {
    setSelected(id);
    setShowChat(true);

    // Reset unread for this conversation immediately in cache + global store
    const convo = conversations.find(c => c.id === id);
    const prevUnread = convo?.unreadCount || 0;
    if (prevUnread > 0) {
      clearFor(prevUnread);
      queryClient.setQueryData(['conversations'], (old) => {
        if (!old) return old;
        const convos = old?.data?.data?.conversations ?? [];
        return {
          ...old,
          data: {
            ...old.data,
            data: {
              ...old.data.data,
              conversations: convos.map(c =>
                c.id === id ? { ...c, unreadCount: 0 } : c
              ),
            },
          },
        };
      });
    }

    if (socket) {
      socket.emit('mark_seen', { conversationId: id });
    }
    window.history.replaceState({ ...window.history.state, usr: { selected: id } }, '');
  };

  const sendMutation = useMutation({
    mutationFn: (data) => sendMessage(selected, data),
    onMutate: async (data) => {
      const isFormData = data instanceof FormData;
      const content = isFormData ? (data.get('content') || '') : data.content;
      
      // Optimistic update
      await queryClient.cancelQueries({ queryKey: ['messages', selected] });
      const previousMessages = queryClient.getQueryData(['messages', selected]);
      
      const tempId = `temp-${Date.now()}`;
      const tempMsg = {
        id: tempId,
        content,
        mediaUrl: previewUrl,
        mediaType: previewUrl ? 'IMAGE' : null,
        senderId: user.id,
        createdAt: new Date().toISOString(),
        isSeen: false,
        sender: user
      };

      queryClient.setQueryData(['messages', selected], old => {
        if (!old) return old;
        const newPages = [...old.pages];
        if (newPages[0]) {
          newPages[0] = {
            ...newPages[0],
            data: {
              ...newPages[0].data,
              data: {
                ...newPages[0].data.data,
                messages: [tempMsg, ...newPages[0].data.data.messages]
              }
            }
          };
        }
        return { ...old, pages: newPages };
      });

      return { previousMessages, tempId };
    },
    onSuccess: (res, variables, context) => {
      const realMsg = res.data?.data?.message;
      if (!realMsg) return;
      queryClient.setQueryData(['messages', selected], (old) => {
        if (!old) return old;
        const newPages = [...old.pages];
        if (newPages[0]) {
          const prevMessages = newPages[0].data?.data?.messages || [];
          newPages[0] = {
            ...newPages[0],
            data: {
              ...newPages[0].data,
              data: {
                ...(newPages[0].data?.data || {}),
                messages: prevMessages.map((m) =>
                  m?.id === context?.tempId ? realMsg : m
                ),
              },
            },
          };
        }
        return { ...old, pages: newPages };
      });
    },
    onError: (err, newMsg, context) => {
      queryClient.setQueryData(['messages', selected], context.previousMessages);
    },
    onSettled: () => {
      // Only refresh the conversations list so last-message preview updates.
      // Do NOT invalidate ['messages', selected] — the optimistic update is
      // already in the cache and invalidating causes a flicker/duplicate.
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    }
  });

  const handleSend = (e) => {
    e.preventDefault();
    if (!inputText.trim() && !selectedImage) return;
    
    if (selectedImage) {
      const formData = new FormData();
      formData.append('image', selectedImage);
      if (inputText.trim()) formData.append('content', inputText.trim());
      sendMutation.mutate(formData);
    } else {
      sendMutation.mutate({ content: inputText.trim() });
    }
    
    if (socket) {
      socket.emit('typing_stop', { conversationId: selected });
    }
    clearTimeout(typingTimeoutRef.current);
    
    setInputText('');
    setSelectedImage(null);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleImageSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Only image files are allowed');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Image must be less than 10MB');
      return;
    }
    setSelectedImage(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleInputChange = (e) => {
    setInputText(e.target.value);
    
    if (socket && selected) {
      socket.emit('typing_start', { conversationId: selected });
      
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('typing_stop', { conversationId: selected });
      }, 2000);
    }
  };

  const ConversationList = (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-gray-100 dark:border-gray-800">
        <h1 className="text-lg font-bold text-gray-900 dark:text-white mb-3">Messages</h1>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            placeholder="Search conversations…"
            className="w-full pl-9 pr-3 py-2 bg-gray-100 dark:bg-gray-800 rounded-xl text-sm outline-none text-gray-900 dark:text-white placeholder-gray-400"
          />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto">
        {convosLoading ? (
          <div className="p-4 text-center text-sm text-gray-500">Loading conversations...</div>
        ) : conversations.length === 0 ? (
          <div className="p-8 text-center">
            <MessageCircle className="mx-auto text-gray-300 dark:text-gray-700 mb-3" size={32} />
            <p className="text-sm text-gray-500">No conversations yet.</p>
          </div>
        ) : (
          conversations.map(convo => (
            <ConversationItem
              key={convo.id}
              convo={convo}
              isActive={selected === convo.id}
              isOnline={convo.otherUserId ? onlineUsers.includes(convo.otherUserId) : false}
              onClick={() => handleSelect(convo.id)}
            />
          ))
        )}
      </div>
    </div>
  );

  const ChatPanel = activeConvo ? (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 dark:border-gray-800">
        <button
          onClick={() => setShowChat(false)}
          className="lg:hidden p-1 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
        >
          <ArrowLeft size={20} />
        </button>
        
        {activeConvo.username ? (
          <Link to={`/profile/${activeConvo.username}`} className="flex items-center gap-3 flex-1 min-w-0 hover:bg-gray-50 dark:hover:bg-gray-800/50 p-1 -ml-1 rounded-xl transition-colors cursor-pointer">
            <Avatar initial={activeConvo.name?.[0]?.toUpperCase()} src={activeConvo.avatarUrl} size="sm" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{activeConvo.name}</p>
              <p className={`text-xs ${isOtherUserOnline ? 'text-green-500' : 'text-gray-400'}`}>
                {isOtherUserOnline ? 'Active now' : 'Offline'}
              </p>
            </div>
          </Link>
        ) : (
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <Avatar initial={activeConvo.name?.[0]?.toUpperCase()} src={activeConvo.avatarUrl} size="sm" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{activeConvo.name}</p>
              <p className={`text-xs ${isOtherUserOnline ? 'text-green-500' : 'text-gray-400'}`}>
                {isOtherUserOnline ? 'Active now' : 'Offline'}
              </p>
            </div>
          </div>
        )}

        <div className="flex items-center gap-1">
          <button 
            title="Coming Soon"
            className="p-2 text-gray-300 dark:text-gray-700 cursor-not-allowed rounded-xl transition-colors"
          >
            <Phone size={18} />
          </button>
          <button 
            title="Coming Soon"
            className="p-2 text-gray-300 dark:text-gray-700 cursor-not-allowed rounded-xl transition-colors"
          >
            <Video size={18} />
          </button>
          
          <div className="relative">
            <button 
              onClick={() => setShowMenu(!showMenu)}
              className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              <MoreVertical size={18} />
            </button>
            
            <AnimatePresence>
              {showMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowMenu(false)} />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 10 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-full mt-2 w-48 bg-white dark:bg-gray-900 rounded-xl shadow-lg border border-gray-100 dark:border-gray-800 py-1 z-50 overflow-hidden transform origin-top-right"
                  >
                    {activeConvo.username && (
                      <Link 
                        to={`/profile/${activeConvo.username}`}
                        className="block px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                      >
                        View Profile
                      </Link>
                    )}
                    <button className="w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                      Mute Notifications
                    </button>
                    <button className="w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors">
                      Clear Chat
                    </button>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {hasNextPage && (
          <button 
            onClick={() => fetchNextPage()}
            disabled={isFetchingNextPage}
            className="w-full text-center text-xs text-brand-500 py-2 hover:underline"
          >
            {isFetchingNextPage ? 'Loading...' : 'Load previous messages'}
          </button>
        )}
        
        {messagesLoading ? (
          <div className="text-center text-sm text-gray-500 py-4">Loading messages...</div>
        ) : (
          messages.map(msg => {
            if (!msg) return null;
            const isMe = msg.senderId === user?.id;
            let timeStr = '';
            try {
              if (msg.createdAt) {
                const date = new Date(msg.createdAt);
                if (!isNaN(date.getTime())) {
                  timeStr = formatDistanceToNow(date);
                }
              }
            } catch (err) {
              console.error('Date parsing error', err);
            }
            
            return (
              <div key={msg.id || Math.random().toString()} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                {!isMe && <Avatar initial={msg.sender?.fullName?.[0]?.toUpperCase()} src={msg.sender?.avatarUrl} size="sm" />}
                <div className={`max-w-[72%] ${isMe ? '' : 'ml-2'}`}>
                  <div className={`px-4 py-2.5 rounded-2xl text-sm flex flex-col ${
                    isMe
                      ? 'bg-brand-500 text-white rounded-br-md'
                      : 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-bl-md'
                  }`}>
                    {!!msg.mediaUrl && (
                      <div className={`relative ${msg.content ? 'mb-2' : ''}`}>
                        <img 
                          src={msg.mediaUrl} 
                          alt="Attachment" 
                          className="max-w-[240px] md:max-w-xs rounded-xl object-cover border border-black/5 dark:border-white/5"
                          onError={(e) => { e.target.style.display = 'none'; }}
                        />
                      </div>
                    )}
                    {!!msg.content && <span>{msg.content}</span>}
                  </div>
                  <div className={`flex items-center gap-1 mt-1 text-[10px] text-gray-400 ${isMe ? 'justify-end' : 'justify-start'}`}>
                    <span>{timeStr}</span>
                    {isMe && (
                      <span className={`ml-1 font-medium ${msg.isSeen ? 'text-brand-500' : 'text-gray-400'}`}>
                        {msg.isSeen
                          ? '✓✓'                    /* Seen — brand blue */
                          : msg.deliveredAt
                            ? '✓✓'                  /* Delivered — gray */
                            : '✓'                   /* Sent — gray */
                        }
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        
        <AnimatePresence>
          {isOtherUserTyping && (
            <motion.div
              key="typing-indicator"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.18 }}
              className="flex justify-start"
            >
              <Avatar initial={activeConvo.name?.[0]?.toUpperCase()} src={activeConvo.avatarUrl} size="sm" />
              <div className="ml-2">
                <TypingIndicator name={activeConvo.name} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="flex flex-col border-t border-gray-100 dark:border-gray-800">
        <AnimatePresence>
          {previewUrl && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="px-4 pt-3 pb-1"
            >
              <div className="relative inline-block">
                <img src={previewUrl} alt="Preview" className="h-20 rounded-lg object-cover border border-gray-200 dark:border-gray-700 shadow-sm" />
                <button
                  onClick={() => {
                    setSelectedImage(null);
                    setPreviewUrl(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="absolute -top-2 -right-2 p-1 bg-white dark:bg-gray-800 text-gray-500 hover:text-red-500 rounded-full shadow border border-gray-100 dark:border-gray-700 transition-colors"
                >
                  <X size={14} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        
        <form onSubmit={handleSend} className="p-3 flex gap-2 items-center">
          <input
            type="file"
            accept="image/*"
            ref={fileInputRef}
            onChange={handleImageSelect}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-2 text-gray-400 hover:text-brand-500 hover:bg-brand-50 dark:hover:bg-brand-950/30 rounded-full transition-colors flex-shrink-0"
          >
            <ImageIcon size={20} />
          </button>
          
          <input
            value={inputText}
            onChange={handleInputChange}
            placeholder="Message…"
            className="flex-1 px-4 py-2 bg-gray-100 dark:bg-gray-800 rounded-full text-sm outline-none text-gray-900 dark:text-white placeholder-gray-400"
          />
          <button
            type="submit"
            disabled={(!inputText.trim() && !selectedImage) || sendMutation.isPending}
            className="w-9 h-9 rounded-full bg-brand-500 hover:bg-brand-600 disabled:opacity-40 flex items-center justify-center text-white transition-colors flex-shrink-0"
          >
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  ) : (
    <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
      <MessageCircle size={56} className="text-gray-200 dark:text-gray-700 mb-4" />
      <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-1">Your Messages</h2>
      <p className="text-gray-400 text-sm">Select a conversation to start chatting</p>
    </div>
  );

  return (
    <div className="h-[calc(100vh-4rem)] lg:h-[calc(100vh-2rem)] lg:mt-4 flex overflow-hidden bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
      {/* Sidebar */}
      <div className={`${showChat ? 'hidden lg:flex' : 'flex'} lg:flex flex-col w-full lg:w-80 xl:w-96 border-r border-gray-100 dark:border-gray-800 flex-shrink-0`}>
        {ConversationList}
      </div>

      {/* Chat panel */}
      <div className={`${showChat ? 'flex' : 'hidden lg:flex'} flex-1 flex-col`}>
        {ChatPanel}
      </div>
    </div>
  );
}
