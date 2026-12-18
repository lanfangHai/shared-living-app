import test from 'node:test'
import assert from 'node:assert/strict'
import { evenSplitAmongRoster, parseCustomSplit, sharesForBill } from '../src/lib/billsSplit.js'
import { balanceDeltasFromBills, buildSettlementInsights } from '../src/lib/billSettlement.js'
import { parseBillDueDate, upcomingBillsSorted } from '../src/lib/billDueDate.js'
import { canActorDeleteHouseholdMember as canRemove, canActorInviteHouseholdMember as canInvite } from '../src/lib/householdMeta.js'
import { normalizeRule } from '../src/lib/rulesModel.js'
import { userDataKeys } from '../src/lib/userDataKeys.js'
import { leaveHouseholdAsUser } from '../src/lib/supabaseHousehold.js'
import { AUTH_USERS_KEY, registerLocalUser, verifyLocalUser } from '../src/lib/authUsers.js'

const roster = ['Ali', 'Bea', 'Cy']
const meta = { owner: 'Ali', admins: ['Bea'] }
const amounts = rows => rows.map(row => row.share)

test('equal splits assign leftover cents in roster order', () => {
  assert.deepEqual(amounts(evenSplitAmongRoster(10, roster)), [3.34, 3.33, 3.33])
  assert.deepEqual(evenSplitAmongRoster(10, []), [])
})

test('percentage and ratio splits distribute whole cents using largest remainders', () => {
  assert.deepEqual(amounts(parseCustomSplit('Ali 25%, Bea 75%', 2.01)), [0.50, 1.51])
  assert.deepEqual(amounts(parseCustomSplit('Ali 1, Bea 1, Cy 1', 0.02)), [0.01, 0.01, 0])
  for (let cents = 0; cents <= 1000; cents++) {
    const shares = parseCustomSplit('Ali 1, Bea 3, Cy 7', cents / 100)
    assert.equal(shares.reduce((n, s) => n + Math.round(s.share * 100), 0), cents)
  }
})

test('partially malformed and mixed splits fall back to even shares', () => {
  for (const splitNotes of ['Ali 10%, Bea 2', 'Ali 1, Bea', 'Ali 0, Bea 0']) {
    assert.equal(parseCustomSplit(splitNotes, 1), null)
    const bill = { splitType: 'custom', amount: 1, splitNotes }
    assert.deepEqual(amounts(sharesForBill(bill, roster)), [0.34, 0.33, 0.33])
  }
})

test('one repayment clears only that debt and reduces the payer balance', () => {
  const bills = [{ amount: 30, payer: 'Ali', settledShares: ['Bea'] }]
  assert.deepEqual([...balanceDeltasFromBills(bills, roster).values()], [10, 0, -10])
  assert.deepEqual(buildSettlementInsights(bills, roster, 'Ali').receiveFrom, [{ who: 'Cy', amount: 10 }])
  assert.equal(buildSettlementInsights(bills, roster, 'Bea').payPending, 0)
  assert.equal(buildSettlementInsights(bills, roster, 'Cy').payPending, 10)
})

test('upcoming bills include today and skip invalid dates', () => {
  assert.equal(parseBillDueDate('2026-02-29'), null)
  const bills = ['Tomorrow', 'Anytime', '2026-03-01', 'Today'].map(due => ({ due }))
  assert.deepEqual(upcomingBillsSorted(bills, new Date(2026, 2, 2, 10)).map(b => b.due), ['Today', 'Tomorrow'])
})

test('owners and admins have different removal permissions', () => {
  assert.equal(canRemove('ali', 'ALI', meta), false)
  assert.equal(canRemove('Bea', 'ali', meta), false)
  assert.equal(canRemove('ali', 'Bea', meta), true)
  assert.equal(canRemove('Bea', 'Cy', meta), true)
  assert.equal(canInvite('Cy', meta), false)
  assert.equal(canInvite('Bea', meta), true)
})

test('an owner cannot leave other members behind without a successor', async () => {
  const db = { rpc: async () => ({ data: [] }) }
  await assert.rejects(leaveHouseholdAsUser(db, 'house', 'id', 'Ali', roster, meta), /new owner/)
})

test('duplicate agreements and empty comments are discarded', () => {
  const rule = normalizeRule({ title: 'Quiet hours', agreements: ['Ali', ' Ali ', ''], comments: [{ text: ' ' }] })
  assert.deepEqual(rule.agreements, ['Ali'])
  assert.deepEqual(rule.comments, [])
})

test('demo and named users have distinct storage keys', () => {
  const users = [{ isDemo: true }, { username: 'Ali' }, { username: 'Bea' }]
  assert.equal(new Set(users.map(u => userDataKeys(u).bills)).size, 3)
})

test('local accounts use unique salts and upgrade previous records after login', async t => {
  const store = new Map()
  globalThis.window = { localStorage: { setItem: store.set.bind(store), getItem: store.get.bind(store) } }
  t.after(() => { delete globalThis.window })
  const password = 'test-only-value'
  store.set(AUTH_USERS_KEY, JSON.stringify([{ username: 'Ali', password }]))
  assert.equal(await verifyLocalUser('Ali', 'wrong'), null)
  assert.equal(await verifyLocalUser('ali', password), 'Ali')
  assert.equal(await registerLocalUser('Bea', password), 'Bea')
  assert.equal(await verifyLocalUser('Bea', 'wrong'), null)
  assert.equal(await verifyLocalUser('BEA', password), 'Bea')
  const raw = store.get(AUTH_USERS_KEY)
  assert.equal(raw.includes(password), false)
  const [a, b] = JSON.parse(raw)
  assert.notEqual(a.salt, b.salt)
  assert.notEqual(a.digest, b.digest)
})
