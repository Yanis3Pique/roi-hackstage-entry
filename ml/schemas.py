"""Validation for the aggregate CV handoff; no GPU or model imports."""
import numpy as np
from pathlib import Path
from .cv_provenance import verify_report
from .catalog import TRAITS, validate

CV_TRAITS = set(TRAITS) - {'humor'}


def indexed(rows, label):
    if not isinstance(rows, list): raise ValueError(label+' must be an array')
    result = {}
    for r in rows:
        cid = r['id']
        if not isinstance(cid,str) or not cid or cid in result:
            raise ValueError('Invalid/duplicate '+label+' ID: '+str(cid))
        result[cid] = r
    return result


def unit_vector(value, dim=None):
    v = np.asarray(value, dtype=float)
    if v.ndim != 1 or (dim is not None and v.shape != (dim,)) or not np.isfinite(v).all() or not np.isclose(np.linalg.norm(v),1,atol=1e-4):
        raise ValueError('Invalid normalized embedding')
    return v.tolist()


def resolve_media(root, relative):
    if not isinstance(relative, str) or not relative.strip() or Path(relative).is_absolute():
        raise ValueError('Manifest media path must be relative')
    path = (root / relative).resolve()
    if not path.is_relative_to(root.resolve()) or not path.is_file():
        raise ValueError('Invalid media path: ' + relative)
    return path


def cv_index(root, entries):
    import json
    out = root/'processed/cv'
    records = indexed(json.loads((out/'cv_results.json').read_text())['clips'], 'CV')
    report = json.loads((out/'run_report.json').read_text())
    if set(records) != set(entries) or report['errors'] or report['total'] != len(entries) or report['succeeded'] != len(entries):
        raise ValueError('CV coverage/report does not match manifest')
    for cid, r in records.items():
        if r['creatorId'] != entries[cid]['creatorId'] or set(r['traits']) != CV_TRAITS:
            raise ValueError('CV creator/trait mismatch: '+cid)
        unit_vector(r['visualEmbedding'],768)
        validate('Clip', {'id':cid,'creatorId':r['creatorId'],'traits':{**r['traits'],'humor':None}})
    verify_report(root, entries, report)
    return records
