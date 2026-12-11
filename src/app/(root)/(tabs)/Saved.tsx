// import { useSupabase } from "@/hooks/useSupabase";
// import { PropertyProps } from "@/src/types/types";
// import { useAuth } from "@clerk/clerk-expo";
// import { Ionicons } from "@expo/vector-icons";
// import { useRouter } from "expo-router";
// import { useCallback, useEffect, useState } from "react";
// import {
//   FlatList,
//   Text,
//   TouchableOpacity,
//   View,
// } from "react-native";
// import { SafeAreaView } from "react-native-safe-area-context";
// import { useFocusEffect } from "expo-router";
// import PropertyCard from "@/src/components/PropertyCard";
// import Animated, {
//   Easing,
//   useAnimatedStyle,
//   useSharedValue,
//   withRepeat,
//   withTiming,
// } from "react-native-reanimated";

// interface SavedProperty {
//   id: string;
//   property_id: string;
//   properties: PropertyProps;
// }

// // مؤشر تحميل مخصص متناسق مع ألوان تطبيقك بدلاً من الافتراضي الأرزق
// function CustomLoader({ size = 45, color = '#0D3C36' }) {
//   const rotation = useSharedValue(0);

//   useEffect(() => {
//     rotation.value = withRepeat(
//       withTiming(360, { duration: 1000, easing: Easing.linear }),
//       -1
//     );
//   }, []);

//   const animatedStyle = useAnimatedStyle(() => ({
//     transform: [{ rotate: `${rotation.value}deg` }],
//   }));

//   return (
//     <Animated.View style={animatedStyle}>
//       <Ionicons name="sync-outline" size={size} color={color} />
//     </Animated.View>
//   );
// }

// export default function SavedScreen() {
//   const { userId, isLoaded } = useAuth();
//   const authSupabase = useSupabase();
//   const router = useRouter();

//   const [saved, setSaved] = useState<SavedProperty[]>([]);
//   const [loading, setLoading] = useState(true);

//   const fetchSaved = useCallback(async () => {
//     if (!userId || !authSupabase) return;
//     setLoading(true);
//     const { data } = await authSupabase
//       .from("saved_properties")
//       .select("id, property_id, properties(*)")
//       .eq("user_clerk_id", userId)
//       .order("id", { ascending: false });

//     setSaved((data as unknown as SavedProperty[]) ?? []);
//     setLoading(false);
//   }, [userId, authSupabase]);

//   // تحديث البيانات عند العودة للتبويب مع التأكد من جاهزية السيرفر
//   useFocusEffect(
//     useCallback(() => {
//       if (isLoaded && userId && authSupabase) {
//         fetchSaved();
//       }
//     }, [fetchSaved, isLoaded, userId, authSupabase])
//   );

//   return (
//     <SafeAreaView className="flex-1 bg-white">
//       {/* Header */}
//       <View className="px-6 pt-4 pb-3 flex-row justify-between items-baseline">
//         <View>
//           <Text className="text-3xl font-rubik-semiBold text-TextColorPrimary">Saved</Text>
//           {!loading && (
//             <Text className="text-sm font-rubik-regular text-gray-400 mt-1">
//               {saved.length} {saved.length === 1 ? "property" : "properties"} saved
//             </Text>
//           )}
//         </View>
//       </View>

//       {loading ? (
//         <View className="flex-1 items-center justify-center">
//           <CustomLoader />
//         </View>
//       ) : (
//         <FlatList
//           data={saved}
//           keyExtractor={(item) => item.id}
//           contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}
//           showsVerticalScrollIndicator={false}
//           renderItem={({ item }) => (<></>
//             // <PropertyCard
//             //   item={item.properties}

//             //   onUnsave={() =>
//             //     setSaved((prev) => prev.filter((s) => s.id !== item.id))
//             //   }
//             //   showSave

//             // />
//           )}
//           ListEmptyComponent={
//             <View className="flex-1 items-center justify-center py-32 px-6">
//               <View className="w-24 h-24 bg-orange-50 rounded-full items-center justify-center mb-5">
//                 <Ionicons name="heart-outline" size={42} color="#FF714C" />
//               </View>
//               <Text className="text-TextColorPrimary text-xl font-rubik-medium mb-2">
//                 No saved properties
//               </Text>
//               <Text className="text-gray-400 text-base text-center px-6 font-rubik-regular leading-6">
//                 Tap the heart icon on any property to save it here
//               </Text>
//               <TouchableOpacity
//                 onPress={() => router.push("/(root)/(tabs)/Home")}
//                 activeOpacity={0.85}
//                 className="mt-8 bg-primaryGrn px-8 py-3.5 rounded-2xl w-full items-center"
//               >
//                 <Text className="text-white font-rubik-semiBold text-lg">
//                   Browse Properties
//                 </Text>
//               </TouchableOpacity>
//             </View>
//           }
//         />
//       )}
//     </SafeAreaView>
//   );
// }

