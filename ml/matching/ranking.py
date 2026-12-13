"""ROI visual/style baseline and creator ranking. NLP fusion is not defined here."""
from collections.abc import Mapping, Sequence

import numpy as np
from scipy.stats import rankdata

from .preferences import StylePreferences, TRAITS
from .rocchio import update_query, upsert_feedback, _unit

LABELS = dict(zip(TRAITS, (
    'prezentare directă la cameră', 'lumină naturală',
    'filmare de mână', 'umor', 'produs prezentat la început',
    'montaj rapid', 'producție profesională', 'text pe ecran',
)))


def percentile(values):
    """Average ranks, scaled as in the original visual notebook."""
    x = np.asarray(values, dtype=np.float64)
    if x.ndim != 1 or not np.isfinite(x).all():
        raise ValueError('Expected finite one-dimensional scores')
    return (rankdata(x, method='average') - 0.5) / len(x) if len(x) else x


class VisualRanker:
    """One campaign, with a fixed eligible clip catalog and latest verdicts.

    Callers perform eligibility filtering and persistence. The constructor
    accepts merged records or CV-only records with missing traits. No model
    loading, HTTP calls or final NLP fusion are performed here.
    """
    def __init__(self, original_query, clips: Sequence[Mapping]):
        self.q0 = _unit(original_query)
        self.style = StylePreferences(clips)
        self.ids = tuple(self.style.ids)
        self.creators = {}
        self.embeddings = {}
        for clip in clips:
            cid, creator = clip['id'], clip['creatorId']
            if not isinstance(creator, str) or not creator:
                raise ValueError(f'Invalid creator ID for {cid}')
            self.creators[cid] = creator
            self.embeddings[cid] = _unit(clip['visualEmbedding'])
        self.V = np.asarray(list(self.embeddings.values()), dtype=np.float64).reshape(-1, 768)
        self.feedback: dict[str, str] = {}

    def vote(self, clip_id: str, verdict: str):
        upsert_feedback(self.feedback, clip_id, verdict, self.embeddings)

    def post_scores(self) -> dict[str, float]:
        q = update_query(self.q0, self.embeddings, self.feedback)
        latent = percentile(self.V @ q)
        weights, _ = self.style.weights(self.feedback)
        raw_style = self.style.centered @ weights
        combined = (0.8 * latent + 0.2 * percentile(raw_style)
                    if np.linalg.norm(weights) > 1e-8 else latent)
        return dict(zip(self.ids, map(float, combined)))

    def _scores(self, scores):
        if scores is None:
            return self.post_scores()
        if set(scores) != set(self.ids):
            raise ValueError('Scores must cover exactly the eligible catalog')
        if any(not np.isfinite(v) or not 0 <= v <= 1 for v in scores.values()):
            raise ValueError('Expected finite relative scores in [0, 1]')
        return {k: float(v) for k, v in scores.items()}

    def rank(self, scores=None) -> list[dict]:
        scores = self._scores(scores)
        grouped = {}
        for cid in self.ids:
            if self.feedback.get(cid) != 'pass':
                grouped.setdefault(self.creators[cid], []).append(cid)
        weights, _ = self.style.weights(self.feedback)
        result = []
        for creator, ids in grouped.items():
            best = sorted(ids, key=lambda cid: (-scores[cid], cid))[:3]
            indices = [self.style.ids[cid] for cid in best]
            contributions = self.style.centered[indices].mean(axis=0) * weights
            reasons = []
            for j in sorted(range(len(TRAITS)), key=lambda j: (-contributions[j], j))[:3]:
                if contributions[j] > 1e-10:
                    direction = 'mai multă prezență a' if weights[j] > 0 else 'mai puțină prezență a'
                    reasons.append(f'Potrivire de stil: {direction} atributului „{LABELS[TRAITS[j]]}”.')
            result.append({'creatorId': creator, 'score': float(np.mean([scores[cid] for cid in best])),
                           'supportingClipIds': best, 'reasons': reasons})
        return sorted(result, key=lambda row: (-row['score'], row['creatorId']))

    def next_clip(self, scores=None) -> str | None:
        scores = self._scores(scores)
        candidates = [cid for cid in self.ids if cid not in self.feedback]
        if not candidates:
            return None
        if not self.feedback:
            return min(candidates, key=lambda cid: (-scores[cid], cid))
        reviewed = self.V[[self.style.ids[cid] for cid in self.feedback]]
        matrix = self.V[[self.style.ids[cid] for cid in candidates]]
        novelty = np.clip((1 - (matrix @ reviewed.T).max(axis=1)) / 2, 0, 1)
        utility = {cid: 0.7 * scores[cid] + 0.3 * float(n) for cid, n in zip(candidates, novelty)}
        return min(candidates, key=lambda cid: (-utility[cid], cid))

    def feedback_result(self, scores=None) -> dict:
        scores = self._scores(scores)
        return {'preferences': self.style.preferences(self.feedback),
                'nextClipId': self.next_clip(scores), 'creatorRanking': self.rank(scores)}
