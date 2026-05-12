import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createContactMessage, getStaffSession, signOutStaff } from '@/lib/adminAuth'
import { getSupabaseErrorMessage, isSupabaseConfigured, supabaseConfigErrorMessage } from '@/lib/supabase'
import './contact.css'

export default function Contact() {
  const navigate = useNavigate()
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [authEmail, setAuthEmail] = useState('')
  const [staffName, setStaffName] = useState('')
  const [resortName, setResortName] = useState('')
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function guard() {
      if (!isSupabaseConfigured) {
        navigate('/login', { replace: true })
        return
      }

      const session = await getStaffSession()
      if (cancelled) return

      if (!session) {
        navigate('/login', { replace: true })
        return
      }

      setAuthEmail(session.email ?? '')
      setEmail(session.email ?? '')
      setStaffName(session.displayName ?? session.username ?? '')
      setResortName(session.resortName ?? '')
      setChecking(false)
    }

    guard()
    return () => {
      cancelled = true
    }
  }, [navigate])

  const displayResortName = resortName || 'Magallanes Resort'

  const handleSignOut = async () => {
    await signOutStaff()
    navigate('/login', { replace: true })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setStatus('')
    setError('')
    setSending(true)

    try {
      if (!isSupabaseConfigured) {
        setError(supabaseConfigErrorMessage)
        return
      }

      await createContactMessage({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        message: message.trim(),
      })

      setStatus('Message sent. We will get back to you within 24 hours.')
      setFirstName('')
      setLastName('')
      setEmail(authEmail)
      setPhone('')
      setMessage('')
    } catch (err) {
      setError(getSupabaseErrorMessage(err))
    } finally {
      setSending(false)
    }
  }

  if (checking) {
    return (
      <div className="page contact-shell">
        <div className="contact-checking">Loading...</div>
      </div>
    )
  }

  return (
    <>
      <nav className="navbar contact-navbar">
        <div className="navbar-content">
          <Link to="/landing" className="navbar-brand">
            <span className="navbar-logo" />
            <span className="navbar-title">{displayResortName}</span>
          </Link>
          <div className="navbar-links">
            <Link to="/landing" className="nav-link">
              Home
            </Link>
            <Link to="/about" className="nav-link">
              About Us
            </Link>
            <Link to="/contact" className="nav-link">
              Contact
            </Link>
            <button type="button" className="landing-signout" onClick={handleSignOut}>
              Sign out
            </button>
          </div>
        </div>
      </nav>

      <div className="page contact-shell">
        <div className="contact-page-wrap">
          <section className="contact-hero">
            <div className="hero-content">
              <div className="hero-logo">
                <div className="logo-mark-hero" />
              </div>
              <p className="hero-eyebrow">Est. 1974 - Paradise Island, Philippines</p>
              <h1 className="about-main-title">{displayResortName}</h1>
              <p className="about-main-subtitle">Get In Touch With Us</p>
              <div className="hero-ornament">
                <span />
                <em>*</em>
                <span />
              </div>
              <p className="about-main-desc">
                Reach out to us for inquiries, reservations, special requests, or
                any questions. Our dedicated concierge team is available 24/7 to
                assist you with anything you need - because exceptional service
                never sleeps.
              </p>
            </div>
          </section>

          <section className="contact-dual-section">
            <div className="dual-container">
              <div className="form-box-wrapper">
                <div className="form-box">
                  <div className="form-header">
                    <h2>Send us a Message</h2>
                    <p>We'll get back to you within 24 hours</p>
                  </div>

                  <form
                    className="contact-form"
                    onSubmit={handleSubmit}
                  >
                    <div className="form-row">
                      <div className="form-group">
                        <label className="form-label" htmlFor="c-fn">
                          First Name
                        </label>
                        <input
                          id="c-fn"
                          className="form-input"
                          type="text"
                          placeholder="Juan"
                          value={firstName}
                          onChange={(event) => setFirstName(event.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor="c-ln">
                          Last Name
                        </label>
                        <input
                          id="c-ln"
                          className="form-input"
                          type="text"
                          placeholder="dela Cruz"
                          value={lastName}
                          onChange={(event) => setLastName(event.target.value)}
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="c-em">
                        Email Address
                      </label>
                      <input
                        id="c-em"
                        className="form-input"
                        type="email"
                        placeholder="you@email.com"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="c-ph">
                        Phone Number
                      </label>
                      <input
                        id="c-ph"
                        className="form-input"
                        type="tel"
                        placeholder="+63 (0) 123-456-7890"
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="c-msg">
                        Message
                      </label>
                      <textarea
                        id="c-msg"
                        className="form-input form-textarea"
                        placeholder="Tell us how we can help you..."
                        rows={5}
                        value={message}
                        onChange={(event) => setMessage(event.target.value)}
                      />
                    </div>

                    {error ? <p className="error-message">{error}</p> : null}
                    {status ? <p className="success-message">{status}</p> : null}

                    <button type="submit" className="form-submit-btn" disabled={sending}>
                      {sending ? 'Sending...' : 'Send Message'}
                    </button>
                  </form>
                </div>
              </div>

              <div className="map-wrapper">
                <div className="map-container">
                  <iframe
                    title={`${displayResortName} map`}
                    src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3940.850886644706!2d126.09!3d8.58!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2sParadise%20Island%2C%20Philippines!5e0!3m2!1sen!2sph!4v1234567890"
                    width="100%"
                    height="100%"
                    style={{ border: 0 }}
                    allowFullScreen
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                  <div className="map-info-box">
                    <h4>Our Location</h4>
                    <p className="map-address">
                      {displayResortName}
                      <br />
                      Paradise Island, Agusan del Norte
                      <br />
                      Philippines
                    </p>
                    <p className="map-phone">Phone: +63 (0) 123-456-7890</p>
                    <p className="map-email">Email: {authEmail || 'info@magallanesresort.com'}</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="contact-info-section">
            <h2 className="section-title">Other Ways to Reach Us</h2>
            <div className="contact-methods-grid">
              <div className="contact-method">
                <span className="method-icon">Call</span>
                <h4>Call Us</h4>
                <p>+63 (0) 123-456-7890</p>
                <p className="method-sub">Available 24/7</p>
              </div>
              <div className="contact-method">
                <span className="method-icon">Mail</span>
                <h4>Email Us</h4>
                <p>{authEmail || 'info@magallanesresort.com'}</p>
                <p className="method-sub">Response within 24 hours</p>
              </div>
              <div className="contact-method">
                <span className="method-icon">Visit</span>
                <h4>Visit Us</h4>
                <p>{displayResortName}</p>
                <p className="method-sub">Paradise Island, Philippines</p>
              </div>
              <div className="contact-method">
                <span className="method-icon">24/7</span>
                <h4>Hours</h4>
                <p>Open 24 / 7</p>
                <p className="method-sub">365 Days a Year</p>
              </div>
            </div>
          </section>

          <footer className="contact-footer">
            <div className="footer-watermark">{displayResortName}</div>

            <div className="footer-accent-bar">
              <div className="fab-line" />
              <span>Est. 1974 - Paradise Island - Philippines</span>
              <div className="fab-line" />
            </div>

            <div className="footer-body">
              <div className="footer-brand">
                <div className="footer-brand-logo" />
                <div>
                  <p className="footer-brand-name">{displayResortName}</p>
                  <p className="footer-brand-tagline">Crafting memories. Creating paradise.</p>
                </div>
                <p className="footer-brand-desc">
                  For over five decades, {displayResortName} has been a sanctuary for
                  those who seek the extraordinary - where the warmth of Filipino
                  hospitality meets world-class luxury on the shores of paradise.
                </p>
                <div className="footer-awards">
                  <div className="award-badge">5-Star Resort</div>
                  <div className="award-badge">Eco-Certified</div>
                  <div className="award-badge">Top Rated</div>
                </div>
              </div>

              <div className="footer-col">
                <h5>Explore</h5>
                <ul>
                  <li>
                    <a href="#home">Home</a>
                  </li>
                  <li>
                    <a href="#rooms">Rooms & Suites</a>
                  </li>
                  <li>
                    <a href="#dining">Fine Dining</a>
                  </li>
                  <li>
                    <a href="#spa">Spa & Wellness</a>
                  </li>
                  <li>
                    <a href="#events">Events & Weddings</a>
                  </li>
                  <li>
                    <a href="#gallery">Gallery</a>
                  </li>
                </ul>
              </div>

              <div className="footer-col">
                <h5>Contact Us</h5>
                <div className="contact-item">
                  <span className="contact-label">Email</span>
                  <span className="contact-value">{authEmail || 'info@magallanesresort.com'}</span>
                </div>
                <div className="contact-item">
                  <span className="contact-label">Phone</span>
                  <span className="contact-value">+63 (0) 123-456-7890</span>
                </div>
                <div className="contact-item">
                  <span className="contact-label">Location</span>
                  <span className="contact-value">{displayResortName}</span>
                </div>
                <div className="contact-item">
                  <span className="contact-label">Signed in</span>
                  <span className="contact-value">{staffName || 'Resort Staff'}</span>
                </div>
              </div>

              <div className="footer-col">
                <h5>Stay Connected</h5>
                <div className="social-row">
                  <a href="#facebook" className="social-icon">
                    Fb
                  </a>
                  <a href="#instagram" className="social-icon">
                    Ig
                  </a>
                  <a href="#twitter" className="social-icon">
                    Tw
                  </a>
                  <a href="#youtube" className="social-icon">
                    Yt
                  </a>
                </div>
                <p className="footer-newsletter-note">
                  Subscribe to receive exclusive offers, seasonal updates, and
                  behind-the-scenes stories from paradise.
                </p>
                <div className="newsletter-box">
                  <input type="email" placeholder="Your email address" />
                  <button type="button">Join</button>
                </div>
              </div>
            </div>

            <div className="footer-bottom">
              <div className="footer-bottom-left">
                <p>2024 {displayResortName}. All rights reserved.</p>
              </div>
              <div className="footer-bottom-center">
                <span />
                <span />
                <span />
              </div>
              <div className="footer-bottom-right">
                <p className="footer-motto">Crafting memories, creating paradise.</p>
              </div>
            </div>
          </footer>
        </div>
      </div>
    </>
  )
}
