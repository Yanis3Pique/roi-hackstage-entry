"""Build a real Creator catalog from the final import report and manifest (no downloads)."""
import argparse
import json
from pathlib import Path
from collections import Counter
from .catalog import validate, write_json
from .schemas import indexed, resolve_media


def build(root, media_prefix='/media/clips/'):
    root = Path(root).resolve()
    entries = indexed(json.loads((root/'manifest.json').read_text())['clips'], 'manifest')
    report = indexed(json.loads((root/'reel_import_report.json').read_text())['clips'], 'import')
    if len(entries)!=48 or set(entries)!=set(report) or 'clip-001' in entries:
        raise ValueError('Expected exactly the final 48 selected clips, not the test Reel')
    counts = Counter(r['creatorId'] for r in entries.values())
    if len(counts)!=12 or set(counts.values())!={4}:
        raise ValueError('Expected four clips for each of 12 creators')
    creators = {}
    seen_paths = set()
    for cid, entry in sorted(entries.items()):
        row=report[cid]
        if row['status']!='downloaded' or any(entry[k]!=row[k] for k in ('creatorId','path')):
            raise ValueError('Import/manifest mismatch: '+cid)
        path = resolve_media(root, entry['path'])
        if path in seen_paths: raise ValueError('Duplicate media path: '+cid)
        seen_paths.add(path)
        owner=entry['creatorId']; handle=row['creatorHandle']; categories=row['categories']
        creator=creators.setdefault(owner,dict(id=owner,displayName=handle,handle=handle,location=None,
            categories=categories,platforms=[dict(platform='reels',followers=None)],avatarUrl=None,portfolio=[]))
        if creator['handle']!=handle or creator['categories']!=categories: raise ValueError('Creator metadata mismatch')
        caption=(row.get('caption') or '').strip()
        if not caption: raise ValueError('Missing caption: '+cid+'; supply a reviewed caption before building')
        creator['portfolio'].append(dict(clipId=cid,mediaUrl=media_prefix.rstrip('/')+'/'+cid,
            thumbnailUrl=None,caption=caption))
    for c in creators.values(): validate('Creator',c)
    return {'creators':list(creators.values())}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('data',type=Path)
    p.add_argument('--media-prefix',default='/media/clips/')
    p.add_argument('--overwrite',action='store_true')
    a=p.parse_args(); out=a.data/'creators.json'
    if out.exists() and not a.overwrite: raise SystemExit('creators.json already exists; review before overwriting')
    write_json(out,build(a.data,a.media_prefix)); print('Created',out)
