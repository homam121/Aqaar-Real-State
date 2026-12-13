import useUserSync from '@/hooks/useUserSync'
import { useAuth } from '@clerk/clerk-expo'
import { Redirect } from 'expo-router'
import { Stack } from 'expo-router/js-stack'
import { ActivityIndicator, View } from 'react-native'

export default function App() {
  const { isSignedIn, isLoaded } = useAuth()

  useUserSync()

  if (!isLoaded)
    return (
      <View className='flex-1 items-center justify-center bg-primary'>
        <ActivityIndicator size='large' color={'#FF714C'} />
      </View>
    )

  if (!isSignedIn) return <Redirect href='/sign-in' />

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'default',
        cardStyle: { backgroundColor: '#E8E8E8' },
        cardShadowEnabled: false,
        cardOverlayEnabled: false,
      }}>
      <Stack.Screen
        name='property/[id]'
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name='property/map'
        options={{ animation: 'slide_from_bottom' }}
      />
    </Stack>
  )
}