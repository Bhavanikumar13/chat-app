import React from 'react';

interface TypingIndicatorProps {
  names: string[];
}

const TypingIndicator: React.FC<TypingIndicatorProps> = ({ names }) => {
  if (names.length === 0) return null;

  const label =
    names.length === 1
      ? `${names[0]} is typing…`
      : `${names.length} people are typing…`;

  return (
    <div
      className="flex items-center gap-2 px-4 py-1 text-sm text-gray-500 dark:text-gray-400"
      aria-live="polite"
      aria-label={label}
    >
      <span>{label}</span>
      <span className="flex gap-0.5" aria-hidden="true">
        <span
          className="h-1.5 w-1.5 rounded-full bg-gray-400 dark:bg-gray-500 animate-bounce"
          style={{ animationDelay: '0ms' }}
        />
        <span
          className="h-1.5 w-1.5 rounded-full bg-gray-400 dark:bg-gray-500 animate-bounce"
          style={{ animationDelay: '150ms' }}
        />
        <span
          className="h-1.5 w-1.5 rounded-full bg-gray-400 dark:bg-gray-500 animate-bounce"
          style={{ animationDelay: '300ms' }}
        />
      </span>
    </div>
  );
};

export default TypingIndicator;
