import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  createStaffGuestEntry,
  deleteStaffGuestEntry,
  getStaffSession,
  listStaffGuestEntries,
  signOutStaff,
  updateStaffGuestEntry,
} from '@/lib/adminAuth'
import {
  getSupabaseErrorMessage,
  isSupabaseConfigured,
} from '@/lib/supabase'
import '../login/login.css'
import '../contact/contact.css'
import './landing.css'

const resortGallery = [
  {
    src: '/house-landscape-pool-relaxation-garden.jpg',
    alt: 'Resort pool garden with a house and landscape view',
    label: 'Pool garden',
  },
  {
    src: 'https://images.unsplash.com/photo-1694967832949-09984640b143?auto=format&fit=crop&q=80&w=1400',
    alt: 'Tropical resort villa with private pool and palm trees',
    label: 'Private villas',
  },
  {
    src: 'https://images.unsplash.com/photo-1760943006664-3278c14068d6?auto=format&fit=crop&q=80&w=1200',
    alt: 'Tropical resort infinity pool surrounded by palm trees',
    label: 'Infinity pool',
  },
  {
    src: 'https://images.unsplash.com/photo-1664391962122-34e56b77e859?auto=format&fit=crop&q=80&w=1200',
    alt: 'Beach resort with pool, coastline, and palm trees',
    label: 'Beachfront stay',
  },
]

