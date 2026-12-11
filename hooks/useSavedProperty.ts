import { useSupabase } from "./useSupabase";
import { useAuth } from "@clerk/clerk-expo";
import { useEffect,useState } from "react";

const useSavedProperty = (propertyId:string,onUnsave?:()=>void) => {
  const [isSaved,setIsSaved]=useState(false)
  const [saveLoading, setSaveLoading]=useState(false)
  const authSupabase = useSupabase()
  const {userId}=useAuth()

  useEffect(() => {
    if (authSupabase && userId && propertyId) {
      checkIfSaved()
    }
  }, [propertyId, userId, authSupabase])
  
  const checkIfSaved= async () => {
    try {
        if(!userId) return
        const {data,error}=await authSupabase.from("saved_properties").select('id').eq('property_id',propertyId)
        .eq('user_clerk_id',userId).maybeSingle()
        setIsSaved(!!data)
        if(error)console.log("Error in checkIfSaved Try :",error?.message)
    } catch (error) {
        console.log("Error catched checkIfSaved:",error)
    }
  }

  const toggleSave = async () => {
  if (!userId || saveLoading) return
  setSaveLoading(true)
  try {
    if (isSaved) {
      const { error } = await authSupabase
        .from('saved_properties')
        .delete()
        .eq('user_clerk_id', userId)
        .eq('property_id', propertyId)
      if (error) throw error
      setIsSaved(false)
      onUnsave?.()
    } else {
      const { error } = await authSupabase
        .from('saved_properties')
        .insert({ user_clerk_id: userId, property_id: propertyId })
      if (error) throw error
      setIsSaved(true)
    }
  } catch (error) {
    console.log('Error catched from toggleSave:', error)
  } finally {
    setSaveLoading(false)
  }
}

return { saveLoading, isSaved, toggleSave }
}

export default useSavedProperty