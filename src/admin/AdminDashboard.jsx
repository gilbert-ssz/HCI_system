import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  createStaffAccount,
  deleteStaffAccount,
  getAdminSession,
  listAdminContactMessages,
  listAdminGuestEntries,
  listAdminResorts,
  listAdminStaffAccounts,
  signOutAdmin,
  updateStaffAccount,
} from '@/lib/adminAuth'
import {
  getSupabaseErrorMessage,
  isSupabaseConfigured,
} from '@/lib/supabase'
import '../login/login.css'
import './adminDashboard.css'

function parseVisitDate(row) {
  if (row.check_in) return new Date(`${row.check_in}T00:00:00`)
  return new Date(row.created_at)
}

function startOfWeek(date) {
  const next = new Date(date)
  next.setHours(0, 0, 0, 0)
  const day = next.getDay()
  const diff = day === 0 ? -6 : 1 - day
  next.setDate(next.getDate() + diff)
  return next
}

function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

function startOfYear(date) {
  return new Date(date.getFullYear(), 0, 1)
}

function formatDate(value) {
  if (!value) return 'Not set'
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatDateTime(value) {
  if (!value) return 'Not recorded'
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function getSexLabel(value) {
  if (value === 'female') return 'Female'
  if (value === 'male') return 'Male'
  if (value === 'other') return 'Other'
  if (value === 'prefer_not_to_say') return 'Prefer not to say'
  return 'Not specified'
}

const emptyStaffForm = {
  id: '',
  resortId: '',
  resortName: '',
  email: '',
  username: '',
  displayName: '',
  password: '',
  active: true,
}

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [checking, setChecking] = useState(true)
  const [loading, setLoading] = useState(false)
  const [adminEmail, setAdminEmail] = useState('')
  const [guests, setGuests] = useState([])
  const [resorts, setResorts] = useState([])
  const [staffAccounts, setStaffAccounts] = useState([])
  const [contactMessages, setContactMessages] = useState([])
  const [error, setError] = useState('')
  const [staffError, setStaffError] = useState('')
  const [messageError, setMessageError] = useState('')
  const [staffSuccess, setStaffSuccess] = useState('')
  const [search, setSearch] = useState('')
  const [period, setPeriod] = useState('all')
  const [selectedResortId, setSelectedResortId] = useState('all')
  const [activeView, setActiveView] = useState('guests')
  const [reportPeriod, setReportPeriod] = useState('week')
  const [staffForm, setStaffForm] = useState(emptyStaffForm)
  const [savingStaff, setSavingStaff] = useState(false)

  const loadGuests = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const data = await listAdminGuestEntries()
      setGuests(data)
    } catch (err) {
      setError(getSupabaseErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  const loadStaffResources = useCallback(async () => {
    setStaffError('')

    try {
      const [resortRows, staffRows] = await Promise.all([
        listAdminResorts(),
        listAdminStaffAccounts(),
      ])
      setResorts(resortRows)
      setStaffAccounts(staffRows)
      setStaffForm((current) => ({
        ...current,
        resortId: current.resortId || resortRows[0]?.id || '',
        resortName: current.resortName || resortRows[0]?.name || '',
      }))
    } catch (err) {
      setStaffError(getSupabaseErrorMessage(err))
    }
  }, [])

  const loadContactMessages = useCallback(async () => {
    setMessageError('')

    try {
      const data = await listAdminContactMessages()
      setContactMessages(data)
    } catch (err) {
      setMessageError(getSupabaseErrorMessage(err))
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function guard() {
      if (!isSupabaseConfigured) {
        navigate('/login', { replace: true })
        return
      }

      const adminSession = await getAdminSession()
      if (cancelled) return

      if (!adminSession) {
        navigate('/login', { replace: true })
        return
      }

      setAdminEmail(`${adminSession.displayName} (${adminSession.username})`)
      setChecking(false)
      await Promise.all([loadGuests(), loadStaffResources(), loadContactMessages()])
    }

    guard()
    return () => {
      cancelled = true
    }
  }, [loadContactMessages, loadGuests, loadStaffResources, navigate])

  const activeGuests = useMemo(() => {
    if (selectedResortId === 'all') return guests
    return guests.filter((guest) => guest.resort_id === selectedResortId)
  }, [guests, selectedResortId])

  const selectedResortName = useMemo(() => {
    if (selectedResortId === 'all') return 'All resorts and hotels'
    return resorts.find((resort) => resort.id === selectedResortId)?.name ?? 'Selected resort'
  }, [resorts, selectedResortId])

  const resortSummaries = useMemo(
    () =>
      resorts.map((resort) => {
        const resortGuests = guests.filter((guest) => guest.resort_id === resort.id)
        const latestGuest = resortGuests[0]

        return {
          ...resort,
          guestCount: resortGuests.length,
          staffCount: staffAccounts.filter((staff) => staff.resort_id === resort.id).length,
          latestGuestAt: latestGuest?.created_at ?? null,
        }
      }),
    [guests, resorts, staffAccounts],
  )

  const analytics = useMemo(() => {
    const now = new Date()
    const weekStart = startOfWeek(now)
    const monthStart = startOfMonth(now)
    const yearStart = startOfYear(now)

    const months = Array.from({ length: 6 }, (_, index) => {
      const monthDate = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1)
      return {
        key: `${monthDate.getFullYear()}-${monthDate.getMonth()}`,
        label: monthDate.toLocaleDateString(undefined, { month: 'short' }),
        start: monthDate,
        end: new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 1),
        count: 0,
      }
    })

    let week = 0
    let month = 0
    let year = 0

    activeGuests.forEach((guest) => {
      const visitDate = parseVisitDate(guest)
      if (Number.isNaN(visitDate.getTime())) return

      if (visitDate >= weekStart) week += 1
      if (visitDate >= monthStart) month += 1
      if (visitDate >= yearStart) year += 1

      months.forEach((item) => {
        if (visitDate >= item.start && visitDate < item.end) item.count += 1
      })
    })

    return {
      total: activeGuests.length,
      week,
      month,
      year,
      months,
      maxMonthCount: Math.max(1, ...months.map((item) => item.count)),
    }
  }, [activeGuests])

  const reportData = useMemo(() => {
    const now = new Date()

    if (reportPeriod === 'year') {
      const items = Array.from({ length: 12 }, (_, index) => {
        const monthDate = new Date(now.getFullYear(), index, 1)
        return {
          label: monthDate.toLocaleDateString(undefined, { month: 'short' }),
          start: monthDate,
          end: new Date(now.getFullYear(), index + 1, 1),
          count: 0,
        }
      })

      activeGuests.forEach((guest) => {
        const visitDate = parseVisitDate(guest)
        if (Number.isNaN(visitDate.getTime())) return
        items.forEach((item) => {
          if (visitDate >= item.start && visitDate < item.end) item.count += 1
        })
      })

      return {
        title: 'Yearly guest visits',
        description: 'Monthly totals for the current year.',
        total: analytics.year,
        items,
        max: Math.max(1, ...items.map((item) => item.count)),
      }
    }

    if (reportPeriod === 'month') {
      const monthStart = startOfMonth(now)
      const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1)
      const items = [
        { label: 'Week 1', start: monthStart, end: new Date(now.getFullYear(), now.getMonth(), 8), count: 0 },
        {
          label: 'Week 2',
          start: new Date(now.getFullYear(), now.getMonth(), 8),
          end: new Date(now.getFullYear(), now.getMonth(), 15),
          count: 0,
        },
        {
          label: 'Week 3',
          start: new Date(now.getFullYear(), now.getMonth(), 15),
          end: new Date(now.getFullYear(), now.getMonth(), 22),
          count: 0,
        },
        {
          label: 'Week 4+',
          start: new Date(now.getFullYear(), now.getMonth(), 22),
          end: nextMonth,
          count: 0,
        },
      ]

      activeGuests.forEach((guest) => {
        const visitDate = parseVisitDate(guest)
        if (Number.isNaN(visitDate.getTime())) return
        items.forEach((item) => {
          if (visitDate >= item.start && visitDate < item.end) item.count += 1
        })
      })

      return {
        title: 'Monthly guest visits',
        description: 'Current month totals grouped by week.',
        total: analytics.month,
        items,
        max: Math.max(1, ...items.map((item) => item.count)),
      }
    }

    const weekStart = startOfWeek(now)
    const items = Array.from({ length: 7 }, (_, index) => {
      const start = new Date(weekStart)
      start.setDate(weekStart.getDate() + index)
      const end = new Date(start)
      end.setDate(start.getDate() + 1)
      return {
        label: start.toLocaleDateString(undefined, { weekday: 'short' }),
        start,
        end,
        count: 0,
      }
    })

    activeGuests.forEach((guest) => {
      const visitDate = parseVisitDate(guest)
      if (Number.isNaN(visitDate.getTime())) return
      items.forEach((item) => {
        if (visitDate >= item.start && visitDate < item.end) item.count += 1
      })
    })

    return {
      title: 'Weekly guest visits',
      description: 'Daily totals for the current week.',
      total: analytics.week,
      items,
      max: Math.max(1, ...items.map((item) => item.count)),
    }
  }, [activeGuests, analytics.month, analytics.week, analytics.year, reportPeriod])

  const filteredGuests = useMemo(() => {
    const now = new Date()
    const periodStart =
      period === 'week'
        ? startOfWeek(now)
        : period === 'month'
          ? startOfMonth(now)
          : period === 'year'
            ? startOfYear(now)
            : null

    const query = search.trim().toLowerCase()

    return activeGuests.filter((guest) => {
      const visitDate = parseVisitDate(guest)
      if (periodStart && visitDate < periodStart) return false

      if (!query) return true

      return [
        guest.full_name,
        guest.contact_email,
        guest.phone,
        guest.nationality,
        guest.notes,
        guest.resort_name,
        guest.staff_name,
        guest.staff_username,
        getSexLabel(guest.sex),
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query))
    })
  }, [activeGuests, period, search])

  const filteredStaffAccounts = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return staffAccounts

    return staffAccounts.filter((staff) =>
      [staff.display_name, staff.email, staff.username, staff.resort_name]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    )
  }, [search, staffAccounts])

  const filteredContactMessages = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return contactMessages

    return contactMessages.filter((message) =>
      [
        message.first_name,
        message.last_name,
        message.email,
        message.phone,
        message.message,
        message.status,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    )
  }, [contactMessages, search])

  const resetStaffForm = () => {
    setStaffForm({
      ...emptyStaffForm,
      resortId: resorts[0]?.id || '',
      resortName: resorts[0]?.name || '',
    })
    setStaffError('')
    setStaffSuccess('')
  }

  const handleResortNameChange = (value) => {
    const matchingResort = resorts.find(
      (resort) => resort.name.toLowerCase() === value.trim().toLowerCase(),
    )

    setStaffForm((current) => ({
      ...current,
      resortName: value,
      resortId: matchingResort?.id || '',
    }))
  }

  const handleSelectResort = (resortId, nextView) => {
    setSelectedResortId(resortId)
    if (nextView) setActiveView(nextView)
  }

  const handleEditStaff = (staff) => {
    setStaffForm({
      id: staff.id,
      resortId: staff.resort_id,
      resortName: staff.resort_name || '',
      email: staff.email,
      username: staff.username,
      displayName: staff.display_name,
      password: '',
      active: Boolean(staff.active),
    })
    setStaffError('')
    setStaffSuccess('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSubmitStaff = async (event) => {
    event.preventDefault()
    setStaffError('')
    setStaffSuccess('')
    setSavingStaff(true)

    try {
      const payload = {
        id: staffForm.id,
        resortId: staffForm.resortId,
        resortName: staffForm.resortName.trim(),
        email: staffForm.email.trim(),
        username: staffForm.username.trim(),
        displayName: staffForm.displayName.trim(),
        password: staffForm.password,
        active: staffForm.active,
      }

      if (staffForm.id) {
        await updateStaffAccount(payload)
        setStaffSuccess('Staff account updated.')
      } else {
        await createStaffAccount(payload)
        setStaffSuccess('Staff account created.')
      }

      await loadStaffResources()
      setStaffForm({
        ...emptyStaffForm,
        resortId: staffForm.resortId || resorts[0]?.id || '',
        resortName: staffForm.resortName || resorts[0]?.name || '',
      })
    } catch (err) {
      setStaffError(getSupabaseErrorMessage(err))
    } finally {
      setSavingStaff(false)
    }
  }

  const handleToggleStaffActive = async (staff) => {
    setStaffError('')
    setStaffSuccess('')

    try {
      await updateStaffAccount({
        id: staff.id,
        resortId: staff.resort_id,
        resortName: staff.resort_name,
        email: staff.email,
        username: staff.username,
        displayName: staff.display_name,
        password: '',
        active: !staff.active,
      })
      setStaffSuccess(staff.active ? 'Staff account deactivated.' : 'Staff account activated.')
      await loadStaffResources()
    } catch (err) {
      setStaffError(getSupabaseErrorMessage(err))
    }
  }

  const handleDeleteStaff = async (staff) => {
    const confirmed = window.confirm(`Delete staff account "${staff.username}"?`)
    if (!confirmed) return

    setStaffError('')
    setStaffSuccess('')

    try {
      await deleteStaffAccount(staff.id)
      setStaffSuccess('Staff account deleted.')
      await loadStaffResources()
      if (staffForm.id === staff.id) resetStaffForm()
    } catch (err) {
      setStaffError(getSupabaseErrorMessage(err))
    }
  }

  const handleSignOut = async () => {
    await signOutAdmin()
    navigate('/login', { replace: true })
  }

  if (checking) {
    return (
      <div className="page admin-page">
        <div className="admin-loading">Loading admin dashboard...</div>
      </div>
    )
  }

  return (
    <>
      <nav className="navbar admin-navbar">
        <div className="navbar-content">
          <Link to="/admin-dashboard" className="navbar-brand" style={{ textDecoration: 'none' }}>
            <span className="navbar-logo" />
            <span className="navbar-title">Magallanes Resort</span>
          </Link>
          <div className="navbar-links">
            <button
              type="button"
              className={`nav-link admin-nav-button${activeView === 'guests' ? ' admin-nav-current' : ''}`}
              onClick={() => setActiveView('guests')}
              aria-current={activeView === 'guests' ? 'page' : undefined}
            >
              Guest Lists
            </button>
            <button
              type="button"
              className={`nav-link admin-nav-button${activeView === 'reports' ? ' admin-nav-current' : ''}`}
              onClick={() => setActiveView('reports')}
              aria-current={activeView === 'reports' ? 'page' : undefined}
            >
              Reports
            </button>
            <button
              type="button"
              className={`nav-link admin-nav-button${activeView === 'staff' ? ' admin-nav-current' : ''}`}
              onClick={() => setActiveView('staff')}
              aria-current={activeView === 'staff' ? 'page' : undefined}
            >
              Staff Accounts
            </button>
            <button
              type="button"
              className={`nav-link admin-nav-button${activeView === 'messages' ? ' admin-nav-current' : ''}`}
              onClick={() => setActiveView('messages')}
              aria-current={activeView === 'messages' ? 'page' : undefined}
            >
              Messages
            </button>
            <button type="button" className="admin-signout" onClick={handleSignOut}>
              Sign out
            </button>
          </div>
        </div>
      </nav>

      <main className="page admin-page">
        <section className="admin-shell">
          <div className="admin-hero">
            <div>
              <p className="admin-eyebrow">Admin report</p>
              <h1 className="admin-title">Guest Monitoring Dashboard</h1>
              <p className="admin-subtitle">
                {activeView === 'guests'
                  ? 'Review every submitted guest information record from the guest form.'
                  : activeView === 'reports'
                    ? 'Track how many tourists or guests visited the resort this week, month, and year.'
                    : activeView === 'staff'
                      ? 'Create, assign, edit, deactivate, and delete resort staff accounts.'
                      : 'Review messages submitted from the public contact page.'}
              </p>
            </div>
            <div className="admin-profile">
              <span>Signed in as</span>
              <strong>{adminEmail}</strong>
            </div>
          </div>

          {activeView === 'guests' || activeView === 'reports' ? (
            <section className="admin-resort-picker" aria-label="Choose resort guest list">
              <button
                type="button"
                className={`admin-resort-card${selectedResortId === 'all' ? ' active' : ''}`}
                onClick={() => handleSelectResort('all')}
              >
                <span>All resorts / hotels</span>
                <strong>{guests.length}</strong>
                <small>{staffAccounts.length} staff accounts</small>
              </button>

              {resortSummaries.map((resort) => (
                <button
                  type="button"
                  key={resort.id}
                  className={`admin-resort-card${selectedResortId === resort.id ? ' active' : ''}`}
                  onClick={() => handleSelectResort(resort.id)}
                >
                  <span>{resort.name}</span>
                  <strong>{resort.guestCount}</strong>
                  <small>
                    {resort.staffCount} staff - latest {formatDateTime(resort.latestGuestAt)}
                  </small>
                </button>
              ))}
            </section>
          ) : null}

          {activeView === 'reports' ? (
            <>
              {error ? <p className="admin-error admin-report-error">{error}</p> : null}

              <section className="admin-stats" aria-label="Guest visit analytics">
                <article className="admin-stat-card">
                  <span>Total records</span>
                  <strong>{analytics.total}</strong>
                  <small>Saved guest entries for this selection</small>
                </article>
                <article className="admin-stat-card">
                  <span>This week</span>
                  <strong>{analytics.week}</strong>
                  <small>Visits from Monday onward</small>
                </article>
                <article className="admin-stat-card">
                  <span>This month</span>
                  <strong>{analytics.month}</strong>
                  <small>Visits in current month</small>
                </article>
                <article className="admin-stat-card">
                  <span>This year</span>
                  <strong>{analytics.year}</strong>
                  <small>Visits in current year</small>
                </article>
              </section>

              <section className="admin-report-grid" aria-label="Monthly guest report">
                <div className="admin-panel">
                  <div className="admin-panel-heading">
                    <div>
                      <h2>{reportData.title}</h2>
                      <p className="admin-panel-subtitle">
                        {reportData.description} Showing {selectedResortName}.
                      </p>
                    </div>
                    <div className="admin-report-actions">
                      <div className="admin-period-tabs" aria-label="Report period filter">
                        <button
                          type="button"
                          className={reportPeriod === 'week' ? 'active' : ''}
                          onClick={() => setReportPeriod('week')}
                        >
                          Week
                        </button>
                        <button
                          type="button"
                          className={reportPeriod === 'month' ? 'active' : ''}
                          onClick={() => setReportPeriod('month')}
                        >
                          Month
                        </button>
                        <button
                          type="button"
                          className={reportPeriod === 'year' ? 'active' : ''}
                          onClick={() => setReportPeriod('year')}
                        >
                          Year
                        </button>
                      </div>
                    <button
                      type="button"
                      className="admin-refresh"
                      onClick={loadGuests}
                      disabled={loading}
                    >
                      {loading ? 'Refreshing...' : 'Refresh'}
                    </button>
                    </div>
                  </div>
                  <div className="admin-chart-layout">
                    <div className="admin-chart-total">
                      <span>{reportPeriod}</span>
                      <strong>{reportData.total}</strong>
                      <small>guest visits</small>
                    </div>
                    <div className="admin-bars">
                    {reportData.items.map((item) => (
                      <div className="admin-bar-item" key={item.label}>
                        <div className="admin-bar-track">
                          <span
                            className="admin-bar-fill"
                            style={{
                              height: `${Math.max(8, (item.count / reportData.max) * 100)}%`,
                            }}
                          />
                        </div>
                        <strong>{item.count}</strong>
                        <span>{item.label}</span>
                      </div>
                    ))}
                    </div>
                  </div>
                </div>

                <div className="admin-panel admin-summary-panel">
                  <h2>Report summary</h2>
                  <p>
                    Counts use the guest check-in date when available. If check-in is empty, the
                    saved record date is used so every submitted guest can still appear in
                    analytics for {selectedResortName}.
                  </p>
                  <div className="admin-summary-list">
                    <span>Guests this week: {analytics.week}</span>
                    <span>Guests this month: {analytics.month}</span>
                    <span>Guests this year: {analytics.year}</span>
                    <span>Latest save: {formatDateTime(activeGuests[0]?.created_at)}</span>
                  </div>
                </div>
              </section>
            </>
          ) : activeView === 'messages' ? (
            <section className="admin-panel admin-records" id="contact-messages">
              <div className="admin-records-header">
                <div>
                  <p className="admin-eyebrow">Contact messages</p>
                  <h2>Public inquiries</h2>
                </div>
                <div className="admin-controls">
                  <input
                    className="admin-search"
                    type="search"
                    placeholder="Search messages..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                  <button type="button" className="admin-refresh" onClick={loadContactMessages}>
                    Refresh
                  </button>
                </div>
              </div>

              {messageError ? <p className="admin-error">{messageError}</p> : null}

              {filteredContactMessages.length === 0 ? (
                <p className="admin-empty">No contact messages found.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table admin-messages-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Phone</th>
                        <th>Message</th>
                        <th>Status</th>
                        <th>Sent</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredContactMessages.map((message) => (
                        <tr key={message.id}>
                          <td>
                            <strong>
                              {[message.first_name, message.last_name].filter(Boolean).join(' ')}
                            </strong>
                          </td>
                          <td>{message.email}</td>
                          <td>{message.phone || 'No phone'}</td>
                          <td className="admin-notes">{message.message}</td>
                          <td>{message.status}</td>
                          <td>{formatDateTime(message.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ) : activeView === 'staff' ? (
            <section className="admin-staff-layout" id="staff-accounts">
              <form className="admin-panel admin-staff-form" onSubmit={handleSubmitStaff}>
                <div className="admin-panel-heading">
                  <div>
                    <p className="admin-eyebrow">Staff accounts</p>
                    <h2>{staffForm.id ? 'Edit staff account' : 'Create staff account'}</h2>
                    <p className="admin-panel-subtitle">
                      Staff can log in only after this account is created and assigned to a resort.
                    </p>
                  </div>
                  {staffForm.id ? (
                    <button type="button" className="admin-refresh" onClick={resetStaffForm}>
                      New account
                    </button>
                  ) : null}
                </div>

                <div className="admin-form-grid">
                  <div className="form-group">
                    <label className="form-label" htmlFor="staff-resort">
                      Resort / hotel name
                    </label>
                    <input
                      id="staff-resort"
                      className="form-input admin-form-input"
                      type="text"
                      list="admin-resort-options"
                      value={staffForm.resortName}
                      onChange={(event) => handleResortNameChange(event.target.value)}
                      placeholder="Type or choose a resort"
                      required
                    />
                    <datalist id="admin-resort-options">
                      {resorts.map((resort) => (
                        <option key={resort.id} value={resort.name} />
                      ))}
                    </datalist>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="staff-name">
                      Staff name
                    </label>
                    <input
                      id="staff-name"
                      className="form-input admin-form-input"
                      type="text"
                      value={staffForm.displayName}
                      onChange={(event) =>
                        setStaffForm((current) => ({ ...current, displayName: event.target.value }))
                      }
                      placeholder="Front desk staff"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="staff-email">
                      Email
                    </label>
                    <input
                      id="staff-email"
                      className="form-input admin-form-input"
                      type="email"
                      value={staffForm.email}
                      onChange={(event) =>
                        setStaffForm((current) => ({ ...current, email: event.target.value }))
                      }
                      placeholder="staff@example.com"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="staff-username">
                      Username
                    </label>
                    <input
                      id="staff-username"
                      className="form-input admin-form-input"
                      type="text"
                      value={staffForm.username}
                      onChange={(event) =>
                        setStaffForm((current) => ({ ...current, username: event.target.value }))
                      }
                      placeholder="frontdesk"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="staff-password">
                      Password
                    </label>
                    <input
                      id="staff-password"
                      className="form-input admin-form-input"
                      type="password"
                      value={staffForm.password}
                      onChange={(event) =>
                        setStaffForm((current) => ({ ...current, password: event.target.value }))
                      }
                      placeholder={staffForm.id ? 'Leave blank to keep current' : 'Minimum 6 characters'}
                    />
                  </div>

                  <label className="admin-active-toggle">
                    <input
                      type="checkbox"
                      checked={staffForm.active}
                      onChange={(event) =>
                        setStaffForm((current) => ({ ...current, active: event.target.checked }))
                      }
                    />
                    <span>Active account</span>
                  </label>
                </div>

                {staffError ? <p className="admin-error">{staffError}</p> : null}
                {staffSuccess ? <p className="success-message admin-success">{staffSuccess}</p> : null}

                <button type="submit" className="admin-refresh admin-staff-submit" disabled={savingStaff}>
                  {savingStaff ? 'Saving...' : staffForm.id ? 'Save staff account' : 'Create staff account'}
                </button>
              </form>

              <section className="admin-panel admin-records">
                <div className="admin-records-header">
                  <div>
                    <p className="admin-eyebrow">Managed access</p>
                    <h2>Staff account list</h2>
                  </div>
                  <div className="admin-controls">
                    <input
                      className="admin-search"
                      type="search"
                      placeholder="Search staff..."
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                    />
                    <button type="button" className="admin-refresh" onClick={loadStaffResources}>
                      Refresh
                    </button>
                  </div>
                </div>

                {filteredStaffAccounts.length === 0 ? (
                  <p className="admin-empty">No staff accounts found.</p>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table admin-staff-table">
                      <thead>
                        <tr>
                          <th>Staff</th>
                          <th>Resort</th>
                          <th>Status</th>
                          <th>Last login</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredStaffAccounts.map((staff) => (
                          <tr key={staff.id}>
                            <td>
                              <strong>{staff.display_name}</strong>
                              <span>{staff.email}</span>
                              <span>@{staff.username}</span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="admin-link-button"
                                onClick={() => handleSelectResort(staff.resort_id, 'guests')}
                              >
                                {staff.resort_name}
                              </button>
                            </td>
                            <td>{staff.active ? 'Active' : 'Inactive'}</td>
                            <td>{formatDateTime(staff.last_login)}</td>
                            <td>
                              <div className="admin-row-actions">
                                <button type="button" onClick={() => handleEditStaff(staff)}>
                                  Edit
                                </button>
                                <button type="button" onClick={() => handleToggleStaffActive(staff)}>
                                  {staff.active ? 'Deactivate' : 'Activate'}
                                </button>
                                <button type="button" onClick={() => handleDeleteStaff(staff)}>
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </section>
          ) : (
            <section className="admin-panel admin-records" id="guest-records">
              <div className="admin-records-header">
                <div>
                  <p className="admin-eyebrow">Guest lists</p>
                  <h2>{selectedResortName}</h2>
                </div>
                <div className="admin-controls">
                  <input
                    className="admin-search"
                    type="search"
                    placeholder="Search guests..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                  <select
                    className="admin-filter"
                    value={period}
                    onChange={(event) => setPeriod(event.target.value)}
                  >
                    <option value="all">All time</option>
                    <option value="week">This week</option>
                    <option value="month">This month</option>
                    <option value="year">This year</option>
                  </select>
                  <button
                    type="button"
                    className="admin-refresh"
                    onClick={loadGuests}
                    disabled={loading}
                  >
                    {loading ? 'Refreshing...' : 'Refresh'}
                  </button>
                </div>
              </div>

              {error ? <p className="admin-error">{error}</p> : null}

              {loading ? (
                <p className="admin-empty">Loading guest records...</p>
              ) : filteredGuests.length === 0 ? (
                <p className="admin-empty">No guest records found for this view.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Full name</th>
                        <th>Resort</th>
                        <th>Staff</th>
                        <th>Sex</th>
                        <th>Age</th>
                        <th>Email</th>
                        <th>Phone</th>
                        <th>Nationality</th>
                        <th>Check-in</th>
                        <th>Check-out</th>
                        <th>Notes</th>
                        <th>Recorded</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredGuests.map((guest) => (
                        <tr key={guest.id}>
                          <td>
                            <strong>{guest.full_name?.trim() || 'Guest (no name)'}</strong>
                          </td>
                          <td>{guest.resort_name || 'Not set'}</td>
                          <td>
                            <strong>{guest.staff_name || 'Legacy account'}</strong>
                            <span>{guest.staff_username ? `@${guest.staff_username}` : ''}</span>
                          </td>
                          <td>{getSexLabel(guest.sex)}</td>
                          <td>{guest.age == null ? 'Not set' : guest.age}</td>
                          <td>{guest.contact_email || 'No email'}</td>
                          <td>{guest.phone || 'No phone'}</td>
                          <td>{guest.nationality || 'Not set'}</td>
                          <td>{formatDate(guest.check_in)}</td>
                          <td>{formatDate(guest.check_out)}</td>
                          <td className="admin-notes">{guest.notes || 'No notes'}</td>
                          <td>{formatDateTime(guest.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </section>
      </main>
    </>
  )
}
