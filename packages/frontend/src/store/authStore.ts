import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface User {
  _id: string;
  username: string;
  email?: string;
  phoneNumber?: string;
  displayName: string;
  bio?: string;
  statusText?: string;
  profilePictureUrl?: string;
  publicKey?: string;
  isVerified: boolean;
  isActive: boolean;
  isSuspended: boolean;
  role?: 'admin' | 'user';
  privacySettings?: {
    showLastSeen: boolean;
    showProfilePicture: 'everyone' | 'contacts' | 'nobody';
    showStatus: boolean;
    allowGroupInvites: 'everyone' | 'contacts';
  };
  notificationSettings?: {
    soundEnabled: boolean;
    mutedConversations: string[];
  };
  pinnedConversations?: string[];
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  login: (user: User, accessToken: string) => void;
  logout: () => void;
  setUser: (user: User) => void;
  setAccessToken: (token: string) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,

      login: (user, accessToken) =>
        set({ user, accessToken, isAuthenticated: true }),

      logout: () =>
        set({ user: null, accessToken: null, isAuthenticated: false }),

      setUser: (user) => set({ user }),

      setAccessToken: (accessToken) => set({ accessToken }),
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        isAuthenticated: state.isAuthenticated,
      }),
    },
  ),
);
