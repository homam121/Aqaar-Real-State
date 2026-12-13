import { supabase } from '@/lib/supabase'
import AnimatedActivityIndicator from '@/src/components/AnimatedActivityIndicator'
import AnimatedPropertyCard from '@/src/components/AnimatedPropertyCard'
import FiltersModal from '@/src/components/FiltersModal'
import { PropertyProps } from '@/src/types/types'
import useFilterStore from '@/store/useFilterStore'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ListRenderItemInfo,
  RefreshControl,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'

const SCALE_VALUES: [number, number, number] = [0.95, 1, 0.95]

type ListItem =
  | { __kind: 'searchBar' }
  | { __kind: 'property'; property: PropertyProps }

const SEARCH_BAR_ITEM: ListItem = { __kind: 'searchBar' }

const Search = () => {
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [showModal, setShowModal] = useState(false)
  const { openFilters } = useLocalSearchParams<{ openFilters?: string }>()
  const [result, setResult] = useState<PropertyProps[]>([])
  const { search, type, bedrooms, maxPrice, minPrice, setSearch } =
    useFilterStore()
  const [searchField, setSearchField] = useState('')
  const searchInputRef = useRef<TextInput>(null)
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const hasFetchedOnce = useRef<boolean>(false)
  const lastFetchedAt = useRef<number>(0)

  const activeFilters = [type, bedrooms, maxPrice, minPrice]
    .map(v => v !== null)
    .filter(Boolean).length

  useEffect(() => {
    if (openFilters === 'true') setShowModal(true)
  }, [openFilters])

  const handleTextChange = useCallback(
    (text: string) => {
      setSearchField(text)
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current)
      }
      debounceTimer.current = setTimeout(() => setSearch(text), 300)
    },
    [setSearch],
  )

  useEffect(() => {
    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current)
      }
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      return () => {
        setRefreshing(false)
        setLoading(false)
      }
    }, []),
  )

  const fetchResult = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = opts?.silent ?? false

      if (!hasFetchedOnce.current && !silent) {
        setLoading(true)
      } else {
        setRefreshing(true)
      }

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('timeout')), 10000),
      )

      try {
        let query = supabase.from('properties').select('*')
        if (search) {
          const safe = search.replace(/[,()%*\\]/g, ' ').trim()
          if (safe) {
            query = query.or(
              `title.ilike.%${safe}%,city.ilike.%${safe}%,description.ilike.%${safe}%`,
            )
          }
        }
        if (type) {
          query = query.eq('type', type)
        }
        if (bedrooms) {
          query = query.eq('bedrooms', bedrooms)
        }
        if (minPrice) {
          query = query.gte('price', minPrice)
        }
        if (maxPrice) {
          query = query.lte('price', maxPrice)
        }

        const { data, error } = await Promise.race([
          query.order('created_at', { ascending: false }),
          timeoutPromise,
        ])

        if (error) {
          console.error('Error in FetchResult: ', error.message)
          setFetchError('Something went wrong. Please try again.')
        } else {
          setResult(data ?? [])
          setFetchError(null)
          lastFetchedAt.current = Date.now()
          hasFetchedOnce.current = true
        }
      } catch (err: any) {
        if (err?.message === 'timeout') {
          console.error('fetchResult timed out after 10s')
          setFetchError(
            "Can't reach the server. Check your internet connection.",
          )
        } else {
          console.error('fetchResult function error', err)
          setFetchError('Something went wrong. Please try again.')
        }
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [search, type, bedrooms, minPrice, maxPrice],
  )

  useEffect(() => {
    fetchResult({ silent: hasFetchedOnce.current })
  }, [fetchResult])

  const onRefresh = useCallback(() => {
    fetchResult({ silent: true })
  }, [fetchResult])

  const handleClearAll = () => {
    setSearchField('')
    useFilterStore.setState({
      search: '',
      type: null,
      bedrooms: null,
      minPrice: null,
      maxPrice: null,
    })
  }

  const scrollY = useSharedValue<number>(0)

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: event => {
      scrollY.value = event.contentOffset.y
    },
  })
  const ITEM_HEIGHT = 250

  // Title only — scrolls away with the list.
  const listHeaderCmpt = useMemo(
    () => (
      <View className='px-6 pt-4'>
        <View className='mb-5'>
          <Text className='text-2xl font-rubik-semiBold text-TextColorPrimary'>
            Find Your Next Home
          </Text>
        </View>
      </View>
    ),
    [],
  )

  // Sticky search bar — solid background matching the SafeAreaView.
  const searchBarElement = useMemo(
    () => (
      <View
        className='w-full bg-transparent px-9 pb-5 pt-2'
        style={{ zIndex: 10 }}>
        <TouchableOpacity
          hitSlop={5}
          onPress={() => {
            if (searchInputRef.current) searchInputRef.current.focus()
          }}
          activeOpacity={0.7}
          style={{ boxShadow: '0px 5px 10px rgba(13, 60, 54, 0.2)' }}
          className='flex-row justify-between items-center bg-white pl-5 p-3 rounded-full'>
          <Ionicons name='search' size={25} color='black' />
          <TextInput
            ref={searchInputRef}
            hitSlop={{ left: 10, right: 0, top: 10, bottom: 10 }}
            selectionColor={'#FF714C'}
            className='font-rubik-regular flex-1 text-TextColorPrimary text-base px-5'
            placeholder='Search properties, locations etc..'
            placeholderTextColor={'#A0A1A0'}
            value={searchField}
            onChangeText={handleTextChange}
          />
          {searchField.trim() && (
            <TouchableOpacity
              hitSlop={{ left: 10, right: 0, top: 10, bottom: 10 }}
              className='mr-1'
              onPress={() => {
                setSearchField('')
                setSearch('')
              }}>
              <Ionicons
                name='close-circle-outline'
                size={25}
                color={'black'}
              />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            activeOpacity={0.5}
            hitSlop={{ left: 0, right: 10, top: 10, bottom: 10 }}
            onPress={() => {
              setShowModal(!showModal)
            }}
            className=' p-1 rounded-xl'>
            <View className='relative'>
              <Ionicons name='options-outline' size={24} color='black' />
              {activeFilters > 0 && (
                <View className='absolute -top-4 -right-3 bg-SecondaryOrg rounded-t-full rounded-br-full w-5'>
                  <Text className='font-rubik-semiBold color-white text-center text-sm'>
                    {activeFilters}
                  </Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </View>
    ),
    [activeFilters, searchField, showModal, handleTextChange],
  )

  const listData = useMemo<ListItem[]>(
    () => [
      SEARCH_BAR_ITEM,
      ...result.map(property => ({ __kind: 'property' as const, property })),
    ],
    [result],
  )

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<ListItem>) => {
      if (item.__kind === 'searchBar') {
        return searchBarElement
      }
      const realIndex = index - 1
      return (
        <AnimatedPropertyCard
          item={item.property}
          index={realIndex}
          scrollY={scrollY}
          itemHeight={ITEM_HEIGHT}
          scaleValues={SCALE_VALUES}
          showDescription={true}
          showArea={true}
        />
      )
    },
    [ITEM_HEIGHT, scrollY, searchBarElement],
  )

  const showFullScreenLoader =
    loading && !hasFetchedOnce.current && result.length === 0

  const listEmptyComponent = useMemo(
    () =>
      fetchError ? (
        <View className='items-center px-8 pt-10 pb-20'>
          <View className='mb-6 h-24 w-24 items-center justify-center rounded-full bg-red-500/10'>
            <Ionicons name='cloud-offline-outline' size={44} color='#EF4444' />
          </View>
          <Text className='text-center font-rubik-semiBold text-2xl text-TextColorPrimary'>
            Connection problem
          </Text>
          <Text className='mt-2 text-center font-rubik-regular text-base leading-6 text-SecondaryGry'>
            {fetchError}
          </Text>
          <TouchableOpacity
            onPress={() => fetchResult({ silent: true })}
            activeOpacity={0.85}
            className='mt-8 w-full items-center rounded-2xl bg-SecondaryOrg py-3.5'>
            <Text className='font-rubik-semiBold text-lg text-white'>
              Try again
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View className='items-center px-8 pt-10 pb-20'>
          <View className='mb-6 h-24 w-24 items-center justify-center rounded-full bg-SecondaryOrg/10'>
            <Ionicons name='search-outline' size={44} color='#FF714C' />
          </View>
          <Text className='text-center font-rubik-semiBold text-2xl text-TextColorPrimary'>
            No properties found
          </Text>
          <Text className='mt-2 text-center font-rubik-regular text-base leading-6 text-SecondaryGry'>
            We couldn't find any listing that matches your search
            {activeFilters > 0
              ? ` and ${activeFilters} active ${
                  activeFilters === 1 ? 'filter' : 'filters'
                }`
              : ''}
            . Try adjusting your keywords or clearing filters.
          </Text>
          {(searchField.trim().length > 0 || activeFilters > 0) && (
            <TouchableOpacity
              onPress={handleClearAll}
              activeOpacity={0.85}
              className='mt-8 w-full items-center rounded-2xl bg-primaryGrn py-3.5'>
              <Text className='font-rubik-semiBold text-lg text-white'>
                Clear search & filters
              </Text>
            </TouchableOpacity>
          )}
        </View>
      ),
    [fetchError, activeFilters, searchField, fetchResult],
  )

  return (
    <SafeAreaView className='flex-1 bg-primary gap-5'>
      {showFullScreenLoader ? (
        <View className='flex-1 justify-center items-center gap-4'>
          <AnimatedActivityIndicator />
          <Text className='font-rubik-medium text-base text-TextColorPrimary'>
            Searching...
          </Text>
        </View>
      ) : (
        <Animated.FlatList
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 100, flexGrow: 1 }}
          ListHeaderComponent={listHeaderCmpt}
          ListEmptyComponent={listEmptyComponent}
          stickyHeaderIndices={[1]}
          data={listData}
          keyExtractor={item =>
            item.__kind === 'searchBar'
              ? 'search-bar'
              : `property-${item.property.id}`
          }
          onScroll={scrollHandler}
          scrollEventThrottle={16}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor='#FF714C'
              colors={['#FF714C']}
              progressBackgroundColor='#FFFFFF'
            />
          }
          renderItem={renderItem}
          ItemSeparatorComponent={({ leadingItem }) =>
            (leadingItem as ListItem | undefined)?.__kind === 'searchBar' ? null : (
              <View className='py-2' />
            )
          }
          removeClippedSubviews={true}
          windowSize={5}
          initialNumToRender={8}
        />
      )}

      <FiltersModal visible={showModal} onClose={() => setShowModal(false)} />
    </SafeAreaView>
  )
}

export default Search