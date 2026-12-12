import { useUserStore } from '@/store/userStore'
import Ionicons from '@expo/vector-icons/Ionicons'
import type { Tabs } from 'expo-router'
import { useEffect, useRef, useState, type ComponentProps } from 'react'
import {
  Image,
  Keyboard,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated'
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
// Same color as the active icon and label, at 15% opacity (26 = 15% in hex alpha)
const ACTIVE_BG = `${ACTIVE_COLOR}18`

const BAR_PADDING = 6 // space between the bar edge and the tabs
const INDICATOR_INSET = 2 // keeps neighbouring highlights from touching the edges

// Slightly soft spring: smooth landing, almost no overshoot
const INDICATOR_SPRING = { damping: 22, stiffness: 240, mass: 0.9 }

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

  // ─── Sliding highlight ───
  // Tabs are flex-1, so every tab is the same width and we can compute the
  // highlight position without measuring anything.
  const itemWidth =
    (barWidth - BAR_PADDING * 2) / Math.max(visibleRoutes.length, 1)
  const activeVisibleIndex = visibleRoutes.findIndex(
    ({ index }) => index === state.index,
  )

  const translateX = useSharedValue(Math.max(activeVisibleIndex, 0) * itemWidth)
  const lastItemWidth = useRef(itemWidth)

  useEffect(() => {
    const target = Math.max(activeVisibleIndex, 0) * itemWidth

    if (lastItemWidth.current !== itemWidth) {
      // The bar itself changed size (rotation, resize): jump, don't slide
      lastItemWidth.current = itemWidth
      translateX.value = target
    } else {
      translateX.value = withSpring(target, INDICATOR_SPRING)
    }
  }, [activeVisibleIndex, itemWidth, translateX])

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }))

  // Hooks above must always run, so this early return comes after them
  if (keyboardVisible) return null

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
        className='flex-row rounded-full bg-white/95'
        style={{
          width: barWidth,
          padding: BAR_PADDING,
          // Keep the bar left-to-right on RTL phones so the highlight lines up
          direction: 'ltr',
          boxShadow: '0px 6px 20px rgba(0,0,0,0.14)',
        }}>
        {/* Highlight pill: slides between tabs behind the icon and label */}
        {activeVisibleIndex >= 0 && (
          <Animated.View
            pointerEvents='none'
            style={[
              {
                position: 'absolute',
                top: BAR_PADDING,
                bottom: BAR_PADDING,
                left: BAR_PADDING + INDICATOR_INSET,
                width: itemWidth - INDICATOR_INSET * 2,
                borderRadius: 27,
                backgroundColor: ACTIVE_BG,
              },
              indicatorStyle,
            ]}
          />
        )}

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