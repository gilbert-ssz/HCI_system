import { supabase } from '@/lib/supabase'

const ADMIN_SESSION_KEY = 'magallanes_admin_session'
const STAFF_SESSION_KEY = 'magallanes_staff_session'

function normalizeAdminSession(session) {
  if (!session?.session_token) return null

  return {
    token: session.session_token,
    username: session.username ?? 'admin',
    displayName: session.display_name ?? 'Municipal Admin',
    expiresAt: session.expires_at ?? null,
  }
}

function normalizeStaffSession(session) {
  if (!session?.session_token) return null

  return {
    token: session.session_token,
    staffId: session.staff_id ?? null,
    username: session.username ?? '',
    email: session.email ?? '',
    displayName: session.display_name ?? 'Resort Staff',
    resortId: session.resort_id ?? null,
    resortName: session.resort_name ?? 'Assigned resort',
    active: Boolean(session.active),
    expiresAt: session.expires_at ?? null,
  }
}

function getStoredSession(key, clear) {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null

    const session = JSON.parse(raw)
    if (!session?.token) return null

    if (session.expiresAt && new Date(session.expiresAt).getTime() <= Date.now()) {
      clear()
      return null
    }

    return session
  } catch {
    clear()
    return null
  }
}

export function getStoredAdminSession() {
  return getStoredSession(ADMIN_SESSION_KEY, clearStoredAdminSession)
}

export function getStoredStaffSession() {
  return getStoredSession(STAFF_SESSION_KEY, clearStoredStaffSession)
}

export function saveAdminSession(session) {
  sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session))
}

export function saveStaffSession(session) {
  sessionStorage.setItem(STAFF_SESSION_KEY, JSON.stringify(session))
}

export function clearStoredAdminSession() {
  sessionStorage.removeItem(ADMIN_SESSION_KEY)
}

export function clearStoredStaffSession() {
  sessionStorage.removeItem(STAFF_SESSION_KEY)
}

export async function signInAdmin(username, password) {
  const { data, error } = await supabase
    .rpc('admin_sign_in', {
      p_username: username.trim(),
      p_password: password,
    })
    .single()

  if (error) throw error

  const session = normalizeAdminSession(data)
  if (!session) throw new Error('Admin login did not return a session.')

  saveAdminSession(session)
  return session
}

export async function signInStaff(login, password) {
  const { data, error } = await supabase
    .rpc('staff_sign_in', {
      p_login: login.trim(),
      p_password: password,
    })
    .single()

  if (error) throw error

  const session = normalizeStaffSession(data)
  if (!session) throw new Error('Staff login did not return a session.')

  saveStaffSession(session)
  return session
}

export async function getAdminSession() {
  const stored = getStoredAdminSession()
  if (!stored?.token) return null

  const { data, error } = await supabase
    .rpc('admin_get_session', {
      p_session_token: stored.token,
    })
    .maybeSingle()

  if (error || !data) {
    clearStoredAdminSession()
    return null
  }

  const session = {
    ...stored,
    username: data.username ?? stored.username,
    displayName: data.display_name ?? stored.displayName,
    expiresAt: data.expires_at ?? stored.expiresAt,
  }

  saveAdminSession(session)
  return session
}

export async function getStaffSession() {
  const stored = getStoredStaffSession()
  if (!stored?.token) return null

  const { data, error } = await supabase
    .rpc('staff_get_session', {
      p_session_token: stored.token,
    })
    .maybeSingle()

  if (error || !data) {
    clearStoredStaffSession()
    return null
  }

  const session = {
    ...stored,
    staffId: data.staff_id ?? stored.staffId,
    username: data.username ?? stored.username,
    email: data.email ?? stored.email,
    displayName: data.display_name ?? stored.displayName,
    resortId: data.resort_id ?? stored.resortId,
    resortName: data.resort_name ?? stored.resortName,
    active: Boolean(data.active),
    expiresAt: data.expires_at ?? stored.expiresAt,
  }

  saveStaffSession(session)
  return session
}

export async function signOutAdmin() {
  const stored = getStoredAdminSession()
  clearStoredAdminSession()

  if (!stored?.token) return

  const { error } = await supabase.rpc('admin_sign_out', {
    p_session_token: stored.token,
  })

  if (error) {
    console.warn('Failed to clear admin session:', error)
  }
}

export async function signOutStaff() {
  const stored = getStoredStaffSession()
  clearStoredStaffSession()

  if (!stored?.token) return

  const { error } = await supabase.rpc('staff_sign_out', {
    p_session_token: stored.token,
  })

  if (error) {
    console.warn('Failed to clear staff session:', error)
  }
}

export async function listAdminGuestEntries() {
  const stored = getStoredAdminSession()
  if (!stored?.token) throw new Error('Admin session expired. Please sign in again.')

  const { data, error } = await supabase.rpc('admin_list_guest_entries', {
    p_session_token: stored.token,
  })

  if (error) {
    clearStoredAdminSession()
    throw error
  }

  return data ?? []
}

