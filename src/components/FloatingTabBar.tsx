import { useUserStore } from '@/store/userStore'
import Ionicons from '@expo/vector-icons/Ionicons'
import type { Tabs } from 'expo-router'
import { useEffect, useState, type ComponentProps } from 'react'
import {
  Image,
  Keyboard,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

type TabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>['tabBar']>
>[0]

type IconName = keyof typeof Ionicons.glyphMap

interface TabConfig {
  label: string
  icon: IconName
  iconActive: IconName
}

const TAB_CONFIG: Record<string, TabConfig> = {
  Home: { label: 'Home', icon: 'home-outline', iconActive: 'home' },
  Search: { label: 'Search', icon: 'search-outline', iconActive: 'search' },
  Create: { label: 'Add', icon: 'add-circle-outline', iconActive: 'add-circle' },
  Saved: { label: 'Saved', icon: 'bookmark-outline', iconActive: 'bookmark' },
  Profile: { label: 'Profile', icon: 'person-outline', iconActive: 'person' },
}

const ACTIVE_COLOR = '#FF714C'
const INACTIVE_COLOR = '#8E8E93'

function useKeyboardVisible() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setVisible(true))
    const hide = Keyboard.addListener('keyboardDidHide', () => setVisible(false))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])

  return visible
}

export default function FloatingTabBar({
  state,
  descriptors,
  navigation,
}: TabBarProps) {
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const isAdmin = useUserStore(s => s.isAdmin)
  const avatarUrl = useUserStore(s => s.avatarUrl)
  const keyboardVisible = useKeyboardVisible()

  if (keyboardVisible) return null

  const shortSide = Math.min(width, height)
  const isTablet = shortSide >= 600
  const isLandscape = width > height
  const isSmall = width < 360

  const margin = Math.round(Math.min(Math.max(width * 0.05, 12), 24))
  const sideLeft = insets.left + margin
  const sideRight = insets.right + margin
  const barWidth = Math.min(width - sideLeft - sideRight, isTablet ? 560 : 480)

  const iconSize = isTablet ? 24 : isSmall ? 20 : 22
  const avatarSize = iconSize + 6
  const labelSize = isTablet ? 12 : isSmall ? 10 : 11
  const bottomPad = Math.max(insets.bottom, 12)

  const visibleRoutes = state.routes
    .map((route, index) => ({ route, index }))
    .filter(({ route }) => {
      if (!TAB_CONFIG[route.name]) return false
      if (route.name === 'Create' && !isAdmin) return false

      const options = descriptors[route.key]?.options as
        | { href?: unknown; tabBarItemStyle?: { display?: string } }
        | undefined

      return (
        options?.href !== null && options?.tabBarItemStyle?.display !== 'none'
      )
    })

  return (
    <View
      pointerEvents='box-none'
      style={{
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        alignItems: 'center',
        paddingBottom: bottomPad,
        paddingLeft: sideLeft,
        paddingRight: sideRight,
      }}>
      <View
        className='flex-row rounded-full bg-white/95 p-1.5'
        style={{
          width: barWidth,
          boxShadow: '0px 6px 20px rgba(0,0,0,0.14)',
        }}>
        {visibleRoutes.map(({ route, index }) => {
          const config = TAB_CONFIG[route.name]
          const { options } = descriptors[route.key]
          const focused = state.index === index
          const color = focused ? ACTIVE_COLOR : INACTIVE_COLOR
          const isProfileTab = route.name === 'Profile'

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            })
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params)
            }
          }

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole='button'
              accessibilityState={focused ? { selected: true } : {}}
              accessibilityLabel={
                options.tabBarAccessibilityLabel ?? config.label
              }
              testID={options.tabBarButtonTestID}
              activeOpacity={0.8}
              onPress={onPress}
              onLongPress={() =>
                navigation.emit({ type: 'tabLongPress', target: route.key })
              }
              className={`flex-1 items-center justify-center ${
                isLandscape ? 'flex-row gap-1.5 py-2' : 'gap-1 py-1.5'
              }`}>
              {isProfileTab && avatarUrl ? (
                <View
                  style={{
                    width: avatarSize,
                    height: avatarSize,
                    borderRadius: avatarSize / 2,
                    borderWidth: 1.5,
                    borderColor: focused ? ACTIVE_COLOR : '#E5E7EB',
                    overflow: 'hidden',
                  }}>
                  <Image
                    source={{ uri: avatarUrl }}
                    style={{ width: '100%', height: '100%' }}
                  />
                </View>
              ) : (
                <Ionicons
                  name={focused ? config.iconActive : config.icon}
                  size={iconSize}
                  color={color}
                />
              )}
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.1}
                className='font-rubik-medium'
                style={{ fontSize: labelSize, color }}>
                {config.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>
    </View>
  )
}
