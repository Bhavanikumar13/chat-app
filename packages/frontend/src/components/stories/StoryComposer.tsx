import React, { useState, useRef } from 'react';
import api from '../../services/api';

interface StoryComposerProps {
  isOpen: boolean;
  onClose: () => void;
}

type Tab = 'media' | 'text';

const BG_COLORS = [
  { label: 'Indigo', value: 'bg-indigo-600' },
  { label: 'Pink', value: 'bg-pink-500' },
  { label: 'Green', value: 'bg-green-500' },
  { label: 'Orange', value: 'bg-orange-500' },
  { label: 'Purple', value: 'bg-purple-600' },
  { label: 'Teal', value: 'bg-teal-500' },
];

const StoryComposer: React.FC<StoryComposerProps> = ({ isOpen, onClose }) => {
  const [tab, setTab] = useState<Tab>('media');
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [textContent, setTextContent] = useState('');
  const [bgColor, setBgColor] = useState(BG_COLORS[0].value);
  const [isPosting, setIsPosting] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handlePost = async () => {
    setError('');
    setIsPosting(true);

    try {
      if (tab === 'media' && file) {
        const formData = new FormData();
        formData.append('file', file);
        if (caption) formData.append('caption', caption);
        await api.post('/api/stories', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else if (tab === 'text' && textContent.trim()) {
        await api.post('/api/stories', {
          type: 'text',
          content: textContent,
          backgroundColor: bgColor,
        });
      } else {
        setError('Please add content before posting');
        setIsPosting(false);
        return;
      }
      onClose();
    } catch {
      setError('Failed to post story. Please try again.');
    } finally {
      setIsPosting(false);
    }
  };

  const filePreviewUrl = file ? URL.createObjectURL(file) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create story"
    >
      <div className="w-full max-w-md bg-white dark:bg-gray-800 rounded-2xl shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">New Story</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            aria-label="Close"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200 dark:border-gray-700">
          {(['media', 'text'] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`flex-1 py-2.5 text-sm font-medium capitalize transition-colors ${
                tab === t
                  ? 'text-indigo-600 dark:text-indigo-400 border-b-2 border-indigo-600'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
              }`}
            >
              {t === 'media' ? 'Image / Video' : 'Text'}
            </button>
          ))}
        </div>

        <div className="p-4">
          {error && (
            <div
              role="alert"
              className="mb-3 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-400 text-sm"
            >
              {error}
            </div>
          )}

          {tab === 'media' && (
            <div className="space-y-3">
              {/* File picker */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-40 flex flex-col items-center justify-center border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl hover:border-indigo-400 transition-colors"
                aria-label="Select image or video"
              >
                {filePreviewUrl && file?.type.startsWith('image/') ? (
                  <img
                    src={filePreviewUrl}
                    alt="Preview"
                    className="h-full w-full object-cover rounded-xl"
                  />
                ) : filePreviewUrl && file?.type.startsWith('video/') ? (
                  <video src={filePreviewUrl} className="h-full w-full object-cover rounded-xl" />
                ) : (
                  <>
                    <svg
                      className="h-10 w-10 text-gray-400 mb-2"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                      />
                    </svg>
                    <p className="text-sm text-gray-400">Click to select image or video</p>
                  </>
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                aria-hidden="true"
              />

              <div>
                <label
                  htmlFor="caption"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                >
                  Caption (optional)
                </label>
                <input
                  id="caption"
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Add a caption…"
                  maxLength={200}
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          )}

          {tab === 'text' && (
            <div className="space-y-3">
              {/* Preview */}
              <div
                className={`h-40 rounded-xl flex items-center justify-center ${bgColor} p-4`}
                aria-live="polite"
              >
                <p className="text-white text-lg font-medium text-center break-words">
                  {textContent || 'Your text here…'}
                </p>
              </div>

              <div>
                <label
                  htmlFor="storyText"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                >
                  Text
                </label>
                <textarea
                  id="storyText"
                  value={textContent}
                  onChange={(e) => setTextContent(e.target.value)}
                  placeholder="What's on your mind?"
                  maxLength={200}
                  rows={3}
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>

              {/* Background color picker */}
              <div>
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Background
                </p>
                <div className="flex gap-2">
                  {BG_COLORS.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setBgColor(c.value)}
                      className={`h-8 w-8 rounded-full ${c.value} transition-transform ${
                        bgColor === c.value ? 'scale-125 ring-2 ring-offset-2 ring-gray-400' : ''
                      }`}
                      aria-label={`${c.label} background`}
                      aria-pressed={bgColor === c.value}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handlePost}
            disabled={isPosting}
            className="mt-4 w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500"
            aria-busy={isPosting}
          >
            {isPosting ? 'Posting…' : 'Post Story'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default StoryComposer;
