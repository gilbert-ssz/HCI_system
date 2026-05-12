import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getStaffSession, signOutStaff } from '@/lib/adminAuth'
import { isSupabaseConfigured } from '@/lib/supabase'
import './about.css'

const values = [
  ['Excellence', 'We care about the details that make a stay feel seamless.'],
  ['Integrity', 'We serve guests and community with honesty and accountability.'],
  ['Warmth', 'Filipino hospitality is at the center of every guest interaction.'],
  ['Sustainability', 'We protect the island environment that makes this place special.'],
]

const timeline = [
  { year: '1974', icon: 'Start', label: 'Founded by Isabella Magallanes as a family inn' },
  { year: '1985', icon: 'Award', label: 'Earned its first regional excellence recognition' },
  { year: '1998', icon: 'Pool', label: 'Expanded into a full resort with pools and wellness spaces' },
  { year: '2008', icon: 'Eco', label: 'Launched a long-term sustainability program' },
  { year: '2016', icon: 'Five', label: 'Recognized as a leading luxury resort experience' },
  { year: '2024', icon: 'Now', label: 'Celebrated 50 years of crafting paradise experiences' },
]

export default function About() {
  const navigate = useNavigate()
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

  if (checking) {
    return (
      <div className="page about-shell">
        <div className="about-checking">Loading...</div>
      </div>
    )
  }

  return (
    <>
      <nav className="navbar about-navbar">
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

      <div className="page about-shell">
        <div className="about-page-wrap">
          <section className="about-hero">
            <div className="hero-content">
              <div className="hero-logo">
                <div className="logo-mark-hero" />
              </div>
              <p className="hero-eyebrow">Est. 1974 - Paradise Island, Philippines</p>
              <h1 className="about-main-title">{displayResortName}</h1>
              <p className="about-main-subtitle">Where Luxury Meets Hospitality</p>
              <div className="hero-ornament">
                <span />
                <em>*</em>
                <span />
              </div>
              <p className="about-main-desc">
                Discover a calm coastal sanctuary shaped by warm Filipino hospitality,
                thoughtful service, and modern resort comfort. For over 50 years, we
                have helped guests slow down, reconnect, and turn ordinary days into
                lasting memories.
              </p>
            </div>
          </section>

          <section className="about-stats-section">
            <p className="section-label">By the Numbers</p>
            <div className="stats-grid">
              <div className="stat-box">
                <h3>50+</h3>
                <p>Years of Excellence</p>
              </div>
              <div className="stat-box">
                <h3>5</h3>
                <p>Highly Rated</p>
              </div>
              <div className="stat-box">
                <h3>1,000+</h3>
                <p>Happy Guests Yearly</p>
              </div>
              <div className="stat-box">
                <h3>150+</h3>
                <p>Awards Won</p>
              </div>
            </div>
          </section>

          <section className="about-main-content">
            <div className="content-wrapper">
              <div className="content-section story-card">
                <h2>Our Story</h2>
                <p>
                  {displayResortName} began as a family dream: a place where travelers
                  could feel both cared for and free. Over time, that dream grew into
                  a destination known for quiet luxury, personal service, and a deep
                  connection to the island community.
                </p>
                <div className="pull-quote">
                  <p>A sanctuary where guests escape into authentic luxury, surrounded by the warmth of paradise.</p>
                </div>
                <p>
                  Today, every space is designed around ease: bright mornings, slow
                  afternoons, coastal evenings, and a team that remembers the small
                  things that matter.
                </p>
              </div>

              <div className="content-section mission-card">
                <h2>Our Mission</h2>
                <p>
                  Our mission is to make every stay at {displayResortName} feel
                  peaceful, safe, and personally cared for. We welcome each guest
                  with sincere Filipino hospitality, organized service, and a team
                  that pays attention from the moment they arrive.
                </p>
                <p>
                  From check-in to check-out, we focus on comfort, clear
                  communication, and dependable guest support so visitors can relax
                  while staff can serve them with confidence and care.
                </p>
              </div>

              <div className="content-section">
                <h2>Our Values</h2>
                <div className="values-grid">
                  {values.map(([title, text]) => (
                    <div className="value-card" key={title}>
                      <h4>{title}</h4>
                      <p>{text}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="content-section sustainability-card">
                <h2>Commitment to Sustainability</h2>
                <p>
                  We believe luxury and responsibility belong together. Our team
                  supports mindful sourcing, reduced waste, local partnerships, and
                  daily practices that help preserve the coast we call home.
                </p>
                <p>
                  Paradise is not just a destination. It is a shared responsibility,
                  and we are committed to protecting it for future guests and future
                  generations.
                </p>
              </div>
            </div>
          </section>

          <section className="about-timeline">
            <p className="section-label">Our Journey Through Time</p>
            <div className="timeline-track">
              {timeline.map((item) => (
                <div key={item.year} className="timeline-item">
                  <div className="tl-dot">{item.icon}</div>
                  <p className="tl-year">{item.year}</p>
                  <p className="tl-label">{item.label}</p>
                </div>
              ))}
            </div>
          </section>

          <footer className="about-footer">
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
                  For over five decades, {displayResortName} has welcomed guests into a
                  coastal sanctuary where Filipino hospitality meets modern comfort.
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
                  <li><a href="#home">Home</a></li>
                  <li><a href="#rooms">Rooms & Suites</a></li>
                  <li><a href="#dining">Fine Dining</a></li>
                  <li><a href="#spa">Spa & Wellness</a></li>
                  <li><a href="#events">Events & Weddings</a></li>
                  <li><a href="#gallery">Gallery</a></li>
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
                  <a href="#facebook" className="social-icon">Fb</a>
                  <a href="#instagram" className="social-icon">Ig</a>
                  <a href="#twitter" className="social-icon">Tw</a>
                  <a href="#youtube" className="social-icon">Yt</a>
                </div>
                <p className="footer-newsletter-note">
                  Subscribe for seasonal updates and quiet dispatches from paradise.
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
