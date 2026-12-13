"""ROI CV extraction: shared manifest -> cached, merge-ready clip records."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import tempfile
import time
from pathlib import Path

import numpy as np

from . import attributes, video
from .attributes import CV_TRAITS, VisualAttributeExtractor
from .encoder import EMBEDDING_DIM, MODEL_ID, SigLIPEncoder

DEFAULT_DATA = Path(os.environ.get('ROI_DATA_DIR') or 'data')


def _atomic_json(path: Path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = None
    try:
        with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=path.parent,
                                         prefix='.tmp-', delete=False) as f:
            tmp = Path(f.name)
            json.dump(value, f, ensure_ascii=False, allow_nan=False, indent=2)
            f.write('\n')
        os.replace(tmp, path)
    finally:
        if tmp is not None:
            tmp.unlink(missing_ok=True)


def _hash_file(path: Path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def load_manifest(data_dir: Path):
    data_dir = Path(data_dir).resolve()
    with (data_dir / 'manifest.json').open(encoding='utf-8-sig') as f:
        rows = json.load(f)['clips']
    if not isinstance(rows, list) or not rows:
        raise ValueError('manifest.clips must be a nonempty array')
    seen = set()
    seen_paths = set()
    validated = []
    for row in rows:
        if not isinstance(row, dict) or any(not isinstance(row.get(k), str) or not row[k].strip()
                                            for k in ('id', 'creatorId', 'path')):
            raise ValueError('Each clip needs nonempty id, creatorId and path strings')
        if row['id'] in seen:
            raise ValueError(f"Duplicate clip ID: {row['id']}")
        seen.add(row['id'])
        relative = Path(row['path'])
        path = (data_dir / relative).resolve()
        if relative.is_absolute() or not path.is_relative_to(data_dir):
            raise ValueError(f"Clip path must be relative to dataset: {row['path']}")
        if path in seen_paths:
            raise ValueError(f"Duplicate media path: {row['path']}")
        seen_paths.add(path)
        validated.append((row, path))
    return validated


def _valid_record(record, row):
    try:
        emb = np.asarray(record['visualEmbedding'], dtype=np.float64)
        traits = record['traits']
        return (set(record) == {'id', 'creatorId', 'visualEmbedding', 'traits'}
                and record['id'] == row['id'] and record['creatorId'] == row['creatorId']
                and emb.shape == (EMBEDDING_DIM,) and np.isfinite(emb).all()
                and np.isclose(np.linalg.norm(emb), 1.0, atol=1e-4)
                and set(traits) == set(CV_TRAITS)
                and all(v is None or (type(v) in (float, int) and 0 <= v <= 1)
                        for v in traits.values()))
    except (ValueError, KeyError, TypeError, OverflowError):
        return False


class CVPipeline:
    def __init__(self, *, global_frames=12, batch_size=32, device='cuda', mixed_precision=True):
        if global_frames < 1 or batch_size < 1:
            raise ValueError('Frame count and batch size must be positive')
        self.global_frames = global_frames
        self.batch_size = batch_size
        self.device = device
        self.mixed_precision = mixed_precision
        self.encoder = None
        self.extractor = None
        self.config = {'model': MODEL_ID, 'globalFrames': global_frames,
                       'batchSize': batch_size, 'device': device, 'mixedPrecision': mixed_precision,
                       'code': {name: _hash_file(Path(__file__).with_name(name))
                                for name in ('encoder.py', 'video.py', 'attributes.py', 'pipeline.py')}}

    def _ensure_model(self):
        if self.encoder is None:
            self.encoder = SigLIPEncoder(device=self.device, batch_size=self.batch_size,
                                        mixed_precision=self.mixed_precision)
            self.extractor = VisualAttributeExtractor(self.encoder)

    def process_clip(self, row, path: Path):
        self._ensure_model()
        images, _, g, e, duration = video.sample_video(path, global_frames=self.global_frames)
        vectors = self.encoder.encode_images(images)
        embedding = self.encoder.aggregate_frames(vectors[g])
        fast_cuts = video.fast_cuts_score(path, duration)
        traits = self.extractor.extract(vectors, g, e, fast_cuts=fast_cuts)
        record = {'id': row['id'], 'creatorId': row['creatorId'],
                  'visualEmbedding': embedding.tolist(), 'traits': traits}
        if not _valid_record(record, row):
            raise ValueError('Invalid CV output')
        return record

    def run(self, data_dir: Path, *, force=False):
        data_dir = Path(data_dir).resolve()
        rows = load_manifest(data_dir)
        out = data_dir / 'processed' / 'cv'
        cache_dir = out / '.cache'
        records, errors = [], []
        media_hashes = {}
        hits = 0
        for row, path in rows:
            started = time.perf_counter()
            try:
                initial_stat = path.stat()
                media_hash = _hash_file(path)
                fingerprint = hashlib.sha256(json.dumps(
                    [self.config, row['id'], row['creatorId'], media_hash],
                    sort_keys=True).encode()).hexdigest()
                cache_file = cache_dir / (fingerprint + '.json')
                record = None
                if not force and cache_file.is_file():
                    try:
                        candidate = json.loads(cache_file.read_text(encoding='utf-8'))
                        if _valid_record(candidate, row):
                            record = candidate
                    except (OSError, ValueError):
                        pass
                if record is None:
                    record = self.process_clip(row, path)
                    status = 'OK'
                else:
                    status = 'CACHE'
                current_stat = path.stat()
                if (initial_stat.st_size, initial_stat.st_mtime_ns) != (current_stat.st_size, current_stat.st_mtime_ns):
                    raise ValueError("Media changed during CV extraction")
                if not _valid_record(record, row):
                    raise ValueError('Invalid CV output')
                if status == 'OK' and all(v is not None for v in record['traits'].values()):
                    _atomic_json(cache_file, record)
                if status == 'CACHE':
                    hits += 1
                records.append(record)
                media_hashes[row['id']] = media_hash
                print(f"[{status}] {row['id']} ({time.perf_counter()-started:.2f}s)", flush=True)
            except Exception as exc:
                errors.append({'id': row['id'], 'error': str(exc)})
                print(f"[ERROR] {row['id']}: {exc}", flush=True)
        _atomic_json(out / 'cv_results.json', {'clips': records})
        _atomic_json(out / 'run_report.json', {'total': len(rows), 'succeeded': len(records),
                                              'cacheHits': hits, 'errors': errors,
                                              'mediaSha256': media_hashes,
                                              'resultsSha256': _hash_file(out / 'cv_results.json')})
        return records, errors, hits


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--data-dir', type=Path, default=DEFAULT_DATA)
    parser.add_argument('--global-frames', type=int, default=12)
    parser.add_argument('--batch-size', type=int, default=32)
    parser.add_argument('--device', default='cuda')
    parser.add_argument('--fp32', action='store_true')
    parser.add_argument('--force', action='store_true')
    args = parser.parse_args()
    start = time.perf_counter()
    pipeline = CVPipeline(global_frames=args.global_frames, batch_size=args.batch_size,
                          device=args.device, mixed_precision=not args.fp32)
    records, errors, hits = pipeline.run(args.data_dir, force=args.force)
    print(f'Succeeded: {len(records)}; failed: {len(errors)}; cache hits: {hits}; '
          f'elapsed: {time.perf_counter()-start:.2f}s')
    return int(bool(errors))


if __name__ == '__main__':
    raise SystemExit(main())
