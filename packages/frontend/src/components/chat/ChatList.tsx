import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useChatStore, Conversation } from '../../store/chatStore';
import { usePresenceStore } from '../../store/presenceStore';
import { useAuthStore } from '../../store/authStore';
import api from '../../services/api';
import { formatDistanceToNow } from 'date-fns';

interface UserSearchResult {
  _id: string;
  username: string;
  displayName: string;
  profilePictureUrl?: string;
}

const ChatList: React.FC = () => {
  const navigate = useNavigate();
  const { conversations, setConversations, activeConversationId } = useChatStore();
  const isOnline = usePresenceStore((state) => state.isOnline);
  const currentUser = useAuthStore((state) => state.user);

  const [search, setSearch] = useState('');
  const [showNewChat, setShowNewChat] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [userResults, setUserResults] = useState<UserSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Load conversations on mount
  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/api/conversations');
        setConversations(res.data.conversations || res.data);
      } catch {
        // ignore
      }
    };
    load();
  }, [setConversations]);

  // Search users for new chat
  useEffect(() => {
    if (!userSearch.trim()) {
      setUserResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await api.get(`/api/users/search?q=${encodeURIComponent(userSearch)}`);
        setUserResults(res.data.users || res.data);
      } catch {
        setUserResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [userSearch]);

  const handleStartChat = async (userId: string) => {
    try {
      const res = await api.post('/api/conversations', { participantId: userId });
      const conv = res.data.conversation || res.data;
      useChatStore.getState().addConversation(conv);
      setShowNewChat(false);
      navigate(`/chat/${conv._id}`);
    } catch {
      // ignore
    }
  };

  const getConvName = (conv: Conversation) =>
    conv.groupName || conv.otherUser?.displayName || conv.otherUser?.username || 'Unknown';

  const getConvAvatar = (conv: Conversation) =>
    conv.groupPictureUrl || conv.otherUser?.profilePictureUrl;

  const getLastMessagePreview = (conv: Conversation): string => {
    if (!conv.lastMessage) return '';
    if (conv.lastMessage.isDeletedForAll) return 'Message deleted';
    if (conv.lastMessage.type === 'text') return conv.lastMessage.content || '';
    const typeLabels: Record<string, string> = {
      image: '📷 Photo',
      video: '🎥 Video',
      audio: '🎵 Audio',
      voice: '🎤 Voice message',
      document: '📄 Document',
      gif: 'GIF',
    };
    return typeLabels[conv.lastMessage.type] || conv.lastMessage.type;
  };

  const filtered = conversations.filter((c) => {
    const name = getConvName(c).toLowerCase();
    return name.includes(search.toLowerCase());
  });

  const pinned = filtered.filter((c) => c.isPinned);
  const recent = filtered
    .filter((c) => !c.isPinned && !c.isArchived)
    .sort((a, b) => {
      const aTime = a.lastMessage?.createdAt || a.lastMessageAt || '';
      const bTime = b.lastMessage?.createdAt || b.lastMessageAt || '';
      return bTime.localeCompare(aTime);
    });

  const renderConvItem = (conv: Conversation) => {
    const name = getConvName(conv);
    const avatar = getConvAvatar(conv);
    const preview = getLastMessagePreview(conv);
    const otherUserId = conv.otherUser?._id;
    const online = otherUserId ? isOnline(otherUserId) : false;
    const isActive = conv._id === activeConversationId;
    const timestamp = conv.lastMessage?.createdAt || conv.lastMessageAt;

    return (
      <button
        key={conv._id}
        type="button"
        onClick={() => navigate(`/chat/${conv._id}`)}
        className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-colors text-left ${
          isActive
            ? 'bg-indigo-50 dark:bg-indigo-900/20'
            : 'hover:bg-gray-50 dark:hover:bg-gray-700/50'
        }`}
        aria-current={isActive ? 'page' : undefined}
        aria-label={`Conversation with ${name}`}
      >
        {/* Avatar */}
        <div className="relative flex-shrink-0">
          {avatar ? (
            <img src={avatar} alt={name} className="h-12 w-12 rounded-full object-cover" />
          ) : (
            <div className="h-12 w-12 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-semibold text-lg">
              {name.charAt(0).toUpperCase()}
            </div>
          )}
          {online && (
            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-green-500 border-2 border-white dark:border-gray-800" />
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <span className="font-medium text-gray-900 dark:text-white truncate">{name}</span>
            {timestamp && (
              <span className="text-xs text-gray-400 dark:text-gray-500 flex-shrink-0 ml-1">
                {formatDistanceToNow(new Date(timestamp), { addSuffix: false })}
              </span>
            )}
          </div>
          <div className="flex items-center justify-between mt-0.5">
            <p className="text-sm text-gray-500 dark:text-gray-400 truncate">{preview}</p>
            {conv.unreadCount > 0 && (
              <span className="ml-1 flex-shrink-0 h-5 min-w-[20px] flex items-center justify-center rounded-full bg-indigo-600 text-white text-xs font-medium px-1">
                {conv.unreadCount > 99 ? '99+' : conv.unreadCount}
              </span>
            )}
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-gray-800">
      {/* Header */}
      <div className="px-4 pt-4 pb-2">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Chats</h1>
          <button
            type="button"
            onClick={() => setShowNewChat(true)}
            className="h-9 w-9 flex items-center justify-center rounded-full bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
            aria-label="New chat"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search conversations…"
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            aria-label="Search conversations"
          />
        </div>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {pinned.length > 0 && (
          <div className="mb-2">
            <p className="px-3 py-1 text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
              📌 Pinned
            </p>
            {pinned.map(renderConvItem)}
          </div>
        )}

        {recent.length > 0 && (
          <div>
            {pinned.length > 0 && (
              <p className="px-3 py-1 text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                Recent
              </p>
            )}
            {recent.map(renderConvItem)}
          </div>
        )}

        {filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center h-40 text-gray-400 dark:text-gray-500">
            <p className="text-sm">No conversations found</p>
          </div>
        )}
      </div>

      {/* New Chat Modal */}
      {showNewChat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">New Chat</h2>
              <button
                type="button"
                onClick={() => {
                  setShowNewChat(false);
                  setUserSearch('');
                  setUserResults([]);
                }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                aria-label="Close"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <input
              type="search"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search users…"
              className="w-full px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 mb-3"
              aria-label="Search users"
              autoFocus
            />

            {isSearching && (
              <div className="flex justify-center py-4">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-indigo-600" />
              </div>
            )}

            <div className="space-y-1 max-h-60 overflow-y-auto">
              {userResults
                .filter((u) => u._id !== currentUser?._id)
                .map((user) => (
                  <button
                    key={user._id}
                    type="button"
                    onClick={() => handleStartChat(user._id)}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-left"
                    aria-label={`Start chat with ${user.displayName || user.username}`}
                  >
                    {user.profilePictureUrl ? (
                      <img
                        src={user.profilePictureUrl}
                        alt={user.displayName}
                        className="h-10 w-10 rounded-full object-cover"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-semibold">
                        {(user.displayName || user.username).charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">
                        {user.displayName || user.username}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">@{user.username}</p>
                    </div>
                  </button>
                ))}
              {!isSearching && userSearch && userResults.length === 0 && (
                <p className="text-center text-sm text-gray-400 py-4">No users found</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatList;
