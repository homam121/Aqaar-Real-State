import { supabase } from '@/lib/supabase'
import AnimatedActivityIndicator from '@/src/components/AnimatedActivityIndicator'
import AnimatedPropertyCard from '@/src/components/AnimatedPropertyCard'
import FeaturedCard, { FeaturedCardProps } from '@/src/components/FeaturedCard'
import { PropertyProps } from '@/src/types/types'
import useHomeStore from '@/store/useHomeStore'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useFocusEffect, useRouter } from 'expo-router'
import React, { useCallback, useMemo, useRef, useState } from 'react'
import {
  AppState,
  Dimensions,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import Carousel, {
  ICarouselInstance,
  Pagination,
} from 'react-native-reanimated-carousel'
import { SafeAreaView } from 'react-native-safe-area-context'

const SCALE_VALUES: [number, number, number] = [0.9, 1, 0.9]
const AUTO_REFRESH_INTERVAL_MS = 30_000
const USE_SKELETON_LOADER = true

// ─── Pulse block used across all skeletons ───
const SkeletonBlock = ({
  className,
  style,
}: {
  className?: string
  style?: any
}) => {
  const opacity = useSharedValue(0.5)
  React.useEffect(() => {
    opacity.value = withRepeat(
      withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    )
  }, [])
  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }))
  return (
    <Animated.View
      className={`bg-gray-200 ${className ?? ''}`}
      style={[style, animatedStyle]}
    />
  )
}

