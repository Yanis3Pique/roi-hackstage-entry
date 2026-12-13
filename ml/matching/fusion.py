"""Integration adapter; keep the validated visual ranker and fixture fallback separate."""
import os
import numpy as np
from .ranking import VisualRanker, percentile
from .fixture_ranking import rank as fixture_rank, tokens


def rank(rows, brief, votes, q0=None, text_query=None):
    if q0 is None:
        if any(r.get('visualEmbedding') is not None for r in rows):
            raise ValueError('Visual catalog requires a fixed visual query')
        return fixture_rank(rows, brief, votes, q0, text_query)
    engine = VisualRanker(q0, rows)
    for cid, verdict in votes.items():
        engine.vote(cid, verdict)
    scores = engine.post_scores()
    mode = os.getenv('ROI_FUSION_MODE', 'visual')
    if mode not in ('visual', 'equal'):
        raise ValueError('ROI_FUSION_MODE must be visual or equal')
    if mode == 'equal':
        if text_query is not None:
            q = np.asarray(text_query, dtype=float)
            if q.ndim != 1 or not np.isfinite(q).all() or np.linalg.norm(q) == 0:
                raise ValueError('Invalid NLP query')
            pairs = []
            for r in rows:
                if r.get('textEmbedding') is not None:
                    v = np.asarray(r['textEmbedding'], dtype=float)
                    if v.shape != q.shape or not np.isfinite(v).all() or np.linalg.norm(v) == 0:
                        raise ValueError('Invalid NLP embedding: ' + r['id'])
                    pairs.append((r['id'], float(np.dot(q, v)/(np.linalg.norm(q)*np.linalg.norm(v)))))
        else:
            query = tokens(brief['title'] + ' ' + brief['description'])
            pairs = []
            for r in rows:
                doc = tokens((r.get('caption') or '')+' '+(r.get('transcript') or ''))
                if doc:
                    pairs.append((r['id'], len(query & doc)/max(1,(len(query)*len(doc))**0.5)))
        for (cid, _), score in zip(pairs, percentile([p[1] for p in pairs])):
            scores[cid] = (scores[cid] + float(score))/2
    result = engine.feedback_result(scores)
    if result['nextClipId'] is not None and not next(r for r in rows if r['id']==result['nextClipId']).get('swipable', True):
        candidate_ids = {r['id'] for r in rows if r.get('swipable',True)} - set(votes)
        if not candidate_ids:
            result['nextClipId'] = None
        else:
            reviewed = engine.V[[engine.style.ids[c] for c in votes]]
            def utility(cid):
                if not votes: return scores[cid]
                similarity = float((engine.V[engine.style.ids[cid]] @ reviewed.T).max())
                return .7*scores[cid]+.3*float(np.clip((1-similarity)/2,0,1))
            result['nextClipId'] = min(candidate_ids,key=lambda c:(-utility(c),c))
    return result
