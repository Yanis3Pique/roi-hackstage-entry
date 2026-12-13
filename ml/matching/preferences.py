"""ROI explicit style feedback, independent of the Rocchio query.

The catalog passed here must contain only eligible clips for one campaign.
This implements the notebook's feedback-only baseline; brief-derived style
initialization is a separate, not-yet-agreed integration decision.
"""
from collections.abc import Mapping, Sequence
from numbers import Real

import numpy as np

from .rocchio import VERDICT_WEIGHTS

TRAITS = (
    "talksToCamera", "naturalLight", "handheld", "humor",
    "productEarly", "fastCuts", "polished", "textOnScreen",
)


class StylePreferences:
    """Center measured traits against the eligible catalog and learn signed weights."""

    def __init__(self, clips: Sequence[Mapping], regularization: float = 3.0):
        if not np.isfinite(regularization) or regularization <= 0:
            raise ValueError("regularization must be finite and positive")
        self.regularization = float(regularization)
        self.ids = {}
        rows = []
        for clip in clips:
            clip_id = clip["id"]
            if not isinstance(clip_id, str) or not clip_id or clip_id in self.ids:
                raise ValueError(f"Invalid or duplicate clip ID: {clip_id}")
            self.ids[clip_id] = len(rows)
            traits = clip["traits"]
            row = []
            for name in TRAITS:
                value = traits.get(name)
                if value is None:
                    row.append(np.nan)
                elif (isinstance(value, bool) or not isinstance(value, Real)
                      or not np.isfinite(value) or not 0 <= value <= 1):
                    raise ValueError(f"Invalid trait {name} for {clip_id}")
                else:
                    row.append(float(value))
            rows.append(row)
        self.values = np.asarray(rows, dtype=np.float64).reshape(-1, len(TRAITS))
        self.known = np.isfinite(self.values)
        counts = self.known.sum(axis=0)
        self.center = np.divide(
            np.nansum(self.values, axis=0), counts,
            out=np.full(len(TRAITS), 0.5), where=counts > 0,
        )
        self.centered = np.where(self.known, self.values - self.center, 0.0)

    def weights(self, feedback: Mapping[str, str]) -> tuple[np.ndarray, np.ndarray]:
        """Return numeric weights and per-trait mask of observed feedback evidence."""
        numerator = np.zeros(len(TRAITS), dtype=np.float64)
        evidence = np.zeros(len(TRAITS), dtype=np.float64)
        for clip_id, verdict in sorted(feedback.items()):
            if clip_id not in self.ids:
                raise ValueError(f"Unknown or ineligible clip: {clip_id}")
            if not isinstance(verdict, str) or verdict not in VERDICT_WEIGHTS:
                raise ValueError(f"Invalid verdict: {verdict}")
            i = self.ids[clip_id]
            r = VERDICT_WEIGHTS[verdict]
            numerator += r * self.centered[i]
            evidence += abs(r) * self.known[i]
        return numerator / (self.regularization + evidence), evidence > 0

    def preferences(self, feedback: Mapping[str, str]) -> dict[str, float | None]:
        """OpenAPI wire shape: null = no measured feedback evidence; zero = neutral."""
        weights, observed = self.weights(feedback)
        return {name: float(weights[j]) if observed[j] else None
                for j, name in enumerate(TRAITS)}

    def raw_scores(self, feedback: Mapping[str, str]) -> dict[str, float]:
        """Raw centered dot products, NOT normalized scores or probabilities.

        Missing traits contribute zero (no evidence), as in the CV notebook.
        Final cross-modality fusion is intentionally outside this module.
        """
        weights, _ = self.weights(feedback)
        scores = self.centered @ weights
        return {clip_id: float(scores[i]) for clip_id, i in self.ids.items()}
