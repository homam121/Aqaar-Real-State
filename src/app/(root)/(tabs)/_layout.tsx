import FloatingTabBar from '@/src/components/FloatingTabBar'
import { useUserStore } from '@/store/userStore'
import { Tabs } from 'expo-router'
import { Dimensions, Easing } from 'react-native'

const TabsLayout = () => {
  const { isAdmin } = useUserStore()
  return (
    <Tabs
      backBehavior='history'
      tabBar={props => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        // Opaque background so nothing shows through while scenes slide
        sceneStyle: { backgroundColor: '#E8E8E8' },

        animation: 'shift',
        // Tuned timing: a little longer than the built-in one, with a soft landing
        transitionSpec: {
          animation: 'timing',
          config: { duration: 240, easing: Easing.out(Easing.cubic) },
        },
        // Transform only: no opacity. Fading a parent that contains shadowed
        // views is what makes shadows lag or look "stuck"; a plain slide does not.
        // progress is -1 / 0 / 1 (the sign carries the direction).
        sceneStyleInterpolator: ({ current }) => {
          const w = Dimensions.get('window').width
          return {
            sceneStyle: {
              transform: [
                {
                  translateX: current.progress.interpolate({
                    inputRange: [-1, 0, 1],
                    outputRange: [-w, 0, w],
                  }),
                },
              ],
            },
          }
        },
      }}>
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