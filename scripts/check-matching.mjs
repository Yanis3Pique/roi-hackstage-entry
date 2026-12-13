import assert from 'node:assert/strict'
import { rankSamples } from '../src/matching.ts'
import { briefs, payload } from './briefs.mjs'

const origin = process.argv[2] || 'http://127.0.0.1:8000'
assert.equal(payload.paidSlots, 4)
assert.equal(payload.feePerCreator.amountMinor, 30000)
assert.equal(payload.terms.paidAdsDays, 90)
const post = async (path, data) => {
  const res = await fetch(origin + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}
let comparisons = 0
for (const brief of briefs) {
  const campaign = await post('/api/campaigns', brief)
  const votes = []
  let local = rankSamples(brief, votes)
  assert.equal(local.nextClipId, campaign.nextClipId)
  while (local.nextClipId) {
    const id = local.nextClipId
    const verdict = ['like', 'pass', 'super', 'pass', 'like'][votes.length % 5]
    votes.push({ id, verdict })
    local = rankSamples(brief, votes)
    const result = await post('/api/feedback', { campaignId: campaign.campaignId, clipId: id, verdict })
    assert.equal(local.nextClipId, result.nextClipId)
    assert.deepEqual(local.creatorRanking.map(c => c.creatorId), result.creatorRanking.map(c => c.creatorId))
    for (const [i, row] of local.creatorRanking.entries()) {
      const expected = result.creatorRanking[i]
      assert.deepEqual(row.supportingClipIds, expected.supportingClipIds)
      assert.ok(Math.abs(row.score - expected.score) < 1e-10)
    }
    for (const k of Object.keys(local.preferences)) assert.ok(Math.abs(local.preferences[k] - result.preferences[k]) < 1e-10)
    comparisons++
  }
  assert.equal(votes.length, 14)
}
console.log(comparisons, 'swipes matched Django')
