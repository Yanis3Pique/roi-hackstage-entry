# roi

Brands post one paid brief and swipe through clips to find creators whose style fits. Creators see the fee, deadline and usage rights before accepting.

[Live demo](https://matrimoniale-influenceri.ro/) · [Video](https://matrimoniale-influenceri.ro/roi-demo.mp4) · [Pitch deck](https://matrimoniale-influenceri.ro/roi-Zumzet.pptx)

## Try the same brief with different tastes

Open the brand flow and publish a brief. Swipe through the clips, then open a recommended creator and check which clips support the match. Invite a creator and switch to the creator view to compare the offer with the original terms.

With Node.js 24, run `node scripts/review.mjs` to replay 48 simulated sessions offline. After six votes, the top four creators matched the simulated style preference better than the initial shortlist in 45 sessions and tied in three. Against a shortlist sorted by follower count, feedback won 39 times and lost nine. [Review the scoring method and individual cases](AGENTS.md).

## Run locally

Use Node.js 24 and pnpm 10. Run `pnpm install --frozen-lockfile` and `pnpm dev` to try the sample catalog. No account or API key is required.

For the matching API, install `ml/requirements.txt` in a Python 3.12 environment. Run `python manage.py migrate` and `python manage.py runserver 127.0.0.1:8000`. In another terminal, run `pnpm build` and `wrangler dev --local --var ML_ORIGIN:http://127.0.0.1:8000`.

## Hackstage 2026

The prototype uses React, TypeScript, Vite, Cloudflare Workers, Django and a Python matching pipeline. The team processed 48 clips from 12 creators using SigLIP for visuals and Mistral for speech and text. The offline review uses synthetic examples.

Codex, Claude and Gemini assisted with development. Codex also helped produce the demo video and slides. See the [credits](CREDITS.md), [web dependencies](package.json) and [vision dependencies](ml/cv/requirements.txt).
