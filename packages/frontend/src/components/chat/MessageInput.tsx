import React, { useState, useRef, useEffect } from 'react';
import { MessagePayload } from '../../types';
import { Message } from '../../store/chatStore';
import EmojiPicker from './EmojiPicker';
import GifPicker from './GifPicker';
import VoiceRecorder from '../media/VoiceRecorder';
import MediaPreview from '../media/MediaPreview';
import api from '../../services/api';

interface MessageInputProps {
  conversationId: string;
  onSend: (msg: MessagePayload) => void;
  replyTo?: Message | null;
  onCancelReply?: () => void;
}

const MAX_CHARS = 4096;
const CHAR_WARN_THRESHOLD = 3000;

const MessageInput: React.FC<MessageInputProps> = ({
  conversationId,
  onSend,
  replyTo,
  onCancelReply,
}) => {
  const [text, setText] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [showGif, setShowGif] = useState(false);
  const [showVoice, setShowVoice] = useState(false);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`;
  }, [text]);

  const handleSendText = () => {
    const trimmed = text.trim();
    if (!trimmed && !attachedFile) return;

    if (attachedFile) {
      handleSendFile();
      return;
    }

    onSend({
      conversationId,
      content: trimmed,
      type: 'text',
      replyToMessageId: replyTo?._id,
    });
    setText('');
    onCancelReply?.();
  };

  const handleSendFile = async () => {
    if (!attachedFile) return;
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', attachedFile);
      const res = await api.post('/api/media/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const { url, type } = res.data;
      onSend({
        conversationId,
        type,
        mediaUrl: url,
        replyToMessageId: replyTo?._id,
      });
      setAttachedFile(null);
      onCancelReply?.();
    } catch {
      // silently fail — user can retry
    } finally {
      setIsUploading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendText();
    }
  };

  const handleEmojiSelect = (emoji: string) => {
    setText((prev) => prev + emoji);
    textareaRef.current?.focus();
  };

  const handleGifSelect = (url: string) => {
    onSend({ conversationId, type: 'gif', mediaUrl: url });
  };

  const handleVoiceSend = async (blob: Blob) => {
    setShowVoice(false);
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', blob, 'voice.webm');
      const res = await api.post('/api/media/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      onSend({ conversationId, type: 'voice', mediaUrl: res.data.url });
    } catch {
      // silently fail
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setAttachedFile(file);
    e.target.value = '';
  };

  const canSend = (text.trim().length > 0 || attachedFile !== null) && !isUploading;

  return (
    <div className="border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 py-3">
      {/* Reply bar */}
      {replyTo && (
        <div className="flex items-center gap-2 mb-2 px-3 py-2 bg-gray-50 dark:bg-gray-700 rounded-lg border-l-4 border-indigo-500">
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">Replying</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
              {replyTo.content || replyTo.type}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            aria-label="Cancel reply"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* Attached file preview */}
      {attachedFile && (
        <div className="mb-2">
          <MediaPreview file={attachedFile} onRemove={() => setAttachedFile(null)} />
        </div>
      )}

      {/* Voice recorder */}
      {showVoice && (
        <div className="mb-2">
          <VoiceRecorder onSend={handleVoiceSend} onCancel={() => setShowVoice(false)} />
        </div>
      )}

      {/* Pickers */}
      <div className="relative">
        {showEmoji && (
          <EmojiPicker onSelect={handleEmojiSelect} onClose={() => setShowEmoji(false)} />
        )}
        {showGif && (
          <GifPicker onSelect={handleGifSelect} onClose={() => setShowGif(false)} />
        )}
      </div>

      {/* Input row */}
      {!showVoice && (
        <div className="flex items-end gap-2">
          {/* Emoji button */}
          <button
            type="button"
            onClick={() => {
              setShowEmoji((v) => !v);
              setShowGif(false);
            }}
            className="flex-shrink-0 h-9 w-9 flex items-center justify-center rounded-full text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            aria-label="Emoji picker"
            aria-pressed={showEmoji}
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </button>

          {/* GIF button */}
          <button
            type="button"
            onClick={() => {
              setShowGif((v) => !v);
              setShowEmoji(false);
            }}
            className="flex-shrink-0 h-9 w-9 flex items-center justify-center rounded-full text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors text-xs font-bold"
            aria-label="GIF picker"
            aria-pressed={showGif}
          >
            GIF
          </button>

          {/* Attach button */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex-shrink-0 h-9 w-9 flex items-center justify-center rounded-full text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            aria-label="Attach file"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
              />
            </svg>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*,.pdf,.doc,.docx,.txt"
            className="hidden"
            onChange={handleFileChange}
            aria-hidden="true"
          />

          {/* Textarea */}
          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => {
                if (e.target.value.length <= MAX_CHARS) setText(e.target.value);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Type a message…"
              rows={1}
              className="w-full px-4 py-2 rounded-2xl border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
              aria-label="Message input"
              aria-multiline="true"
            />
            {text.length > CHAR_WARN_THRESHOLD && (
              <span
                className={`absolute bottom-2 right-3 text-xs ${
                  text.length >= MAX_CHARS ? 'text-red-500' : 'text-gray-400'
                }`}
                aria-live="polite"
              >
                {MAX_CHARS - text.length}
              </span>
            )}
          </div>

          {/* Voice / Send button */}
          {canSend ? (
            <button
              type="button"
              onClick={handleSendText}
              disabled={isUploading}
              className="flex-shrink-0 h-9 w-9 flex items-center justify-center rounded-full bg-indigo-600 hover:bg-indigo-700 text-white transition-colors disabled:opacity-50"
              aria-label="Send message"
            >
              {isUploading ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
              ) : (
                <svg className="h-5 w-5 rotate-90" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
                </svg>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowVoice(true)}
              className="flex-shrink-0 h-9 w-9 flex items-center justify-center rounded-full text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              aria-label="Record voice message"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
                />
              </svg>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default MessageInput;
