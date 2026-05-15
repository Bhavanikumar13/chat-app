import React, { useState, useEffect, useRef, useCallback } from 'react';

interface GifResult {
  id: string;
  title: string;
  images: {
    fixed_height_small: { url: string; webp: string };
    original: { url: string };
  };
}

interface GifPickerProps {
  onSelect: (url: string) => void;
  onClose: () => void;
}

const GIPHY_API_KEY = import.meta.env.VITE_GIPHY_API_KEY || '';

const GifPicker: React.FC<GifPickerProps> = ({ onSelect, onClose }) => {
  const [query, setQuery] = useState('');
  const [gifs, setGifs] = useState<GifResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchGifs = useCallback(async (q: string) => {
    if (!q.trim()) {
      setGifs([]);
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      const res = await fetch(
        `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(q)}&limit=20`,
      );
      if (!res.ok) throw new Error('Failed to fetch GIFs');
      const data = await res.json();
      setGifs(data.data || []);
    } catch {
      setError('Could not load GIFs');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchGifs(query), 500);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, fetchGifs]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  return (
    <div
      ref={containerRef}
      className="absolute bottom-full mb-2 left-0 z-50 w-80 bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden"
      role="dialog"
      aria-label="GIF picker"
    >
      <div className="p-2 border-b border-gray-200 dark:border-gray-700">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search GIFs…"
          className="w-full px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          aria-label="Search GIFs"
          autoFocus
        />
      </div>

      <div className="h-64 overflow-y-auto p-2">
        {isLoading && (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600" />
          </div>
        )}
        {error && (
          <p className="text-center text-sm text-red-500 mt-4">{error}</p>
        )}
        {!isLoading && !error && gifs.length === 0 && query && (
          <p className="text-center text-sm text-gray-400 mt-4">No GIFs found</p>
        )}
        {!isLoading && !error && gifs.length === 0 && !query && (
          <p className="text-center text-sm text-gray-400 mt-4">Search for a GIF</p>
        )}
        <div className="grid grid-cols-2 gap-1">
          {gifs.map((gif) => (
            <button
              key={gif.id}
              type="button"
              onClick={() => {
                onSelect(gif.images.original.url);
                onClose();
              }}
              className="rounded overflow-hidden hover:opacity-80 transition-opacity focus:outline-none focus:ring-2 focus:ring-indigo-500"
              aria-label={gif.title || 'GIF'}
            >
              <img
                src={gif.images.fixed_height_small.webp || gif.images.fixed_height_small.url}
                alt={gif.title}
                className="w-full h-24 object-cover"
                loading="lazy"
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default GifPicker;
