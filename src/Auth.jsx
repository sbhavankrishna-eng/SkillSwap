
import { useState, useEffect } from 'react'

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from 'firebase/auth'

import { auth } from './firebase'
import './Auth.css'

function Auth() {
  const [user, setUser] = useState(null)
  const [isSignup, setIsSignup] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser)
    })

    return () => unsubscribe()
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      if (isSignup) {
        const result = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        )

        await updateProfile(result.user, {
          displayName: name.trim()
        })

        setUser({
          ...result.user,
          displayName: name.trim()
        })

      } else {
        await signInWithEmailAndPassword(
          auth,
          email.trim(),
          password
        )
      }

    } catch (err) {
      console.error('Firebase Authentication Error:', err)

      const messages = {
        'auth/email-already-in-use': 'This email is already registered.',
        'auth/invalid-email': 'Please enter a valid email.',
        'auth/weak-password': 'Password must be at least 6 characters.',
        'auth/invalid-credential': 'Incorrect email or password.',
        'auth/network-request-failed': 'Check your internet connection.',
        'auth/operation-not-allowed': 'Email/Password login is not enabled in Firebase.',
        'auth/invalid-api-key': 'Your Firebase API key is incorrect.',
        'auth/app-not-authorized': 'This app is not authorized in Firebase.'
      }

      setError(
        `${messages[err.code] || err.message} (${err.code || 'unknown error'})`
      )

    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    try {
      await signOut(auth)
      setError('')
    } catch (err) {
      console.error('Logout Error:', err)
      setError(err.message)
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-card">

        {user ? (
          <>
            <div className="auth-icon">✓</div>

            <h1>Welcome to SkillSwap!</h1>

            <p>You are logged in as</p>

            <strong>
              {user.displayName || user.email}
            </strong>

            <button
              className="auth-button"
              onClick={handleLogout}
            >
              Logout
            </button>
          </>
        ) : (
          <>
            <div className="auth-icon">S</div>

            <h1>
              {isSignup ? 'Create Account' : 'Welcome Back'}
            </h1>

            <p>
              {isSignup
                ? 'Join the SkillSwap community.'
                : 'Login to continue your learning journey.'}
            </p>

            <form onSubmit={handleSubmit}>

              {isSignup && (
                <input
                  type="text"
                  placeholder="Your full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              )}

              <input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <input
                type="password"
                placeholder="Password (minimum 6 characters)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                required
              />

              {error && (
                <p className="auth-error">{error}</p>
              )}

              <button
                className="auth-button"
                type="submit"
                disabled={loading}
              >
                {loading
                  ? 'Please wait...'
                  : isSignup
                    ? 'Create Account'
                    : 'Login'}
              </button>

            </form>

            <p className="auth-switch">
              {isSignup
                ? 'Already have an account?'
                : "Don't have an account?"}

              <button
                type="button"
                onClick={() => {
                  setIsSignup(!isSignup)
                  setError('')
                }}
              >
                {isSignup ? 'Login' : 'Sign Up'}
              </button>
            </p>
          </>
        )}

      </div>
    </section>
  )
}

export default Auth