const Home = () => {
  const featuredData = useHomeStore(s => s.featuredData)
  const recommendedData = useHomeStore(s => s.recommendedData)
  const hasFetchedOnce = useHomeStore(s => s.hasFetchedOnce)
  const setFeaturedData = useHomeStore(s => s.setFeaturedData)
  const setRecommendedData = useHomeStore(s => s.setRecommendedData)
  const setHasFetchedOnce = useHomeStore(s => s.setHasFetchedOnce)

  const [refreshing, setRefreshing] = useState(false)
  const [scrollEnabled, setScrollEnabled] = useState(true)
  const isFetchingRef = useRef<boolean>(false)

  const fetchData = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = opts?.silent ?? false

      if (isFetchingRef.current) return
      isFetchingRef.current = true

      if (!silent) setRefreshing(true)

      try {
        const [featuredRes, recommendedRes] = await Promise.all([
          supabase
            .from('properties')
            .select('*')
            .eq('is_featured', true)
            .order('created_at', { ascending: false }),
          supabase
            .from('properties')
            .select('*')
            .eq('is_featured', false)
            .order('created_at', { ascending: false }),
        ])

        if (featuredRes.data) setFeaturedData(featuredRes.data)
        if (recommendedRes.data) setRecommendedData(recommendedRes.data)

        if (featuredRes.error) {
          console.log('featured fetch error:', featuredRes.error.message)
        }
        if (recommendedRes.error) {
          console.log(
            'recommended fetch error:',
            recommendedRes.error.message,
          )
        }

        if (featuredRes.data || recommendedRes.data) {
          setHasFetchedOnce(true)
        }
      } catch (error) {
        console.log('fetchData ERROR ::: ', error)
      } finally {
        setRefreshing(false)
        isFetchingRef.current = false
      }
    },
    [setFeaturedData, setRecommendedData, setHasFetchedOnce],
  )

  React.useEffect(() => {
    if (!hasFetchedOnce) {
      fetchData({ silent: true })
    }
  }, [fetchData, hasFetchedOnce])

  useFocusEffect(
    useCallback(() => {
      let intervalId: ReturnType<typeof setInterval> | null = null

      const startPolling = () => {
        if (intervalId) return
        intervalId = setInterval(() => {
          fetchData({ silent: true })
        }, AUTO_REFRESH_INTERVAL_MS)
      }

      const stopPolling = () => {
        if (intervalId) {
          clearInterval(intervalId)
          intervalId = null
        }
      }

      startPolling()

      const subscription = AppState.addEventListener('change', nextState => {
        if (nextState === 'active') {
          startPolling()
        } else {
          stopPolling()
        }
      })

      return () => {
        stopPolling()
        subscription.remove()
      }
    }, [fetchData]),
  )

  const onRefresh = useCallback(() => {
    fetchData({ silent: false })
  }, [fetchData])

  const router = useRouter()
  const { width, height } = Dimensions.get('window')
  const ref = React.useRef<ICarouselInstance>(null)
  const progress = useSharedValue<number>(0)
  const scrollY = useSharedValue<number>(0)

  const onPressPagination = useCallback((index: number) => {
    ref.current?.scrollTo({
      count: index - progress.value,
      animated: true,
    })
  }, [])

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: event => {
      scrollY.value = event.contentOffset.y
    },
  })

  const ITEM_HEIGHT = 140

  const isFirstLoad = !hasFetchedOnce && featuredData.length === 0

  // ─── Single carousel card (main + peek) ───
  const FeaturedSkeletonCard = ({
    peek = false,
  }: {
    peek?: boolean
  }) => (
    <View
      style={{
        width: '50%',
        alignSelf: 'center',
        marginHorizontal: 12,
        borderRadius: 16,
        overflow: 'hidden',
        backgroundColor: '#fff',
        elevation: peek ? 1 : 3,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: peek ? 0.08 : 0.15,
        shadowRadius: 4,
        transform: [{ scale: peek ? 0.85 : 1 }],
        opacity: peek ? 0.55 : 1,
      }}>
      <SkeletonBlock className='h-44 w-full' />
      <View className='bg-white pl-3 pr-1 pb-3 pt-2'>
        <SkeletonBlock className='mb-2 h-4 w-12 self-end rounded-tl-xl' />
        <SkeletonBlock className='mb-2 h-4 w-4/5 rounded-full' />
        <SkeletonBlock className='mb-1 h-3 w-3/5 rounded-full' />
        <View className='mb-3 flex-row gap-3'>
          <SkeletonBlock className='h-3 w-8 rounded-full' />
          <SkeletonBlock className='h-3 w-8 rounded-full' />
        </View>
        <SkeletonBlock className='h-4 w-20 self-end rounded-full' />
      </View>
    </View>
  )

  // ─── Featured carousel skeleton with side peeks ───
  const featuredSkeleton = (
    <View
      style={{
        width,
        height: height * 0.34,
        justifyContent: 'center',
      }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
        }}>
        <FeaturedSkeletonCard peek />
        <FeaturedSkeletonCard />
        <FeaturedSkeletonCard peek />
      </View>
    </View>
  )

  // ─── List skeleton (matches PropertyCard layout) ───
  const listSkeleton = (
    <View>
      {Array.from({ length: 4 }).map((_, i) => (
        <View
          key={i}
          style={{
            marginHorizontal: 15,
            marginBottom: 12,
            backgroundColor: '#fff',
            borderTopLeftRadius: 125,
            borderTopRightRadius: 16,
            borderBottomLeftRadius: 16,
            borderBottomRightRadius: 16,
            elevation: 4,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.15,
            shadowRadius: 4,
          }}>
          <View className='flex-row gap-3 px-4 py-2 justify-between'>
            <View
              className='my-1'
              style={{
                borderRadius: 24,
                justifyContent: 'center',
                boxShadow: '0px 2px 5px rgba(0,0,0,0.25)',
              }}>
              <SkeletonBlock
                className='h-24 w-32 self-center'
                style={{ borderRadius: 24 }}
              />
            </View>

            <View className='flex-1 justify-between gap-1 pb-1 pl-3 pr-1 pt-2'>
              <View>
                <SkeletonBlock className='mb-2 h-5 w-4/5 rounded-full' />
                <SkeletonBlock className='h-3 w-3/5 rounded-full' />
              </View>

              <View className='flex-row gap-3'>
                <SkeletonBlock className='h-3 w-8 rounded-full' />
                <SkeletonBlock className='h-3 w-8 rounded-full' />
                <SkeletonBlock className='h-3 w-10 rounded-full' />
              </View>

              <SkeletonBlock className='h-4 w-20 self-end rounded-full' />
            </View>
          </View>
        </View>
      ))}
    </View>
  )

  const activityLoader = (
    <View className='items-center justify-center px-6 py-16'>
      <AnimatedActivityIndicator />
      <Text className='mt-6 text-center font-rubik-medium text-base text-TextColorPrimary'>
        Loading Your Dream House, Please Wait ...
      </Text>
    </View>
  )

  const activeLoader = USE_SKELETON_LOADER ? null : activityLoader

  const listHeaderCmpt = useMemo(
    () => (
      <View>
        <View className='px-6 pt-4'>
          <View className='mb-5'>
            <Text className='text-2xl font-rubik-semiBold text-TextColorPrimary'>
              Featured Estates
            </Text>
          </View>
        </View>

        {isFirstLoad ? (
          USE_SKELETON_LOADER ? (
            featuredSkeleton
          ) : (
            <View
              style={{ width, height: height * 0.34 }}
              className='items-center justify-center'
            />
          )
        ) : (
          <Carousel
            onConfigurePanGesture={gesture => {
              'worklet'
              gesture.activeOffsetX([-2, 2])
              gesture.failOffsetY([-2, 2])
            }}
            ref={ref}
            loop
            autoPlay
            autoPlayInterval={3000}
            data={featuredData}
            onProgressChange={progress}
            onScrollStart={() => setScrollEnabled(false)}
            onScrollEnd={() => setScrollEnabled(true)}
            style={{
              width,
              height: height * 0.34,
              justifyContent: 'center',
            }}
            customAnimation={value => {
              'worklet'
              const scale = interpolate(
                value,
                [-1, 0, 1],
                [0.5, 1, 0.5],
                Extrapolation.CLAMP,
              )
              const translateX = interpolate(
                value,
                [-1, 0, 1],
                [-width * 0.85, 0, width * 0.85],
              )
              const rotateZ = interpolate(value, [-1, 0, 1], [-8, 0, 8])
              const opacity = interpolate(
                value,
                [-1, 0, 1],
                [0.6, 1, 0.6],
                Extrapolation.CLAMP,
              )
              const zIndex = interpolate(value, [-1, 0, 1], [5, 10, 5])

              return {
                transform: [
                  { scale },
                  { translateX },
                  { rotate: `${rotateZ}deg` },
                ],
                opacity,
                zIndex,
              }
            }}
            renderItem={({ item, animationValue }: FeaturedCardProps) => (
              <FeaturedCard item={item} animationValue={animationValue} />
            )}
          />
        )}

        {!isFirstLoad && (
          <ScrollView
            fadingEdgeLength={80}
            centerContent
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ alignSelf: 'center', marginHorizontal: 50 }}
            contentContainerStyle={{
              paddingHorizontal: 30,
              gap: 6,
              marginTop: 12,
            }}>
            <Pagination.Custom
              progress={progress}
              data={featuredData}
              dotStyle={{
                backgroundColor: 'rgba(0,0,0,0.2)',
                borderRadius: 50,
                width: 10,
                height: 10,
              }}
              activeDotStyle={{
                backgroundColor: 'rgba(255, 113, 76, 0.6)',
                width: 20,
              }}
              containerStyle={{ gap: 6 }}
              onPress={onPressPagination}
            />
          </ScrollView>
        )}

        <View className='mx-9 my-6'>
          <View
            style={{ boxShadow: '0px 0px 20px rgba(13, 60, 54, 0.2)' }}
            className='flex-row justify-between items-center bg-white p-3 rounded-full'>
            <Ionicons name='search' size={25} color='black' />
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push('/Search')}>
              <Text className='font-rubik-regular text-SecondaryGry text-center text-base'>
                Search properties, locations etc..
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.5}
              hitSlop={8}
              onPress={() => router.push('/Search?openFilters=true')}
              className=' p-1 rounded-xl'>
              <Ionicons name='filter' size={24} color='black' />
            </TouchableOpacity>
          </View>
        </View>

        <View className='px-6 pt-4'>
          <View className='mb-5'>
            <Text className='text-2xl font-rubik-semiBold text-TextColorPrimary'>
              Find Your Next Home
            </Text>
          </View>
        </View>
      </View>
    ),
    [featuredData, width, height, onPressPagination, isFirstLoad],
  )

  return (
    <SafeAreaView className='flex-1'>
      <Animated.FlatList
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
        scrollEnabled={scrollEnabled}
        nestedScrollEnabled={true}
        data={recommendedData}
        keyExtractor={item => item.id.toString()}
        ListHeaderComponent={listHeaderCmpt}
        ListEmptyComponent={
          isFirstLoad
            ? USE_SKELETON_LOADER
              ? listSkeleton
              : activeLoader
            : null
        }
        onScroll={scrollHandler}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor='#FF714C'
            colors={['#FF714C']}
            progressBackgroundColor='#FFFFFF'
          />
        }
        renderItem={({ item, index }) => (
          <AnimatedPropertyCard
            item={item}
            index={index}
            scrollY={scrollY}
            itemHeight={ITEM_HEIGHT}
            scaleValues={SCALE_VALUES}
          />
        )}
        ItemSeparatorComponent={() => <View className='py-2'></View>}
        removeClippedSubviews={true}
        maxToRenderPerBatch={10}
        windowSize={5}
        initialNumToRender={8}
        getItemLayout={(_, index) => ({
          length: ITEM_HEIGHT + 16,
          offset: (ITEM_HEIGHT + 16) * index + 800,
          index,
        })}
      />
    </SafeAreaView>
  )
}

export default Home