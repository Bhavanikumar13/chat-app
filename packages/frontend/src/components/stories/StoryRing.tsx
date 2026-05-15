import React, { useState } from 'react';
import StoryViewer from './StoryViewer';

interface StoryRingProps {
  userId: string;
  hasStory: boolean;
  children: React.ReactNode;
}

const StoryRing: React.FC<StoryRingProps> = ({ userId, hasStory, children }) => {
  const [showViewer, setShowViewer] = useState(false);

  const handleClick = () => {
    if (hasStory) setShowViewer(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`relative inline-block rounded-full focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 ${
          hasStory ? 'cursor-pointer' : 'cursor-default'
        }`}
        aria-label={hasStory ? 'View story' : undefined}
        disabled={!hasStory}
      >
        {hasStory && (
          <span
            className="absolute inset-0 rounded-full p-0.5 bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600"
            aria-hidden="true"
          >
            <span className="block h-full w-full rounded-full bg-white dark:bg-gray-800" />
          </span>
        )}
        <span className="relative block">{children}</span>
      </button>

      {showViewer && (
        <StoryViewer userId={userId} onClose={() => setShowViewer(false)} />
      )}
    </>
  );
};

export default StoryRing;
