import { PropertyProps } from '@/src/types/types'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

interface HomeState {
  featuredData: PropertyProps[]
  recommendedData: PropertyProps[]
  hasFetchedOnce: boolean
  setFeaturedData: (data: PropertyProps[]) => void
  setRecommendedData: (data: PropertyProps[]) => void
  setHasFetchedOnce: (value: boolean) => void
}

export const useHomeStore = create<HomeState>()(
  persist(
    set => ({
      featuredData: [],
      recommendedData: [],
      hasFetchedOnce: false,
      setFeaturedData: data => set({ featuredData: data }),
      setRecommendedData: data => set({ recommendedData: data }),
      setHasFetchedOnce: value => set({ hasFetchedOnce: value }),
    }),
    {
      name: 'home-storage',
      storage: createJSONStorage(() => AsyncStorage),
      // Only persist the actual data, not the setters.
      partialize: state => ({
        featuredData: state.featuredData,
        recommendedData: state.recommendedData,
        hasFetchedOnce: state.hasFetchedOnce,
      }),
    },
  ),
)

export default useHomeStore