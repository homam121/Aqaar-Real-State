import useUserSync from '@/hooks/useUserSync'
import { useAuth } from '@clerk/clerk-expo'
import { Redirect, Stack } from 'expo-router'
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
    <Stack screenOptions={{ headerShown: false, animation: 'default' }}>
      <Stack.Screen name='(tabs)' options={{ animation: 'none' }} />
      <Stack.Screen name='property/[id]' />
      <Stack.Screen
        name='property/map'
        options={{ animation: 'fade_from_bottom' }}
      />
    </Stack>
  )
}