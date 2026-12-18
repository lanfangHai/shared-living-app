/** @typedef {'proposed' | 'active' | 'needs_review' | 'archived'} RuleStatus */

export const RULE_STATUSES = /** @type {const} */ (['proposed', 'active', 'needs_review', 'archived'])

const LEGACY_DEFAULT_STATUS = /** @type {RuleStatus} */ ('active')

export function ruleStatusLabel(status) {
  switch (status) {
    case 'proposed':
      return 'Proposed'
    case 'active':
      return 'Active'
    case 'needs_review':
      return 'Needs review'
    case 'archived':
      return 'Archived'
    default:
      return 'Proposed'
  }
}

export function makeId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `id_${Math.random().toString(16).slice(2)}_${Date.now()}`
}

function isRuleStatus(x) {
  return typeof x === 'string' && RULE_STATUSES.includes(/** @type {RuleStatus} */ (x))
}

function normalizeAgreements(raw) {
  if (!Array.isArray(raw)) return []
  const seen = new Set()
  const out = []
  for (const x of raw) {
    const n = typeof x === 'string' ? x.trim() : ''
    if (!n || seen.has(n)) continue
    seen.add(n)
    out.push(n)
  }
  return out
}

export function normalizeComment(input) {
  if (!input || typeof input !== 'object') return null
  const text = typeof input.text === 'string' ? input.text.trim() : ''
  if (!text) return null
  const author = typeof input.author === 'string' ? input.author.trim() : ''
  const id = typeof input.id === 'string' ? input.id : makeId()
  let createdAt = Date.now()
  if (typeof input.createdAt === 'number' && Number.isFinite(input.createdAt)) createdAt = input.createdAt
  else if (typeof input.createdAt === 'string') {
    const t = Date.parse(input.createdAt)
    if (Number.isFinite(t)) createdAt = t
  }
  return { id, text, author: author || 'Unknown', createdAt }
}

/**
 * @param {unknown} input
 * @param {{ legacyDefaultStatus?: RuleStatus }} [opts]
 */
export function normalizeRule(input, opts = {}) {
  if (!input || typeof input !== 'object') return null
  const legacyDefault = opts.legacyDefaultStatus ?? LEGACY_DEFAULT_STATUS

  const id = typeof input.id === 'string' ? input.id : makeId()
  const title = typeof input.title === 'string' ? input.title.trim() : ''
  if (!title) return null

  const detail = typeof input.detail === 'string' ? input.detail.trim() : ''
  const reason = typeof input.reason === 'string' ? input.reason.trim() : ''
  const iconKey =
    typeof input.iconKey === 'string' && ['moon', 'bell', 'badge', 'book'].includes(input.iconKey) ? input.iconKey : 'badge'

  const status = isRuleStatus(input.status) ? input.status : legacyDefault

  let createdAt = Date.now()
  if (typeof input.createdAt === 'number' && Number.isFinite(input.createdAt)) createdAt = input.createdAt
  else if (typeof input.createdAt === 'string') {
    const t = Date.parse(input.createdAt)
    if (Number.isFinite(t)) createdAt = t
  }

  const proposer = typeof input.proposer === 'string' && input.proposer.trim() ? input.proposer.trim() : 'Household'

  const agreements = normalizeAgreements(input.agreements)
  const commentsRaw = Array.isArray(input.comments) ? input.comments : []
  const comments = commentsRaw.map(normalizeComment).filter(Boolean)

  return {
    id,
    iconKey,
    title,
    detail,
    reason,
    status,
    proposer,
    createdAt,
    agreements,
    comments,
  }
}

/** @param {unknown[]} raw */
export function normalizeRuleList(raw) {
  const arr = Array.isArray(raw) ? raw : []
  return arr
    .map((r) =>
      normalizeRule(r, {
        legacyDefaultStatus: LEGACY_DEFAULT_STATUS,
      }),
    )
    .filter(Boolean)
}

const week = 7 * 24 * 60 * 60 * 1000

export const DEMO_RULES = [
  {
    id: 'seed_r1',
    iconKey: 'moon',
    title: 'Quiet hours after 11 PM',
    detail: 'Sun–Thu: 11 PM · Fri–Sat: 12 AM',
    reason: 'Keeps weeknights workable for early risers.',
    status: 'active',
    proposer: 'Alex',
    createdAt: Date.now() - week * 4,
    agreements: ['Demo user', 'Alex', 'Jordan'],
    comments: [
      {
        id: 'seed_c1',
        author: 'Jordan',
        text: 'Works for me—can we post a small note on the fridge too?',
        createdAt: Date.now() - week * 3,
      },
    ],
  },
  {
    id: 'seed_r2',
    iconKey: 'bell',
    title: 'Heads-up for guests',
    detail: 'Text the group chat at least 1 hour before',
    reason: '',
    status: 'proposed',
    proposer: 'Demo user',
    createdAt: Date.now() - week * 2,
    agreements: ['Demo user', 'Alex'],
    comments: [],
  },
  {
    id: 'seed_r3',
    iconKey: 'badge',
    title: 'Kitchen reset nightly',
    detail: 'Wipe counters + empty sink before bed',
    reason: 'Avoids morning pile-ups before work.',
    status: 'needs_review',
    proposer: 'Jordan',
    createdAt: Date.now() - week * 5,
    agreements: ['Jordan'],
    comments: [
      {
        id: 'seed_c2',
        author: 'Demo user',
        text: 'Could we soften this on nights after big dinners?',
        createdAt: Date.now() - week * 1,
      },
    ],
  },
  {
    id: 'seed_r4',
    iconKey: 'book',
    title: 'Shared supplies',
    detail: 'Log paper towels & soap when running low',
    reason: '',
    status: 'archived',
    proposer: 'Alex',
    createdAt: Date.now() - week * 20,
    agreements: ['Demo user', 'Alex', 'Jordan'],
    comments: [
      {
        id: 'seed_c3',
        author: 'Alex',
        text: 'Switching to a shared shopping list instead—closing this rule.',
        createdAt: Date.now() - week * 2,
      },
    ],
  },
]
