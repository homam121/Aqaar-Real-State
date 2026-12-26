import useSavedProperty from '@/hooks/useSavedProperty'
import { useSupabase } from '@/hooks/useSupabase'
import { supabase } from '@/lib/supabase'
import { formatPrice } from '@/lib/utils'
import CustomButton from '@/src/components/CustomButton'
import { PropertyProps } from '@/src/types/types'
import { useUserStore } from '@/store/userStore'
import FontAwesome5 from '@expo/vector-icons/FontAwesome5'
import Ionicons from '@expo/vector-icons/Ionicons'
import * as ImagePicker from 'expo-image-picker'
import * as Location from 'expo-location'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native'
import ImageViewing from 'react-native-image-viewing'
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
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
import { WebView } from 'react-native-webview'

const BUCKET = 'property-images'
const MAX_IMAGES = 6
const MIN_PRICE = 1
const MAX_PRICE = 999_999_999

const TYPES = [
  'apartment',
  'studio',
  'house',
  'townhouse',
  'villa',
  'penthouse',
  'mansion',
  'loft',
]

const FIELD_STYLE = {
  borderWidth: 1.2,
  borderColor: '#18685f',
  borderRadius: 18,
  boxShadow: '0px 1px 3px rgba(0,0,0,0.25)',
} as const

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

// ─── Edit-mode form ───

interface FormState {
  title: string
  description: string
  price: string
  type: string
  bedrooms: number
  bathrooms: number
  areaSqm: string
  address: string
  city: string
  latitude: string
  longitude: string
  realtorNumber: string
  isFeatured: boolean
  isSold: boolean
  images: string[]
}

const EMPTY_FORM: FormState = {
  title: '',
  description: '',
  price: '',
  type: 'apartment',
  bedrooms: 1,
  bathrooms: 1,
  areaSqm: '',
  address: '',
  city: '',
  latitude: '',
  longitude: '',
  realtorNumber: '',
  isFeatured: false,
  isSold: false,
  images: [],
}

const toForm = (p: PropertyProps): FormState => ({
  title: p.title ?? '',
  description: p.description ?? '',
  price: p.price != null ? String(p.price) : '',
  type: p.type ?? 'apartment',
  bedrooms: p.bedrooms ?? 1,
  bathrooms: p.bathrooms ?? 1,
  areaSqm: p.area_sqm != null ? String(p.area_sqm) : '',
  address: p.address ?? '',
  city: p.city ?? '',
  latitude: p.latitude != null ? String(p.latitude) : '',
  longitude: p.longitude != null ? String(p.longitude) : '',
  realtorNumber: p.realtor_number ?? '',
  isFeatured: !!p.is_featured,
  isSold: !!p.is_sold,
  images: p.images ?? [],
})

const parseCoords = (lat: string, lng: string) => {
  const a = Number(lat)
  const b = Number(lng)
  if (!lat || !lng || isNaN(a) || isNaN(b)) return null
  if (Math.abs(a) > 90 || Math.abs(b) > 180) return null
  return { lat: a, lng: b }
}

const digits = (text: string) => text.replace(/[^0-9]/g, '')
const decimal = (text: string) =>
  text.replace(/[^0-9.-]/g, '').replace(/(?!^)-/g, '')

// ─── Screen ───

