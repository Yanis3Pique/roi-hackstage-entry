"""Bind the CV handoff to its actual input bytes; migrate the tested legacy cache.

No model imports, GPU work or API calls. Only the exact original baseline
configuration is supported for migration. Do not invent provenance for missing
cache records: those must be recomputed by the CV pipeline.
"""
import argparse
import hashlib
import json
from pathlib import Path

LEGACY_CONFIG = {
    'model': 'google/siglip2-base-patch16-224', 'globalFrames': 12,
    'batchSize': 32, 'device': 'cuda', 'mixedPrecision': True,
    'code': {
        'encoder.py': 'e9f743970108165b70e28b05976aaf506dedf023adbcf0afea0b8f56d63a8109',
        'video.py': '56d011579a0e98555f7ae989896a1be385b7d674dfebf8d0ce55a94744a9fd59',
        'attributes.py': '2e0c32644ee06a6245ce4126856f5ff16944961a8fd9ebe59b9a7cf0104bf4e4',
        'pipeline.py': '19e83d5bcc9ff4bf827594c7f2778fccf84b11fcfce2cdf302755e4ba796bb59',
    },
}


def sha256_file(path):
    h = hashlib.sha256()
    with Path(path).open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def verify_report(root, entries, report):
    from ml.schemas import resolve_media
    root = Path(root).resolve()
    hashes = report.get('mediaSha256')
    if not isinstance(hashes, dict) or set(hashes) != set(entries):
        raise ValueError('CV provenance missing/incomplete; run ml.cv_provenance or extract CV again')
    if report.get('resultsSha256') != sha256_file(root/'processed/cv/cv_results.json'):
        raise ValueError('CV results do not match report fingerprint')
    paths = set()
    for cid, entry in entries.items():
        path = resolve_media(root, entry['path'])
        if path in paths: raise ValueError('Duplicate media path: '+cid)
        paths.add(path)
        if hashes[cid] != sha256_file(path):
            raise ValueError('Stale CV features: '+cid)


def migrate(root):
    from ml.catalog import write_json, validate, TRAITS
    from ml.schemas import indexed, resolve_media, unit_vector
    root = Path(root).resolve()
    out = root/'processed/cv'
    manifest = indexed(json.loads((root/'manifest.json').read_text())['clips'], 'manifest')
    results = indexed(json.loads((out/'cv_results.json').read_text())['clips'], 'CV')
    report_path = out/'run_report.json'
    report = json.loads(report_path.read_text())
    if set(manifest) != set(results) or report['errors'] or report['total'] != len(manifest) or report['succeeded'] != len(manifest):
        raise ValueError('Incomplete CV extraction; cannot migrate')
    if 'mediaSha256' in report or 'resultsSha256' in report:
        verify_report(root, manifest, report)
        print('Existing CV provenance verified:', len(manifest))
        return
    hashes, paths, failures = {}, set(), []
    result_hash = sha256_file(out/'cv_results.json')
    for cid, entry in manifest.items():
        path = resolve_media(root, entry['path'])
        if path in paths: raise ValueError('Duplicate media path: '+cid)
        paths.add(path)
        record = results[cid]
        if record['creatorId'] != entry['creatorId'] or set(record['traits']) != set(TRAITS)-{'humor'}:
            raise ValueError('CV record mismatch: '+cid)
        unit_vector(record['visualEmbedding'], 768)
        validate('Clip', {'id':cid, 'creatorId':entry['creatorId'], 'traits':{**record['traits'],'humor':None}})
        digest = sha256_file(path)
        fingerprint = hashlib.sha256(json.dumps([LEGACY_CONFIG,cid,entry['creatorId'],digest],sort_keys=True).encode()).hexdigest()
        cache = out/'.cache'/(fingerprint+'.json')
        try:
            if json.loads(cache.read_text()) != record:
                raise ValueError('Cache contents mismatch')
        except (OSError, ValueError):
            failures.append(cid)
        hashes[cid] = digest
    if failures:
        raise ValueError('Cannot prove legacy cache provenance for: '+', '.join(failures)+'; report unchanged. Check original cache/configuration; recompute only if needed.')
    if result_hash != sha256_file(out/'cv_results.json'):
        raise ValueError('CV results changed during migration')
    new_report = dict(report, mediaSha256=hashes, resultsSha256=result_hash)
    verify_report(root, manifest, new_report)
    write_json(report_path, new_report)
    print('Verified legacy cache provenance:', len(manifest), 'clips; embeddings unchanged')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('data', type=Path)
    migrate(parser.parse_args().data)
