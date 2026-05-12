import { createClient } from '@supabase/supabase-js'

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim()
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()

function getHostname(value) {
  try {
    return new URL(value).hostname
  } catch {
    return ''
  }
}

function getProjectRefFromUrl(value) {
  const hostname = getHostname(value)
  const match = hostname.match(/^([a-z0-9-]+)\.supabase\.co$/i)
  return match?.[1] ?? ''
}

function getProjectRefFromAnonKey(value) {
  const payload = value.split('.')[1]
  if (!payload) return ''

  try {
    const base64 = payload.replaceAll('-', '+').replaceAll('_', '/')
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
    const decoded = JSON.parse(atob(padded))
    return typeof decoded.ref === 'string' ? decoded.ref : ''
  } catch {
    return ''
  }
}

const supabaseHostname = getHostname(supabaseUrl)
const supabaseProjectRef = getProjectRefFromUrl(supabaseUrl)
const anonKeyProjectRef = getProjectRefFromAnonKey(supabaseAnonKey)
const projectRefsMatch =
  !supabaseProjectRef || !anonKeyProjectRef || supabaseProjectRef === anonKeyProjectRef

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    supabaseAnonKey.length > 20 &&
    projectRefsMatch,
)

export const supabaseConfigErrorMessage = !supabaseUrl
  ? 'Supabase is not configured. Add VITE_SUPABASE_URL to .env, then restart npm run dev.'
  : !supabaseAnonKey
    ? 'Supabase is not configured. Add VITE_SUPABASE_ANON_KEY to .env, then restart npm run dev.'
    : !supabaseUrl.startsWith('http') || !supabaseHostname
      ? 'VITE_SUPABASE_URL in .env must be the full Project URL from Supabase Project Settings > API, for example https://your-project-ref.supabase.co. Restart npm run dev after changing it.'
      : !projectRefsMatch
        ? 'VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are from different Supabase projects. Copy both values from the same Supabase Project Settings > API page, then restart npm run dev.'
        : 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env, then restart npm run dev.'

if (import.meta.env.DEV && !isSupabaseConfigured) {
  console.warn(`[supabase] ${supabaseConfigErrorMessage}`)
}

const networkErrorParts = [
  'failed to fetch',
  'fetch failed',
  'networkerror',
  'network request failed',
  'load failed',
  'could not be resolved',
  'name_not_resolved',
  'err_name_not_resolved',
]

export function isSupabaseNetworkError(error) {
  const message = String(error?.message ?? error ?? '').toLowerCase()
  return networkErrorParts.some((part) => message.includes(part))
}

export function getSupabaseErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const rawMessage = String(error?.message ?? error ?? '')
  const message = rawMessage.toLowerCase()

  if (isSupabaseNetworkError(error)) {
    return `Cannot connect to Supabase at ${supabaseHostname || 'the configured URL'}. The project URL in .env does not currently resolve. Copy the exact Project URL and anon public key from Supabase Project Settings > API, then restart npm run dev. If those values are already exact, check whether the Supabase project was paused, deleted, or blocked by DNS.`
  }

  if (message.includes('database error saving new user')) {
    return 'Supabase could not save the user profile. Run supabase/migrations/007_fix_signup_database_error.sql in the Supabase SQL Editor, then try again.'
  }

  if (
    message.includes('admin_sign_in') ||
    message.includes('admin_get_session') ||
    message.includes('admin_list_resorts') ||
    message.includes('admin_create_resort') ||
    message.includes('admin_list_staff_accounts') ||
    message.includes('admin_list_contact_messages') ||
    message.includes('admin_create_staff_account') ||
    message.includes('admin_update_staff_account') ||
    message.includes('admin_delete_staff_account') ||
    message.includes('admin_list_guest_entries') ||
    message.includes('admin_sign_out') ||
    message.includes('staff_sign_in') ||
    message.includes('staff_get_session') ||
    message.includes('staff_list_guest_entries') ||
    message.includes('staff_create_guest_entry') ||
    message.includes('staff_update_guest_entry') ||
    message.includes('staff_delete_guest_entry') ||
    message.includes('staff_sign_out') ||
    message.includes('public_create_contact_message')
  ) {
    return 'App database is not set up yet. Run the SQL files in supabase/migrations in order, including 001_core_database.sql, 004_staff_guest_entry_crud.sql, and 005_staff_account_schema_repair.sql, then try again.'
  }

  return error?.message || fallback
}

const clientUrl = isSupabaseConfigured ? supabaseUrl : 'https://placeholder.supabase.co'
const clientAnonKey = isSupabaseConfigured ? supabaseAnonKey : 'placeholder-anon-key'

export const supabase = createClient(clientUrl, clientAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