export default function ProductScreen() {
  const { width } = useWindowDimensions()
  const [property, setProperty] = useState<PropertyProps | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [imageViewerVisible, setImageViewerVisible] = useState(false)
  const [mapKey, setMapKey] = useState(0)
  const [scrollEnabled, setScrollEnabled] = useState(true)
  const { id } = useLocalSearchParams<{ id: string }>()
  const carouselRef = useRef<ICarouselInstance>(null)
  const progress = useSharedValue<number>(0)
  const router = useRouter()
  const [currentImageIndex, setCurrentImageIndex] = useState(0)
  const isAdmin = useUserStore(state => state.isAdmin)
  const [loading, setLoading] = useState(true)
  const { isSaved, saveLoading, toggleSave } = useSavedProperty(id ?? '')
  const authSupabase = useSupabase()

  // Edit mode state
  const [isEditing, setIsEditing] = useState(false)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [editCoords, setEditCoords] = useState<{
    lat: number
    lng: number
  } | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [detecting, setDetecting] = useState(false)
  const initialRef = useRef('')

  const [mapReady, setMapReady] = useState(false)
  const isDisabled = !property?.realtor_number?.trim() || property.is_sold

  useEffect(() => {
    // Show the map after the push animation has finished
    const timer = setTimeout(() => setMapReady(true), 450)
    return () => clearTimeout(timer)
  }, [])

  const sliderWidth = width * 0.92
  const imageHeight = sliderWidth - sliderWidth * 0.3

  const images: string[] = isEditing ? form.images : (property?.images ?? [])
  const viewerImages = images.map(img => ({ uri: img }))

  const updateForm = (fields: Partial<FormState>) =>
    setForm(prev => ({ ...prev, ...fields }))

  const isDirty = isEditing && JSON.stringify(form) !== initialRef.current
  const canSave = isDirty && !saving && !uploading

  //Admin Functions
  const handleDelete = () => {
    Alert.alert(
      'Delete Property',
      `Are you sure of deleting ${property?.title} ?`,
      [
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const { data, error } = await authSupabase
              .from('properties')
              .delete()
              .eq('id', id)
              .select('id')
            if (error || !data || data.length === 0) {
              Alert.alert('Could not delete', 'Check your admin permissions.')
              return
            }
            router.replace('/(root)/(tabs)/Home')
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ],
    )
  }

  const handleToggleSold = () => {
    const isSold = !!property?.is_sold
    Alert.alert(
      isSold ? 'Unmark As Sold' : 'Mark As Sold',
      isSold
        ? `Are you sure that you want to mark ${property?.title} as available again?`
        : `Are you sure that you want to mark ${property?.title} as sold?`,
      [
        {
          text: isSold ? 'Unmark' : 'Mark',
          onPress: async () => {
            const { data, error } = await authSupabase
              .from('properties')
              .update({ is_sold: !isSold })
              .eq('id', id)
              .select('id')
            if (error || !data || data.length === 0) {
              Alert.alert('Could not update', 'Check your admin permissions.')
              return
            }
            setProperty(prev =>
              prev ? { ...prev, is_sold: !isSold } : prev,
            )
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ],
    )
  }
  // End of Admin Function

  const handleWhatsAppInquiry = async () => {
    const message = `Hello, I would like to inquire about this property: ${property?.title ?? ''}`
    const encodedMessage = encodeURIComponent(message)

    const appUrl = `whatsapp://send?phone=${property?.realtor_number}&text=${encodedMessage}`
    const webUrl = `https://wa.me/${property?.realtor_number}?text=${encodedMessage}`
    try {
      const supported = await Linking.canOpenURL(appUrl)
      if (supported) {
        await Linking.openURL(appUrl)
      } else {
        await Linking.openURL(webUrl)
      }
    } catch (error) {
      Alert.alert(
        'Error',
        'Unable to open WhatsApp. Please make sure it is installed on your device.',
      )
    }
  }

  useEffect(() => {
    if (id) {
      fetchDetails()
    }
  }, [id])

  const fetchDetails = async () => {
    try {
      const { data, error } = await supabase
        .from('properties')
        .select('*')
        .eq('id', id)
        .single()

      if (error) throw error
      setProperty(data)
    } catch (error) {
      console.log('ERROR caught from fetchDetails:', error)
    } finally {
      setLoading(false)
    }
  }

  const onPressPagination = useCallback((index: number) => {
    carouselRef.current?.scrollTo({
      count: index - progress.value,
      animated: true,
    })
  }, [])

  // ─── Edit mode: enter / leave ───
  const startEditing = () => {
    if (!property) return
    const f = toForm(property)
    setForm(f)
    initialRef.current = JSON.stringify(f)
    setEditCoords(parseCoords(f.latitude, f.longitude))
    setActiveIndex(0)
    setExpanded(false)
    setIsEditing(true)
  }

  const leaveEditing = () => {
    setIsEditing(false)
    setActiveIndex(0)
  }

  const handleCancelEdit = () => {
    if (!isDirty) return leaveEditing()
    Alert.alert('Discard changes?', 'Your edits have not been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: leaveEditing },
    ])
  }

  // ─── Edit mode: photos ───
  const handlePickImages = async () => {
    const remaining = MAX_IMAGES - form.images.length
    if (remaining <= 0 || uploading) return

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.7,
      base64: true,
    })
    if (result.canceled) return

    setUploading(true)
    const added: string[] = []
    let failed = 0

    try {
      for (const asset of result.assets) {
        try {
          const mime = asset.mimeType ?? 'image/jpeg'
          const ext = mime.split('/')[1] ?? 'jpg'
          const filename = `property_${Date.now()}_${Math.random()
            .toString(36)
            .slice(2)}.${ext}`

          if (!asset.base64) throw new Error('Picker returned no image data')
          const bytes = Uint8Array.from(atob(asset.base64), c =>
            c.charCodeAt(0),
          )

          const { error } = await authSupabase.storage
            .from(BUCKET)
            .upload(filename, bytes.buffer, {
              contentType: mime,
              upsert: false,
            })
          if (error) throw error

          const { data } = authSupabase.storage
            .from(BUCKET)
            .getPublicUrl(filename)
          added.push(data.publicUrl)
        } catch (err) {
          console.error('Upload error:', err)
          failed++
        }
      }
    } finally {
      setForm(prev => ({ ...prev, images: [...prev.images, ...added] }))
      setUploading(false)
    }

    if (failed > 0) {
      Alert.alert(
        'Upload failed',
        `${failed} image${failed > 1 ? 's' : ''} could not be uploaded. Check your connection and try again.`,
      )
    }
  }

  const removeActiveImage = () => {
    updateForm({ images: form.images.filter((_, i) => i !== activeIndex) })
    setActiveIndex(0)
  }

  const makeActiveCover = () => {
    setForm(prev => {
      const next = [...prev.images]
      const [picked] = next.splice(activeIndex, 1)
      return { ...prev, images: [picked, ...next] }
    })
    setActiveIndex(0)
  }

  // ─── Edit mode: location ───
  const commitCoords = (lat = form.latitude, lng = form.longitude) => {
    const coords = parseCoords(lat, lng)
    if (coords) setEditCoords(coords)
  }

  const handleDetectLocation = async () => {
    setDetecting(true)
    try {
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (status !== 'granted') {
        Alert.alert(
          'Location permission needed',
          'Allow location access, or enter the coordinates manually.',
        )
        return
      }
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      })
      const lat = String(location.coords.latitude)
      const lng = String(location.coords.longitude)
      updateForm({ latitude: lat, longitude: lng })
      commitCoords(lat, lng)
    } catch {
      Alert.alert(
        'Could not detect location',
        'Enter the coordinates manually.',
      )
    } finally {
      setDetecting(false)
    }
  }

  // ─── Edit mode: save ───
  const handleSave = async () => {
    if (!canSave) return
    const fail = (message: string) => Alert.alert('Check the form', message)

    if (!form.title.trim()) return fail('Add a title.')

    const price = Number(form.price)
    if (!form.price || isNaN(price) || price < MIN_PRICE)
      return fail('Enter a price greater than 0.')
    if (price > MAX_PRICE)
      return fail(
        `Price cannot exceed AED ${MAX_PRICE.toLocaleString('en-US')}.`,
      )

    const area = Number(form.areaSqm)
    if (!form.areaSqm || isNaN(area) || area <= 0)
      return fail('Enter the area in square meters.')

    if (!form.address.trim()) return fail('Add the street address.')
    if (!form.city.trim()) return fail('Add the city.')

    const coords = parseCoords(form.latitude, form.longitude)
    if (!coords) return fail('Enter valid latitude and longitude.')

    if (form.realtorNumber.length < 8 || form.realtorNumber.length > 15)
      return fail(
        'Enter the realtor WhatsApp number with country code, digits only.',
      )

    if (form.images.length === 0) return fail('Keep at least one photo.')

    setSaving(true)
    try {
      const { data, error } = await authSupabase
        .from('properties')
        .update({
          title: form.title.trim(),
          description: form.description.trim(),
          price,
          type: form.type,
          bedrooms: form.bedrooms,
          bathrooms: form.bathrooms,
          area_sqm: area,
          address: form.address.trim(),
          city: form.city.trim(),
          latitude: coords.lat,
          longitude: coords.lng,
          images: form.images,
          realtor_number: form.realtorNumber,
          is_featured: form.isFeatured,
          is_sold: form.isSold,
        })
        .eq('id', id)
        .select('*')
        .single()

      if (error) throw error

      setProperty(data as PropertyProps)
      setMapKey(k => k + 1)
      leaveEditing()
    } catch (err) {
      console.error('Save property error:', err)
      Alert.alert(
        'Could not save changes',
        'Check your connection and your admin permissions, then try again.',
      )
    } finally {
      setSaving(false)
    }
  }

  const isLongDescription = (property?.description?.length ?? 0) > 200

  const descriptionText =
    expanded || !isLongDescription
      ? property?.description
      : property?.description.slice(0, 200) + '...'

  const viewCoords = parseCoords(
    String(property?.latitude ?? ''),
    String(property?.longitude ?? ''),
  )
  const activeCoords = isEditing ? editCoords : viewCoords
  const latitude = activeCoords?.lat ?? 33.5138
  const longitude = activeCoords?.lng ?? 36.2765

  const d = 0.0005
  const mapUrl = `https://openstreetmap.org/export/embed.html?bbox=${longitude - d}%2C${latitude - d}%2C${longitude + d}%2C${latitude + d}&layer=mapnik&marker=${latitude}%2C${longitude}`

  const typeOptions = TYPES.includes(form.type) ? TYPES : [form.type, ...TYPES]

  // ─── Skeleton screen ───
  if (loading) {
    return (
      <SafeAreaView className='flex-1 bg-white'>
        <ScrollView
          contentContainerStyle={{
            paddingTop: 36,
            paddingBottom: 40,
            alignItems: 'center',
          }}
          showsVerticalScrollIndicator={false}>
          <View
            style={{
              width: sliderWidth,
              height: imageHeight,
              borderRadius: 20,
              overflow: 'hidden',
            }}>
            <SkeletonBlock className='h-full w-full' />
            <TouchableOpacity
              onPress={() => router.back()}
              hitSlop={8}
              className='absolute top-4 left-4 h-11 w-11 items-center justify-center rounded-full bg-black/40'>
              <Ionicons name='arrow-back' size={22} color='white' />
            </TouchableOpacity>
          </View>

          <View
            style={{ width: sliderWidth }}
            className='flex-row justify-between items-center my-3'>
            <SkeletonBlock
              className='h-6 w-20'
              style={{
                borderTopRightRadius: 16,
                borderBottomLeftRadius: 16,
              }}
            />
            <View className='flex-row gap-2'>
              <SkeletonBlock className='h-3 w-3' style={{ borderRadius: 6 }} />
              <SkeletonBlock className='h-3 w-6' style={{ borderRadius: 6 }} />
              <SkeletonBlock className='h-3 w-3' style={{ borderRadius: 6 }} />
            </View>
          </View>

          <View style={{ width: sliderWidth }} className='px-2 mt-4 gap-3'>
            <SkeletonBlock className='h-7 w-3/4 rounded-full' />
            <SkeletonBlock className='h-4 w-full rounded-full' />
            <SkeletonBlock className='h-4 w-11/12 rounded-full' />
            <SkeletonBlock className='h-4 w-2/3 rounded-full' />
            <SkeletonBlock className='h-7 w-32 self-end rounded-full mt-2' />
          </View>

          <View
            style={{ width: sliderWidth }}
            className='flex-row items-center justify-around my-4 py-4 rounded-2xl bg-gray-100'>
            {Array.from({ length: 4 }).map((_, i) => (
              <View key={i} className='items-center gap-2'>
                <SkeletonBlock
                  className='h-6 w-6'
                  style={{ borderRadius: 6 }}
                />
                <SkeletonBlock
                  className='h-3 w-8'
                  style={{ borderRadius: 6 }}
                />
              </View>
            ))}
          </View>

          <View
            style={{
              width: sliderWidth,
              height: 320,
              borderRadius: 20,
              overflow: 'hidden',
            }}>
            <SkeletonBlock className='h-full w-full' />
          </View>

          <View style={{ width: sliderWidth }} className='mt-5 gap-3'>
            <SkeletonBlock
              className='h-14 w-full'
              style={{ borderRadius: 16 }}
            />
            <SkeletonBlock
              className='h-14 w-full'
              style={{ borderRadius: 16 }}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    )
  }

  // ─── Real content ───
  return (
    <SafeAreaView className='flex-1 bg-white'>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className='flex-1'>
        <ScrollView
          scrollEnabled={scrollEnabled}
          contentContainerClassName='grow mx-[4%]'
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps='handled'>
          {/* Image + floating buttons */}
          <View
            className='bg-gray-100 rounded-[20px] overflow-hidden mt-9'
            style={{
              height: imageHeight,
              boxShadow: '0px 0px 10px rgba(0,0,0,0.25)',
            }}>
            {isEditing && images.length === 0 ? (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handlePickImages}
                disabled={uploading}
                className='flex-1 items-center justify-center'>
                {uploading ? (
                  <ActivityIndicator color='#FF714C' />
                ) : (
                  <>
                    <Ionicons name='camera-outline' size={40} color='#18685f' />
                    <Text className='font-rubik-medium text-base text-primaryGrn mt-1'>
                      Add photos
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            ) : (
              <Carousel
                key={isEditing ? images.join('|') : 'view'}
                ref={carouselRef}
                data={images}
                onProgressChange={progress}
                onSnapToItem={setActiveIndex}
                onConfigurePanGesture={gesture => {
                  'worklet'
                  gesture.activeOffsetX([-2, 2])
                  gesture.failOffsetY([-5, 5])
                }}
                onScrollStart={() => setScrollEnabled(false)}
                onScrollEnd={() => setScrollEnabled(true)}
                style={{ width: sliderWidth, height: imageHeight }}
                customAnimation={value => {
                  'worklet'
                  const translateX = interpolate(
                    value,
                    [-1, 0, 1],
                    [-sliderWidth, 0, sliderWidth],
                  )
                  const scale = interpolate(
                    value,
                    [-1, 0, 1],
                    [1.25, 1, 1.25],
                    Extrapolation.CLAMP,
                  )
                  const opacity = interpolate(
                    value,
                    [-1, 0, 1],
                    [0, 1, 0],
                    Extrapolation.CLAMP,
                  )
                  return {
                    transform: [{ translateX }, { scale }],
                    opacity,
                  }
                }}
                renderItem={({ item, index }) => (
                  <TouchableOpacity
                    activeOpacity={isEditing ? 1 : 0.9}
                    onPress={() => {
                      if (isEditing) return
                      setImageViewerVisible(true)
                      setCurrentImageIndex(index)
                    }}>
                    <Image
                      source={{ uri: item }}
                      resizeMode='cover'
                      style={{ width: sliderWidth, height: imageHeight }}
                    />
                    {property?.is_sold && (
                      <View
                        pointerEvents='none'
                        className='absolute inset-0 bg-black/30 items-center justify-center'>
                        <View
  style={{
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  }}
  className="absolute bottom-4 left-4 flex-row items-center gap-2 bg-primaryGrn px-4 py-1.5 rounded-full border border-SecondaryOrg/60"
>
  <View className="w-2 h-2 rounded-full bg-SecondaryOrg" />
  <Text className="font-rubik-semiBold text-SecondaryOrg text-sm tracking-widest uppercase">
    Sold
  </Text>
</View>

                      </View>
                    )}
                  </TouchableOpacity>
                )}
              />
            )}

            {/* Floating top buttons (overlay) */}
            <View className='absolute top-4 left-4 right-4 z-20 flex-row justify-between items-center'>
              {/* Back / Cancel button */}
              <TouchableOpacity
                onPress={isEditing ? handleCancelEdit : () => router.back()}
                hitSlop={8}
                className='w-11 h-11 rounded-full bg-black/40 items-center justify-center'
                style={{ boxShadow: '0px 2px 6px rgba(0,0,0,0.25)' }}>
                <Ionicons
                  name={isEditing ? 'close' : 'arrow-back'}
                  size={22}
                  color='white'
                />
              </TouchableOpacity>

              {/* Right side: Save/Edit (view) OR checkmark (edit) */}
              {isEditing ? (
                <TouchableOpacity
                  onPress={handleSave}
                  disabled={!canSave}
                  hitSlop={8}
                  className={`w-11 h-11 rounded-full items-center justify-center ${
                    canSave ? 'bg-primaryGrn' : 'bg-black/40'
                  }`}
                  style={{ boxShadow: '0px 2px 6px rgba(0,0,0,0.25)' }}>
                  {saving ? (
                    <ActivityIndicator size='small' color='white' />
                  ) : (
                    <Ionicons
                      name='checkmark'
                      size={24}
                      color={canSave ? 'white' : '#C7C7CC'}
                    />
                  )}
                </TouchableOpacity>
              ) : (
                <View className='flex-row gap-2'>
                  {isAdmin && !!property && (
                    <TouchableOpacity
                      hitSlop={8}
                      onPress={startEditing}
                      className='w-11 h-11 rounded-full bg-black/40 items-center justify-center'
                      style={{ boxShadow: '0px 2px 6px rgba(0,0,0,0.25)' }}>
                      <Ionicons name='create-outline' size={22} color='white' />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    onPress={toggleSave}
                    disabled={saveLoading}
                    hitSlop={8}
                    className='w-11 h-11 rounded-full bg-black/40 items-center justify-center'
                    style={{ boxShadow: '0px 2px 6px rgba(0,0,0,0.25)' }}>
                    {saveLoading ? (
                      <ActivityIndicator size='small' color='white' />
                    ) : (
                      <Ionicons
                        name={isSaved ? 'bookmark' : 'bookmark-outline'}
                        size={22}
                        color={isSaved ? '#FF714C' : 'white'}
                      />
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {/* Photo controls (edit mode only) */}
            {isEditing && images.length > 0 && (
              <>
                <TouchableOpacity
                  hitSlop={8}
                  onPress={removeActiveImage}
                  className='absolute top-20 right-4 w-10 h-10 rounded-full bg-SecondaryOrg items-center justify-center'
                  style={{ boxShadow: '0px 2px 4px rgba(0,0,0,0.3)' }}>
                  <Ionicons name='trash-outline' size={20} color='white' />
                </TouchableOpacity>

                {images.length < MAX_IMAGES && (
                  <TouchableOpacity
                    hitSlop={8}
                    onPress={handlePickImages}
                    disabled={uploading}
                    className='absolute bottom-3 right-3 w-10 h-10 rounded-full bg-white items-center justify-center'
                    style={{ boxShadow: '0px 2px 4px rgba(0,0,0,0.3)' }}>
                    {uploading ? (
                      <ActivityIndicator size='small' color='#FF714C' />
                    ) : (
                      <Ionicons name='add' size={26} color='#0D3C36' />
                    )}
                  </TouchableOpacity>
                )}

                {activeIndex === 0 ? (
                  <View
                    className='absolute bottom-0 left-0 px-4 py-0.5'
                    style={{
                      backgroundColor: 'rgba(13, 60, 54, 0.7)',
                      borderTopRightRadius: 16,
                    }}>
                    <Text className='font-rubik-semiBold text-sm text-white'>
                      Cover
                    </Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    onPress={makeActiveCover}
                    className='absolute bottom-3 left-3 flex-row items-center gap-1 px-3 py-1.5 rounded-full'
                    style={{ backgroundColor: 'rgba(13, 60, 54, 0.7)' }}>
                    <Ionicons name='star-outline' size={14} color='white' />
                    <Text className='font-rubik-medium text-xs text-white'>
                      Set as cover
                    </Text>
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>

          {/* Animated Paging Dots */}
          {images.length > 1 && (
            <View className='flex-row justify-between mx-[4%] my-3'>
              <View
                className='z-20 px-4 py-0.5 bg-[rgba(13,60,54,0.7)] rounded-tr-2xl rounded-bl-2xl'
                style={{ boxShadow: '0px 2px 3px rgba(0,0,0,0.25)' }}>
                <Text
                  numberOfLines={1}
                  className='text-right text-sm color-white font-rubik-semiBold'>
                  {isEditing ? form.type : property?.type}
                </Text>
              </View>
              <Pagination.Custom
                progress={progress}
                data={images}
                dotStyle={{
                  backgroundColor: 'rgba(0,0,0,0.2)',
                  borderRadius: 50,
                  width: 12,
                  height: 12,
                }}
                activeDotStyle={{
                  backgroundColor: 'rgba(255, 113, 76, 0.6)',
                  width: 25,
                }}
                containerStyle={{ gap: 6 }}
                onPress={onPressPagination}
              />
            </View>
          )}

          {/* Details Section */}
          <View className='px-2'>
            {isEditing ? (
              <View className='gap-2 mt-2'>
                <Field
                  label='Title'
                  value={form.title}
                  onChangeText={v => updateForm({ title: v })}
                  placeholder='Property title'
                  textClassName='text-3xl font-rubik-semiBold text-TextColorPrimary py-2'
                />
                <Field
                  label='Description'
                  value={form.description}
                  onChangeText={v => updateForm({ description: v })}
                  placeholder='Describe the property'
                  multiline
                  textClassName='text-lg leading-6 font-rubik-regular text-TextColorPrimary'
                />
                <Field
                  label='Price (AED)'
                  value={form.price}
                  onChangeText={v => updateForm({ price: digits(v) })}
                  keyboardType='number-pad'
                  placeholder='0'
                  textClassName='text-3xl font-rubik-semiBold text-SecondaryOrg text-right py-2'
                  autoCorrect={false}
                  autoComplete='off'
                  underlineColorAndroid='transparent'
                />
              </View>
            ) : (
              <>
                <Text
                  className={`font-rubik-semiBold text-3xl text-TextColorPrimary ${property?.is_sold && 'line-through'}`}>
                  {property?.title}
                </Text>
                <View className='mt-3'>
                  <Text className='font-rubik-regular text-lg leading-6 text-TextColorPrimary'>
                    {descriptionText}
                  </Text>
                  {isLongDescription && (
                    <Text
                      onPress={() => setExpanded(!expanded)}
                      className={`mt-1 font-rubik-medium text-xl leading-6 ${expanded ? 'text-primaryGrn opacity-35' : 'text-SecondaryOrg'}`}>
                      {expanded ? 'Read Less' : 'Read More'}
                    </Text>
                  )}
                </View>
                <Text className='text-SecondaryOrg font-rubik-semiBold text-3xl text-right my-4'>
                  {property?.price !== undefined
                    ? formatPrice(property?.price)
                    : 'Not Available'}
                </Text>
              </>
            )}

            {/* Badges */}
            {isEditing ? (
              <>
                <View className='flex-row items-center justify-around my-3 py-3 rounded-2xl bg-gray-100'>
                  <Badge value={form.type} icon='home' />
                  <Divider />
                  <StepBadge
                    icon='bed'
                    value={form.bedrooms}
                    onChange={v => updateForm({ bedrooms: v })}
                  />
                  <Divider />
                  <StepBadge
                    FontAwesomeicon='toilet'
                    value={form.bathrooms}
                    onChange={v => updateForm({ bathrooms: v })}
                  />
                  <Divider />
                  <AreaBadge
                    value={form.areaSqm}
                    onChange={v => updateForm({ areaSqm: digits(v) })}
                  />
                </View>
                <View className='flex-row flex-wrap gap-3 mb-3'>
                  {typeOptions.map(t => {
                    const selected = form.type === t
                    return (
                      <TouchableOpacity
                        key={t}
                        activeOpacity={0.7}
                        onPress={() => updateForm({ type: t })}
                        style={[
                          {
                            borderWidth: 1.5,
                            borderColor: '#18685f',
                            borderRadius: 24,
                            boxShadow: '0px 1px 3px rgba(0,0,0,0.25)',
                          },
                          selected && { backgroundColor: '#18685f' },
                        ]}
                        className='px-4 py-2.5'>
                        <Text
                          className={`font-rubik-medium capitalize ${
                            selected ? 'text-white' : 'text-TextColorPrimary'
                          }`}>
                          {t}
                        </Text>
                      </TouchableOpacity>
                    )
                  })}
                </View>
              </>
            ) : (
              <View className='flex-row items-center justify-around my-3 py-3 rounded-2xl bg-gray-100'>
                <Badge value={property?.type ?? ''} icon='home' />
                <Divider />
                <Badge value={property?.bedrooms ?? 0} icon='bed' />
                <Divider />
                <Badge
                  value={property?.bathrooms ?? 0}
                  FontAwesomeicon='toilet'
                />
                <Divider />
                <Badge value={`${property?.area_sqm ?? 0}m²`} icon='expand' />
              </View>
            )}

            {/* Address + coordinates (edit mode only) */}
            {isEditing && (
              <View className='gap-2 mt-2 mb-2'>
                <Text className='text-xl font-rubik-semiBold text-TextColorPrimary'>
                  Location
                </Text>
                <Field
                  label='Address'
                  value={form.address}
                  onChangeText={v => updateForm({ address: v })}
                  placeholder='Street and building'
                />
                <Field
                  label='City'
                  value={form.city}
                  onChangeText={v => updateForm({ city: v })}
                  placeholder='e.g. Dubai'
                />
                <View className='flex-row gap-4'>
                  <View className='flex-1'>
                    <Field
                      label='Latitude'
                      value={form.latitude}
                      onChangeText={v => updateForm({ latitude: decimal(v) })}
                      onEndEditing={() => commitCoords()}
                      keyboardType={
                        Platform.OS === 'ios'
                          ? 'numbers-and-punctuation'
                          : 'decimal-pad'
                      }
                      placeholder='25.2048'
                      autoCorrect={false}
                      autoComplete='off'
                      underlineColorAndroid='transparent'
                    />
                  </View>
                  <View className='flex-1'>
                    <Field
                      label='Longitude'
                      value={form.longitude}
                      onChangeText={v => updateForm({ longitude: decimal(v) })}
                      onEndEditing={() => commitCoords()}
                      keyboardType={
                        Platform.OS === 'ios'
                          ? 'numbers-and-punctuation'
                          : 'decimal-pad'
                      }
                      placeholder='55.2708'
                      autoCorrect={false}
                      autoComplete='off'
                      underlineColorAndroid='transparent'
                    />
                  </View>
                </View>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={handleDetectLocation}
                  disabled={detecting}
                  className='flex-row items-center gap-2 self-start ml-3 mt-1'>
                  {detecting ? (
                    <ActivityIndicator size='small' color='#FF714C' />
                  ) : (
                    <Ionicons name='locate' size={20} color='#FF714C' />
                  )}
                  <Text className='font-rubik-semiBold text-SecondaryOrg'>
                    {detecting ? 'Detecting…' : 'Use my current location'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            <View
              className='mt-4 mb-3 h-80 overflow-hidden rounded-[20px] bg-gray-100'
              style={{ boxShadow: '0px 0px 5px rgba(0,0,0,0.2)' }}>
              {isEditing && !editCoords ? (
                <View className='flex-1 items-center justify-center px-8'>
                  <Text className='text-center font-rubik-regular text-SecondaryGry'>
                    Enter valid coordinates to preview the map.
                  </Text>
                </View>
              ) : (
                <>
                  {mapReady ? (
                    <WebView
                      key={`${mapKey}-${latitude},${longitude}`}
                      source={{ uri: mapUrl }}
                      nestedScrollEnabled
                      onError={e => console.log('Map error:', e.nativeEvent)}
                      onHttpError={e =>
                        console.log('Map HTTP error:', e.nativeEvent.statusCode)
                      }
                    />
                  ) : (
                    <View className='flex-1 items-center justify-center'>
                      <ActivityIndicator color='#FF714C' />
                    </View>
                  )}

                  <TouchableOpacity
                    onPress={() => setMapKey(k => k + 1)}
                    hitSlop={8}
                    className='absolute right-3 top-3 h-10 w-10 items-center justify-center rounded-full bg-white'
                    style={{ boxShadow: '0px 2px 4px rgba(0,0,0,0.3)' }}>
                    <Ionicons name='locate' size={22} color='#0D3C36' />
                  </TouchableOpacity>
                </>
              )}
            </View>

            {isEditing ? (
              <>
                <Field
                  label='Realtor WhatsApp'
                  value={form.realtorNumber}
                  onChangeText={v => updateForm({ realtorNumber: digits(v) })}
                  keyboardType='phone-pad'
                  placeholder='971501234567'
                  hint='Country code first, digits only, no + or spaces.'
                  autoCorrect={false}
                  autoComplete='off'
                  underlineColorAndroid='transparent'
                />

                <View className='gap-3 mt-5'>
                  <ToggleRow
                    title='Featured property'
                    description='Shown in the carousel on the home screen.'
                    value={form.isFeatured}
                    onChange={v => updateForm({ isFeatured: v })}
                  />
                  <ToggleRow
                    title='Sold'
                    description='Marks the property as sold.'
                    value={form.isSold}
                    onChange={v => updateForm({ isSold: v })}
                  />
                </View>

                <View className='mt-6 mb-6'>
                  <CustomButton
                    title={saving ? 'Saving…' : 'Save Changes'}
                    onPress={handleSave}
                    containerStyles={`bg-primaryGrn rounded-[18px] ${canSave ? '' : 'opacity-60'}`}
                  />
                </View>
              </>
            ) : (
              <>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() =>
                    router.push({
                      pathname: '/(root)/property/map',
                      params: {
                        latitude: String(latitude),
                        longitude: String(longitude),
                        title: property?.title ?? '',
                      },
                    })
                  }
                  className='flex-row items-center justify-center gap-2 mb-5 py-3 rounded-2xl bg-primaryGrn'>
                  <Ionicons name='map-outline' size={22} color='white' />
                  <Text className='font-rubik-semiBold text-lg text-white'>
                    View full map
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={handleWhatsAppInquiry}
                  disabled={isDisabled}
                  className={`flex-row items-center justify-center gap-2 mb-5 py-3 rounded-2xl bg-green-500 ${
                    isDisabled ? 'opacity-50' : ''
                  }`}>
                  <Ionicons name='logo-whatsapp' size={22} color='white' />
                  <Text className='font-rubik-semiBold text-lg text-white'>
                    Contact By Whatsapp
                  </Text>
                </TouchableOpacity>
                {isAdmin && (
                  <View className='flex-row justify-evenly gap-2'>
                    <TouchableOpacity
                      onPress={handleDelete}
                      className='flex-row items-center justify-center gap-2 mb-5 py-3 px-5 rounded-2xl bg-red-500'>
                      <Ionicons name='trash-outline' size={25} color='white' />
                      <Text className='font-rubik-semiBold text-lg text-white'>
                        Delete
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleToggleSold}
                      className={`flex-row items-center justify-center gap-2 mb-5 py-3 px-5 rounded-2xl ${
                        property?.is_sold ? 'bg-primaryGrn' : 'bg-green-500'
                      }`}>
                      <Ionicons
                        name={property?.is_sold ? 'refresh' : 'checkmark-done'}
                        size={25}
                        color='white'
                      />
                      <Text className='font-rubik-semiBold text-lg text-white'>
                        {property?.is_sold ? 'Unmark As Sold' : 'Mark As Sold'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <ImageViewing
        images={viewerImages}
        imageIndex={currentImageIndex}
        visible={imageViewerVisible}
        onRequestClose={() => setImageViewerVisible(false)}
        HeaderComponent={({ imageIndex }) => (
          <View className='flex-row items-center justify-between px-5 pt-4'>
            <View className='bg-black/60 px-3 py-1.5 rounded-full'>
              <Text className='text-white font-rubik-semiBold text-base'>
                {imageIndex + 1} / {viewerImages.length}
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => setImageViewerVisible(false)}
              className='w-10 h-10 rounded-full bg-black/60 items-center justify-center'>
              <Ionicons name='close' size={24} color='white' />
            </TouchableOpacity>
          </View>
        )}
      />
    </SafeAreaView>
  )
}

// ─── Small components ───

const Divider = () => (
  <View className='w-[1.5px] h-9 rounded-full bg-primaryGrn opacity-30' />
)

const Badge = ({
  value,
  icon,
  FontAwesomeicon,
}: {
  value: number | string
  FontAwesomeicon?: keyof typeof FontAwesome5.glyphMap
  icon?: keyof typeof Ionicons.glyphMap
}) => (
  <View className='items-center'>
    {!!icon && <Ionicons name={icon} size={28} color={'#0D3C36'} />}
    {!!FontAwesomeicon && (
      <FontAwesome5 name={FontAwesomeicon} size={26} color={'#0D3C36'} />
    )}
    <Text className='font-rubik-semiBold text-lg capitalize'>{value}</Text>
  </View>
)

const StepBadge = ({
  value,
  onChange,
  icon,
  FontAwesomeicon,
}: {
  value: number
  onChange: (v: number) => void
  FontAwesomeicon?: keyof typeof FontAwesome5.glyphMap
  icon?: keyof typeof Ionicons.glyphMap
}) => (
  <View className='items-center'>
    {!!icon && <Ionicons name={icon} size={28} color={'#0D3C36'} />}
    {!!FontAwesomeicon && (
      <FontAwesome5 name={FontAwesomeicon} size={26} color={'#0D3C36'} />
    )}
    <View className='flex-row items-center'>
      <TouchableOpacity
        hitSlop={8}
        onPress={() => onChange(Math.max(1, value - 1))}>
        <Ionicons name='remove-circle-outline' size={22} color='#18685f' />
      </TouchableOpacity>
      <Text className='font-rubik-semiBold text-lg w-6 text-center'>
        {value}
      </Text>
      <TouchableOpacity hitSlop={8} onPress={() => onChange(value + 1)}>
        <Ionicons name='add-circle-outline' size={22} color='#18685f' />
      </TouchableOpacity>
    </View>
  </View>
)

const AreaBadge = ({
  value,
  onChange,
}: {
  value: string
  onChange: (v: string) => void
}) => (
  <View className='items-center'>
    <Ionicons name='expand' size={28} color={'#0D3C36'} />
    <View className='flex-row items-center'>
      <TextInput
        autoCorrect={false}
        autoComplete='off'
        underlineColorAndroid='transparent'
        value={value}
        onChangeText={onChange}
        keyboardType='number-pad'
        placeholder='0'
        placeholderTextColor='#A0A1A0'
        selectionColor='#FF714C'
        maxLength={6}
        style={{
          borderWidth: 1.2,
          borderColor: '#18685f',
          borderRadius: 10,
          backgroundColor: 'white',
          minWidth: 52,
          paddingHorizontal: 6,
          paddingVertical: 2,
          marginRight: 2,
        }}
        className='font-rubik-semiBold text-lg text-center text-TextColorPrimary'
      />
      <Text className='font-rubik-semiBold text-lg'>m²</Text>
    </View>
  </View>
)

interface FieldProps extends TextInputProps {
  label: string
  hint?: string
  textClassName?: string
}

const Field = ({
  label,
  hint,
  multiline,
  textClassName = 'text-lg font-rubik-regular text-TextColorPrimary',
  ...props
}: FieldProps) => (
  <View className='mt-3'>
    <View className='absolute px-1 bg-white z-10' style={{ top: -9, left: 14 }}>
      <Text className='font-rubik-medium text-xs text-primaryGrn'>{label}</Text>
    </View>
    <TextInput
      autoCorrect={false}
      autoComplete='off'
      underlineColorAndroid='transparent'
      {...props}
      multiline={multiline}
      style={[
        FIELD_STYLE,
        multiline && {
          minHeight: 130,
          paddingTop: 16,
          textAlignVertical: 'top',
        },
      ]}
      className={`px-5 min-h-14 ${textClassName}`}
      placeholderTextColor='#A0A1A0'
      selectionColor='#FF714C'
    />
    {hint ? (
      <Text className='font-rubik-light text-xs text-SecondaryGry mt-1 ml-3'>
        {hint}
      </Text>
    ) : null}
  </View>
)

const ToggleRow = ({
  title,
  description,
  value,
  onChange,
}: {
  title: string
  description: string
  value: boolean
  onChange: (v: boolean) => void
}) => (
  <View
    style={FIELD_STYLE}
    className='flex-row items-center justify-between px-5 py-3'>
    <View className='flex-1 mr-4'>
      <Text className='font-rubik-semiBold text-base text-TextColorPrimary'>
        {title}
      </Text>
      <Text className='font-rubik-light text-xs text-SecondaryGry mt-0.5'>
        {description}
      </Text>
    </View>
    <Switch
      value={value}
      onValueChange={onChange}
      trackColor={{ false: '#A0A1A0', true: '#18685f' }}
      thumbColor='white'
    />
  </View>
)
