import React, { useState, useEffect } from 'react';
import api from '../../services/api';

interface AdminUser {
  _id: string;
  username: string;
  email?: string;
  isSuspended: boolean;
  isActive: boolean;
  createdAt: string;
}

const UserManagement: React.FC = () => {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const searchUsers = async (q: string) => {
    setIsLoading(true);
    setError('');
    try {
      const res = await api.get(`/api/admin/users/search?q=${encodeURIComponent(q)}`);
      setUsers(res.data.users || res.data);
    } catch {
      setError('Failed to search users');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => searchUsers(query), 400);
    return () => clearTimeout(timer);
  }, [query]);

  // Load initial list
  useEffect(() => {
    searchUsers('');
  }, []);

  const handleSuspend = async (userId: string) => {
    setActionLoading(userId);
    try {
      await api.post(`/api/admin/users/${userId}/suspend`);
      setUsers((prev) =>
        prev.map((u) => (u._id === userId ? { ...u, isSuspended: true } : u)),
      );
    } catch {
      setError('Failed to suspend user');
    } finally {
      setActionLoading(null);
    }
  };

  const handleUnsuspend = async (userId: string) => {
    setActionLoading(userId);
    try {
      await api.delete(`/api/admin/users/${userId}/suspend`);
      setUsers((prev) =>
        prev.map((u) => (u._id === userId ? { ...u, isSuspended: false } : u)),
      );
    } catch {
      setError('Failed to unsuspend user');
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="relative">
        <svg
          className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search users by username or email…"
          className="w-full pl-9 pr-4 py-2 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          aria-label="Search users"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-400 text-sm"
        >
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600" />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700">
          <table className="w-full text-sm" aria-label="Users table">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-gray-700 dark:text-gray-300">
                  Username
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-700 dark:text-gray-300">
                  Email
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-700 dark:text-gray-300">
                  Status
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-700 dark:text-gray-300">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {users.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-8 text-center text-gray-400 dark:text-gray-500"
                  >
                    No users found
                  </td>
                </tr>
              )}
              {users.map((user) => (
                <tr
                  key={user._id}
                  className="bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700/50"
                >
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                    {user.username}
                  </td>
                  <td className="px-4 py-3 text-gray-500 dark:text-gray-400">
                    {user.email || '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                        user.isSuspended
                          ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'
                          : 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'
                      }`}
                    >
                      {user.isSuspended ? 'Suspended' : 'Active'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {user.isSuspended ? (
                      <button
                        type="button"
                        onClick={() => handleUnsuspend(user._id)}
                        disabled={actionLoading === user._id}
                        className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50"
                        aria-label={`Unsuspend ${user.username}`}
                      >
                        {actionLoading === user._id ? 'Loading…' : 'Unsuspend'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSuspend(user._id)}
                        disabled={actionLoading === user._id}
                        className="text-xs text-red-600 dark:text-red-400 hover:underline disabled:opacity-50"
                        aria-label={`Suspend ${user.username}`}
                      >
                        {actionLoading === user._id ? 'Loading…' : 'Suspend'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default UserManagement;
