/** Device-local “accounts” only — never synced. Cross-device login requires Supabase Auth (see AuthPage + .env.example). */
export const AUTH_USERS_KEY = 'slmvp.auth.users'

export function loadAuthUsers() {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(AUTH_USERS_KEY)
    if (raw == null) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveAuthUsers(users) {
  window.localStorage.setItem(AUTH_USERS_KEY, JSON.stringify(users))
}

async function derive(password, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', iterations: 600000,
    salt: Uint8Array.from(atob(salt), ch => ch.charCodeAt(0)),
  }, key, 256)
  return btoa(String.fromCharCode(...new Uint8Array(bits)))
}

async function localRecord(username, password) {
  const salt = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))
  return { username, salt, digest: await derive(password, salt) }
}

export async function registerLocalUser(name, password) {
  const record = await localRecord(name.trim(), password)
  if (findRegisteredUsername(name)) return null
  saveAuthUsers([...loadAuthUsers(), record])
  return record.username
}

export async function verifyLocalUser(name, password) {
  const canonical = findRegisteredUsername(name)
  if (!canonical) return null
  const user = loadAuthUsers().find(x => x?.username === canonical)
  if (!user) return null
  if (user.salt && user.digest) {
    return await derive(password, user.salt) === user.digest ? canonical : null
  }
  // Upgrade older device-only accounts on their first successful login.
  if (typeof user.password !== 'string' || user.password !== password) return null
  const record = await localRecord(canonical, password)
  saveAuthUsers(loadAuthUsers().map(x => x?.username === canonical ? record : x))
  return canonical
}

/**
 * Case-insensitive lookup. Returns the stored username (canonical casing) or null.
 */
export function findRegisteredUsername(input) {
  const q = String(input || '').trim().toLowerCase()
  if (!q) return null
  const users = loadAuthUsers()
  const found = users.find((x) => x && typeof x === 'object' && String(x.username).trim().toLowerCase() === q)
  return found ? String(found.username).trim() : null
}
