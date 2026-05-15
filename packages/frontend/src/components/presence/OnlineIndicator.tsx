import React from 'react';
import { usePresenceStore } from '../../store/presenceStore';

interface OnlineIndicatorProps {
  userId: string;
  className?: string;
}

const OnlineIndicator: React.FC<OnlineIndicatorProps> = ({ userId, className = '' }) => {
  const isOnline = usePresenceStore((state) => state.isOnline(userId));

  return (
    <span
      aria-label={isOnline ? 'Online' : 'Offline'}
      className={`inline-block h-3 w-3 rounded-full border-2 border-white dark:border-gray-800 ${
        isOnline ? 'bg-green-500' : 'bg-gray-400'
      } ${className}`}
    />
  );
};

export default OnlineIndicator;
