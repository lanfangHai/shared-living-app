import { useCallback, useMemo, useRef, useState } from 'react'
import {
  BadgeCheck,
  Bell,
  BookOpen,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Moon,
  Plus,
  ScrollText,
  Sparkles,
  ThumbsUp,
} from 'lucide-react'
import { useLocalStorageState } from '../lib/useLocalStorageState'
import {
  DEMO_RULES,
  RULE_STATUSES,
  makeId,
  normalizeComment,
  normalizeRule,
  normalizeRuleList,
  ruleStatusLabel,
} from '../lib/rulesModel'

function Card({ children, className = '' }) {
  return (
    <div className={['rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm shadow-slate-200/40', className].join(' ')}>
      {children}
    </div>
  )
}

const FORM_INPUT_CLASS =
  'h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100'

const EXAMPLE_RULE_IDEAS = ['Quiet hours after 11 PM', 'Heads-up for guests', 'Shared supplies refill']

const ICON_MAP = {
  moon: Moon,
  bell: Bell,
  badge: BadgeCheck,
  book: BookOpen,
}

function formatShortDate(ts) {
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function formatDateTime(ts) {
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

function statusBadgeClasses(status) {
  switch (status) {
    case 'proposed':
      return 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
    case 'active':
      return 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
    case 'needs_review':
      return 'bg-orange-50 text-orange-900 ring-1 ring-orange-200'
    case 'archived':
      return 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
    default:
      return 'bg-slate-100 text-slate-700 ring-1 ring-slate-200'
  }
}

function agreementCounts(rule, roster) {
  const rosterList = Array.isArray(roster) ? roster.map((x) => String(x).trim()).filter(Boolean) : []
  const agreed = new Set(rule.agreements || [])
  const x = rosterList.filter((name) => agreed.has(name)).length
  const y = rosterList.length
  return { x, y, rawAgreements: (rule.agreements || []).length }
}

export default function RulesPage({ storageKey, isDemo, members = [], currentUsername = '' }) {
  const [stored, setStored] = useLocalStorageState(storageKey, isDemo ? DEMO_RULES : [])

  const rules = useMemo(() => {
    const raw = Array.isArray(stored) ? stored : []
    let normalized = normalizeRuleList(raw)
    if (isDemo) {
      const hasSeed = normalized.some((r) => String(r.id).startsWith('seed_'))
      if (normalized.length === 0 && !hasSeed) normalized = normalizeRuleList(DEMO_RULES)
    }
    return normalized
  }, [stored, isDemo])

  const [newTitle, setNewTitle] = useState('')
  const [newDetail, setNewDetail] = useState('')
  const [newReason, setNewReason] = useState('')
  const [expandedId, setExpandedId] = useState(null)
  const commentRefs = useRef({})

  const roster = useMemo(() => (Array.isArray(members) ? members : []).map((x) => String(x).trim()).filter(Boolean), [members])
  const me = String(currentUsername || '').trim()

  const updateRule = useCallback(
    (id, updater) => {
      setStored((prev) => {
        const list = normalizeRuleList(Array.isArray(prev) ? prev : [])
        return list.map((r) => {
          if (r.id !== id) return r
          const patch = typeof updater === 'function' ? updater(r) : updater
          return normalizeRule({ ...r, ...patch }, { legacyDefaultStatus: r.status })
        })
      })
    },
    [setStored],
  )

  function addRule(e) {
    e.preventDefault()
    const title = newTitle.trim()
    if (!title) return
    const proposer = me || 'You'
    const detail = newDetail.trim()
    const reason = newReason.trim()
    setStored((prev) => {
      const list = normalizeRuleList(Array.isArray(prev) ? prev : [])
      const createdAt = Date.now()
      const newRule = normalizeRule(
        {
          id: makeId(),
          iconKey: 'badge',
          title,
          detail,
          reason,
          status: 'proposed',
          proposer,
          createdAt,
          agreements: [],
          comments: [],
        },
        { legacyDefaultStatus: 'proposed' },
      )
      return newRule ? [newRule, ...list] : list
    })
    setNewTitle('')
    setNewDetail('')
    setNewReason('')
  }

  function toggleAgree(ruleId) {
    if (!me) return
    updateRule(ruleId, (r) => {
      const set = new Set(r.agreements || [])
      if (set.has(me)) set.delete(me)
      else set.add(me)
      return { agreements: [...set] }
    })
  }

  function addComment(ruleId, text) {
    const trimmed = text.trim()
    if (!trimmed) return
    const author = me || 'You'
    updateRule(ruleId, (r) => {
      const c = normalizeComment({ text: trimmed, author, createdAt: Date.now() })
      if (!c) return {}
      return { comments: [...(r.comments || []), c] }
    })
  }

  function focusCommentBox(ruleId) {
    setExpandedId(ruleId)
    requestAnimationFrame(() => {
      const el = commentRefs.current[ruleId]
      if (el && typeof el.focus === 'function') el.focus()
    })
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <Card className="overflow-hidden p-6 sm:p-8">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Rules</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">House guidelines</h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-500">
            {isDemo
              ? 'Propose, agree, and discuss—demo data stays on this profile only.'
              : 'Propose ideas, track agreements, and discuss—saved on this device for your household.'}
          </p>
        </div>

        <div className="mt-8 rounded-2xl border border-indigo-100/80 bg-gradient-to-br from-indigo-50/90 via-white to-slate-50/80 px-5 pb-4 pt-5 shadow-inner shadow-indigo-100/30 ring-1 ring-indigo-50/60 sm:px-6 sm:pb-5 sm:pt-6">
          <h3 className="text-sm font-semibold text-slate-900">Propose a new rule</h3>
          <p className="mt-1 text-xs text-slate-500">Start with a clear title—optional fields help everyone get on the same page.</p>

          <form
            onSubmit={addRule}
            className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-x-4 sm:gap-y-3.5 xl:grid-cols-12 xl:items-stretch"
          >
            <label className="block min-w-0 sm:col-span-2 xl:col-span-4">
              <span className="sr-only">Rule title</span>
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Rule title"
                className={FORM_INPUT_CLASS}
              />
            </label>
            <label className="block min-w-0 sm:col-span-1 xl:col-span-3">
              <span className="sr-only">Detail</span>
              <input
                value={newDetail}
                onChange={(e) => setNewDetail(e.target.value)}
                placeholder="Detail (optional)"
                className={FORM_INPUT_CLASS}
              />
            </label>
            <label className="block min-w-0 sm:col-span-1 xl:col-span-3">
              <span className="sr-only">Reason</span>
              <input
                value={newReason}
                onChange={(e) => setNewReason(e.target.value)}
                placeholder="Why this rule? (optional)"
                className={FORM_INPUT_CLASS}
              />
            </label>
            <div className="flex sm:col-span-2 xl:col-span-2 xl:justify-end">
              <button
                type="submit"
                disabled={!newTitle.trim()}
                className={[
                  'h-11 w-full min-w-[8.5rem] shrink-0 rounded-xl px-4 text-sm font-semibold transition sm:w-auto xl:w-full',
                  newTitle.trim()
                    ? 'inline-flex items-center justify-center gap-2 bg-indigo-600 text-white shadow-md shadow-indigo-500/25 ring-1 ring-indigo-500/20 hover:bg-indigo-700'
                    : 'cursor-not-allowed bg-slate-200/90 text-slate-500 ring-1 ring-slate-200/80',
                ].join(' ')}
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                Propose
              </button>
            </div>
          </form>
        </div>

        <div className={rules.length > 0 ? 'mt-5 border-t border-slate-100 pt-5' : 'mt-6'}>
          {rules.length > 0 ? (
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Your rules</p>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            {rules.length === 0 ? (
              <div className="sm:col-span-2">
                <div className="mx-auto flex max-w-lg flex-col items-center rounded-2xl border border-dashed border-slate-200/90 bg-slate-50/80 px-6 py-10 text-center">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200/80">
                    <ScrollText className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h3 className="mt-5 text-base font-semibold text-slate-900">No rules yet</h3>
                  <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500">
                    Add your first guideline above—roommates can agree and comment once it is on the list.
                  </p>
                  <p className="mt-6 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Ideas to start from</p>
                  <ul className="mt-2 flex flex-wrap justify-center gap-2">
                    {EXAMPLE_RULE_IDEAS.map((idea) => (
                      <li
                        key={idea}
                        className="rounded-full border border-slate-200/80 bg-white/90 px-3 py-1.5 text-xs text-slate-500 shadow-sm"
                      >
                        {idea}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              rules.map((r) => {
                const RuleIcon = ICON_MAP[r.iconKey] || BadgeCheck
                const expanded = expandedId === r.id
                const { x, y, rawAgreements } = agreementCounts(r, roster)
                const agreementLabel =
                  y > 0 ? `${x}/${y} agreed` : rawAgreements > 0 ? `${rawAgreements} agreed` : '0 agreed'
                const userAgreed = me && (r.agreements || []).includes(me)
                return (
                  <RuleCard
                    key={r.id}
                    rule={r}
                    ruleIcon={RuleIcon}
                    expanded={expanded}
                    onToggleExpand={() => setExpandedId((id) => (id === r.id ? null : r.id))}
                    statusBadgeClasses={statusBadgeClasses}
                    formatShortDate={formatShortDate}
                    formatDateTime={formatDateTime}
                    agreementLabel={agreementLabel}
                    onAgree={() => toggleAgree(r.id)}
                    agreeDisabled={!me}
                    userAgreed={Boolean(userAgreed)}
                    onDiscuss={() => focusCommentBox(r.id)}
                    onStatusChange={(status) => updateRule(r.id, { status })}
                    onAddComment={(text) => addComment(r.id, text)}
                    commentInputRef={(el) => {
                      commentRefs.current[r.id] = el
                    }}
                  />
                )
              })
            )}
          </div>
        </div>
      </Card>

      <div className="rounded-xl border border-slate-100/90 bg-slate-50/40 px-3.5 py-2.5 sm:flex sm:items-center sm:justify-between sm:gap-3 sm:px-4 sm:py-2">
        <p className="text-[11px] leading-relaxed text-slate-500 sm:max-w-md">
          <span className="text-slate-600">Tip:</span> leave new rules as{' '}
          <span className="font-medium text-slate-600">Proposed</span> until agreements look good—then switch to{' '}
          <span className="font-medium text-slate-600">Active</span>.
        </p>
        <span className="mt-2 inline-flex shrink-0 items-center gap-1 self-start rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-indigo-600/90 ring-1 ring-indigo-100/80 sm:mt-0">
          <Sparkles className="h-3 w-3 text-indigo-500" aria-hidden="true" />
          Roommate-first
        </span>
      </div>
    </div>
  )
}

function RuleCard({
  rule: r,
  ruleIcon,
  expanded,
  onToggleExpand,
  statusBadgeClasses,
  formatShortDate,
  formatDateTime,
  agreementLabel,
  onAgree,
  agreeDisabled,
  userAgreed,
  onDiscuss,
  onStatusChange,
  onAddComment,
  commentInputRef,
}) {
  const [draft, setDraft] = useState('')
  const IconGlyph = ruleIcon

  function handleToggle() {
    if (expanded) setDraft('')
    onToggleExpand()
  }

  function submitComment(e) {
    e.preventDefault()
    const text = draft.trim()
    if (!text) return
    onAddComment(text)
    setDraft('')
  }

  return (
    <div
      className={[
        'rounded-2xl border bg-white p-4 shadow-sm shadow-slate-200/30 transition ring-1 ring-slate-100',
        r.status === 'archived' ? 'border-slate-200/90 opacity-[0.92]' : 'border-slate-200/80',
      ].join(' ')}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={handleToggle}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-50 text-slate-800 ring-1 ring-slate-200/80 transition hover:bg-white hover:ring-slate-300"
          aria-expanded={expanded}
          title={expanded ? 'Show less' : 'Show details and comments'}
        >
          <IconGlyph className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <button type="button" onClick={handleToggle} className="text-left">
              <p className="font-semibold text-slate-900">{r.title}</p>
              {r.detail ? <p className="mt-1 line-clamp-2 text-sm text-slate-600">{r.detail}</p> : null}
            </button>
            <span
              className={[
                'inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
                statusBadgeClasses(r.status),
              ].join(' ')}
            >
              {ruleStatusLabel(r.status)}
            </span>
          </div>

          <p className="mt-2 text-xs font-medium text-slate-500">{agreementLabel}</p>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onAgree}
              disabled={agreeDisabled}
              className={[
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold shadow-sm ring-1 transition',
                agreeDisabled
                  ? 'cursor-not-allowed bg-slate-100 text-slate-400 ring-slate-200'
                  : userAgreed
                    ? 'bg-indigo-600 text-white ring-indigo-600 hover:bg-indigo-700'
                    : 'bg-white text-slate-800 ring-slate-200 hover:bg-slate-50',
              ].join(' ')}
            >
              <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
              {userAgreed ? 'Agreed' : 'Agree'}
            </button>
            <button
              type="button"
              onClick={onDiscuss}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Discuss
            </button>
            <button
              type="button"
              onClick={handleToggle}
              className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:text-indigo-900"
            >
              {expanded ? (
                <>
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  Hide
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  Details
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {expanded ? (
        <div className="mt-4 space-y-4 border-t border-slate-200 pt-4">
          {r.reason ? (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Reason</p>
              <p className="mt-1 text-sm text-slate-700">{r.reason}</p>
            </div>
          ) : null}
          {r.detail ? (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Detail</p>
              <p className="mt-1 text-sm text-slate-700">{r.detail}</p>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
            <span>
              <span className="font-medium text-slate-800">Proposed by</span> {r.proposer}
            </span>
            <span>
              <span className="font-medium text-slate-800">Created</span> {formatShortDate(r.createdAt)}
            </span>
          </div>

          <label className="block">
            <span className="text-xs font-semibold text-slate-700">Household status</span>
            <select
              value={r.status}
              onChange={(e) => onStatusChange(e.target.value)}
              className="mt-1 w-full max-w-xs rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
            >
              {RULE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {ruleStatusLabel(s)}
                </option>
              ))}
            </select>
          </label>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Comments</p>
            <ul className="mt-2 space-y-2">
              {(r.comments || []).length === 0 ? (
                <li className="rounded-xl bg-white/80 px-3 py-2 text-sm text-slate-500 ring-1 ring-slate-100">
                  No comments yet—start the thread.
                </li>
              ) : (
                (r.comments || []).map((c) => (
                  <li key={c.id} className="rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-100">
                    <p className="text-slate-800">{c.text}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {c.author} · {formatDateTime(c.createdAt)}
                    </p>
                  </li>
                ))
              )}
            </ul>

            <form onSubmit={submitComment} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
              <label className="block min-w-0 flex-1">
                <span className="sr-only">Add comment</span>
                <textarea
                  ref={commentInputRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={2}
                  placeholder="Add a comment…"
                  className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                />
              </label>
              <button
                type="submit"
                disabled={!draft.trim()}
                className={[
                  'shrink-0 rounded-xl px-4 py-2 text-sm font-semibold shadow-sm transition',
                  draft.trim()
                    ? 'bg-slate-900 text-white hover:bg-slate-800'
                    : 'cursor-not-allowed bg-slate-200 text-slate-500',
                ].join(' ')}
              >
                Post
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  )
}
