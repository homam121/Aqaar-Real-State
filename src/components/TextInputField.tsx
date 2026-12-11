import Ionicons from '@expo/vector-icons/Ionicons'
import { useState } from 'react'
import {
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from 'react-native'

interface TextInputFieldProps extends TextInputProps {
  title?: string
  textInputClassName?: string
  isPassword?: boolean
  error?: string
}

const TextInputField = ({
  title,
  textInputClassName = '',
  isPassword = false,
  secureTextEntry = false,
  autoCapitalize = 'none',
  error,
  editable = true,
  value,
  defaultValue,
  ...rest
}: TextInputFieldProps) => {
  const [showPassword, setShowPassword] = useState(false)
  const hasError = !!error

  return (
    <View className='flex-1 relative'>
      <View className='absolute ml-3 px-1 bg-primary z-10'>
        <Text className='font-rubik-light text-xs'>{title}</Text>
      </View>

      <View className='flex-row items-center my-2 h-14'>
        <TextInput
          autoCapitalize={autoCapitalize}
          secureTextEntry={isPassword ? !showPassword : secureTextEntry}
          defaultValue={defaultValue ?? value}
          editable={editable}
          placeholderTextColor={hasError ? '#EF4444' : undefined}
          className={`flex-1 h-14 text-TextColorPrimary bg-primary border-[0.5px] rounded-[10px] text-l px-5 font-rubik-regular ${
            hasError ? 'border-red-500' : 'border-FieldStroke'
          } ${isPassword ? 'pr-12' : ''} ${textInputClassName}`}
          selectionColor={'#FF714C'}
          autoCorrect={false}
          {...rest}
        />

        {isPassword && (
          <View className='absolute right-4'>
            <TouchableOpacity
              onPress={() => setShowPassword(prev => !prev)}
              disabled={!editable}
              hitSlop={12}
              accessibilityRole='button'
              accessibilityLabel={
                showPassword ? 'Hide password' : 'Show password'
              }>
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={22}
                color={editable ? '#8E8E93' : '#C7C7CC'}
              />
            </TouchableOpacity>
          </View>
        )}
      </View>

      {hasError && (
        <Text className='font-rubik-light text-xs text-red-500 ml-2 mb-1'>
          {error}
        </Text>
      )}
    </View>
  )
}

export default TextInputField