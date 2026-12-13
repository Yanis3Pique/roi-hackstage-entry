import hashlib
import json
import os
from functools import lru_cache
from pathlib import Path
from uuid import UUID
from django.db import transaction
from django.http import JsonResponse
from django.views.decorators.http import require_GET,require_POST
from jsonschema import ValidationError
from ml.catalog import ROOT,validate
from ml.schemas import indexed
from ml.matching.fusion import rank
from .models import Campaign,Vote

def catalog():
    raw=Path(os.getenv("ROI_CATALOG",ROOT/"fixtures/ui/catalog.json")).read_bytes()
    return _catalog_revision(raw, os.getenv("ROI_FUSION_MODE", "visual"))

@lru_cache(maxsize=1)
def _catalog_revision(raw, mode):
    rows=json.loads(raw)
    indexed(rows, "catalog")
    for row in rows:
        validate("Clip",public_clip(row))
        if 'swipable' in row and type(row['swipable']) is not bool:
            raise ValueError('Invalid swipable flag')
    return rows,hashlib.sha256(raw + mode.encode()).hexdigest()

catalog.cache_clear = _catalog_revision.cache_clear

def public_clip(row):
    return {k:row[k] for k in ("id","creatorId","traits")}

def input_data(request,schema):
    value=json.loads(request.body)
    validate(schema,value)
    return value

def error(message,status):
    return JsonResponse({"error":message},status=status)

@lru_cache(maxsize=1)
def visual_encoder():
    from ml.cv.encoder import SigLIPEncoder
    return SigLIPEncoder(device=os.getenv("ROI_CV_DEVICE") or None)

@require_GET
def clips(request):
    try:
        rows, _ = catalog()
    except (OSError, ValueError, ValidationError, TypeError, KeyError):
        return error("Catalog unavailable",503)
    return JsonResponse({"clips":[public_clip(row) for row in rows]})

@require_POST
def campaigns(request):
    try:
        brief=input_data(request,"Brief")
    except (ValueError,ValidationError) as exc:
        return error(getattr(exc,"message","Invalid JSON"),400)
    try:
        rows,version=catalog()
    except (OSError, ValueError, ValidationError, TypeError, KeyError):
        return error("Catalog unavailable",503)
    q0=None
    if rows and rows[0].get("visualEmbedding") is not None:
        q0=visual_encoder().encode_text([brief["title"]+" "+brief["description"]])[0].tolist()
    models={r["textModel"] for r in rows if r.get("textEmbedding") is not None}
    text_query=None
    if models and os.getenv("ROI_FUSION_MODE", "visual") == "equal":
        if len(models)!=1: raise ValueError("Mixed NLP embedding models in catalog")
        from ml.nlp.pipeline import embed
        text_query=embed(brief["title"]+" "+brief["description"],models.pop())
    queries={"q0":q0,"text_query":text_query}
    result=rank(rows,brief,{},**queries)
    campaign=Campaign.objects.create(brief=brief,original_query=queries,catalog_version=version)
    return JsonResponse({"campaignId":str(campaign.id),"nextClipId":result["nextClipId"]},status=201)

@require_POST
def feedback(request):
    try:
        data=input_data(request,"Feedback")
    except (ValueError,ValidationError) as exc:
        return error(getattr(exc,"message","Invalid JSON"),400)
    try:
        cid=UUID(data["campaignId"])
    except ValueError:
        return error("Unknown campaign",404)
    try:
        rows,version=catalog()
    except (OSError, ValueError, ValidationError, TypeError, KeyError):
        return error("Catalog unavailable",503)
    with transaction.atomic():
        campaign=Campaign.objects.select_for_update().filter(pk=cid).first()
        if campaign is None: return error("Unknown campaign",404)
        if campaign.catalog_version!=version: return error("Catalog changed; create another campaign",409)
        clip = next((r for r in rows if r['id'] == data['clipId']), None)
        if clip is None: return error("Unknown clip",404)
        if not clip.get('swipable', True): return error("Ineligible clip",400)
        Vote.objects.update_or_create(campaign=campaign,clip=data["clipId"],defaults={"verdict":data["verdict"]})
        votes=dict(campaign.vote_set.values_list("clip","verdict"))
        result=rank(rows,campaign.brief,votes,**campaign.original_query)
    return JsonResponse(result)