import { useSupabase } from '@/hooks/useSupabase'
import AnimatedActivityIndicator from '@/src/components/AnimatedActivityIndicator'
import PropertyCard from '@/src/components/PropertyCard'
import { PropertyProps } from '@/src/types/types'
import { useAuth } from '@clerk/clerk-expo'
import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { FlatList, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

interface SavedPropertiesProps {
  id: string
  property_id: string
  properties: PropertyProps[]
}

const Saved = () => {
  const [loading, setLoading] = useState(true)
  const authSupabase = useSupabase()
  const { userId } = useAuth()
  const [savedProperties, setSavedProperties] = useState<
    SavedPropertiesProps[] | null
  >([])

  const fetchData = async () => {
    try {
      const { data, error } = await authSupabase
        .from('saved_properties')
        .select(
          `
          id,
          property_id,
          properties (*) 
          `,
        )
        .eq('user_clerk_id', userId)
      if (error) {
        console.log('fetchData authsupabase try Error:', error.details)
        setLoading(false)
        return
      }
      setLoading(false)
      setSavedProperties(data as unknown as SavedPropertiesProps[])
    } catch (error) {
      console.log('fetchData error catched:', error)
      setLoading(false)
    }
  }

  useFocusEffect(
    useCallback(() => {
      fetchData()
    }, [userId, authSupabase]),
  )

  return (
    <SafeAreaView className='flex-1'>
      {/* <View className='px-6 pt-4  '>
        <View>
          <Text className='text-3xl font-rubik-semiBold text-TextColorPrimary'>
            Saved
          </Text>
          {!loading && (
            <Text className='text-sm font-rubik-regular text-gray-400 mt-1'>
              {savedProperties?.length == 0 || undefined
                ? `No properties has been found!`
                : `${savedProperties?.length} Properties has been found!`}
            </Text>
          )}
        </View>
      </View> */}
      {loading ? (
        <View className='flex-1 justify-center items-center'>
          <AnimatedActivityIndicator />
          <Text className='mt-4 font-rubik-medium text-lg text-TextColorPrimary text-center'>
            Loading Your Dream House, Please Wait ...
          </Text>
        </View>
      ) : (
        <View className='flex-1'>
          <FlatList
            data={savedProperties}
            keyExtractor={item => item.id.toString()}
            renderItem={({ item }) => {
              // 1. التحقق من أن الحقل قادم من قاعدة البيانات وليس null
              if (!item.properties) return null

              // 2. استخراج كائن العقار بشكل ديناميكي (سواء كان مصفوفة أو كائن مباشر)
              const propertyData = Array.isArray(item.properties)
                ? item.properties[0] // إذا كانت مصفوفة نأخذ العنصر الأول
                : item.properties // إذا كان كائن نأخذه مباشرة

              // 3. التحقق الأخير من أن الكائن المستخرج يحتوي على بيانات فعلاً قبل التمرير
              if (!propertyData || !propertyData.id) return null

              return (
                <View className='mb-4'>
                  <PropertyCard
                    item={propertyData}
                    showUnsaveButton={true}
                    onUnsave={() =>
                      setSavedProperties(prev =>
                        prev ? prev.filter(v => v.id !== item.id) : [],
                      )
                    }
                  />
                </View>
              )
            }}
            ListHeaderComponent={()=>(
                <View className='px-6 pt-4  '>
        <View className='mb-5'>
          <Text className='text-3xl font-rubik-semiBold text-TextColorPrimary'>
            Saved
          </Text>
          {!loading && (
            <Text className='text-sm font-rubik-regular text-gray-400 mt-1'>
              {savedProperties?.length == 0 || undefined
                ? `No properties has been found!`
                : `${savedProperties?.length} Properties has been found!`}
            </Text>
          )}
        </View>
      </View>
            )}
            contentContainerStyle={{ paddingBottom: 100}}
            showsVerticalScrollIndicator={false}
          />
        </View>
      )}
    </SafeAreaView>
  )
}

export default Saved
