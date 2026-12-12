import { useSupabase } from '@/hooks/useSupabase'
import AnimatedActivityIndicator from '@/src/components/AnimatedActivityIndicator'
import PropertyCard from '@/src/components/PropertyCard'
import { PropertyProps } from '@/src/types/types'
import { useAuth } from '@clerk/clerk-expo'
import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { FlatList, Text, TouchableOpacity, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'

interface SavedPropertiesProps {
  id: string
  property_id: string
  properties: PropertyProps[] | PropertyProps
}

// ─── Pulse block used across all skeletons ───
const SkeletonBlock = ({
  className,
  style,
}: {
  className?: string
  style?: any
}) => {
  const opacity = useSharedValue(0.5)
  useEffect(() => {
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

const Saved = () => {
  const [loading, setLoading] = useState(true)
  const authSupabase = useSupabase()
  const { userId } = useAuth()
  const [savedProperties, setSavedProperties] = useState<
    SavedPropertiesProps[] | null
  >([])

  const fetchData = async () => {
    try {
      const { data, error } = await authSupabase
        .from('saved_properties')
        .select(
          `
          id,
          property_id,
          properties (*) 
          `,
        )
        .eq('user_clerk_id', userId)
        .order('id',{ascending:false})
      if (error) {
        console.log('fetchData authsupabase try Error:', error.details)
        setLoading(false)
        return
      }
      setLoading(false)
      setSavedProperties(data as unknown as SavedPropertiesProps[])
    } catch (error) {
      console.log('fetchData error catched:', error)
      setLoading(false)
    }
  }

  useFocusEffect(
    useCallback(() => {
      fetchData()
    }, [userId, authSupabase]),
  )

  // ─── Skeleton ───
  const listSkeleton = useMemo(
    () => (
      <View>
        {Array.from({ length: 3 }).map((_, i) => (
          <View
            key={i}
            style={{
              marginHorizontal: 15,
              marginBottom: 16,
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

            <View className='w-2/3 self-end px-4 pb-3'>
              <SkeletonBlock
                className='h-12 w-full'
                style={{ borderRadius: 16 }}
              />
            </View>
          </View>
        ))}
      </View>
    ),
    [],
  )

  return (
    <SafeAreaView className='flex-1'>
      {loading ? (
        <View className='flex-1'>
          <View className='px-6 pt-4'>
            <View className='mb-5'>
              <Text className='text-3xl font-rubik-semiBold text-TextColorPrimary'>
                Saved
              </Text>
            </View>
          </View>
          {listSkeleton}
        </View>
      ) : (
        <View className='flex-1'>
          <FlatList
            data={savedProperties}
            keyExtractor={item => item.id.toString()}
            renderItem={({ item }) => {
              // 1. التحقق من أن الحقل قادم من قاعدة البيانات وليس null
              if (!item.properties) return null

              // 2. استخراج كائن العقار بشكل ديناميكي (سواء كان مصفوفة أو كائن مباشر)
              const propertyData = Array.isArray(item.properties)
                ? item.properties[0] // إذا كانت مصفوفة نأخذ العنصر الأول
                : item.properties // إذا كان كائن نأخذه مباشرة

              // 3. التحقق الأخير من أن الكائن المستخرج يحتوي على بيانات فعلاً قبل التمرير
              if (!propertyData || !propertyData.id) return null

              return (
                <View className='mb-4'>
                  <PropertyCard
                    item={propertyData}
                    showUnsaveButton={true}
                    onUnsave={() =>
                      setSavedProperties(prev =>
                        prev ? prev.filter(v => v.id !== item.id) : [],
                      )
                    }
                  />
                </View>
              )
            }}
            ListHeaderComponent={() => (
              <View className='px-6 pt-4  '>
                <View className='mb-5'>
                  <Text className='text-3xl font-rubik-semiBold text-TextColorPrimary'>
                    Saved
                  </Text>
                  {!loading && (
                    <Text className='text-sm font-rubik-regular text-gray-400 mt-1'>
                      {savedProperties?.length == 0 || undefined
                        ? `No properties has been found!`
                        : `${savedProperties?.length} Properties has been found!`}
                    </Text>
                  )}
                </View>
              </View>
            )}
            contentContainerStyle={{ paddingBottom: 100 }}
            showsVerticalScrollIndicator={false}
          />
        </View>
      )}
    </SafeAreaView>
  )
}

export default Saved