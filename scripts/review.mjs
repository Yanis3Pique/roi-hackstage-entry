import assert from 'node:assert/strict'
import { briefs } from './briefs.mjs'
import clips from '../fixtures/ui/catalog.json' with { type: 'json' }
import { TRAITS, creatorById } from '../src/data.ts'
import { rankSamples } from '../src/matching.ts'

const voteCount = 6
const size = 4
const byId = new Map(clips.map(c => [c.id, c]))
const ids = [...new Set(clips.map(c => c.creatorId))]
const popularity = ids.toSorted((a, b) => creatorById[b].followers - creatorById[a].followers).slice(0, size)
const top = result => result.creatorRanking.slice(0, size).map(c => c.creatorId)
const mean = values => values.reduce((a, b) => a + b, 0) / values.length

function replay(brief, trait, direction) {
  const votes = []
  let ranking = rankSamples(brief, votes)
  const initial = top(ranking)
  for (let i = 0; i < voteCount; i++) {
    const id = ranking.nextClipId
    const clip = byId.get(id)
    assert(clip?.swipable && !votes.some(v => v.id === id), 'Expected a new eligible clip')
    const like = (clip.traits[trait] >= 0.5) === (direction === 'high')
    votes.push({ id, verdict: like ? 'like' : 'pass' })
    ranking = rankSamples(brief, votes)
    const passed = new Set(votes.filter(v => v.verdict === 'pass').map(v => v.id))
    for (const { creatorId, supportingClipIds: evidence } of ranking.creatorRanking) {
      assert(evidence.length > 0 && evidence.length <= 3)
      for (const item of evidence) {
        assert.equal(byId.get(item)?.creatorId, creatorId)
        assert(!passed.has(item), 'Rejected clip appeared as evidence')
      }
    }
  }

  const fit = shortlist => {
    assert.equal(new Set(shortlist).size, size)
    return mean(shortlist.map(id => {
      const portfolio = clips.filter(c => c.creatorId === id && !c.swipable)
      assert(portfolio.length > 0)
      const value = mean(portfolio.map(c => c.traits[trait]))
      return direction === 'high' ? value : 1 - value
    }))
  }
  const final = top(ranking)
  const scores = { feedback: fit(final), briefOnly: fit(initial), followers: fit(popularity) }
  return { brief: brief.title, trait, direction, votes, initial, final, popularity, scores }
}

const cases = briefs.flatMap(b => TRAITS.flatMap(t => ['high', 'low'].map(d => replay(b, t, d))))
const summary = Object.fromEntries(Object.keys(cases[0].scores).map(method => [
  method, +mean(cases.map(c => c.scores[method])).toFixed(4),
]))
const compare = method => {
  const diffs = cases.map(c => c.scores.feedback - c.scores[method])
  const wins = diffs.filter(d => d > 1e-9).length
  const losses = diffs.filter(d => d < -1e-9).length
  return { wins, losses, ties: diffs.length - wins - losses }
}
const comparisons = { briefOnly: compare('briefOnly'), followers: compare('followers') }
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ summary, comparisons, cases }, null, 2))
} else {
  console.log(cases.length, 'simulated sessions using', voteCount, 'votes each on the sample catalog')
  console.log('Mean style fit for the top', size, 'creators on a scale of 0 to 1')
  console.table(summary)
  console.log('Feedback results against each baseline')
  console.table(comparisons)
  console.log('These scores describe the sample catalog. They do not measure campaign outcomes.')
}
