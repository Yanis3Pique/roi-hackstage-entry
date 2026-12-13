"""ROI visual traits: zero-shot prompt contrasts over cached frame embeddings."""

import numpy as np
from scipy.special import expit

PROMPTS = {
    "talksToCamera": (
        ("A presenter looking into the lens and addressing viewers", "A selfie vlog with a person speaking directly to the audience", "A host presenting something directly to the camera"),
        ("An observational scene with nobody addressing viewers", "A shot showing only scenery or objects", "People looking away from the camera"),
    ),
    "naturalLight": (
        ("A subject lit by natural daylight", "Soft daylight entering through a window", "A person or object illuminated by sunlight outdoors"),
        ("A scene illuminated by artificial studio lights", "A subject lit by colored LED lights", "An interior lit by artificial lamps"),
    ),
    "handheld": (
        ("A casual handheld phone video", "An informal arm's length selfie vlog", "Candid personal footage with a smartphone aesthetic"),
        ("A fixed tripod camera composition", "A polished stabilized commercial shot", "A static professional studio setup"),
    ),
    "productEarly": (
        ("A consumer product deliberately displayed to viewers", "A presenter showing a product for a demonstration", "A promotional close-up featuring a product"),
        ("A person addressing viewers without displaying a product", "An ordinary scene with no showcased product", "Scenery or daily activity unrelated to product promotion"),
    ),
    "polished": (
        ("A professionally produced studio advertisement", "A staged scene with controlled lighting and backdrop", "A polished commercial with professional composition"),
        ("An informal home video filmed on a phone", "A casual candid outdoor vlog", "Unstaged everyday user-generated footage"),
    ),
    "textOnScreen": (
        ("A video frame with superimposed subtitles", "Digital captions or text graphics on screen", "Typography added over a video image"),
        ("A clean video image with no added text", "A frame without captions or subtitles", "A scene without overlaid typography or graphics"),
    ),
}
SEMANTIC_TRAITS = tuple(PROMPTS)
CV_TRAITS = ("talksToCamera", "naturalLight", "handheld", "productEarly", "fastCuts", "polished", "textOnScreen")


def _unit_rows(values):
    values = np.asarray(values, dtype=np.float32)
    if values.ndim != 2 or values.shape[1] != 768 or not np.isfinite(values).all():
        raise ValueError("Expected finite embeddings with shape (N, 768)")
    with np.errstate(over="ignore", invalid="ignore"):
        norms = np.linalg.norm(values, axis=1, keepdims=True)
    if not np.isfinite(norms).all() or np.any(norms <= 1e-12):
        raise ValueError("Non-finite or zero-norm embedding")
    return values / norms


class VisualAttributeExtractor:
    """Encode prompt banks once; reuse the video frame embeddings for every trait.

    Scores are uncalibrated visual proxies, not probabilities or verified speech,
    camera motion, lighting sources, specific brand products or OCR results.
    """

    def __init__(self, encoder):
        self.logit_scale = float(encoder.logit_scale)
        if not np.isfinite(self.logit_scale) or self.logit_scale <= 0:
            raise ValueError("Invalid SigLIP logit scale")
        prompts = [p for key in SEMANTIC_TRAITS for group in PROMPTS[key] for p in group]
        vectors = _unit_rows(encoder.encode_text(prompts))
        if vectors.shape != (36, 768):
            raise ValueError("Expected 36 prompt embeddings")
        centroids = vectors.reshape(len(SEMANTIC_TRAITS), 2, 3, 768).mean(axis=2)
        self.positive = _unit_rows(centroids[:, 0])
        self.negative = _unit_rows(centroids[:, 1])

    def score_frames(self, frame_embeddings):
        """Return an (N, 6) array in SEMANTIC_TRAITS order."""
        vectors = _unit_rows(frame_embeddings)
        return expit(self.logit_scale * (vectors @ self.positive.T - vectors @ self.negative.T))

    def extract(self, frame_embeddings, global_mask, opening_mask, fast_cuts=None):
        """Return exactly the seven CV traits, with Python floats or None.

        Global means for five traits; opening maximum for productEarly.
        fast_cuts is the separately measured, normalized FFmpeg score.
        """
        scores = self.score_frames(frame_embeddings)
        g = np.asarray(global_mask, dtype=bool)
        e = np.asarray(opening_mask, dtype=bool)
        if g.shape != (len(scores),) or e.shape != (len(scores),):
            raise ValueError("Frame masks must match the embedding rows")
        if not g.any():
            raise ValueError("No valid global frames")
        traits = {}
        for j, key in enumerate(SEMANTIC_TRAITS):
            if key == "productEarly":
                traits[key] = float(scores[e, j].max()) if e.any() else None
            else:
                traits[key] = float(scores[g, j].mean())
        if fast_cuts is not None:
            fast_cuts = float(fast_cuts)
            if not np.isfinite(fast_cuts) or not 0 <= fast_cuts <= 1:
                raise ValueError("fast_cuts must be a finite score in [0, 1] or None")
        traits["fastCuts"] = fast_cuts
        return {key: traits[key] for key in CV_TRAITS}
