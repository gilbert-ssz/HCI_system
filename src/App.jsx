import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import About from './about/About.jsx'
import Contact from './contact/Contact.jsx'
import Landing from './landing/Landing.jsx'
import Login from './login/Login.jsx'
import AdminDashboard from './admin/AdminDashboard.jsx'
import { getAdminSession, getStaffSession } from '@/lib/adminAuth'
import { isSupabaseConfigured } from '@/lib/supabase'

/**
 * Email confirmation links send users to Site URL with ?code= or #access_token=…
 * A synchronous <Navigate to="/login" /> strips those params before Supabase can
 * exchange them — so we wait for getSession() first, then route.
 */
function RootAuthRedirect() {
  const navigate = useNavigate()

  useEffect(() => {
    let cancelled = false

    async function resolve() {
      if (!isSupabaseConfigured) {
        navigate('/login', { replace: true })
        return
      }

      const adminSession = await getAdminSession()
      if (cancelled) return

      if (adminSession) {
        navigate('/admin-dashboard', { replace: true })
        return
      }

      const staffSession = await getStaffSession()
      if (cancelled) return

      if (staffSession) {
        navigate('/landing', { replace: true })
        return
      }

      navigate('/login', { replace: true })
    }

    resolve()
    return () => {
      cancelled = true
    }
  }, [navigate])

  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        background: '#1a1410',
        color: 'rgba(255,255,255,0.65)',
        fontFamily: 'Outfit, system-ui, sans-serif',
        fontSize: 14,
        letterSpacing: '0.04em',
      }}
    >
      Completing sign-in…
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Navigate to="/login" replace />} />
        <Route path="/landing" element={<Landing />} />
        <Route path="/admin-dashboard" element={<AdminDashboard />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/about" element={<About />} />
        <Route path="/" element={<RootAuthRedirect />} />
      </Routes>
    </BrowserRouter>
  )
}
