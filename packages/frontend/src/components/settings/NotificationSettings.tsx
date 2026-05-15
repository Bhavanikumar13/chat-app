import React from 'react';
import { NotificationSettings as NotificationSettingsType } from '../../types';

interface NotificationSettingsProps {
  settings: NotificationSettingsType;
  onChange: (s: NotificationSettingsType) => void;
}

const NotificationSettings: React.FC<NotificationSettingsProps> = ({ settings, onChange }) => {
  const handleUnmute = (conversationId: string) => {
    onChange({
      ...settings,
      mutedConversations: settings.mutedConversations.filter((id) => id !== conversationId),
    });
  };

  return (
    <div className="space-y-4">
      <h3 className="text-base font-semibold text-gray-900 dark:text-white">Notifications</h3>

      {/* Sound toggle */}
      <div className="flex items-center justify-between py-2">
        <div>
          <p className="text-sm font-medium text-gray-900 dark:text-white">Sound</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Play a sound for new messages
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={settings.soundEnabled}
          onClick={() => onChange({ ...settings, soundEnabled: !settings.soundEnabled })}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 ${
            settings.soundEnabled ? 'bg-indigo-600' : 'bg-gray-200 dark:bg-gray-700'
          }`}
          aria-label="Toggle notification sound"
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
              settings.soundEnabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Muted conversations */}
      <div>
        <p className="text-sm font-medium text-gray-900 dark:text-white mb-2">
          Muted Conversations
        </p>
        {settings.mutedConversations.length === 0 ? (
          <p className="text-sm text-gray-400 dark:text-gray-500">No muted conversations</p>
        ) : (
          <div className="space-y-2">
            {settings.mutedConversations.map((id) => (
              <div
                key={id}
                className="flex items-center justify-between px-3 py-2 bg-gray-50 dark:bg-gray-700 rounded-lg"
              >
                <span className="text-sm text-gray-700 dark:text-gray-300 truncate">{id}</span>
                <button
                  type="button"
                  onClick={() => handleUnmute(id)}
                  className="ml-2 text-xs text-indigo-600 dark:text-indigo-400 hover:underline flex-shrink-0"
                  aria-label={`Unmute conversation ${id}`}
                >
                  Unmute
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default NotificationSettings;
