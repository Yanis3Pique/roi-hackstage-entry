# Reviewing roi

## Does feedback change who gets invited?

Run `node scripts/review.mjs --json` with Node.js 24. It reads local fixtures and returns the votes, shortlists and scores for every case. The [replay](scripts/review.mjs) calls the same [sample ranker](src/matching.ts) as the web app.

Start with the single launch brief and the `fastCuts` trait. The initial shortlist puts Maria first. Six votes favoring slower edits move Ioana to first place. Reverse the preference and Maria stays first, with Radu and Alexia joining the top four. Check both cases against the follower ranking. It wins the fast edit case.

## How to check the score

- The replay pairs each of three briefs with eight style traits. For each pair, one simulated brand likes values of 0.5 or higher and the other likes values below 0.5. Each brand votes on the next six clips the ranker selects.
- For each shortlisted creator, average the target trait over portfolio clips outside the swipe deck. Use that mean for a high preference and one minus the mean for a low preference. Average those results across the top four creators.
- Compare the result with the same brief before feedback and with the four most followed creators. Both fixed lists average 0.5 by construction because every preference has an opposite. Inspect the individual wins and losses as well as the mean.

The ranker can see portfolio traits. This test measures how well it responds to a stated preference on synthetic data. It cannot establish real audience lift, sales or accuracy on unseen footage.

## Check the implementation

1. Trace one vote through [Django](backend/views.py). Repeating a vote replaces it, and changing the catalog invalidates an old campaign. Run `python manage.py test ml.tests.test_aggressive_api` against local fixtures to check both behaviors.
2. With the local Django server running, run `node scripts/check-matching.mjs`. It compares the browser and Django sample rankings after 42 votes, including clip evidence, scores and the next clip.
3. For the model path, follow [visual extraction](ml/cv/pipeline.py), [text processing](ml/nlp/pipeline.py) and [ranking](ml/matching/fusion.py). Review the offline tests before running model jobs. The NLP job sends inputs to an external provider.
