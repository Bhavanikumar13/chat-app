import { create } from 'zustand';

interface PresenceState {
  onlineUsers: Set<string>;
  lastSeen: Map<string, Date>;
  setOnline: (userId: string) => void;
  setOffline: (userId: string, lastSeenDate?: Date) => void;
  isOnline: (userId: string) => boolean;
  getLastSeen: (userId: string) => Date | undefined;
}

export const usePresenceStore = create<PresenceState>((set, get) => ({
  onlineUsers: new Set<string>(),
  lastSeen: new Map<string, Date>(),

  setOnline: (userId) =>
    set((state) => {
      const newOnlineUsers = new Set(state.onlineUsers);
      newOnlineUsers.add(userId);
      return { onlineUsers: newOnlineUsers };
    }),

  setOffline: (userId, lastSeenDate) =>
    set((state) => {
      const newOnlineUsers = new Set(state.onlineUsers);
      newOnlineUsers.delete(userId);
      const newLastSeen = new Map(state.lastSeen);
      if (lastSeenDate) {
        newLastSeen.set(userId, lastSeenDate);
      } else {
        newLastSeen.set(userId, new Date());
      }
      return { onlineUsers: newOnlineUsers, lastSeen: newLastSeen };
    }),

  isOnline: (userId) => get().onlineUsers.has(userId),

  getLastSeen: (userId) => get().lastSeen.get(userId),
}));
