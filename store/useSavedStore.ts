import { PropertyProps } from '@/src/types/types'
import { create } from 'zustand'

export interface SavedPropertiesProps {
  id: string
  property_id: string
  properties: PropertyProps[] | PropertyProps
}

interface SavedState {
  savedProperties: SavedPropertiesProps[]
  hasFetchedOnce: boolean
  setSavedProperties: (data: SavedPropertiesProps[]) => void
  removeSavedById: (id: string) => void
  setHasFetchedOnce: (value: boolean) => void
  reset: () => void
}

export const useSavedStore = create<SavedState>(set => ({
  savedProperties: [],
  hasFetchedOnce: false,
  setSavedProperties: data => set({ savedProperties: data }),
  removeSavedById: id =>
    set(state => ({
      savedProperties: state.savedProperties.filter(
        item => item.id !== id,
      ),
    })),
  setHasFetchedOnce: value => set({ hasFetchedOnce: value }),
  reset: () => set({ savedProperties: [], hasFetchedOnce: false }),
}))

export default useSavedStore