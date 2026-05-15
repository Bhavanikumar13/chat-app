import React from 'react';

interface MediaPreviewProps {
  file: File;
  onRemove: () => void;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const MediaPreview: React.FC<MediaPreviewProps> = ({ file, onRemove }) => {
  const isImage = file.type.startsWith('image/');
  const isVideo = file.type.startsWith('video/');
  const objectUrl = React.useMemo(() => URL.createObjectURL(file), [file]);

  React.useEffect(() => {
    return () => URL.revokeObjectURL(objectUrl);
  }, [objectUrl]);

  return (
    <div className="relative inline-flex items-center gap-2 p-2 bg-gray-100 dark:bg-gray-700 rounded-lg max-w-xs">
      {isImage && (
        <img
          src={objectUrl}
          alt={file.name}
          className="h-16 w-16 object-cover rounded"
        />
      )}
      {isVideo && (
        <video
          src={objectUrl}
          className="h-16 w-16 object-cover rounded"
          controls
          aria-label={file.name}
        />
      )}
      {!isImage && !isVideo && (
        <div className="flex items-center gap-2">
          <div className="h-10 w-10 flex items-center justify-center bg-indigo-100 dark:bg-indigo-900/30 rounded">
            <svg
              className="h-6 w-6 text-indigo-600 dark:text-indigo-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-gray-900 dark:text-white truncate max-w-[140px]">
              {file.name}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">{formatSize(file.size)}</p>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={onRemove}
        className="absolute -top-1.5 -right-1.5 h-5 w-5 flex items-center justify-center rounded-full bg-gray-800 dark:bg-gray-200 text-white dark:text-gray-800 hover:bg-red-600 dark:hover:bg-red-500 dark:hover:text-white transition-colors"
        aria-label={`Remove ${file.name}`}
      >
        <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
};

export default MediaPreview;
