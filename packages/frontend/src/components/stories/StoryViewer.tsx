import React, { useState, useEffect, useRef, useCallback } from 'react';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

interface Story {
  _id: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  caption?: string;
  viewerCount?: number;
  createdAt: string;
}

interface StoryViewerProps {
  userId: string;
  onClose: () => void;
}

const STORY_DURATION_MS = 5000;

const StoryViewer: React.FC<StoryViewerProps> = ({ userId, onClose }) => {
  const currentUser = useAuthStore((state) => state.user);
  const [stories, setStories] = useState<Story[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isOwn = userId === currentUser?._id;

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get(`/api/stories/${userId}`);
        setStories(res.data.stories || res.data);
      } catch {
        // ignore
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [userId]);

  const goNext = useCallback(() => {
    setCurrentIndex((i) => {
      if (i + 1 >= stories.length) {
        onClose();
        return i;
      }
      return i + 1;
    });
    setProgress(0);
  }, [stories.length, onClose]);

  useEffect(() => {
    if (stories.length === 0) return;
    setProgress(0);

    const step = 100 / (STORY_DURATION_MS / 100);
    timerRef.current = setInterval(() => {
      setProgress((p) => {
        if (p + step >= 100) {
          goNext();
          return 0;
        }
        return p + step;
      });
    }, 100);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [currentIndex, stories.length, goNext]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') {
        setCurrentIndex((i) => Math.max(0, i - 1));
        setProgress(0);
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose, goNext]);

  const story = stories[currentIndex];

  return (
    <div
      className="fixed inset-0 z-50 bg-black flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Story viewer"
    >
      {/* Progress bars */}
      <div className="absolute top-4 left-4 right-4 flex gap-1 z-10">
        {stories.map((s, i) => (
          <div key={s._id} className="flex-1 h-0.5 bg-white/30 rounded-full overflow-hidden">
            <div
              className="h-full bg-white rounded-full transition-none"
              style={{
                width:
                  i < currentIndex ? '100%' : i === currentIndex ? `${progress}%` : '0%',
              }}
            />
          </div>
        ))}
      </div>

      {/* Close button */}
      <button
        type="button"
        onClick={onClose}
        className="absolute top-8 right-4 z-10 h-8 w-8 flex items-center justify-center rounded-full bg-black/40 text-white hover:bg-black/60 transition-colors"
        aria-label="Close story viewer"
      >
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>

      {isLoading && (
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-white" />
      )}

      {!isLoading && stories.length === 0 && (
        <p className="text-white text-sm">No stories available</p>
      )}

      {!isLoading && story && (
        <>
          {/* Story media */}
          {story.mediaType === 'video' ? (
            <video
              src={story.mediaUrl}
              autoPlay
              muted
              className="max-h-full max-w-full object-contain"
              aria-label="Story video"
            />
          ) : (
            <img
              src={story.mediaUrl}
              alt="Story"
              className="max-h-full max-w-full object-contain"
            />
          )}

          {/* Caption */}
          {story.caption && (
            <div className="absolute bottom-16 left-4 right-4 text-center">
              <p className="text-white text-sm bg-black/40 px-4 py-2 rounded-xl">
                {story.caption}
              </p>
            </div>
          )}

          {/* Viewer count (own stories) */}
          {isOwn && story.viewerCount !== undefined && (
            <div className="absolute bottom-4 left-4 flex items-center gap-1 text-white text-sm">
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              {story.viewerCount}
            </div>
          )}

          {/* Navigation areas */}
          <button
            type="button"
            onClick={() => {
              setCurrentIndex((i) => Math.max(0, i - 1));
              setProgress(0);
            }}
            className="absolute left-0 top-0 bottom-0 w-1/3"
            aria-label="Previous story"
          />
          <button
            type="button"
            onClick={goNext}
            className="absolute right-0 top-0 bottom-0 w-1/3"
            aria-label="Next story"
          />
        </>
      )}
    </div>
  );
};

export default StoryViewer;
