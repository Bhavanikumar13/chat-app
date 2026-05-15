import React, { useState } from 'react';
import api from '../../services/api';

interface FlaggedMessage {
  _id: string;
  content?: string;
  senderId: string;
  conversationId: string;
  flaggedAt: string;
  reason?: string;
}

const ContentModeration: React.FC = () => {
  const [messages, setMessages] = useState<FlaggedMessage[]>([]);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState('');

  const handleRemove = async (messageId: string) => {
    setActionLoading(messageId);
    setError('');
    try {
      await api.delete(`/api/admin/messages/${messageId}`);
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
    } catch {
      setError('Failed to remove message');
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-gray-900 dark:text-white">
          Flagged Messages
        </h3>
        <span className="text-sm text-gray-500 dark:text-gray-400">
          {messages.length} item{messages.length !== 1 ? 's' : ''}
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-400 text-sm"
        >
          {error}
        </div>
      )}

      {messages.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-gray-400 dark:text-gray-500">
          <svg
            className="h-12 w-12 mb-3"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <p className="text-sm font-medium">No flagged messages</p>
          <p className="text-xs mt-1">Content moderation queue is empty</p>
        </div>
      ) : (
        <div className="space-y-3">
          {messages.map((msg) => (
            <div
              key={msg._id}
              className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-900 dark:text-white break-words">
                    {msg.content || '[Media message]'}
                  </p>
                  <div className="flex items-center gap-3 mt-2 text-xs text-gray-500 dark:text-gray-400">
                    <span>From: {msg.senderId}</span>
                    {msg.reason && <span>Reason: {msg.reason}</span>}
                    <span>{new Date(msg.flaggedAt).toLocaleDateString()}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemove(msg._id)}
                  disabled={actionLoading === msg._id}
                  className="flex-shrink-0 px-3 py-1.5 text-xs bg-red-600 hover:bg-red-700 text-white rounded-lg disabled:opacity-50 transition-colors"
                  aria-label={`Remove message ${msg._id}`}
                >
                  {actionLoading === msg._id ? 'Removing…' : 'Remove'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ContentModeration;
