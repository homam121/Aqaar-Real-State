import { create } from 'zustand'

interface UserStore {
  isAdmin: boolean
  setIsAdmin: (value: boolean) => void
  avatarUrl: string | null
  setAvatarUrl: (value: string | null) => void
}

export const useUserStore = create<UserStore>(set => ({
  isAdmin: false,
  setIsAdmin: value => set({ isAdmin: value }),
  avatarUrl: null,
  setAvatarUrl: value => set({ avatarUrl: value }),
}))