export async function listAdminResorts() {
  const stored = getStoredAdminSession()
  if (!stored?.token) throw new Error('Admin session expired. Please sign in again.')

  const { data, error } = await supabase.rpc('admin_list_resorts', {
    p_session_token: stored.token,
  })

  if (error) {
    clearStoredAdminSession()
    throw error
  }

  return data ?? []
}

export async function createAdminResort(name) {
  const stored = getStoredAdminSession()
  if (!stored?.token) throw new Error('Admin session expired. Please sign in again.')

  const { data, error } = await supabase.rpc('admin_create_resort', {
    p_session_token: stored.token,
    p_name: name,
  })

  if (error) throw error
  return data
}

export async function listAdminStaffAccounts() {
  const stored = getStoredAdminSession()
  if (!stored?.token) throw new Error('Admin session expired. Please sign in again.')

  const { data, error } = await supabase.rpc('admin_list_staff_accounts', {
    p_session_token: stored.token,
  })

  if (error) {
    clearStoredAdminSession()
    throw error
  }

  return data ?? []
}

export async function listAdminContactMessages() {
  const stored = getStoredAdminSession()
  if (!stored?.token) throw new Error('Admin session expired. Please sign in again.')

  const { data, error } = await supabase.rpc('admin_list_contact_messages', {
    p_session_token: stored.token,
  })

  if (error) {
    clearStoredAdminSession()
    throw error
  }

  return data ?? []
}

export async function createContactMessage(message) {
  const { error } = await supabase.rpc('public_create_contact_message', {
    p_first_name: message.firstName,
    p_last_name: message.lastName,
    p_email: message.email,
    p_phone: message.phone,
    p_message: message.message,
  })

  if (error) throw error
}

export async function createStaffAccount(account) {
  const stored = getStoredAdminSession()
  if (!stored?.token) throw new Error('Admin session expired. Please sign in again.')

  const resortId = account.resortName?.trim()
    ? await createAdminResort(account.resortName)
    : account.resortId

  const { error } = await supabase.rpc('admin_create_staff_account', {
    p_session_token: stored.token,
    p_resort_id: resortId,
    p_email: account.email,
    p_username: account.username,
    p_password: account.password,
    p_display_name: account.displayName,
  })

  if (error) throw error
}

export async function updateStaffAccount(account) {
  const stored = getStoredAdminSession()
  if (!stored?.token) throw new Error('Admin session expired. Please sign in again.')

  const resortId = account.resortName?.trim()
    ? await createAdminResort(account.resortName)
    : account.resortId

  const { error } = await supabase.rpc('admin_update_staff_account', {
    p_session_token: stored.token,
    p_staff_id: account.id,
    p_resort_id: resortId,
    p_email: account.email,
    p_username: account.username,
    p_password: account.password || '',
    p_display_name: account.displayName,
    p_active: account.active,
  })

  if (error) throw error
}

export async function deleteStaffAccount(staffId) {
  const stored = getStoredAdminSession()
  if (!stored?.token) throw new Error('Admin session expired. Please sign in again.')

  const { error } = await supabase.rpc('admin_delete_staff_account', {
    p_session_token: stored.token,
    p_staff_id: staffId,
  })

  if (error) throw error
}

export async function listStaffGuestEntries() {
  const stored = getStoredStaffSession()
  if (!stored?.token) throw new Error('Staff session expired. Please sign in again.')

  const { data, error } = await supabase.rpc('staff_list_guest_entries', {
    p_session_token: stored.token,
  })

  if (error) {
    clearStoredStaffSession()
    throw error
  }

  return data ?? []
}

export async function createStaffGuestEntry(entry) {
  const stored = getStoredStaffSession()
  if (!stored?.token) throw new Error('Staff session expired. Please sign in again.')

  const { error } = await supabase.rpc('staff_create_guest_entry', {
    p_session_token: stored.token,
    p_full_name: entry.fullName,
    p_contact_email: entry.contactEmail,
    p_phone: entry.phone,
    p_nationality: entry.nationality,
    p_sex: entry.sex,
    p_age: entry.age,
    p_check_in: entry.checkIn || null,
    p_check_out: entry.checkOut || null,
    p_notes: entry.notes,
  })

  if (error) throw error
}

export async function updateStaffGuestEntry(entry) {
  const stored = getStoredStaffSession()
  if (!stored?.token) throw new Error('Staff session expired. Please sign in again.')

  const { error } = await supabase.rpc('staff_update_guest_entry', {
    p_session_token: stored.token,
    p_entry_id: entry.id,
    p_full_name: entry.fullName,
    p_contact_email: entry.contactEmail,
    p_phone: entry.phone,
    p_nationality: entry.nationality,
    p_sex: entry.sex,
    p_age: entry.age,
    p_check_in: entry.checkIn || null,
    p_check_out: entry.checkOut || null,
    p_notes: entry.notes,
  })

  if (error) throw error
}

export async function deleteStaffGuestEntry(entryId) {
  const stored = getStoredStaffSession()
  if (!stored?.token) throw new Error('Staff session expired. Please sign in again.')

  const { error } = await supabase.rpc('staff_delete_guest_entry', {
    p_session_token: stored.token,
    p_entry_id: entryId,
  })

  if (error) throw error
}
