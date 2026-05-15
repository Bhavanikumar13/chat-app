import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import ChatList from '../components/chat/ChatList';
import ConversationView from '../components/chat/ConversationView';
import IncomingCallModal from '../components/call/IncomingCallModal';
import CallScreen from '../components/call/CallScreen';
import StoryRing from '../components/stories/StoryRing';
import StoryComposer from '../components/stories/StoryComposer';
import { useCallStore } from '../store/callStore';
import { useAuthStore } from '../store/authStore';
import { useChatStore } from '../store/chatStore';

const ChatPage: React.FC = () => {
  const { conversationId } = useParams<{ conversationId?: string }>();
  const incomingCall = useCallStore((state) => state.incomingCall);
  const activeCall = useCallStore((state) => state.activeCall);
  const currentUser = useAuthStore((state) => state.user);
  const conversations = useChatStore((state) => state.conversations);
  const [showStoryComposer, setShowStoryComposer] = useState(false);

  // Collect unique participants for stories row
  const storyUsers = React.useMemo(() => {
    const seen = new Set<string>();
    const users: Array<{ userId: string; name: string; avatarUrl?: string }> = [];

    // Own story first
    if (currentUser) {
      seen.add(currentUser._id);
      users.push({
        userId: currentUser._id,
        name: 'Your Story',
        avatarUrl: currentUser.profilePictureUrl,
      });
    }

    conversations.forEach((c) => {
      if (c.otherUser && !seen.has(c.otherUser._id)) {
        seen.add(c.otherUser._id);
        users.push({
          userId: c.otherUser._id,
          name: c.otherUser.displayName || c.otherUser.username,
          avatarUrl: c.otherUser.profilePictureUrl,
        });
      }
    });

    return users.slice(0, 10);
  }, [conversations, currentUser]);

  return (
    <div className="flex h-screen bg-gray-100 dark:bg-gray-900 overflow-hidden">
      {/* Left sidebar */}
      <div
        className={`flex flex-col w-full md:w-80 flex-shrink-0 border-r border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 ${
          conversationId ? 'hidden md:flex' : 'flex'
        }`}
      >
        {/* Stories row */}
        <div className="flex items-center gap-3 px-3 py-3 border-b border-gray-200 dark:border-gray-700 overflow-x-auto">
          {/* Add story button */}
          <button
            type="button"
            onClick={() => setShowStoryComposer(true)}
            className="flex flex-col items-center gap-1 flex-shrink-0"
            aria-label="Add story"
          >
            <div className="relative h-12 w-12 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center border-2 border-dashed border-gray-300 dark:border-gray-600 hover:border-indigo-400 transition-colors">
              <svg
                className="h-5 w-5 text-gray-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 4v16m8-8H4"
                />
              </svg>
            </div>
            <span className="text-xs text-gray-500 dark:text-gray-400 truncate w-12 text-center">
              Add
            </span>
          </button>

          {storyUsers.map((u) => (
            <div key={u.userId} className="flex flex-col items-center gap-1 flex-shrink-0">
              <StoryRing userId={u.userId} hasStory={false}>
                {u.avatarUrl ? (
                  <img
                    src={u.avatarUrl}
                    alt={u.name}
                    className="h-12 w-12 rounded-full object-cover"
                  />
                ) : (
                  <div className="h-12 w-12 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-semibold">
                    {u.name.charAt(0).toUpperCase()}
                  </div>
                )}
              </StoryRing>
              <span className="text-xs text-gray-500 dark:text-gray-400 truncate w-12 text-center">
                {u.name}
              </span>
            </div>
          ))}
        </div>

        {/* Chat list */}
        <div className="flex-1 overflow-hidden">
          <ChatList />
        </div>
      </div>

      {/* Main area */}
      <div
        className={`flex-1 flex flex-col ${
          !conversationId ? 'hidden md:flex' : 'flex'
        }`}
      >
        {conversationId ? (
          <ConversationView conversationId={conversationId} />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-400 dark:text-gray-500">
            <svg
              className="h-16 w-16 mb-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
              />
            </svg>
            <p className="text-lg font-medium">Select a conversation</p>
            <p className="text-sm mt-1">Choose from your existing chats or start a new one</p>
          </div>
        )}
      </div>

      {/* Incoming call modal */}
      {incomingCall && <IncomingCallModal />}

      {/* Active call overlay */}
      {activeCall && <CallScreen />}

      {/* Story composer */}
      <StoryComposer isOpen={showStoryComposer} onClose={() => setShowStoryComposer(false)} />
    </div>
  );
};

export default ChatPage;
