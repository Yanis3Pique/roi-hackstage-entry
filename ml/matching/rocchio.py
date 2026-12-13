"""ROI visual relevance feedback. No model inference or campaign persistence here."""
from collections.abc import Mapping, MutableMapping

import numpy as np

EMBEDDING_DIM = 768
VERDICT_WEIGHTS = {"pass": -1, "like": 1, "super": 2}


def _unit(vector) -> np.ndarray:
    x = np.asarray(vector, dtype=np.float64)
    if x.shape != (EMBEDDING_DIM,) or not np.isfinite(x).all():
        raise ValueError("Expected a finite 768-dimensional embedding")
    norm = np.linalg.norm(x)
    if not np.isfinite(norm) or norm < 1e-12:
        raise ValueError("Embedding must have a nonzero finite norm")
    return x / norm


def upsert_feedback(
    feedback: MutableMapping[str, str], clip_id: str, verdict: str,
    eligible_clip_ids,
) -> None:
    """Record one latest verdict per eligible clip for ONE campaign."""
    if not isinstance(verdict, str) or verdict not in VERDICT_WEIGHTS:
        raise ValueError("Invalid verdict; expected pass, like or super")
    if clip_id not in eligible_clip_ids:
        raise ValueError(f"Unknown or ineligible clip: {clip_id}")
    feedback[clip_id] = verdict


def update_query(
    original_query: np.ndarray,
    clip_embeddings: Mapping[str, np.ndarray],
    feedback: Mapping[str, str],
    *,
    beta: float = 0.75,
    gamma: float = 0.25,
) -> np.ndarray:
    """Recalculate a unit 768D query from q0 and latest votes.

    Positive centroid is weighted by like=1, super=2; negative centroid
    is the mean of passed clips. Empty centroids are omitted. The caller
    supplies the eligible embedding catalog and campaign-specific votes.
    Inputs are never modified. The returned vector is float32.
    """
    if not np.isfinite([beta, gamma]).all() or beta < 0 or gamma < 0:
        raise ValueError("Feedback coefficients must be finite and nonnegative")
    q0 = _unit(original_query)
    q = q0.copy()
    positives, weights, negatives = [], [], []
    for clip_id, verdict in sorted(feedback.items()):
        if not isinstance(verdict, str) or verdict not in VERDICT_WEIGHTS:
            raise ValueError(f"Invalid verdict for {clip_id}: {verdict}")
        if clip_id not in clip_embeddings:
            raise ValueError(f"Missing eligible embedding for {clip_id}")
        vector = _unit(clip_embeddings[clip_id])
        weight = VERDICT_WEIGHTS[verdict]
        if weight > 0:
            positives.append(vector)
            weights.append(weight)
        else:
            negatives.append(vector)
    if positives:
        q += beta * np.average(positives, axis=0, weights=weights)
    if negatives:
        q -= gamma * np.mean(negatives, axis=0)
    if np.linalg.norm(q) < 1e-12:
        q = q0
    return _unit(q).astype(np.float32)
