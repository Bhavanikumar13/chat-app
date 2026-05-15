import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useChatStore, Message } from '../../store/chatStore';
import { useAuthStore } from '../../store/authStore';
import { usePresenceStore } from '../../store/presenceStore';
import { chatSocket } from '../../services/socket.service';
import { startCall } from '../../services/webrtc.service';
import api from '../../services/api';
import MessageBubble from './MessageBubble';
import MessageInput from './MessageInput';
import TypingIndicator from './TypingIndicator';
import { MessagePayload } from '../../types';

interface ConversationViewProps {
  conversationId: string;
}

const ConversationView: React.FC<ConversationViewProps> = ({ conversationId }) => {
  const navigate = useNavigate();
  const currentUser = useAuthStore((state) => state.user);
  const { conversations, messages, typingUsers, addMessage, prependMessages, updateMessage, deleteMessage, setTyping, setActiveConversation } =
    useChatStore();
  const isOnline = usePresenceStore((state) => state.isOnline);

  const conversation = conversations.find((c) => c._id === conversationId);
  const convMessages = messages[conversationId] || [];
  const typingNames = typingUsers[conversationId] || [];

  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const oldestMessageIdRef = useRef<string | null>(null);

  // Load initial messages
  useEffect(() => {
    const loadMessages = async () => {
      try {
        const res = await api.get(`/api/conversations/${conversationId}/messages`);
        const fetched: Message[] = res.data.messages || res.data;
        useChatStore.getState().setMessages(conversationId, fetched);
        if (fetched.length > 0) {
          oldestMessageIdRef.current = fetched[0]._id;
        }
        setHasMore(fetched.length >= 30);
      } catch {
        // ignore
      }
    };
    loadMessages();
    setActiveConversation(conversationId);

    return () => {
      setActiveConversation(null);
    };
  }, [conversationId, setActiveConversation]);

  // Mark as read
  useEffect(() => {
    if (conversationId) {
      chatSocket.emit('conversation:read', { conversationId });
    }
  }, [conversationId, convMessages.length]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [convMessages.length]);

  // Socket listeners
  useEffect(() => {
    const onNewMessage = (msg: Message) => {
      if (msg.conversationId === conversationId) {
        addMessage(msg);
        chatSocket.emit('message:delivered', { messageId: msg._id });
        chatSocket.emit('conversation:read', { conversationId });
      }
    };

    const onDelivered = ({ messageId }: { messageId: string }) => {
      updateMessage(messageId, { deliveryStatus: 'delivered' });
    };

    const onRead = ({ messageId }: { messageId: string }) => {
      updateMessage(messageId, { deliveryStatus: 'read' });
    };

    const onDeleted = ({ messageId }: { messageId: string }) => {
      deleteMessage(messageId, conversationId);
    };

    const onReaction = ({
      messageId,
      reactions,
    }: {
      messageId: string;
      reactions: Message['reactions'];
    }) => {
      updateMessage(messageId, { reactions });
    };

    const onTypingStart = ({ userId }: { userId: string }) => {
      setTyping(conversationId, userId, true);
    };

    const onTypingStop = ({ userId }: { userId: string }) => {
      setTyping(conversationId, userId, false);
    };

    chatSocket.on('message:new', onNewMessage);
    chatSocket.on('message:delivered', onDelivered);
    chatSocket.on('message:read', onRead);
    chatSocket.on('message:deleted', onDeleted);
    chatSocket.on('message:reaction', onReaction);
    chatSocket.on('typing:start', onTypingStart);
    chatSocket.on('typing:stop', onTypingStop);

    return () => {
      chatSocket.off('message:new', onNewMessage);
      chatSocket.off('message:delivered', onDelivered);
      chatSocket.off('message:read', onRead);
      chatSocket.off('message:deleted', onDeleted);
      chatSocket.off('message:reaction', onReaction);
      chatSocket.off('typing:start', onTypingStart);
      chatSocket.off('typing:stop', onTypingStop);
    };
  }, [conversationId, addMessage, updateMessage, deleteMessage, setTyping]);

  // Infinite scroll — load more on scroll to top
  const handleScroll = useCallback(async () => {
    const container = messagesContainerRef.current;
    if (!container || isLoadingMore || !hasMore) return;
    if (container.scrollTop > 80) return;

    setIsLoadingMore(true);
    try {
      const res = await api.get(`/api/conversations/${conversationId}/messages`, {
        params: { before: oldestMessageIdRef.current },
      });
      const older: Message[] = res.data.messages || res.data;
      if (older.length === 0) {
        setHasMore(false);
      } else {
        prependMessages(conversationId, older);
        oldestMessageIdRef.current = older[0]._id;
        setHasMore(older.length >= 30);
      }
    } catch {
      // ignore
    } finally {
      setIsLoadingMore(false);
    }
  }, [conversationId, isLoadingMore, hasMore, prependMessages]);

  const handleSend = (payload: MessagePayload) => {
    chatSocket.emit('message:send', payload);
  };

  const handleReact = (messageId: string, emoji: string) => {
    chatSocket.emit('message:react', { messageId, emoji, conversationId });
  };

  const handleDelete = (messageId: string) => {
    chatSocket.emit('message:delete', { messageId, conversationId });
  };

  const handleAudioCall = () => {
    if (conversation?.otherUser) {
      startCall(conversation.otherUser._id, 'audio');
    }
  };

  const handleVideoCall = () => {
    if (conversation?.otherUser) {
      startCall(conversation.otherUser._id, 'video');
    }
  };

  const contactName =
    conversation?.groupName ||
    conversation?.otherUser?.displayName ||
    conversation?.otherUser?.username ||
    'Unknown';

  const contactAvatar =
    conversation?.groupPictureUrl ||
    conversation?.otherUser?.profilePictureUrl;

  const otherUserId = conversation?.otherUser?._id;
  const online = otherUserId ? isOnline(otherUserId) : false;

  return (
    <div className="flex flex-col h-full bg-white dark:bg-gray-900">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
        <button
          type="button"
          onClick={() => navigate('/chat')}
          className="md:hidden text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
          aria-label="Back"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        <div className="relative flex-shrink-0">
          {contactAvatar ? (
            <img
              src={contactAvatar}
              alt={contactName}
              className="h-10 w-10 rounded-full object-cover"
            />
          ) : (
            <div className="h-10 w-10 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-semibold">
              {contactName.charAt(0).toUpperCase()}
            </div>
          )}
          {online && (
            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-green-500 border-2 border-white dark:border-gray-800" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h2 className="font-semibold text-gray-900 dark:text-white truncate">{contactName}</h2>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {online ? 'Online' : 'Offline'}
          </p>
        </div>

        {/* Call buttons */}
        {!conversation?.isGroup && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleAudioCall}
              className="h-9 w-9 flex items-center justify-center rounded-full text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              aria-label="Audio call"
            >
              📞
            </button>
            <button
              type="button"
              onClick={handleVideoCall}
              className="h-9 w-9 flex items-center justify-center rounded-full text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              aria-label="Video call"
            >
              📹
            </button>
          </div>
        )}
      </div>

      {/* Messages */}
      <div
        ref={messagesContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 py-4 space-y-1"
      >
        {isLoadingMore && (
          <div className="flex justify-center py-2">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-indigo-600" />
          </div>
        )}

        {convMessages.map((msg) => (
          <MessageBubble
            key={msg._id}
            message={msg}
            isOwn={msg.senderId === currentUser?._id}
            onReply={setReplyTo}
            onReact={handleReact}
            onDelete={handleDelete}
          />
        ))}

        <TypingIndicator names={typingNames} />
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <MessageInput
        conversationId={conversationId}
        onSend={handleSend}
        replyTo={replyTo}
        onCancelReply={() => setReplyTo(null)}
      />
    </div>
  );
};

export default ConversationView;
