"""Run CV and NLP with separate interpreters, then merge by stable IDs."""
import argparse
import hashlib
import json
import os
import re
from pathlib import Path
import numpy as np
from ml.catalog import validate, write_json, TRAITS
from ml.schemas import indexed, cv_index, unit_vector, resolve_media
from jsonschema import ValidationError

def validate_nlp(record, base, models=None):
    if not isinstance(record, dict) or any(record.get(k) != v for k,v in base.items()):
        raise ValueError("Stale features: " + base['id'])
    if 'transcript' not in record or (record['transcript'] is not None and not isinstance(record['transcript'], str)):
        raise ValueError("Invalid NLP transcript")
    if set(record.get('traits', {})) != {'humor'}:
        raise ValueError("Invalid NLP traits")
    validate('Clip', {'id':base['id'], 'creatorId':base['creatorId'],
                       'traits':{**dict.fromkeys(TRAITS), **record['traits']}})
    if 'textEmbedding' not in record or 'textModel' not in record:
        raise ValueError("Missing NLP embedding fields")
    model = record['textModel']
    if record['textEmbedding'] is not None:
        unit_vector(record['textEmbedding'])
        if not isinstance(model, str) or not model.strip(): raise ValueError("Missing NLP model")
    if models is not None and (record.get('models') != models or model != models[2]):
        raise ValueError("NLP model configuration changed")


def process(root, stage):
    root = root.resolve()
    if stage == "cv":
        from ml.cv.pipeline import CVPipeline
        _, errors, _ = CVPipeline().run(root)
        if errors: raise RuntimeError("CV extraction incomplete; inspect run_report.json")
        return
    creators = json.loads((root / "creators.json").read_text())["creators"]
    entries = json.loads((root / "manifest.json").read_text())["clips"]
    entry_index = indexed(entries, "manifest")
    cv_rows = cv_index(root, entry_index) if stage == "merge" else {}
    portfolio = {}
    seen_creators = set()
    for creator in creators:
        validate("Creator",creator)
        if creator["id"] in seen_creators: raise ValueError("Duplicate creator ID")
        seen_creators.add(creator["id"])
        for item in creator["portfolio"]:
            if item["clipId"] in portfolio: raise ValueError("Duplicate portfolio clip")
            portfolio[item["clipId"]] = (creator,item)
    if set(portfolio) != set(entry_index): raise ValueError("Catalog/manifest clip sets differ")
    output = root / "processed"
    rows, seen = [], set()
    seen_paths = set()
    for entry in entries:
        cid = entry["id"]
        if cid in seen or not re.fullmatch(r"[A-Za-z0-9_-]+",cid): raise ValueError("Invalid clip ID")
        seen.add(cid)
        creator,item = portfolio[cid]
        if creator["id"] != entry["creatorId"]: raise ValueError("Creator ID mismatch: "+cid)
        video = resolve_media(root, entry['path'])
        if video in seen_paths: raise ValueError('Duplicate media path: '+cid)
        seen_paths.add(video)
        stat = video.stat()
        key = hashlib.sha256(json.dumps([entry,item["caption"],stat.st_size,stat.st_mtime_ns]).encode()).hexdigest()
        base = {"id":cid,"creatorId":creator["id"],"sourceKey":key}
        def result(part):
            return output / part / (cid + ".json")
        if stage == "nlp":
            from ml.nlp.pipeline import analyze, embed
            models = [os.getenv("ROI_ASR_MODEL","voxtral-mini-latest"),os.getenv("ROI_CHAT_MODEL","mistral-small-latest"),os.getenv("ROI_TEXT_MODEL","mistral-embed")]
            try:
                old = json.loads(result(stage).read_text())
                validate_nlp(old, base, models)
            except (OSError, ValueError, ValidationError, TypeError, KeyError, OverflowError):
                analysis = analyze(video,item["caption"])
                content = " ".join(filter(None,[item["caption"],analysis["transcript"]]))
                vector = embed(content,models[2]) if content.strip() else None
                candidate = dict(base,models=models,textModel=models[2],textEmbedding=vector,**analysis)
                validate_nlp(candidate, base, models)
                write_json(result(stage),candidate)
        else:
            cv = cv_rows[cid]
            nlp = json.loads(result("nlp").read_text()) if result("nlp").exists() else {}
            if result("nlp").exists() and not nlp: raise ValueError("Empty NLP record: "+cid)
            if nlp:
                validate_nlp(nlp, base)
            traits = {**dict.fromkeys(TRAITS),**cv["traits"],**nlp.get("traits",{})}
            public = {"id":cid,"creatorId":creator["id"],"traits":traits}
            validate("Clip",public)
            rows.append(dict(public,visualEmbedding=cv["visualEmbedding"],categories=creator["categories"],
                             textEmbedding=nlp.get("textEmbedding"),textModel=nlp.get("textModel"),
                             caption=item["caption"],transcript=nlp.get("transcript")))
    if stage=="merge":
        dimensions = {(r["textModel"],len(r["textEmbedding"])) for r in rows if r["textEmbedding"] is not None}
        if len(dimensions)>1: raise ValueError("Mixed NLP embedding models/dimensions")
        if not os.getenv("ROI_ALLOW_MISSING_NLP") == "1" and any(not (output/"nlp"/(r["id"]+".json")).is_file() for r in rows):
            raise ValueError("Missing NLP records; set ROI_ALLOW_MISSING_NLP=1 only for deliberate CV-only merge")
        write_json(output/"merged/catalog.json",rows)
        print(f"Merged {len(rows)} clips")

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("stage",choices=["cv","nlp","merge"])
    parser.add_argument("data",type=Path)
    args=parser.parse_args()
    process(args.data,args.stage)
