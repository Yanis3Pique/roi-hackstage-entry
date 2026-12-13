"""Frame sampling and scene-change detection for ROI's CV pipeline."""

import math
import re
import subprocess
from pathlib import Path

import cv2
import numpy as np
from PIL import Image


GLOBAL_FRAMES = 12
OPENING_TIMES = (0.0, 0.5, 1.0, 1.5)
SCENE_THRESHOLD = 0.30
MIN_CUT_GAP = 0.20


def sample_video(path: str | Path, global_frames: int = GLOBAL_FRAMES):
    """Return images, timestamps, global mask, opening mask and duration.

    Masks correspond to the returned images, not the original video frames.
    An image can belong to both masks but is encoded only once.
    """
    if global_frames < 1:
        raise ValueError("global_frames must be positive")
    path = Path(path)
    if not path.is_file():
        raise FileNotFoundError(path)

    cap = cv2.VideoCapture(str(path))
    try:
        if not cap.isOpened():
            raise ValueError(f"Cannot open video: {path}")
        fps = float(cap.get(cv2.CAP_PROP_FPS))
        count_raw = float(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        if not math.isfinite(fps) or fps <= 0 or not math.isfinite(count_raw) or count_raw < 1:
            raise ValueError(f"Invalid video metadata: {path}")
        count = int(count_raw)
        duration = count / fps

        global_ids = set(np.linspace(0, count - 1, min(global_frames, count), dtype=int).tolist())
        opening_ids = {int(round(t * fps)) for t in OPENING_TIMES if t < duration and round(t * fps) < count}
        images, times, global_mask, opening_mask = [], [], [], []

        for idx in sorted(global_ids | opening_ids):
            cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
            ok, frame = cap.read()
            if not ok or frame is None:
                continue
            image = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
            image.thumbnail((512, 512))
            images.append(image)
            times.append(idx / fps)
            global_mask.append(idx in global_ids)
            opening_mask.append(idx in opening_ids)

        if not any(global_mask):
            raise ValueError(f"No global frames decoded: {path}")
        return (images, np.asarray(times, dtype=np.float64),
                np.asarray(global_mask, dtype=bool), np.asarray(opening_mask, dtype=bool), duration)
    finally:
        cap.release()


def cut_rate(path: str | Path, duration: float, timeout: float = 90.0) -> float:
    """Estimated hard cuts per minute. Raise on failure; caller marks missing."""
    if not math.isfinite(duration) or duration <= 0:
        raise ValueError("duration must be finite and positive")
    path = Path(path)
    if not path.is_file():
        raise FileNotFoundError(path)
    cmd = [
        "ffmpeg", "-hide_banner", "-nostdin", "-threads", "1", "-i", str(path),
        "-map", "0:v:0", "-an", "-sn", "-dn", "-filter_threads", "1",
        "-vf", f"scale=160:-2,select='gt(scene,{SCENE_THRESHOLD})',showinfo",
        "-f", "null", "-",
    ]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    if result.returncode:
        raise RuntimeError(f"FFmpeg scene detection failed: {result.stderr[-1000:]}")
    times = sorted(float(t) for t in re.findall(r"pts_time:([-+0-9.eE]+)", result.stderr))
    kept = []
    for t in times:
        if math.isfinite(t) and (not kept or t - kept[-1] >= MIN_CUT_GAP):
            kept.append(t)
    return 60.0 * len(kept) / duration


def fast_cuts_score(path: str | Path, duration: float) -> float | None:
    """Normalized editing-speed proxy; None if measurement is unavailable."""
    try:
        return float(np.clip(cut_rate(path, duration) / 60.0, 0.0, 1.0))
    except (OSError, RuntimeError, subprocess.TimeoutExpired):
        return None