function getLocalDateKey(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function isMissingGuestTable(err) {
  const msg = (err?.message ?? '').toLowerCase()
  return (
    (msg.includes('does not exist') && msg.includes('guest_entries')) ||
    msg.includes('could not find the table')
  )
}

function isMissingColumn(err) {
  const msg = (err?.message ?? '').toLowerCase()
  return (
    (msg.includes('column') && msg.includes('does not exist')) ||
    (msg.includes('could not find') && msg.includes('column')) ||
    (msg.includes('schema cache') && msg.includes('column'))
  )
}

export default function Landing() {
  const navigate = useNavigate()
  const [authEmail, setAuthEmail] = useState('')
  const [staffName, setStaffName] = useState('')
  const [resortName, setResortName] = useState('')
  const [checking, setChecking] = useState(true)

  const [fullName, setFullName] = useState('')
  const [sex, setSex] = useState('')
  const [age, setAge] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [nationality, setNationality] = useState('')
  const [checkIn, setCheckIn] = useState('')
  const [checkOut, setCheckOut] = useState('')
  const [notes, setNotes] = useState('')

  const [formError, setFormError] = useState('')
  const [formSuccess, setFormSuccess] = useState('')
  const [saving, setSaving] = useState(false)
  const [editingEntryId, setEditingEntryId] = useState('')

  const [entries, setEntries] = useState([])
  const [loadingEntries, setLoadingEntries] = useState(false)
  const [entriesError, setEntriesError] = useState('')
  const [expandedEntryId, setExpandedEntryId] = useState('')
  const [deletingEntryId, setDeletingEntryId] = useState('')
  const [activeGalleryIndex, setActiveGalleryIndex] = useState(0)

  const loadEntries = useCallback(async () => {
    setLoadingEntries(true)
    setEntriesError('')

    try {
      const data = await listStaffGuestEntries()
      setEntries(data ?? [])
    } catch (err) {
      if (!isMissingGuestTable(err)) setEntriesError(getSupabaseErrorMessage(err))
    } finally {
      setLoadingEntries(false)
    }
  }, [])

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
      setContactEmail(session.email ?? '')
      setChecking(false)
      await loadEntries()
    }

    guard()
    return () => {
      cancelled = true
    }
  }, [navigate, loadEntries])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveGalleryIndex((current) => (current + 1) % resortGallery.length)
    }, 4500)

    return () => window.clearInterval(timer)
  }, [])

  const entryInsights = useMemo(() => {
    const today = getLocalDateKey()
    const todaysEntries = entries.filter((entry) => getLocalDateKey(entry.created_at) === today)
    const todaysCheckIns = entries.filter((entry) => entry.check_in === today)
    const pendingCheckOuts = entries.filter((entry) => entry.check_in && !entry.check_out)

    return {
      todaysEntries: todaysEntries.length,
      todaysCheckIns: todaysCheckIns.length,
      pendingCheckOuts: pendingCheckOuts.length,
      latestEntry: entries[0]?.full_name?.trim() || entries[0]?.contact_email || 'No records yet',
    }
  }, [entries])

  const activeGalleryImage = resortGallery[activeGalleryIndex] ?? resortGallery[0]

  const handleSignOut = async () => {
    await signOutStaff()
    navigate('/login', { replace: true })
  }

  const handleGuestNav = (sectionId) => {
    const target = document.getElementById(sectionId)
    const field = target?.matches('input, select, textarea')
      ? target
      : target?.querySelector('input, select, textarea')

    target?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    field?.focus({ preventScroll: true })
  }

  const resetGuestForm = () => {
    setFullName('')
    setSex('')
    setAge('')
    setPhone('')
    setNationality('')
    setCheckIn('')
    setCheckOut('')
    setNotes('')
    setContactEmail(authEmail)
    setEditingEntryId('')
  }

  const handleEditEntry = (entry) => {
    setFormError('')
    setFormSuccess('')
    setEditingEntryId(entry.id)
    setFullName(entry.full_name ?? '')
    setSex(entry.sex ?? '')
    setAge(entry.age == null ? '' : String(entry.age))
    setContactEmail(entry.contact_email ?? authEmail)
    setPhone(entry.phone ?? '')
    setNationality(entry.nationality ?? '')
    setCheckIn(entry.check_in ?? '')
    setCheckOut(entry.check_out ?? '')
    setNotes(entry.notes ?? '')
    handleGuestNav('guest-information')
  }

  const handleCancelEdit = () => {
    setFormError('')
    setFormSuccess('')
    resetGuestForm()
  }

  const handleDeleteEntry = async (entry) => {
    const displayName = entry.full_name?.trim() || 'this guest record'
    if (!window.confirm(`Delete ${displayName}?`)) return

    setEntriesError('')
    setDeletingEntryId(entry.id)

    try {
      await deleteStaffGuestEntry(entry.id)
      if (editingEntryId === entry.id) resetGuestForm()
      if (expandedEntryId === entry.id) setExpandedEntryId('')
      await loadEntries()
    } catch (err) {
      setEntriesError(getSupabaseErrorMessage(err, err.message))
    } finally {
      setDeletingEntryId('')
    }
  }

  const handleSubmitGuest = async (e) => {
    e.preventDefault()
    setFormError('')
    setFormSuccess('')

    const nameTrim = fullName.trim()
    let ageVal = null
    const ageStr = String(age).trim()
    if (ageStr !== '') {
      const a = Number.parseInt(ageStr, 10)
      if (Number.isFinite(a)) {
        ageVal = Math.min(130, Math.max(0, a))
      }
    }

    setSaving(true)
    let error = null

    try {
      const entryPayload = {
        fullName: nameTrim,
        sex: sex.trim(),
        age: ageVal,
        contactEmail: contactEmail.trim(),
        phone: phone.trim(),
        nationality: nationality.trim(),
        checkIn,
        checkOut,
        notes: notes.trim(),
      }

      if (editingEntryId) {
        await updateStaffGuestEntry({
          ...entryPayload,
          id: editingEntryId,
        })
      } else {
        await createStaffGuestEntry(entryPayload)
      }
    } catch (err) {
      error = err
    }

    if (error) {
      if (isMissingGuestTable(error)) {
        setFormError(
          'The guest database table is not created yet. Open supabase/guest_entries.sql in your Supabase SQL Editor and run it.',
        )
      } else if (isMissingColumn(error)) {
        setFormError(
          'Database columns do not match the app. Make sure guest_entries has full_name, sex, age, contact_email, phone, nationality, check_in, check_out, and notes.',
        )
      } else if (
        (error.message ?? '').toLowerCase().includes('null value') &&
        (error.message ?? '').toLowerCase().includes('full_name')
      ) {
        setFormError(
          'Allow empty guest names: run supabase/migrations/003_guest_entries_relaxed.sql in the Supabase SQL Editor, then try again.',
        )
      } else {
        setFormError(getSupabaseErrorMessage(error, error.message))
      }
      setSaving(false)
      return
    }

    setFormSuccess(editingEntryId ? 'Guest information updated.' : 'Guest information saved.')
    resetGuestForm()
    await loadEntries()
    setSaving(false)
  }

  if (checking) {
    return (
      <div className="page landing-page">
        <div className="landing-checking">Loading...</div>
      </div>
    )
  }

  return (
    <>
      <nav className="navbar">
        <div className="navbar-content">
          <Link to="/landing" className="navbar-brand" style={{ textDecoration: 'none' }}>
            <span className="navbar-logo" />
            <span className="navbar-title">{resortName || 'Magallanes Resort'}</span>
          </Link>
          <div className="navbar-links">
            <Link to="/landing" className="nav-link landing-nav-current" aria-current="page">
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

      <div className="page landing-page">
        <div className="bg-orbs">
          <div className="orb orb-1" />
          <div className="orb orb-2" />
          <div className="orb orb-3" />
        </div>
        <div className="grid-overlay" />

        <div className="landing-scroll">
          <p className="landing-top-meta">
            <span className="landing-top-label">{resortName || 'Assigned resort'}</span>
            {authEmail ? (
              <>
                <span className="landing-top-dot" aria-hidden />
                <span className="landing-top-email">{authEmail}</span>
              </>
            ) : null}
            {staffName ? (
              <>
                <span className="landing-top-dot" aria-hidden />
                <span className="landing-top-email">{staffName}</span>
              </>
            ) : null}
          </p>

          <div className="landing-main-grid">
            <section className="landing-hero-band">
            <aside className="landing-resort-panel landing-hidden-message" aria-labelledby="resort-heading">
              <p className="landing-resort-eyebrow">Paradise Island - Philippines</p>
              <h2 id="resort-heading" className="landing-resort-title">
                {resortName || 'Magallanes Resort'}
              </h2>
              <p className="landing-resort-lead">
                For decades we have welcomed travelers with warm Filipino hospitality, refined
                comfort, and attentive service from arrival to departure.
              </p>
              <p className="landing-resort-text">
                Our shoreline villas, gardens, and dining spaces are designed for rest and
                celebration alike. The guest monitoring portal helps your team keep every visitor
                record accurate, secure, and easy to find when it matters.
              </p>
              <p className="landing-resort-text">
                Whether guests arrive for leisure, events, or extended stays, documenting their
                details here supports smooth front-desk handoffs and a consistent resort
                experience.
              </p>
              <p className="landing-resort-text">
                Guests can enjoy sunrise island-hopping, curated spa wellness treatments, and
                evening dining by the sea. Capturing details in this portal helps every department
                coordinate quickly so each stay feels smooth, safe, and truly personalized.
              </p>
              <div className="landing-resort-stats">
                <div className="landing-resort-stat">
                  <span className="landing-resort-stat-num">50+</span>
                  <span className="landing-resort-stat-label">Years heritage</span>
                </div>
                <div className="landing-resort-stat">
                  <span className="landing-resort-stat-num">24/7</span>
                  <span className="landing-resort-stat-label">Concierge</span>
                </div>
                <div className="landing-resort-stat">
                  <span className="landing-resort-stat-num">5-star</span>
                  <span className="landing-resort-stat-label">Guest care</span>
                </div>
              </div>
            </aside>

            <section className="landing-hero-gallery" aria-label="Resort preview">
              <figure className="landing-carousel-card">
                <img src={activeGalleryImage.src} alt={activeGalleryImage.alt} />
                <figcaption>
                  <span>{resortName || 'Magallanes Resort'}</span>
                  <strong>{activeGalleryImage.label}</strong>
                </figcaption>
              </figure>

              <div className="landing-gallery-dots" aria-label="Choose resort image">
                {resortGallery.map((image, index) => (
                  <button
                    type="button"
                    className={activeGalleryIndex === index ? 'active' : ''}
                    key={image.src}
                    onClick={() => setActiveGalleryIndex(index)}
                    aria-label={`Show ${image.label}`}
                  >
                  </button>
                ))}
              </div>

              <div className="landing-image-grid">
                {resortGallery.map((image, index) => (
                  <figure
                    className={`landing-image-card landing-image-card-${index + 1}`}
                    key={image.src}
                  >
                    <img src={image.src} alt={image.alt} loading={index === 0 ? 'eager' : 'lazy'} />
                    <figcaption>{image.label}</figcaption>
                  </figure>
                ))}
              </div>
            </section>
            </section>

            <section className="landing-ops-strip" aria-label="Today snapshot">
              <article>
                <span>Saved today</span>
                <strong>{entryInsights.todaysEntries}</strong>
              </article>
              <article>
                <span>Check-ins today</span>
                <strong>{entryInsights.todaysCheckIns}</strong>
              </article>
              <article>
                <span>Open stays</span>
                <strong>{entryInsights.pendingCheckOuts}</strong>
              </article>
              <article className="landing-ops-wide">
                <span>Latest record</span>
                <strong>{entryInsights.latestEntry}</strong>
              </article>
            </section>

            <section className="landing-workspace" aria-label="Guest records workspace">
            <div className="landing-form-panel">
              <form
                id="guest-information"
                className="login-card landing-guest-card"
                onSubmit={handleSubmitGuest}
              >
                <h2 className="landing-form-title">
                  {editingEntryId ? 'Edit guest information' : 'Guest information'}
                </h2>
                <p className="landing-form-hint">
                  Fill what you know - you can submit with most fields empty.
                </p>

                <div className="landing-form-nav" aria-label="Guest information quick navigation">
                  <button type="button" onClick={() => handleGuestNav('guest-fullname')}>
                    Guest
                  </button>
                  <button type="button" onClick={() => handleGuestNav('guest-email')}>
                    Contact
                  </button>
                  <button type="button" onClick={() => handleGuestNav('guest-checkin')}>
                    Stay
                  </button>
                  <button type="button" onClick={() => handleGuestNav('guest-notes')}>
                    Notes
                  </button>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="guest-fullname">
                    Full name
                  </label>
                  <input
                    id="guest-fullname"
                    className="form-input"
                    type="text"
                    autoComplete="name"
                    placeholder="Guest legal name"
                    value={fullName}
                    onChange={(ev) => setFullName(ev.target.value)}
                  />
                </div>

                <div className="landing-form-row">
                  <div className="form-group">
                    <label className="form-label" htmlFor="guest-sex">
                      Sex
                    </label>
                    <select
                      id="guest-sex"
                      className="form-input landing-select"
                      value={sex}
                      onChange={(ev) => setSex(ev.target.value)}
                    >
                      <option value="">Not specified</option>
                      <option value="female">Female</option>
                      <option value="male">Male</option>
                      <option value="other">Other</option>
                      <option value="prefer_not_to_say">Prefer not to say</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="guest-age">
                      Age
                    </label>
                    <input
                      id="guest-age"
                      className="form-input"
                      type="text"
                      inputMode="numeric"
                      placeholder="e.g. 34"
                      value={age}
                      onChange={(ev) => setAge(ev.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="guest-email">
                    Contact email
                  </label>
                  <input
                    id="guest-email"
                    className="form-input"
                    type="email"
                    autoComplete="email"
                    placeholder="guest@example.com"
                    value={contactEmail}
                    onChange={(ev) => setContactEmail(ev.target.value)}
                  />
                </div>

                <div className="landing-form-row">
                  <div className="form-group">
                    <label className="form-label" htmlFor="guest-phone">
                      Phone
                    </label>
                    <input
                      id="guest-phone"
                      className="form-input"
                      type="tel"
                      autoComplete="tel"
                      placeholder="+63 ..."
                      value={phone}
                      onChange={(ev) => setPhone(ev.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="guest-nationality">
                      Nationality
                    </label>
                    <input
                      id="guest-nationality"
                      className="form-input"
                      type="text"
                      placeholder="Country / region"
                      value={nationality}
                      onChange={(ev) => setNationality(ev.target.value)}
                    />
                  </div>
                </div>

                <div className="landing-form-row">
                  <div className="form-group">
                    <label className="form-label" htmlFor="guest-checkin">
                      Check-in
                    </label>
                    <input
                      id="guest-checkin"
                      className="form-input"
                      type="date"
                      value={checkIn}
                      onChange={(ev) => setCheckIn(ev.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="guest-checkout">
                      Check-out
                    </label>
                    <input
                      id="guest-checkout"
                      className="form-input"
                      type="date"
                      value={checkOut}
                      onChange={(ev) => setCheckOut(ev.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="guest-notes">
                    Notes
                  </label>
                  <textarea
                    id="guest-notes"
                    className="form-input landing-textarea"
                    rows={4}
                    placeholder="Room requests, purpose of stay, special needs..."
                    value={notes}
                    onChange={(ev) => setNotes(ev.target.value)}
                  />
                </div>

                {formError ? <p className="error-message">{formError}</p> : null}
                {formSuccess ? <p className="success-message">{formSuccess}</p> : null}

                {editingEntryId ? (
                  <button type="button" className="landing-secondary-btn" onClick={handleCancelEdit}>
                    Cancel edit
                  </button>
                ) : null}
                <button type="submit" className="signin-btn" disabled={saving}>
                  <span>-&gt;</span>
                  {saving ? 'Saving...' : 'Save guest record'}
                </button>
              </form>
            </div>

          <section className="landing-history" aria-labelledby="recent-guests">
            <h2 id="recent-guests" className="landing-history-title">
              Recent entries
            </h2>
            {loadingEntries ? (
              <p className="landing-history-empty">Loading...</p>
            ) : entriesError ? (
              <p className="error-message">{entriesError}</p>
            ) : entries.length === 0 ? (
              <p className="landing-history-empty">
                No guest records yet. After you save, they will appear here.
              </p>
            ) : (
              <ul className="landing-entry-list">
                {entries.map((row) => {
                  const sexLabel =
                    row.sex === 'female'
                      ? 'Female'
                      : row.sex === 'male'
                        ? 'Male'
                        : row.sex === 'other'
                          ? 'Other'
                          : row.sex === 'prefer_not_to_say'
                            ? 'Prefer not to say'
                            : null
                  const parts = [
                    sexLabel,
                    row.age != null && row.age !== '' ? `age ${row.age}` : '',
                    row.check_in || row.check_out
                      ? `${row.check_in ?? '...'} -> ${row.check_out ?? '...'}`
                      : '',
                  ].filter(Boolean)
                  const displayName = row.full_name?.trim() || 'Guest (no name yet)'
                  return (
                    <li key={row.id} className="landing-entry-item">
                      <span className="landing-entry-name">{displayName}</span>
                      <span className="landing-entry-meta">{parts.join(' - ')}</span>
                      <span className="landing-entry-date">
                        {new Date(row.created_at).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                      {expandedEntryId === row.id ? (
                        <div className="landing-entry-details">
                          <span>Email: {row.contact_email || 'No email'}</span>
                          <span>Phone: {row.phone || 'No phone'}</span>
                          <span>Nationality: {row.nationality || 'Not specified'}</span>
                          <span>Notes: {row.notes || 'No notes'}</span>
                        </div>
                      ) : null}
                      <div className="landing-entry-actions" aria-label={`${displayName} actions`}>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedEntryId(expandedEntryId === row.id ? '' : row.id)
                          }
                        >
                          {expandedEntryId === row.id ? 'Hide' : 'View'}
                        </button>
                        <button type="button" onClick={() => handleEditEntry(row)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className="landing-entry-danger"
                          onClick={() => handleDeleteEntry(row)}
                          disabled={deletingEntryId === row.id}
                        >
                          {deletingEntryId === row.id ? 'Deleting...' : 'Delete'}
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
            </section>
          </div>

          <footer className="contact-footer landing-contact-footer">
            <div className="footer-watermark">{resortName || 'Magallanes'}</div>

            <div className="footer-accent-bar">
              <div className="fab-line" />
              <span>Est. 1974 - Paradise Island - Philippines</span>
              <div className="fab-line" />
            </div>

            <div className="footer-body">
              <div className="footer-brand">
                <div className="footer-brand-logo" />
                <div>
                  <p className="footer-brand-name">{resortName || 'Magallanes Resort'}</p>
                  <p className="footer-brand-tagline">Crafting memories. Creating paradise.</p>
                </div>
                <p className="footer-brand-desc">
                  A staff portal for smooth guest records, quick handoffs, and better resort
                  service from check-in to check-out.
                </p>
                <div className="footer-awards">
                  <div className="award-badge">Guest Care</div>
                  <div className="award-badge">Secure Records</div>
                  <div className="award-badge">24/7 Ready</div>
                </div>
              </div>

              <div className="footer-col">
                <h5>Explore</h5>
                <ul>
                  <li>
                    <Link to="/landing">Home</Link>
                  </li>
                  <li>
                    <Link to="/about">About</Link>
                  </li>
                  <li>
                    <Link to="/contact">Contact</Link>
                  </li>
                </ul>
              </div>

              <div className="footer-col">
                <h5>Staff Desk</h5>
                <div className="contact-item">
                  <span className="contact-label">Signed in</span>
                  <span className="contact-value">{staffName || 'Resort Staff'}</span>
                </div>
                <div className="contact-item">
                  <span className="contact-label">Email</span>
                  <span className="contact-value">{authEmail || 'No email recorded'}</span>
                </div>
                <div className="contact-item">
                  <span className="contact-label">Resort</span>
                  <span className="contact-value">{resortName || 'Assigned resort'}</span>
                </div>
              </div>

              <div className="footer-col">
                <h5>Today</h5>
                <div className="contact-item">
                  <span className="contact-label">Saved today</span>
                  <span className="contact-value">{entryInsights.todaysEntries} records</span>
                </div>
                <div className="contact-item">
                  <span className="contact-label">Check-ins</span>
                  <span className="contact-value">{entryInsights.todaysCheckIns} guests</span>
                </div>
                <div className="contact-item">
                  <span className="contact-label">Open stays</span>
                  <span className="contact-value">{entryInsights.pendingCheckOuts} records</span>
                </div>
              </div>
            </div>

            <div className="footer-bottom">
              <div className="footer-bottom-left">
                <p>2024 {resortName || 'Magallanes Resort'}. All rights reserved.</p>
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
