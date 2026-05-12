import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  getSupabaseErrorMessage,
  isSupabaseConfigured,
  supabase,
  supabaseConfigErrorMessage,
} from '@/lib/supabase'
import {
  clearStoredAdminSession,
  clearStoredStaffSession,
  getAdminSession,
  getStaffSession,
  signInAdmin,
  signInStaff,
} from '@/lib/adminAuth'
import './login.css'

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const onLoginRoute = location.pathname === '/login'

  const [role, setRole] = useState('staff')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!isSupabaseConfigured) return

      const adminSession = await getAdminSession()
      if (!cancelled && adminSession) {
        navigate('/admin-dashboard', { replace: true })
        return
      }

      const staffSession = await getStaffSession()
      if (!cancelled && staffSession) {
        navigate('/landing', { replace: true })
        return
      }

      if (!cancelled) await supabase.auth.signOut()
    })()
    return () => {
      cancelled = true
    }
  }, [navigate])

  const handleSignIn = async () => {
    setError('')
    setLoading(true)

    try {
      if (!isSupabaseConfigured) {
        setError(supabaseConfigErrorMessage)
        return
      }

      const trimmedLogin = email.trim()
      if (!trimmedLogin || !password) {
        setError(
          role === 'admin'
            ? 'Please enter your username and password.'
            : 'Please enter your email or username and password.',
        )
        return
      }

      if (role === 'admin') {
        await signInAdmin(trimmedLogin, password)
        clearStoredStaffSession()
        await supabase.auth.signOut()
        navigate('/admin-dashboard', { replace: true })
        return
      }

      await signInStaff(trimmedLogin, password)
      clearStoredAdminSession()
      await supabase.auth.signOut()
      navigate('/landing', { replace: true })
    } catch (err) {
      setError(getSupabaseErrorMessage(err, 'An error occurred. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <nav className="navbar">
        <div className="navbar-content">
          <div className="navbar-brand">
            <span className="navbar-logo" />
            <span className="navbar-title">Magallanes Resort</span>
          </div>
          <div className="navbar-links">
            <Link
              to="/login"
              className={`nav-link nav-login${onLoginRoute ? ' active' : ''}`}
            >
              Login
            </Link>
          </div>
        </div>
      </nav>

      <div className="page">
        <div className="bg-orbs">
          <div className="orb orb-1" />
          <div className="orb orb-2" />
          <div className="orb orb-3" />
        </div>
        <div className="grid-overlay" />

        <div className="left-panel">
          <div className="deco-line" />
          <div className="vertical-text">Magallanes Resort - Est. 2024</div>

          <div className="brand-badge">
            <div className="badge-dot" />
            <span className="badge-text">System Online</span>
          </div>

          <div className="hero-text">
            <p className="hero-eyebrow">Magallanes Resort</p>
            <h1 className="hero-title">
              Guest
              <br />
              <em>Monitoring</em>
              <br />
              Portal
            </h1>
            <p className="hero-desc">
              A seamless experience for managing resort guests. Secure access,
              real-time tracking, and comprehensive oversight - all in one
              refined interface.
            </p>
          </div>

          <div className="feature-list" aria-label="Portal features">
            <span>24/7 Guest Monitoring</span>
            <span>Secure Role-Based Access</span>
            <span>Real-Time Dashboard</span>
            <span>Room & Booking Management</span>
          </div>

          <div className="stats-row">
            <div className="stat">
              <span className="stat-num">247</span>
              <span className="stat-label">Active Guests</span>
            </div>
            <div className="stat-divider" />
            <div className="stat">
              <span className="stat-num">98%</span>
              <span className="stat-label">Satisfaction</span>
            </div>
            <div className="stat-divider" />
            <div className="stat">
              <span className="stat-num">24/7</span>
              <span className="stat-label">Monitoring</span>
            </div>
          </div>
        </div>

        <div className="marquee-wrap">
          <div className="marquee-track">
            {[...Array(2)].map((_, i) =>
              [
                'Welcome to Lamina',
                'Exceptional Service',
                'Your Comfort is Our Priority',
                'Resort Excellence',
                'Luxury Experience',
                'Secure & Safe',
              ].map((t, j) => (
                <div className="marquee-item" key={`${i}-${j}`}>
                  {t}
                  <div className="marquee-dot" />
                </div>
              )),
            )}
          </div>
        </div>

        <div className="right-panel">
          <div className="login-card">
            <div className="card-logo">
              <div className="logo-mark" />
              <h2 className="card-title">Tourist Guest Monitoring</h2>
              <p className="card-subtitle">Sign in to access the system</p>
            </div>

            <div className="role-toggle">
              <button
                type="button"
                className={`role-btn${role === 'staff' ? ' active' : ''}`}
                onClick={() => setRole('staff')}
              >
                Resort Staff
              </button>
              <button
                type="button"
                className={`role-btn${role === 'admin' ? ' active' : ''}`}
                onClick={() => setRole('admin')}
              >
                Municipal Admin
              </button>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-email">
                {role === 'admin' ? 'Username' : 'Email or username'}
              </label>
              <div className="input-wrap">
                <input
                  id="login-email"
                  className="form-input"
                  type="text"
                  placeholder={role === 'admin' ? 'admin' : 'you@example.com or frontdesk'}
                  autoComplete={role === 'admin' ? 'username' : 'email'}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <span className="input-icon">icon</span>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">
                Password
              </label>
              <div className="input-wrap">
                <input
                  id="login-password"
                  className="form-input"
                  type="password"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <span className="input-icon">icon</span>
              </div>
            </div>

            <div className="form-options">
              <label className="remember">
                <input type="checkbox" />
                <span>Remember me</span>
              </label>
              <a href="#" className="forgot-link">
                Forgot password?
              </a>
            </div>

            <button
              type="button"
              className="signin-btn"
              onClick={handleSignIn}
              disabled={loading}
            >
              <span></span>
              {loading ? 'Signing in...' : 'Sign In'}
            </button>

            {error ? <p className="error-message">{error}</p> : null}

            <p className="signup-row">
              Staff accounts are created by the Municipal Admin.
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
