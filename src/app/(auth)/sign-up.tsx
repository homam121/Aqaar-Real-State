import TextInputField from '@/src/components/TextInputField'
import { useAuth, useSignUp } from '@clerk/clerk-expo'
import Ionicons from '@expo/vector-icons/Ionicons'
import { Link, useRouter } from 'expo-router'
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

const CREATE_TIMEOUT_MS = 15000
const VERIFY_TIMEOUT_MS = 30000

const withTimeout = <T,>(promise: Promise<T>, ms: number) => {
  let timer: ReturnType<typeof setTimeout>
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('timed out')), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

const SignUp = () => {
  const router = useRouter()

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [timedOut, setTimedOut] = useState(false)
  const [manualVerify, setManualVerify] = useState(false)

  const [firstNameError, setFirstNameError] = useState('')
  const [lastNameError, setLastNameError] = useState('')
  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [codeError, setCodeError] = useState('')
  const [generalError, setGeneralError] = useState('')

  const { isSignedIn } = useAuth()
  const { signUp, isLoaded, setActive } = useSignUp()

  const busy = loading || resending

  // ---------- validation helpers ----------

  const validateFirstName = (value: string) => {
    if (!value.trim()) {
      setFirstNameError('First name is required')
      return false
    }
    if (value.trim().length < 2) {
      setFirstNameError('First name must be at least 2 characters')
      return false
    }
    setFirstNameError('')
    return true
  }

  const validateLastName = (value: string) => {
    if (!value.trim()) {
      setLastNameError('Last name is required')
      return false
    }
    if (value.trim().length < 2) {
      setLastNameError('Last name must be at least 2 characters')
      return false
    }
    setLastNameError('')
    return true
  }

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
    if (!/[A-Z]/.test(value)) {
      setPasswordError('Password must contain an uppercase letter')
      return false
    }
    if (!/[a-z]/.test(value)) {
      setPasswordError('Password must contain a lowercase letter')
      return false
    }
    if (!/[0-9]/.test(value)) {
      setPasswordError('Password must contain a number')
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

  // ---------- Clerk error mapping ----------

  const mapClerkError = (
    err: any,
  ): {
    field?: 'firstName' | 'lastName' | 'email' | 'password' | 'code'
    message: string
  } => {
    const first = err?.errors?.[0]
    const code = first?.code ?? ''
    const message =
      first?.message ?? 'Something went wrong. Please try again.'

    if (code === 'form_identifier_exists') {
      return {
        field: 'email',
        message: 'An account with this email already exists',
      }
    }
    if (code === 'form_param_format_invalid') {
      return { field: 'email', message: 'Invalid email format' }
    }
    if (code === 'form_password_length_too_short') {
      return { field: 'password', message: 'Password is too short' }
    }
    if (code === 'form_password_pwned') {
      return {
        field: 'password',
        message: 'This password is too common. Please choose another',
      }
    }
    if (code === 'form_password_validation_failed') {
      return {
        field: 'password',
        message: 'Password does not meet the requirements',
      }
    }
    if (code === 'form_code_incorrect') {
      return { field: 'code', message: 'Incorrect verification code' }
    }
    if (code === 'verification_expired') {
      return {
        field: 'code',
        message: 'Code expired. Please request a new one',
      }
    }
    if (code === 'too_many_requests') {
      return { message: 'Too many attempts. Please try again later' }
    }
    return { message }
  }

  // ---------- actions ----------

  const sendEmailCode = async () => {
    if (!isLoaded || busy) return
    setGeneralError('')
    setResending(true)
    try {
      if (signUp?.status === 'missing_requirements') {
        await withTimeout(
          signUp.prepareEmailAddressVerification({ strategy: 'email_code' }),
          CREATE_TIMEOUT_MS,
        )
        console.log('sent')
      }
    } catch (err: any) {
      if (err?.message === 'timed out') {
        setGeneralError(
          'Resending the code took too long. Please try again in a moment.',
        )
      } else {
        const mapped = mapClerkError(err)
        if (mapped.field === 'code') setCodeError(mapped.message)
        else setGeneralError(mapped.message)
      }
    } finally {
      setResending(false)
    }
  }

  const onSignUpPress = async () => {
    if (!isLoaded || busy) return
    setGeneralError('')
    setTimedOut(false)

    const firstOk = validateFirstName(firstName)
    const lastOk = validateLastName(lastName)
    const emailOk = validateEmail(email)
    const passwordOk = validatePassword(password)
    if (!firstOk || !lastOk || !emailOk || !passwordOk) return

    setLoading(true)
    try {
      const signUpAttempt = await withTimeout(
        signUp!.create({
          emailAddress: email.trim(),
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          password,
        }),
        CREATE_TIMEOUT_MS,
      )

      if (signUpAttempt?.status === 'missing_requirements') {
        await withTimeout(
          signUp!.prepareEmailAddressVerification({ strategy: 'email_code' }),
          CREATE_TIMEOUT_MS,
        )
        // ← هذا هو المفتاح: الانتقال إلى شاشة التحقق يدويًا فقط
        setManualVerify(true)
        console.log('signUp?.prepareEmailAddressVerification done')
      }
    } catch (err: any) {
      if (err?.message === 'timed out') {
        setTimedOut(true)
        setGeneralError(
          `We couldn't confirm your email in time. Please make sure "${email.trim()}" is a real, active email address (check the spam folder too).`,
        )
      } else {
        const mapped = mapClerkError(err)
        if (mapped.field === 'firstName') setFirstNameError(mapped.message)
        else if (mapped.field === 'lastName') setLastNameError(mapped.message)
        else if (mapped.field === 'email') setEmailError(mapped.message)
        else if (mapped.field === 'password') setPasswordError(mapped.message)
        else if (mapped.field === 'code') setCodeError(mapped.message)
        else setGeneralError(mapped.message)
      }

      console.log('Error on ##onSignUpPress## :', JSON.stringify(err, null, 2))
    } finally {
      setLoading(false)
    }
  }

  const onVerifyPress = async () => {
    if (!isLoaded || busy) return
    setGeneralError('')

    if (!validateCode(code)) return

    setLoading(true)
    try {
      await withTimeout(
        signUp!.attemptEmailAddressVerification({ code: code.trim() }),
        VERIFY_TIMEOUT_MS,
      )

      if (signUp?.status === 'complete' && setActive) {
        await setActive({ session: signUp.createdSessionId })
        router.replace('/Home')
      } else {
        setGeneralError('Verification failed. Please try again')
        console.error('onVerifyPress : sign up not completed', signUp)
      }
    } catch (error: any) {
      if (error?.message === 'timed out') {
        setGeneralError(
          'Verification took too long. Your code may be incorrect, or the network is slow. Please double-check the code and try again.',
        )
      } else {
        const mapped = mapClerkError(error)
        if (mapped.field === 'code') setCodeError(mapped.message)
        else setGeneralError(mapped.message)
      }
      console.log('onVerifyPress catch error:', error?.message)
    } finally {
      setLoading(false)
    }
  }

  // زر الرجوع: امسح الحالة المحلية + أعد التوجيه
  // manualVerify = false يجعل showVerifyScreen = false فورًا
  const onBackToSignUp = () => {
    if (busy) return
    setCode('')
    setCodeError('')
    setGeneralError('')
    setTimedOut(false)
    setManualVerify(false)
    router.replace('/(auth)/sign-up')
  }

  // ---------- guards ----------

  if (signUp?.status === 'complete' || isSignedIn) {
    router.replace('/Home')
    return
  }

  // ---------- verification screen ----------
  // ← المفتاح: يعتمد فقط على manualVerify، وليس على signUp.status

  const showVerifyScreen = manualVerify

  if (showVerifyScreen) {
    return (
      <SafeAreaView className='bg-primary flex-1'>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps='handled'>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'position'}
            className='justify-center flex-1'>

            {/* زر الرجوع */}
            <View className='flex-row items-center px-4 pt-2'>
              <TouchableOpacity
                onPress={onBackToSignUp}
                disabled={busy}
                hitSlop={12}
                accessibilityRole='button'
                accessibilityLabel='Back to sign up'
                className='flex-row items-center gap-1'>
                <Ionicons
                  name='arrow-back'
                  size={22}
                  color={busy ? '#C7C7CC' : '#18685f'}
                />
                <Text
                  className={`font-rubik-medium text-sm ${
                    busy ? 'text-gray-400' : 'text-primaryGrn'
                  }`}>
                  Back
                </Text>
              </TouchableOpacity>
            </View>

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
                    value={code}
                    onChangeText={(t) => {
                      setCode(t)
                      if (codeError) setCodeError('')
                      if (generalError) setGeneralError('')
                    }}
                    keyboardType='number-pad'
                    textInputClassName='text-center'
                    error={codeError}
                    editable={!busy}
                  />
                </View>
                <View className='flex-1 mt-10 flex-row justify-between'>
                  <View>
                    <Text className='font-rubik-medium text-TextColorPrimary'>
                      You didn't receive a code?
                    </Text>
                    <Pressable
                      onPress={sendEmailCode}
                      disabled={busy}
                      className='flex-row items-center gap-1 mt-0.5'>
                      <Text className='font-rubik-semiBold text-SecondaryOrg'>
                        {resending ? 'Sending...' : 'Resend'}
                      </Text>
                      {resending ? (
                        <ActivityIndicator size='small' color='#FF714C' />
                      ) : (
                        <Ionicons name='refresh' size={16} color='#FF714C' />
                      )}
                    </Pressable>
                  </View>
                  <TouchableOpacity
                    disabled={busy}
                    activeOpacity={0.7}
                    className={`bg-SecondaryOrg min-w-28 elevation px-5 rounded-[10px] min-h-14 justify-center items-center ${
                      busy ? 'opacity-60' : ''
                    }`}
                    onPress={onVerifyPress}>
                    {loading ? (
                      <ActivityIndicator
                        className='color-white'
                        size={'small'}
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

  // ---------- sign-up form ----------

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
              Create Account
            </Text>
            <Text className='font-rubik-medium text-center px-7 pt-2'>
              Join us and make your first step of finding your dream house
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
              <View className='flex-row gap-5'>
                <TextInputField
                  title='First Name'
                  placeholder='Homam'
                  placeholderTextColor={'#A0A1A0'}
                  value={firstName}
                  onChangeText={(t) => {
                    setFirstName(t)
                    if (firstNameError) setFirstNameError('')
                  }}
                  autoCapitalize={'words'}
                  error={firstNameError}
                  editable={!busy}
                />
                <TextInputField
                  title='Last Name'
                  placeholder='Hatoum'
                  placeholderTextColor={'#A0A1A0'}
                  value={lastName}
                  onChangeText={(t) => {
                    setLastName(t)
                    if (lastNameError) setLastNameError('')
                  }}
                  autoCapitalize={'words'}
                  error={lastNameError}
                  editable={!busy}
                />
              </View>
              <TextInputField
                title='Email'
                placeholder='name@example.com'
                placeholderTextColor={'#A0A1A0'}
                keyboardType={'email-address'}
                value={email}
                onChangeText={(t) => {
                  setEmail(t)
                  if (emailError) setEmailError('')
                  if (timedOut) setTimedOut(false)
                  if (generalError) setGeneralError('')
                }}
                error={emailError}
                editable={!busy}
              />
              <TextInputField
                title='Password'
                placeholder='At least 8 characters'
                placeholderTextColor={'#A0A1A0'}
                isPassword
                defaultValue=''
                onChangeText={(t) => {
                  setPassword(t)
                  if (passwordError) setPasswordError('')
                }}
                error={passwordError}
                editable={!busy}
              />

              {timedOut ? (
                <TouchableOpacity
                  onPress={() => {
                    setManualVerify(true)
                    setTimedOut(false)
                    setGeneralError('')
                  }}
                  disabled={busy}
                  activeOpacity={0.7}
                  className={`flex-row items-center justify-center gap-2 py-3 ${
                    busy ? 'opacity-60' : ''
                  }`}>
                  <Ionicons
                    name='mail-open-outline'
                    size={18}
                    color='#FF714C'
                  />
                  <Text className='font-rubik-semiBold text-SecondaryOrg'>
                    I received the code
                  </Text>
                </TouchableOpacity>
              ) : null}

              <View className='flex-row justify-between mt-10'>
                <View>
                  <Text className='font-rubik-medium text-TextColorPrimary'>
                    Already have an account?
                  </Text>
                  <Link href={'/sign-in'} asChild>
                    <Text
                      className={`font-rubik-semiBold ${
                        busy ? 'text-gray-400' : 'text-SecondaryOrg'
                      }`}>
                      Sign In {`>`}
                    </Text>
                  </Link>
                </View>
                <TouchableOpacity
                  disabled={busy}
                  activeOpacity={0.7}
                  className={`bg-SecondaryOrg elevation px-5 rounded-[10px] min-h-14 justify-center items-center ${
                    busy ? 'opacity-60' : ''
                  }`}
                  onPress={onSignUpPress}>
                  {loading ? (
                    <ActivityIndicator className='color-white' size={'large'} />
                  ) : (
                    <Text className={`font-rubik-semiBold text-lg text-white`}>
                      Sign Up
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

export default SignUp