import { useUserStore } from '@/store/userStore'
import { useAuth, useUser } from '@clerk/clerk-expo'
import Ionicons from '@expo/vector-icons/Ionicons'
import * as ImagePicker from 'expo-image-picker'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

// Fill in your support email. While it is empty, the item shows "Coming soon".
const SUPPORT_EMAIL = ''

// One shadow for every card, so they all sit at the same height
const CARD_SHADOW = { boxShadow: '0px 2px 6px rgba(0,0,0,0.18)' } as const

export default function Profile() {
  const { user, isLoaded } = useUser()
  const { signOut } = useAuth()
  const router = useRouter()
  const isAdmin = useUserStore(state => state.isAdmin)
  const setAvatarUrl = useUserStore(state => state.setAvatarUrl)
  const [isUpdating, setIsUpdating] = useState(false)

  useEffect(() => {
    if (user?.imageUrl) {
      setAvatarUrl(user.imageUrl)
    }
  }, [user?.imageUrl, setAvatarUrl])

  const handleUpdateProfileImage = async () => {
    if (!user || isUpdating) return
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: 'images',
        allowsEditing: true,
        aspect:[1,1],
        quality: 0.7,
        base64: true,
      })
      if (result.canceled) return

      const asset = result.assets[0]
      if (!asset.base64) throw new Error('Picker returned no image data')

      setIsUpdating(true)
      const mime = asset.mimeType ?? 'image/jpeg'
      const updatedUser = await user.setProfileImage({
        file: `data:${mime};base64,${asset.base64}`,
      })
      if (updatedUser?.publicUrl) {
        setAvatarUrl(updatedUser.publicUrl)
      }
    } catch (error) {
      console.error('Error updating profile image:', error)
      Alert.alert(
        'Could not update photo',
        'Check your connection and try again.',
      )
    } finally {
      setIsUpdating(false)
    }
  }

  const handleSignOut = () => {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          try {
            await signOut()
            setAvatarUrl(null)
            router.replace('/(auth)/sign-in')
          } catch (error) {
            console.error('Error signing out:', error)
            Alert.alert('Error', 'Could not sign out. Please try again.')
          }
        },
      },
    ])
  }

  const handleSupport = () => {
    if (!SUPPORT_EMAIL) {
      Alert.alert('Coming soon', 'Support contact is not set up yet.')
      return
    }
    Linking.openURL(
      `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Help & Support - Aqaar')}`,
    )
  }

  if (!isLoaded || !user) {
    return (
      <SafeAreaView className='flex-1 items-center justify-center bg-primary'>
        <ActivityIndicator size='large' color='#FF714C' />
      </SafeAreaView>
    )
  }

  const email = user.primaryEmailAddress?.emailAddress ?? ''
  const fullName =
    [user.firstName, user.lastName].filter(Boolean).join(' ') ||
    user.username ||
    email.split('@')[0] ||
    'Welcome'

  return (
    <SafeAreaView className='flex-1 bg-primary'>
      {/* One horizontal inset (px-7) and one vertical rhythm (gap-6) for everything */}
      <ScrollView
        contentContainerClassName='grow gap-6 px-7 pb-28 pt-3'
        showsVerticalScrollIndicator={false}>
        <Text className='font-rubik-semiBold text-2xl text-TextColorPrimary'>
          Profile
        </Text>

        {/* Hero card */}
        <View className='rounded-[28px] bg-primaryGrn' style={CARD_SHADOW}>
          <View className='items-center overflow-hidden rounded-[28px] px-6 pb-7 pt-8'>
            <View className='absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/10' />
            <View className='absolute -bottom-16 -left-12 h-40 w-40 rounded-full bg-white/5' />

            <View className='relative'>
              <View
                className='rounded-full bg-white p-1'
                style={{ boxShadow: '0px 4px 10px rgba(0,0,0,0.3)' }}>
                <Image
                  source={{ uri: user.imageUrl }}
                  className='h-28 w-28 rounded-full bg-gray-200'
                />
              </View>
              <TouchableOpacity
                onPress={handleUpdateProfileImage}
                disabled={isUpdating}
                hitSlop={8}
                className='absolute bottom-0 right-0 h-10 w-10 items-center justify-center rounded-full bg-SecondaryOrg'
                style={{ boxShadow: '0px 2px 4px rgba(0,0,0,0.3)' }}>
                {isUpdating ? (
                  <ActivityIndicator size='small' color='white' />
                ) : (
                  <Ionicons name='camera' size={20} color='white' />
                )}
              </TouchableOpacity>
            </View>

            <Text
              numberOfLines={1}
              className='mt-4 font-rubik-semiBold text-2xl text-white'>
              {fullName}
            </Text>
            {!!email && (
              <Text
                numberOfLines={1}
                className='mt-1 font-rubik-regular text-base text-white/70'>
                {email}
              </Text>
            )}

            {/* Same badge shape used for "Cover" and the property type */}
            {isAdmin && (
              <View className='mt-4 flex-row items-center gap-1.5 rounded-bl-2xl rounded-tr-2xl bg-white/20 px-4 py-1'>
                <Ionicons name='shield-checkmark' size={14} color='white' />
                <Text className='font-rubik-semiBold text-sm text-white'>
                  Admin
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Account */}
        <View className='gap-3'>
          <Text className='font-rubik-semiBold text-xl text-TextColorPrimary'>
            Account
          </Text>
          <MenuItem
            icon='bookmark-outline'
            label='Saved Properties'
            onPress={() => router.push('/(root)/(tabs)/Saved')}
          />
          <MenuItem
            icon='notifications-outline'
            label='Notifications'
            onPress={() =>
              Alert.alert('Coming soon', 'Notifications are coming soon.')
            }
          />
          <MenuItem
            icon='settings-outline'
            label='Settings'
            onPress={() =>
              Alert.alert('Coming soon', 'Settings are coming soon.')
            }
          />
          <MenuItem
            icon='help-circle-outline'
            label='Help & Support'
            onPress={handleSupport}
          />
        </View>

        {/* Same row shape as the menu, only the color says "destructive" */}
        <MenuItem
          destructive
          icon='log-out-outline'
          label='Sign Out'
          onPress={handleSignOut}
        />
      </ScrollView>
    </SafeAreaView>
  )
}

function MenuItem({
  icon,
  label,
  onPress,
  destructive,
}: {
  icon: keyof typeof Ionicons.glyphMap
  label: string
  onPress: () => void
  destructive?: boolean
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      className='flex-row items-center gap-4 rounded-[28px] bg-white p-3.5'
      style={CARD_SHADOW}>
      <View
        className={`h-12 w-12 items-center justify-center rounded-2xl ${
          destructive ? 'bg-red-500/10' : 'bg-primaryGrn/10'
        }`}>
        <Ionicons
          name={icon}
          size={24}
          color={destructive ? '#EF4444' : '#18685f'}
        />
      </View>
      <Text
        className={`flex-1 font-rubik-medium text-lg ${
          destructive ? 'text-red-500' : 'text-TextColorPrimary'
        }`}>
        {label}
      </Text>
      {!destructive && (
        <Ionicons
          name='chevron-forward'
          size={20}
          color='#A0A1A0'
          style={{ marginRight: 6 }}
        />
      )}
    </TouchableOpacity>
  )
}
