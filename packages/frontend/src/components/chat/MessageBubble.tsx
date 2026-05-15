import React, { useState } from 'react';
import { Message } from '../../store/chatStore';
import VoiceMessagePlayer from '../media/VoiceMessagePlayer';
import MediaViewer from '../media/MediaViewer';

interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  onReply?: (message: Message) => void;
  onReact?: (messageId: string, emoji: string) => void;
  onDelete?: (messageId: string) => void;
}

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

const DeliveryTick: React.FC<{ status: Message['deliveryStatus'] }> = ({ status }) => {
  if (status === 'sent') {
    return <span className="text-gray-400 text-xs" aria-label="Sent">✓</span>;
  }
  if (status === 'delivered') {
    return <span className="text-gray-400 text-xs" aria-label="Delivered">✓✓</span>;
  }
  return <span className="text-blue-400 text-xs" aria-label="Read">✓✓</span>;
};

const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  isOwn,
  onReply,
  onReact,
  onDelete,
}) => {
  const [showMenu, setShowMenu] = useState(false);
  const [showReactions, setShowReactions] = useState(false);
  const [mediaViewer, setMediaViewer] = useState<{ url: string; type: 'image' | 'video' } | null>(
    null,
  );

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setShowMenu(true);
  };

  const closeMenu = () => {
    setShowMenu(false);
    setShowReactions(false);
  };

  const renderContent = () => {
    if (message.isDeletedForAll) {
      return (
        <em className="text-gray-400 dark:text-gray-500 text-sm">This message was deleted</em>
      );
    }

    switch (message.type) {
      case 'text':
        return (
          <p className="text-sm whitespace-pre-wrap break-words">{message.content}</p>
        );

      case 'image':
        return (
          <button
            type="button"
            onClick={() =>
              setMediaViewer({ url: message.mediaUrl || message.thumbnailUrl || '', type: 'image' })
            }
            className="block rounded overflow-hidden focus:outline-none focus:ring-2 focus:ring-indigo-500"
            aria-label="View image"
          >
            <img
              src={message.thumbnailUrl || message.mediaUrl}
              alt="Image"
              className="max-w-[240px] max-h-[240px] object-cover rounded"
              loading="lazy"
            />
          </button>
        );

      case 'video':
        return (
          <button
            type="button"
            onClick={() =>
              setMediaViewer({ url: message.mediaUrl || '', type: 'video' })
            }
            className="relative block rounded overflow-hidden focus:outline-none focus:ring-2 focus:ring-indigo-500"
            aria-label="Play video"
          >
            <img
              src={message.thumbnailUrl}
              alt="Video thumbnail"
              className="max-w-[240px] max-h-[180px] object-cover rounded"
              loading="lazy"
            />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="h-12 w-12 flex items-center justify-center rounded-full bg-black/50">
                <svg className="h-6 w-6 text-white ml-1" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </div>
            </div>
          </button>
        );

      case 'audio':
      case 'voice':
        return (
          <VoiceMessagePlayer
            url={message.mediaUrl || ''}
            duration={message.mediaMetadata?.duration || 0}
          />
        );

      case 'document':
        return (
          <a
            href={message.mediaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 hover:opacity-80 transition-opacity"
            aria-label={`Download ${message.mediaMetadata?.fileName || 'document'}`}
          >
            <div className="h-10 w-10 flex items-center justify-center bg-white/20 rounded">
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
            <span className="text-sm font-medium truncate max-w-[160px]">
              {message.mediaMetadata?.fileName || 'Document'}
            </span>
          </a>
        );

      case 'gif':
        return (
          <img
            src={message.mediaUrl}
            alt="GIF"
            className="max-w-[240px] rounded"
            loading="lazy"
          />
        );

      case 'system':
        return (
          <p className="text-xs text-gray-500 dark:text-gray-400 italic text-center">
            {message.content}
          </p>
        );

      default:
        return <p className="text-sm">{message.content}</p>;
    }
  };

  if (message.type === 'system') {
    return (
      <div className="flex justify-center my-2">
        <span className="text-xs text-gray-400 dark:text-gray-500 bg-gray-100 dark:bg-gray-800 px-3 py-1 rounded-full">
          {message.content}
        </span>
      </div>
    );
  }

  return (
    <>
      <div
        className={`flex ${isOwn ? 'justify-end' : 'justify-start'} mb-1 group`}
        onContextMenu={handleContextMenu}
      >
        <div className={`relative max-w-[70%] ${isOwn ? 'items-end' : 'items-start'} flex flex-col`}>
          {/* Bubble */}
          <div
            className={`px-3 py-2 rounded-2xl ${
              isOwn
                ? 'bg-indigo-600 text-white rounded-br-sm'
                : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-bl-sm'
            }`}
          >
            {renderContent()}
          </div>

          {/* Reactions bar */}
          {message.reactions.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {Object.entries(
                message.reactions.reduce<Record<string, number>>((acc, r) => {
                  acc[r.emoji] = (acc[r.emoji] || 0) + 1;
                  return acc;
                }, {}),
              ).map(([emoji, count]) => (
                <span
                  key={emoji}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-gray-100 dark:bg-gray-700 rounded-full text-xs"
                >
                  {emoji} {count > 1 && count}
                </span>
              ))}
            </div>
          )}

          {/* Timestamp + delivery ticks */}
          <div className={`flex items-center gap-1 mt-0.5 ${isOwn ? 'justify-end' : 'justify-start'}`}>
            <span className="text-xs text-gray-400 dark:text-gray-500">
              {new Date(message.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
            {isOwn && !message.isDeletedForAll && (
              <DeliveryTick status={message.deliveryStatus} />
            )}
          </div>

          {/* Context menu */}
          {showMenu && (
            <>
              <div className="fixed inset-0 z-40" onClick={closeMenu} />
              <div
                className={`absolute z-50 bottom-full mb-1 ${isOwn ? 'right-0' : 'left-0'} bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden min-w-[140px]`}
              >
                {/* Quick reactions */}
                <div className="flex gap-1 p-2 border-b border-gray-100 dark:border-gray-700">
                  {QUICK_REACTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        onReact?.(message._id, emoji);
                        closeMenu();
                      }}
                      className="text-lg hover:scale-125 transition-transform"
                      aria-label={`React with ${emoji}`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onReply?.(message);
                    closeMenu();
                  }}
                  className="w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                >
                  Reply
                </button>
                {isOwn && !message.isDeletedForAll && (
                  <button
                    type="button"
                    onClick={() => {
                      onDelete?.(message._id);
                      closeMenu();
                    }}
                    className="w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
                  >
                    Delete
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {mediaViewer && (
        <MediaViewer
          url={mediaViewer.url}
          type={mediaViewer.type}
          onClose={() => setMediaViewer(null)}
        />
      )}
    </>
  );
};

export default MessageBubble;
