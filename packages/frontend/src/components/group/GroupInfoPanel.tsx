import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Group, GroupMember } from '../../types';

interface GroupInfoPanelProps {
  groupId: string;
  isOpen: boolean;
  onClose: () => void;
}

const GroupInfoPanel: React.FC<GroupInfoPanelProps> = ({ groupId, isOpen, onClose }) => {
  const currentUser = useAuthStore((state) => state.user);
  const [group, setGroup] = useState<Group | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const isAdmin = group?.members.some(
    (m) => m.userId === currentUser?._id && m.role === 'admin',
  );

  useEffect(() => {
    if (!isOpen) return;
    const load = async () => {
      setIsLoading(true);
      try {
        const res = await api.get(`/api/groups/${groupId}`);
        const g = res.data.group || res.data;
        setGroup(g);
        setEditName(g.name);
        setEditDesc(g.description || '');
      } catch {
        setError('Failed to load group info');
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [groupId, isOpen]);

  const handleSaveEdit = async () => {
    setIsSaving(true);
    try {
      const res = await api.patch(`/api/groups/${groupId}`, {
        name: editName,
        description: editDesc,
      });
      setGroup(res.data.group || res.data);
      setIsEditing(false);
    } catch {
      setError('Failed to update group');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveMember = async (userId: string) => {
    try {
      await api.delete(`/api/groups/${groupId}/members/${userId}`);
      setGroup((g) =>
        g ? { ...g, members: g.members.filter((m) => m.userId !== userId) } : g,
      );
    } catch {
      setError('Failed to remove member');
    }
  };

  const handleLeave = async () => {
    try {
      await api.post(`/api/groups/${groupId}/leave`);
      onClose();
    } catch {
      setError('Failed to leave group');
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Group info"
    >
      <div className="w-full max-w-md bg-white dark:bg-gray-800 rounded-2xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Group Info</h2>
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

        <div className="flex-1 overflow-y-auto p-4">
          {isLoading && (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-3 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-400 text-sm"
            >
              {error}
            </div>
          )}

          {group && !isLoading && (
            <div className="space-y-4">
              {/* Group avatar + info */}
              <div className="flex flex-col items-center gap-3 py-2">
                {group.pictureUrl ? (
                  <img
                    src={group.pictureUrl}
                    alt={group.name}
                    className="h-20 w-20 rounded-full object-cover"
                  />
                ) : (
                  <div className="h-20 w-20 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 text-3xl font-semibold">
                    {group.name.charAt(0).toUpperCase()}
                  </div>
                )}

                {isEditing ? (
                  <div className="w-full space-y-2">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      aria-label="Group name"
                    />
                    <textarea
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      placeholder="Description (optional)"
                      rows={2}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                      aria-label="Group description"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleSaveEdit}
                        disabled={isSaving}
                        className="flex-1 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm rounded-lg disabled:opacity-50"
                      >
                        {isSaving ? 'Saving…' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditing(false)}
                        className="flex-1 py-1.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 text-sm rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <h3 className="text-xl font-semibold text-gray-900 dark:text-white">
                      {group.name}
                    </h3>
                    {group.description && (
                      <p className="text-sm text-gray-500 dark:text-gray-400 text-center">
                        {group.description}
                      </p>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setIsEditing(true)}
                        className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        Edit Group
                      </button>
                    )}
                  </>
                )}
              </div>

              {/* Members */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                    Members ({group.members.length})
                  </h4>
                </div>
                <div className="space-y-1">
                  {group.members.map((member: GroupMember) => (
                    <div
                      key={member.userId}
                      className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
                    >
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 text-sm font-semibold">
                          {member.userId.charAt(0).toUpperCase()}
                        </div>
                        <span className="text-sm text-gray-900 dark:text-white">
                          {member.userId}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {member.role === 'admin' && (
                          <span className="text-xs px-2 py-0.5 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-full">
                            Admin
                          </span>
                        )}
                        {isAdmin && member.userId !== currentUser?._id && (
                          <button
                            type="button"
                            onClick={() => handleRemoveMember(member.userId)}
                            className="text-xs text-red-500 hover:text-red-700 dark:hover:text-red-400"
                            aria-label={`Remove member ${member.userId}`}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Leave group */}
              <button
                type="button"
                onClick={handleLeave}
                className="w-full py-2 text-sm text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 rounded-xl hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
              >
                Leave Group
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default GroupInfoPanel;
