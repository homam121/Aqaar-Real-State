import FloatingTabBar from '@/src/components/FloatingTabBar'
import { useUserStore } from '@/store/userStore'
import { Tabs } from 'expo-router'

const TabsLayout = () => {
  const { isAdmin } = useUserStore()
  return (
    <Tabs
      backBehavior='history'
      tabBar={props => <FloatingTabBar {...props} />}
      screenOptions={{ headerShown: false }}>
      <Tabs.Screen name='Home' />
      <Tabs.Screen name='Search' />
      <Tabs.Screen
        name='Create'
        options={{
          href: isAdmin ? '/Create' : null,
        }}
      />
      <Tabs.Screen name='Saved' />
      <Tabs.Screen name='Profile' />
    </Tabs>
  )
}

export default TabsLayout
