import React from 'react';
import { PrivacySettings as PrivacySettingsType } from '../../types';

interface PrivacySettingsProps {
  settings: PrivacySettingsType;
  onChange: (s: PrivacySettingsType) => void;
}

const PrivacySettings: React.FC<PrivacySettingsProps> = ({ settings, onChange }) => {
  return (
    <div className="space-y-5">
      <h3 className="text-base font-semibold text-gray-900 dark:text-white">Privacy</h3>

      {/* Last seen */}
      <fieldset>
        <legend className="text-sm font-medium text-gray-900 dark:text-white mb-2">
          Last Seen
        </legend>
        <div className="space-y-2">
          {(['everyone', 'nobody'] as const).map((option) => (
            <label
              key={option}
              className="flex items-center gap-3 cursor-pointer"
            >
              <input
                type="radio"
                name="lastSeen"
                value={option}
                checked={settings.showLastSeen === (option === 'everyone')}
                onChange={() =>
                  onChange({ ...settings, showLastSeen: option === 'everyone' })
                }
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 dark:border-gray-600"
              />
              <span className="text-sm text-gray-700 dark:text-gray-300 capitalize">
                {option}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* Profile picture */}
      <fieldset>
        <legend className="text-sm font-medium text-gray-900 dark:text-white mb-2">
          Profile Picture
        </legend>
        <div className="space-y-2">
          {(['everyone', 'contacts', 'nobody'] as const).map((option) => (
            <label
              key={option}
              className="flex items-center gap-3 cursor-pointer"
            >
              <input
                type="radio"
                name="profilePicture"
                value={option}
                checked={settings.showProfilePicture === option}
                onChange={() =>
                  onChange({ ...settings, showProfilePicture: option })
                }
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 dark:border-gray-600"
              />
              <span className="text-sm text-gray-700 dark:text-gray-300 capitalize">
                {option}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* Group invites */}
      <fieldset>
        <legend className="text-sm font-medium text-gray-900 dark:text-white mb-2">
          Allow Group Invites From
        </legend>
        <div className="space-y-2">
          {(['everyone', 'contacts'] as const).map((option) => (
            <label
              key={option}
              className="flex items-center gap-3 cursor-pointer"
            >
              <input
                type="radio"
                name="groupInvites"
                value={option}
                checked={settings.allowGroupInvites === option}
                onChange={() =>
                  onChange({ ...settings, allowGroupInvites: option })
                }
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 dark:border-gray-600"
              />
              <span className="text-sm text-gray-700 dark:text-gray-300 capitalize">
                {option}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
};

export default PrivacySettings;
