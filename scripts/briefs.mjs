import { campaignRequest } from '../src/matching.ts'
import sample from '../fixtures/ui/brief.json' with { type: 'json' }

export const payload = campaignRequest({
  title: '', product: '', description: '', platforms: ['reels'], posts: 4, price: 300, perCreator: 1,
  deadline: '2026-12-31', deliverable: 'own-account', usageRights: true, rules: null,
})

export const briefs = [sample, payload, { ...payload, title: 'Apus în București', description: 'Cum arată orașul în 15 secunde?' }]
