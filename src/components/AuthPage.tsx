import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { supabaseClient } from '../lib/supabseClient'
import { getAuthErrorMessage } from '../utils/authErrors'
import Footer from './Footer'
import Header from './Header'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type FieldErrors = {
  email?: string
  password?: string
  passwordConfirm?: string
}

export default function AuthPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { authError, isLoading, user } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const isSignUp = searchParams.get('mode') === 'signup'

  const switchMode = (nextMode: 'signin' | 'signup') => {
    const nextSearchParams = new URLSearchParams(searchParams)
    if (nextMode === 'signup') nextSearchParams.set('mode', 'signup')
    else nextSearchParams.delete('mode')

    setSearchParams(nextSearchParams, { replace: true })
    setPassword('')
    setPasswordConfirm('')
    setFieldErrors({})
    setFormError(null)
    setSuccessMessage(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)
    setSuccessMessage(null)

    const nextFieldErrors: FieldErrors = {}
    if (!EMAIL_PATTERN.test(email.trim())) {
      nextFieldErrors.email = '올바른 이메일 주소를 입력해 주세요.'
    }
    if (password.length < 6) {
      nextFieldErrors.password = '비밀번호는 6자 이상 입력해 주세요.'
    }
    if (isSignUp && password !== passwordConfirm) {
      nextFieldErrors.passwordConfirm = '비밀번호가 일치하지 않습니다.'
    }

    setFieldErrors(nextFieldErrors)
    if (Object.keys(nextFieldErrors).length > 0) return

    setIsSubmitting(true)
    try {
      if (isSignUp) {
        const { data, error } = await supabaseClient.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth`,
          },
        })

        if (error) {
          setFormError(getAuthErrorMessage(error))
          return
        }

        if (data.session) {
          navigate('/#items', { replace: true })
          return
        }

        setSuccessMessage(
          '가입 요청이 완료되었습니다. 이메일을 확인해 인증을 마쳐 주세요.',
        )
        setPassword('')
        setPasswordConfirm('')
      } else {
        const { error } = await supabaseClient.auth.signInWithPassword({
          email: email.trim(),
          password,
        })

        if (error) {
          setFormError(getAuthErrorMessage(error))
          return
        }

        navigate('/#items', { replace: true })
      }
    } catch (error) {
      setFormError(getAuthErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <Header />
      <main className="auth-page">
        <section aria-labelledby="auth-title" className="auth-card">
          <div className="auth-card-heading">
            <p className="section-eyebrow">OUR NEIGHBORHOOD</p>
            <h1 id="auth-title">{isSignUp ? '회원가입' : '로그인'}</h1>
            <p>
              {isSignUp
                ? '이메일로 가까이 계정을 만들어 보세요.'
                : '계정에 로그인해 희망 목록을 이어서 확인하세요.'}
            </p>
          </div>

          {user && !isLoading && (
            <div className="auth-feedback auth-feedback--success" role="status">
              이미 {user.email} 계정으로 로그인되어 있습니다.
            </div>
          )}
          {authError && (
            <div className="auth-feedback auth-feedback--error" role="alert">
              {authError}
            </div>
          )}
          {formError && (
            <div className="auth-feedback auth-feedback--error" role="alert">
              {formError}
            </div>
          )}
          {successMessage && (
            <div className="auth-feedback auth-feedback--success" role="status">
              {successMessage}
            </div>
          )}

          <form className="auth-form" noValidate onSubmit={handleSubmit}>
            <div className="auth-field">
              <label htmlFor="auth-email">이메일</label>
              <input
                autoComplete="email"
                aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
                aria-invalid={Boolean(fieldErrors.email)}
                id="auth-email"
                name="email"
                onChange={(event) => {
                  setEmail(event.target.value)
                  setFieldErrors((current) => ({ ...current, email: undefined }))
                }}
                placeholder="name@example.com"
                required
                type="email"
                value={email}
              />
              {fieldErrors.email && (
                <p className="auth-field-error" id="auth-email-error">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div className="auth-field">
              <label htmlFor="auth-password">비밀번호</label>
              <input
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                aria-describedby={
                  fieldErrors.password ? 'auth-password-error' : undefined
                }
                aria-invalid={Boolean(fieldErrors.password)}
                id="auth-password"
                minLength={6}
                name="password"
                onChange={(event) => {
                  setPassword(event.target.value)
                  setFieldErrors((current) => ({
                    ...current,
                    password: undefined,
                    passwordConfirm: undefined,
                  }))
                }}
                required
                type="password"
                value={password}
              />
              {fieldErrors.password && (
                <p className="auth-field-error" id="auth-password-error">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            {isSignUp && (
              <div className="auth-field">
                <label htmlFor="auth-password-confirm">비밀번호 확인</label>
                <input
                  autoComplete="new-password"
                  aria-describedby={
                    fieldErrors.passwordConfirm
                      ? 'auth-password-confirm-error'
                      : undefined
                  }
                  aria-invalid={Boolean(fieldErrors.passwordConfirm)}
                  id="auth-password-confirm"
                  minLength={6}
                  name="passwordConfirm"
                  onChange={(event) => {
                    setPasswordConfirm(event.target.value)
                    setFieldErrors((current) => ({
                      ...current,
                      passwordConfirm: undefined,
                    }))
                  }}
                  required
                  type="password"
                  value={passwordConfirm}
                />
                {fieldErrors.passwordConfirm && (
                  <p
                    className="auth-field-error"
                    id="auth-password-confirm-error"
                  >
                    {fieldErrors.passwordConfirm}
                  </p>
                )}
              </div>
            )}

            <button
              className="auth-submit-button"
              disabled={isSubmitting || isLoading}
              type="submit"
            >
              {isSubmitting
                ? isSignUp
                  ? '가입 중...'
                  : '로그인 중...'
                : isSignUp
                  ? '회원가입'
                  : '로그인'}
            </button>
          </form>

          <p className="auth-mode-switch">
            {isSignUp ? '이미 계정이 있으신가요?' : '계정이 없으신가요?'}
            <button
              disabled={isSubmitting}
              onClick={() => switchMode(isSignUp ? 'signin' : 'signup')}
              type="button"
            >
              {isSignUp ? '로그인' : '회원가입'}
            </button>
          </p>
          <Link className="auth-home-link" to="/#items">
            물품 목록으로 돌아가기
          </Link>
        </section>
      </main>
      <Footer />
    </>
  )
}
