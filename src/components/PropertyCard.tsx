import useSavedProperty from '@/hooks/useSavedProperty'
import { formatPrice } from '@/lib/utils'
import Entypo from '@expo/vector-icons/Entypo'
import FontAwesome5 from '@expo/vector-icons/FontAwesome5'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import {
  ActivityIndicator,
  Image,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { PropertyProps } from '../types/types'

interface PropertyCardProps {
  item: PropertyProps
  showDescription?: boolean
  showArea?: boolean
  showUnsaveButton?: boolean
  onUnsave?: () => void
}

const PropertyCard = ({
  item,
  showDescription,
  showArea,
  showUnsaveButton,
  onUnsave,
}: PropertyCardProps) => {
  const router = useRouter()
  const { isSaved, saveLoading, toggleSave } = useSavedProperty(
    item.id,
    onUnsave,
  )
  return (
    <TouchableOpacity
  className={`gap-3 ${item.is_sold ? 'bg-[#ffffffe7]' : 'bg-white'} justify-between`}
  style={[
    {
      borderTopLeftRadius: 125,
      borderTopRightRadius: 16,
      borderBottomLeftRadius: 16,
      borderBottomRightRadius: 16,
      elevation: 4,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 4,
      marginHorizontal: 15,
    },
  ]}
  onPress={() => {
    router.push(`/(root)/property/${item.id}`)
  }}
  activeOpacity={0.7}>
  <View className='flex-row gap-3 px-4 py-2 justify-between'>
    <View
      className='absolute top-0 z-20 right-0 px-4 py-0.5'
      style={{
        backgroundColor: 'rgba(13, 60, 54, 0.7)',
        borderTopRightRadius: 16,
        borderBottomLeftRadius: 16,
        boxShadow: '0px 2px 3px rgba(0,0,0,0.25)',
      }}>
      <Text
        numberOfLines={1}
        className='text-right text-sm color-white font-rubik-semiBold'>
        {item.type}
      </Text>
    </View>

    <View
      className='my-1 relative overflow-hidden'
      style={{
        boxShadow: '0px 2px 5px rgba(0,0,0,0.25)',
        borderRadius: 24,
        justifyContent: 'center',
      }}>
      <Image
        source={{ uri: item.images[0] }}
        className='w-32 h-24 self-center flex-1'
        style={{ borderRadius: 24 }}
        resizeMode='cover'
      />
      {item.is_sold && (
        <View
          pointerEvents='none'
          style={{ borderRadius: 24 }}
          className='absolute inset-0 bg-black/45 items-center justify-center'>
          <View
            style={{
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.3,
              shadowRadius: 3,
              elevation: 4,
            }}
            className='flex-row items-center gap-1.5 bg-primaryGrn px-3 py-1 rounded-full border border-SecondaryOrg/60'>
            <View className='w-1.5 h-1.5 rounded-full bg-SecondaryOrg' />
            <Text className='font-rubik-semiBold text-SecondaryOrg text-xs tracking-widest uppercase'>
              Sold
            </Text>
          </View>
        </View>
      )}
    </View>

    <View className='pl-3 pr-1 pb-1 pt-2 flex-1 justify-between gap-1'>
      <View>
        <View className='flex-row justify-between items-start gap-2'>
          <Text
            numberOfLines={1}
            className={`font-rubik-semiBold text-lg color-TextColorPrimary pt-1 mb-1 pr-16 ${
              item.is_sold ? 'line-through opacity-60' : ''
            }`}>
            {item.title}
          </Text>
        </View>
        <View className={`gap-1 ${item.is_sold ? 'opacity-60' : ''}`}>
          <View className='flex-row'>
            <Entypo name='location' size={14} color='#0D3C36' />
            <Text
              numberOfLines={1}
              className='pl-1 text-sm font-rubik-light color-TextColorPrimary pr-5'>
              {item.address}
            </Text>
          </View>
        </View>
      </View>

      <View
        className={`justify-between pr-2 flex-row ${
          item.is_sold ? 'opacity-60' : ''
        }`}>
        <View className='flex-row gap-3 self-center'>
          <View className='flex-row'>
            <View className='w-5 justify-end'>
              <Ionicons name='bed' size={15} color='#0D3C36' />
            </View>
            <Text className='pl-1 text-sm font-rubik-light'>
              {item.bedrooms}
            </Text>
          </View>
          <View className='flex-row'>
            <View className='w-5 justify-end pl-1'>
              <FontAwesome5 name='toilet' size={14} color='#0D3C36' />
            </View>
            <Text className='pl-1 text-sm font-rubik-light'>
              {item.bathrooms}
            </Text>
          </View>
          <View className='flex-row'>
            <View className='w-5 justify-end'>
              <Ionicons name='resize-sharp' size={15} color='#0D3C36' />
            </View>
            <Text className='text-sm font-rubik-light'>
              {item.area_sqm}m²
            </Text>
          </View>
        </View>
      </View>

      <Text
        className={`text-SecondaryOrg font-rubik-semiBold text-right ${
          item.is_sold ? 'line-through opacity-60' : ''
        }`}>
        {formatPrice(item.price)}
      </Text>
    </View>
  </View>

  {showDescription && (
    <>
      <View className='border-[0.5px] mx-7 opacity-25'></View>
      <Text
        numberOfLines={4}
        className={`px-7 pb-5 text-base font-rubik-regular color-TextColorPrimary ${
          item.is_sold ? 'line-through opacity-60' : ''
        }`}>
        {item.description}
      </Text>
    </>
  )}

  {showUnsaveButton && (
    <View className='w-2/3 self-end'>
      <TouchableOpacity
        activeOpacity={0.8}
        disabled={saveLoading}
        onPress={() => {
          toggleSave()
        }}
        className='flex-row items-center justify-center gap-2 mb-2 py-3 mx-4 rounded-2xl bg-primaryGrn'>
        {saveLoading ? (
          <ActivityIndicator size={24} color='white' />
        ) : (
          <Ionicons name='bookmark-outline' size={24} color='white' />
        )}
        <Text
          numberOfLines={1}
          className='font-rubik-semiBold text-lg text-white'>
          Remove
        </Text>
      </TouchableOpacity>
    </View>
  )}
</TouchableOpacity>

  )
}

export default PropertyCard
