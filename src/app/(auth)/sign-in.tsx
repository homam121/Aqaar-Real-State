import TextInputField from '@/src/components/TextInputField'
import { useAuth, useSignIn } from '@clerk/clerk-expo'
import Ionicons from '@expo/vector-icons/Ionicons'
import { Link, Redirect, useRouter } from 'expo-router'
import { useState } from 'react'
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const signIn = () => {
  const router = useRouter()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)

  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [codeError, setCodeError] = useState('')
  const [generalError, setGeneralError] = useState('')

  const { isSignedIn } = useAuth()
  const { signIn, isLoaded, setActive } = useSignIn()

  const validateEmail = (value: string) => {
    if (!value.trim()) {
      setEmailError('Email is required')
      return false
    }
    if (!EMAIL_REGEX.test(value.trim())) {
      setEmailError('Please enter a valid email address')
      return false
    }
    setEmailError('')
    return true
  }

  const validatePassword = (value: string) => {
    if (!value) {
      setPasswordError('Password is required')
      return false
    }
    if (value.length < 8) {
      setPasswordError('Password must be at least 8 characters')
      return false
    }
    setPasswordError('')
    return true
  }

  const validateCode = (value: string) => {
    if (!value.trim()) {
      setCodeError('Verification code is required')
      return false
    }
    if (!/^\d{6}$/.test(value.trim())) {
      setCodeError('Code must be 6 digits')
      return false
    }
    setCodeError('')
    return true
  }

  const mapClerkError = (err: any): { field?: 'email' | 'password' | 'code'; message: string } => {
    const first = err?.errors?.[0]
    const code = first?.code ?? ''
    const message = first?.message ?? 'Something went wrong. Please try again.'

    if (code === 'form_identifier_not_found') {
      return { field: 'email', message: 'No account found with this email' }
    }
    if (code === 'form_password_incorrect') {
      return { field: 'password', message: 'Incorrect password' }
    }
    if (code === 'form_param_format_invalid') {
      return { field: 'email', message: 'Invalid email format' }
    }
    if (code === 'too_many_requests') {
      return { message: 'Too many attempts. Please try again later.' }
    }
    if (code === 'form_code_incorrect') {
      return { field: 'code', message: 'Incorrect verification code' }
    }
    if (code === 'verification_expired') {
      return { field: 'code', message: 'Code expired. Please request a new one.' }
    }
    return { message }
  }

  const sendEmailCode = async () => {
    setGeneralError('')
    if (signIn?.status === 'needs_second_factor') {
      try {
        await signIn?.prepareSecondFactor({
          strategy: 'email_code',
        })
        console.log('sent')
      } catch (err: any) {
        const mapped = mapClerkError(err)
        setGeneralError(mapped.message)
      }
    }
  }

  const onSignInPress = async () => {
    if (!isLoaded) return
    setGeneralError('')

    const emailOk = validateEmail(email)
    const passwordOk = validatePassword(password)
    if (!emailOk || !passwordOk) return

    setLoading(true)
    try {
      const signInAttempt = await signIn?.create({
        identifier: email.trim(),
        password,
      })

      if (signInAttempt?.status === 'complete') {
        await setActive({ session: signIn.createdSessionId })
        router.replace('/Home')
        console.log('signIn status === complete done')
      } else if (signInAttempt?.status === 'needs_second_factor') {
        await signIn.prepareSecondFactor({
          strategy: 'email_code',
        })
        console.log('MFA code dispatched, awaiting user verification step')
      } else {
        setGeneralError('Unable to sign in. Please try again.')
        console.log(
          'Unhandled sign-in status context:',
          signInAttempt?.status,
        )
      }
    } catch (err: any) {
      const mapped = mapClerkError(err)
      if (mapped.field === 'email') setEmailError(mapped.message)
      else if (mapped.field === 'password') setPasswordError(mapped.message)
      else if (mapped.field === 'code') setCodeError(mapped.message)
      else setGeneralError(mapped.message)
      console.log(
        'Error on ##onSignInPress## catch :',
        JSON.stringify(err, null, 2),
        err?.errors?.[0]?.message,
      )
    } finally {
      setLoading(false)
    }
  }

  const onVerifyPress = async () => {
    if (!isLoaded) return
    setGeneralError('')

    if (!validateCode(code)) return

    setLoading(true)
    try {
      await signIn?.attemptSecondFactor({
        strategy: 'email_code',
        code: code.trim(),
      })

      if (signIn?.status === 'complete') {
        await setActive({
          session: signIn.createdSessionId,
        })
        return <Redirect href='/Home' />
      } else {
        setGeneralError('Verification failed. Please try again.')
        console.error('onVerifyPress : sign up not completed', signIn)
      }
    } catch (error: any) {
      const mapped = mapClerkError(error)
      if (mapped.field === 'code') setCodeError(mapped.message)
      else setGeneralError(mapped.message)
      console.log('onVerifyPress catch error:', error?.message)
    } finally {
      setLoading(false)
    }
  }

  if (signIn?.status === 'complete' || isSignedIn) {
    router.replace('/Home')
    return
  }

  if (signIn?.status === 'needs_second_factor') {
    return (
      <SafeAreaView className='bg-primary flex-1'>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps='handled'>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'position'}
            className='justify-center flex-1'>
            <View className='justify-center items-center flex-[0.3]'>
              <Image
                className='w-72 h-40'
                source={require('@/assets/Aqaar_Logo.png')}
                resizeMode='contain'
              />
            </View>
            <View className='flex-[0.5]'>
              <Text className='font-rubik-semiBold text-3xl text-center text-TextColorPrimary'>
                Verify Email
              </Text>
              <Text className='font-rubik-medium text-center px-7 pt-2'>
                We sent a code to{' '}
                <Text className='font-rubik-medium text-center px-7 pt-2 text-SecondaryOrg'>
                  {email}
                </Text>
              </Text>
              <View className='px-10 gap-5 mt-10'>
                {generalError ? (
                  <View className='bg-red-100 border border-red-400 rounded-[10px] px-4 py-3 flex-row items-center gap-2'>
                    <Ionicons name='alert-circle' size={18} color='#EF4444' />
                    <Text className='font-rubik-regular text-sm text-red-600 flex-1'>
                      {generalError}
                    </Text>
                  </View>
                ) : null}
                <View className='flex-1 mx-32'>
                  <TextInputField
                    title='Code'
                    placeholder='000000'
                    placeholderTextColor={'#A0A1A0'}
                    maxLength={6}
                    value={code}
                    onChangeText={(t) => {
                      setCode(t)
                      if (codeError) setCodeError('')
                    }}
                    keyboardType='number-pad'
                    textInputClassName='text-center'
                    error={codeError}
                  />
                </View>
                <View className='flex-1 mt-10 flex-row justify-between'>
                  <View>
                    <Text className='font-rubik-medium text-TextColorPrimary'>
                      You didn't receive a code?
                    </Text>
                    <Pressable
                      onPress={sendEmailCode}
                      className='flex-row items-center gap-1 mt-0.5'>
                      <Text className='font-rubik-semiBold text-SecondaryOrg'>
                        Resend
                      </Text>
                      <Ionicons name='refresh' size={16} color='#FF714C' />
                    </Pressable>
                  </View>
                  <TouchableOpacity
                    disabled={loading}
                    activeOpacity={0.7}
                    className={`bg-SecondaryOrg min-w-28 elevation px-5 rounded-[10px] min-h-14 justify-center items-center `}
                    onPress={onVerifyPress}>
                    {loading ? (
                      <ActivityIndicator
                        className='color-white'
                        size={'large'}
                      />
                    ) : (
                      <Text
                        className={`font-rubik-semiBold text-lg text-white`}>
                        Confirm
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </KeyboardAvoidingView>
        </ScrollView>
        <View className='justify-center mb-16'>
          <Text className='font-rubik-regular text-center text-SecondaryGry text-sm'>
            All Rights Reserved For Aqaar©
          </Text>
        </View>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView className='bg-primary flex-1'>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps='handled'>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'position'}
          className='justify-center flex-1'>
          <View className='justify-center items-center flex-[0.3]'>
            <Image
              className='w-72 h-40'
              source={require('@/assets/Aqaar_Logo.png')}
              resizeMode='contain'
            />
          </View>
          <View className='flex-[0.5]'>
            <Text className='font-rubik-semiBold text-3xl text-center text-TextColorPrimary'>
              Welcome Back !
            </Text>
            <Text className='font-rubik-medium text-center px-7 pt-2'>
              Login to your account
            </Text>
            <View className='px-10 gap-5 mt-10'>
              {generalError ? (
                <View className='bg-red-100 border border-red-400 rounded-[10px] px-4 py-3 flex-row items-center gap-2'>
                  <Ionicons name='alert-circle' size={18} color='#EF4444' />
                  <Text className='font-rubik-regular text-sm text-red-600 flex-1'>
                    {generalError}
                  </Text>
                </View>
              ) : null}
              <TextInputField
                title='Email'
                placeholder='name@example.com'
                placeholderTextColor={'#A0A1A0'}
                keyboardType={'email-address'}
                value={email}
                onChangeText={(t) => {
                  setEmail(t)
                  if (emailError) setEmailError('')
                }}
                error={emailError}
              />
              <TextInputField
                title='Password'
                placeholder='Enter your password'
                placeholderTextColor={'#A0A1A0'}
                isPassword
                defaultValue=''
                onChangeText={(t) => {
                  setPassword(t)
                  if (passwordError) setPasswordError('')
                }}
                error={passwordError}
              />
              <View className='flex-row justify-between mt-10'>
                <View>
                  <Text className='font-rubik-medium text-TextColorPrimary'>
                    Don't you have an account?
                  </Text>
                  <Link href={'/sign-up'} asChild>
                    <Text className='font-rubik-semiBold text-SecondaryOrg '>
                      Sign Up {`>`}
                    </Text>
                  </Link>
                </View>
                <TouchableOpacity
                  disabled={loading}
                  activeOpacity={0.7}
                  className={`bg-SecondaryOrg min-w-28 elevation px-5 rounded-[10px] min-h-14 justify-center items-center `}
                  onPress={onSignInPress}>
                  {loading ? (
                    <ActivityIndicator className='color-white' size={'large'} />
                  ) : (
                    <Text className={`font-rubik-semiBold text-lg text-white`}>
                      Sign In
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </ScrollView>
      <View className='justify-center mb-16'>
        <Text className='font-rubik-regular text-center text-SecondaryGry text-sm'>
          All Rights Reserved For Aqaar©
        </Text>
      </View>
    </SafeAreaView>
  )
}

export default signIn