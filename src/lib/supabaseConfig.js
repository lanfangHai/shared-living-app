import { getSupabaseClient } from './supabaseClient.js'

export function isSupabaseConfigured() {
  return getSupabaseClient() != null
}
