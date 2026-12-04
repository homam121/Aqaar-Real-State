import { Ionicons } from "@expo/vector-icons";
import { useEffect } from "react";
import { View } from "react-native";
import Animated, { 
  Easing, 
  useAnimatedStyle, 
  useSharedValue, 
  withRepeat, 
  withTiming, 
  interpolate 
} from "react-native-reanimated";

export default function AnimatedActivityIndicator({ size = 45, color = '#0D3C36' }) {
  // نستخدم قيمة نقية من 0 إلى 1 لتفادي مشاكل الحسابات النصية للدرجات
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withRepeat(
      withTiming(1, { duration: 1200, easing: Easing.linear }),
      -1, // تكرار لا نهائي
      false // عدم عكس الاتجاه، نريده دوران مستمر باتجاه واحد
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => {
    // نقوم بتحويل القيمة من (0 إلى 1) إلى درجات دوران من (0 إلى 360) بشكل سلس
    const rotate = interpolate(progress.value, [0, 1], [0, 360]);
    
    return {
      transform: [{ rotate: `${rotate}deg` }],
    };
  });

  return (
    <View className=" items-center justify-center">
      <Animated.View style={animatedStyle}>
        <Ionicons name="sync-outline" size={size} color={color} />
      </Animated.View>
    </View>
  );
}
