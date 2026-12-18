/**
 * Household roles for UI and permissions.
 * Cloud: `owner` / `admin` / `member` come from Supabase; the first member is the default owner but roles can change later.
 * Local: `owner` / `admins` live in household metadata alongside the roster.
 */

function ciEq(a, b) {
  const x = String(a || '').trim().toLowerCase()
  const y = String(b || '').trim().toLowerCase()
  return Boolean(x && y && x === y)
}

export function normalizeHouseholdMeta(input) {
  const owner = typeof input?.owner === 'string' ? input.owner.trim() : ''
  const admins = Array.isArray(input?.admins)
    ? [...new Set(input.admins.map((a) => String(a).trim()).filter(Boolean))]
    : []
  return { owner, admins }
}

/** Stub for demo sessions (Demo user is the only “owner” in demo UI). */
export function demoHouseholdMeta() {
  return { owner: 'Demo user', admins: [] }
}

/**
 * Role-only check: may this actor remove this target from the roster (before chore/bill guards)?
 * - No one may remove the owner.
 * - No one may remove themselves here (handled separately).
 * - Owner may remove any non-owner (if data allows).
 * - Admins may remove members who are not owner and not admin.
 * - Members cannot remove others.
 */
/**
 * Cloud / meta: owner or listed admins may invite (matches `add_household_member_invite` RPC).
 * Single-person household: if you are the only name on the roster, you may invite from day one
 * (covers empty `meta.owner` until bundle refresh or profile edge cases).
 *
 * @param {string} actor
 * @param {{ owner?: string, admins?: string[] }} meta
 * @param {{ roster?: string[] }} [opts]
 */
export function canActorInviteHouseholdMember(actor, meta, opts = {}) {
  const a = String(actor || '').trim()
  if (!a) return false

  const roster = opts.roster
  if (Array.isArray(roster) && roster.length === 1) {
    const only = String(roster[0] || '').trim()
    if (only && only.toLowerCase() === a.toLowerCase()) return true
  }

  const { owner, admins } = normalizeHouseholdMeta(meta)
  if (!owner) return false
  if (ciEq(a, owner)) return true
  return admins.some((x) => ciEq(a, x))
}

export function canActorDeleteHouseholdMember(actor, target, meta) {
  const a = String(actor || '').trim()
  const t = String(target || '').trim()
  if (!a || !t || ciEq(a, t)) return false

  const { owner, admins } = normalizeHouseholdMeta(meta)
  if (!owner || ciEq(t, owner)) return false

  if (ciEq(a, owner)) return true
  const aIsAdmin = admins.some((x) => ciEq(a, x))
  const tIsAdmin = admins.some((x) => ciEq(t, x))
  if (aIsAdmin) {
    if (tIsAdmin) return false
    return true
  }
  return false
}

export function memberRoleLabel(name, meta) {
  const n = String(name || '').trim()
  const { owner, admins } = normalizeHouseholdMeta(meta)
  if (n && owner && ciEq(n, owner)) return 'owner'
  if (admins.some((x) => ciEq(n, x))) return 'admin'
  return 'member'
}

/** Badge text for Household UI (matches DB roles). */
export function memberRoleBadgeLabel(role) {
  if (role === 'owner') return 'Owner'
  if (role === 'admin') return 'Admin'
  return 'Member'
}

/**
 * One-time owner when metadata is missing: deterministic so a shared browser doesn’t flip owner per login.
 */
export function initialOwnerFromRoster(roster) {
  const list = Array.isArray(roster)
    ? [...new Set(roster.map((x) => String(x).trim()).filter(Boolean))]
    : []
  if (list.length === 0) return ''
  return [...list].sort((x, y) => x.localeCompare(y, undefined, { sensitivity: 'base' }))[0]
}
