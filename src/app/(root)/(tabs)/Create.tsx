import { useSupabase } from '@/hooks/useSupabase'
import CustomButton from '@/src/components/CustomButton'
import Ionicons from '@expo/vector-icons/Ionicons'
import * as ImagePicker from 'expo-image-picker'
import * as Location from 'expo-location'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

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
] as const
type PropertyType = (typeof TYPES)[number]

// Same look as the inputs / chips in FiltersModal
const FIELD_STYLE = {
  borderWidth: 1.2,
  borderColor: '#18685f',
  borderRadius: 18,
  boxShadow: '0px 1px 3px rgba(0,0,0,0.25)',
} as const

interface Photo {
  url: string // public URL saved in the database
  preview: string // local uri for instant preview
}

interface FormState {
  title: string
  description: string
  price: string
  type: PropertyType
  bedrooms: number
  bathrooms: number
  areaSqm: string
  address: string
  city: string
  latitude: string
  longitude: string
  realtorNumber: string
  isFeatured: boolean
  photos: Photo[]
}

const INITIAL_FORM: FormState = {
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
  photos: [],
}

// ─── Small UI pieces (outside the screen so they keep their state) ───

interface FieldProps extends TextInputProps {
  label: string
  hint?: string
}

const Field = ({ label, hint, multiline, ...props }: FieldProps) => (
  <View className='mt-2'>
    <View
      className='absolute px-1 bg-primary z-10'
      style={{ top: -9, left: 14 }}>
      <Text className='font-rubik-medium text-xs text-primaryGrn'>{label}</Text>
    </View>
    <TextInput
      {...props}
      multiline={multiline}
      style={[
        FIELD_STYLE,
        multiline && {
          minHeight: 110,
          paddingTop: 16,
          textAlignVertical: 'top',
        },
      ]}
      className='text-TextColorPrimary text-lg px-5 min-h-14 font-rubik-regular'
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

const Counter = ({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (v: number) => void
}) => (
  <View className='flex-1 mt-2'>
    <View
      className='absolute px-1 bg-primary z-10'
      style={{ top: -9, left: 14 }}>
      <Text className='font-rubik-medium text-xs text-primaryGrn'>{label}</Text>
    </View>
    <View
      style={FIELD_STYLE}
      className='flex-row items-center justify-between min-h-14 px-2'>
      <TouchableOpacity
        hitSlop={8}
        onPress={() => onChange(Math.max(1, value - 1))}
        className='w-10 h-10 items-center justify-center'>
        <Ionicons name='remove' size={22} color='#0D3C36' />
      </TouchableOpacity>
      <Text className='font-rubik-semiBold text-lg text-TextColorPrimary'>
        {value}
      </Text>
      <TouchableOpacity
        hitSlop={8}
        onPress={() => onChange(value + 1)}
        className='w-10 h-10 items-center justify-center'>
        <Ionicons name='add' size={22} color='#0D3C36' />
      </TouchableOpacity>
    </View>
  </View>
)

const SectionTitle = ({ children }: { children: string }) => (
  <Text className='text-xl font-rubik-semiBold text-TextColorPrimary mb-2'>
    {children}
  </Text>
)

// ─── Screen ───

export default function CreateProperty() {
  const router = useRouter()
  const authSupabase = useSupabase()

  const [form, setForm] = useState<FormState>(INITIAL_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [uploadingImages, setUploadingImages] = useState(false)
  const [detectingLocation, setDetectingLocation] = useState(false)

  const updateForm = (fields: Partial<FormState>) =>
    setForm(prev => ({ ...prev, ...fields }))

  // Keep only digits (price, area, phone)
  const digits = (text: string) => text.replace(/[^0-9]/g, '')
  // Keep a signed decimal number (coordinates)
  const decimal = (text: string) =>
    text.replace(/[^0-9.-]/g, '').replace(/(?!^)-/g, '')

  // ─── Photos ───
  const handlePickImages = async () => {
    const remaining = MAX_IMAGES - form.photos.length
    if (remaining <= 0 || uploadingImages) return

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.7,
      base64: true,
    })
    if (result.canceled) return

    setUploadingImages(true)
    const added: Photo[] = []
    let failed = 0

    try {
      for (const asset of result.assets) {
        try {
          const mime = asset.mimeType ?? 'image/jpeg'
          const ext = mime.split('/')[1] ?? 'jpg'
          const filename = `property_${Date.now()}_${Math.random()
            .toString(36)
            .slice(2)}.${ext}`

          // fetch(uri).arrayBuffer() uploads an empty file in React Native,
          // so decode the base64 from the picker into real bytes instead.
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

          added.push({ url: data.publicUrl, preview: asset.uri })
        } catch (err) {
          console.error('Upload error:', err)
          failed++
        }
      }
    } finally {
      // functional update: never overwrite photos with a stale copy
      setForm(prev => ({ ...prev, photos: [...prev.photos, ...added] }))
      setUploadingImages(false)
    }

    if (failed > 0) {
      Alert.alert(
        'Upload failed',
        `${failed} image${failed > 1 ? 's' : ''} could not be uploaded. Check your connection and try again.`,
      )
    }
  }

  const handleRemoveImage = (index: number) =>
    updateForm({ photos: form.photos.filter((_, i) => i !== index) })

  // ─── Location ───
  const handleDetectLocation = async () => {
    setDetectingLocation(true)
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
      updateForm({
        latitude: String(location.coords.latitude),
        longitude: String(location.coords.longitude),
      })
    } catch {
      Alert.alert(
        'Could not detect location',
        'Enter the coordinates manually.',
      )
    } finally {
      setDetectingLocation(false)
    }
  }

  // ─── Submit ───
  const handleSubmit = async () => {
    if (submitting || uploadingImages) return

    const fail = (message: string) => Alert.alert('Check the form', message)

    if (!form.title.trim()) return fail('Add a title.')

    const price = Number(form.price)
    if (!form.price || isNaN(price) || price < MIN_PRICE)
      return fail('Enter a price greater than 0.')
    if (price > MAX_PRICE)
      return fail(`Price cannot exceed AED ${MAX_PRICE.toLocaleString('en-US')}.`)

    const area = Number(form.areaSqm)
    if (!form.areaSqm || isNaN(area) || area <= 0)
      return fail('Enter the area in square meters.')

    if (!form.address.trim()) return fail('Add the street address.')
    if (!form.city.trim()) return fail('Add the city.')

    const lat = Number(form.latitude)
    const lng = Number(form.longitude)
    if (
      !form.latitude ||
      !form.longitude ||
      isNaN(lat) ||
      isNaN(lng) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180
    )
      return fail(
        'Add valid coordinates. Tap "Detect" or enter latitude and longitude.',
      )

    if (form.realtorNumber.length < 8 || form.realtorNumber.length > 15)
      return fail(
        'Enter the realtor WhatsApp number with country code, digits only.',
      )

    if (form.photos.length === 0) return fail('Add at least one photo.')

    setSubmitting(true)
    try {
      const { error } = await authSupabase.from('properties').insert({
        title: form.title.trim(),
        description: form.description.trim(),
        price,
        type: form.type,
        bedrooms: form.bedrooms,
        bathrooms: form.bathrooms,
        area_sqm: area,
        address: form.address.trim(),
        city: form.city.trim(),
        latitude: lat,
        longitude: lng,
        images: form.photos.map(p => p.url),
        realtor_number: form.realtorNumber,
        is_featured: form.isFeatured,
        is_sold: false,
      })
      if (error) throw error

      setForm(INITIAL_FORM)
      Alert.alert('Property listed', 'It now appears on the home screen.', [
        { text: 'OK', onPress: () => router.replace('/(root)/(tabs)/Home') },
      ])
    } catch (err) {
      console.error('Create property error:', err)
      Alert.alert(
        'Could not list the property',
        'Check your connection and try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const busy = submitting || uploadingImages

  return (
    <SafeAreaView className='flex-1 bg-primary'>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className='flex-1'>
        <ScrollView
          contentContainerStyle={{ paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps='handled'>
          <Text className='text-2xl font-rubik-semiBold text-TextColorPrimary ml-9 mt-3 mb-6'>
            Add Property
          </Text>

          <View className='px-7 gap-7'>
            {/* Photos */}
            <View>
              <SectionTitle>Photos</SectionTitle>
              <Text className='font-rubik-light text-xs text-SecondaryGry mb-3 ml-1'>
                Up to {MAX_IMAGES}. The first photo is the cover.
              </Text>
              <View className='flex-row flex-wrap gap-4 pl-1'>
                {form.photos.map((photo, index) => (
                  <View key={photo.url} className='relative'>
                    <Image
                      source={{ uri: photo.preview }}
                      className='w-24 h-24'
                      style={{ borderRadius: 18 }}
                      resizeMode='cover'
                    />
                    {index === 0 && (
                      <View
                        className='absolute bottom-0 left-0 px-2.5 py-0.5'
                        style={{
                          backgroundColor: 'rgba(13, 60, 54, 0.7)',
                          borderTopRightRadius: 12,
                          borderBottomLeftRadius: 18,
                        }}>
                        <Text className='font-rubik-semiBold text-xs text-white'>
                          Cover
                        </Text>
                      </View>
                    )}
                    <TouchableOpacity
                      hitSlop={8}
                      onPress={() => handleRemoveImage(index)}
                      className='absolute -top-2 -right-2 w-6 h-6 rounded-full bg-SecondaryOrg items-center justify-center'>
                      <Ionicons name='close' size={14} color='white' />
                    </TouchableOpacity>
                  </View>
                ))}

                {form.photos.length < MAX_IMAGES && (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={handlePickImages}
                    disabled={uploadingImages}
                    style={{ ...FIELD_STYLE, borderStyle: 'dashed' }}
                    className='w-24 h-24 items-center justify-center'>
                    {uploadingImages ? (
                      <ActivityIndicator size='small' color='#FF714C' />
                    ) : (
                      <>
                        <Ionicons
                          name='camera-outline'
                          size={26}
                          color='#18685f'
                        />
                        <Text className='font-rubik-medium text-xs text-primaryGrn mt-1'>
                          Add photos
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Basics */}
            <View className='gap-3'>
              <SectionTitle>Details</SectionTitle>
              <Field
                label='Title'
                placeholder='e.g. Lumina House'
                value={form.title}
                onChangeText={v => updateForm({ title: v })}
              />
              <Field
                label='Description'
                placeholder='What makes this property special?'
                value={form.description}
                onChangeText={v => updateForm({ description: v })}
                multiline
              />
              <Field
                label='Price (AED)'
                placeholder='e.g. 1500000'
                value={form.price}
                onChangeText={v => updateForm({ price: digits(v) })}
                keyboardType='number-pad'
                autoCorrect={false}
                autoComplete='off'
                underlineColorAndroid={'transparent'}
              />
              <Field
                label='Area (m²)'
                placeholder='e.g. 325'
                value={form.areaSqm}
                onChangeText={v => updateForm({ areaSqm: digits(v) })}
                keyboardType='number-pad'
                autoCorrect={false}
                autoComplete='off'
                underlineColorAndroid={'transparent'}
              />
            </View>

            {/* Type */}
            <View>
              <SectionTitle>Property Type</SectionTitle>
              <View className='flex-row flex-wrap gap-3 pl-3'>
                {TYPES.map(t => {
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
                      className='p-3'>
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
            </View>

            {/* Rooms */}
            <View>
              <SectionTitle>Rooms</SectionTitle>
              <View className='flex-row gap-5 px-3'>
                <Counter
                  label='Bedrooms'
                  value={form.bedrooms}
                  onChange={v => updateForm({ bedrooms: v })}
                />
                <Counter
                  label='Bathrooms'
                  value={form.bathrooms}
                  onChange={v => updateForm({ bathrooms: v })}
                />
              </View>
            </View>

            {/* Location */}
            <View className='gap-3'>
              <SectionTitle>Location</SectionTitle>
              <Field
                label='Address'
                placeholder='Street and building'
                value={form.address}
                onChangeText={v => updateForm({ address: v })}
                
              />
              <Field
                label='City'
                placeholder='e.g. Dubai'
                value={form.city}
                onChangeText={v => updateForm({ city: v })}
              />
              <View className='flex-row gap-4'>
                <View className='flex-1'>
                  <Field
                    label='Latitude'
                    placeholder='25.2048'
                    value={form.latitude}
                    onChangeText={v => updateForm({ latitude: decimal(v) })}
                    keyboardType='numbers-and-punctuation'
                    autoCorrect={false}
                autoComplete='off'
                underlineColorAndroid={'transparent'}
                  />
                </View>
                <View className='flex-1'>
                  <Field
                    label='Longitude'
                    placeholder='55.2708'
                    value={form.longitude}
                    onChangeText={v => updateForm({ longitude: decimal(v) })}
                    keyboardType='numbers-and-punctuation'
                    autoCorrect={false}
                autoComplete='off'
                underlineColorAndroid={'transparent'}
                  />
                </View>
              </View>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handleDetectLocation}
                disabled={detectingLocation}
                className='flex-row items-center gap-2 self-start ml-3'>
                {detectingLocation ? (
                  <ActivityIndicator size='small' color='#FF714C' />
                ) : (
                  <Ionicons name='locate' size={20} color='#FF714C' />
                )}
                <Text className='font-rubik-semiBold text-SecondaryOrg'>
                  {detectingLocation
                    ? 'Detecting…'
                    : 'Use my current location'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Contact */}
            <View className='gap-3'>
              <SectionTitle>Contact</SectionTitle>
              <Field
                label='Realtor WhatsApp'
                placeholder='971501234567'
                value={form.realtorNumber}
                onChangeText={v => updateForm({ realtorNumber: digits(v) })}
                keyboardType='phone-pad'
                hint='Country code first, digits only, no + or spaces.'
                autoCorrect={false}
                autoComplete='off'
                underlineColorAndroid={'transparent'}
              />
            </View>

            {/* Featured */}
            <View
              style={FIELD_STYLE}
              className='flex-row items-center justify-between px-5 py-3'>
              <View className='flex-1 mr-4'>
                <Text className='font-rubik-semiBold text-base text-TextColorPrimary'>
                  Featured property
                </Text>
                <Text className='font-rubik-light text-xs text-SecondaryGry mt-0.5'>
                  Shown in the carousel on the home screen.
                </Text>
              </View>
              <Switch
                value={form.isFeatured}
                onValueChange={v => updateForm({ isFeatured: v })}
                trackColor={{ false: '#A0A1A0', true: '#18685f' }}
                thumbColor='white'
              />
            </View>

            <CustomButton
              title={submitting ? 'Listing…' : 'List Property'}
              onPress={handleSubmit}
              containerStyles={`bg-primaryGrn rounded-[18px] ${busy ? 'opacity-60' : ''}`}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}