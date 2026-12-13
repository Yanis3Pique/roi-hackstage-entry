import re
import unicodedata
import numpy as np
from scipy.stats import rankdata
from ml.catalog import TRAITS

def tokens(text):
    folded = unicodedata.normalize("NFKD",text.casefold())
    return set(re.findall(r"[^\W_]+","".join(c for c in folded if not unicodedata.combining(c))))

def rank(rows, brief, votes, q0=None, text_query=None):
    """Provisional late fusion: equal weight for available visual and lexical streams."""
    weights = {"pass":-1,"like":1,"super":2}
    prefs = dict.fromkeys(TRAITS)
    empty = {"preferences":prefs,"nextClipId":None,"creatorRanking":[]}
    if not rows: return empty
    ids = {r["id"]:i for i,r in enumerate(rows)}
    votes_by_index = {ids[k]:weights[v] for k,v in votes.items()}
    a = np.array([[r["traits"][k] for k in TRAITS] for r in rows],dtype=float)
    known = np.isfinite(a)
    center = np.nansum(a,axis=0)/np.maximum(known.sum(0),1)
    x = np.where(known,a-center,0)
    numerator,counts = np.zeros(len(TRAITS)),np.zeros(len(TRAITS))
    for i,w in votes_by_index.items():
        numerator += w*x[i]
        counts += abs(w)*known[i]
    style = numerator/(3+counts)
    prefs.update({k:float(style[j]) for j,k in enumerate(TRAITS) if counts[j]})
    query=tokens(brief["title"]+" "+brief["description"])
    docs=[tokens((r.get("caption") or "")+" "+(r.get("transcript") or "")) for r in rows]
    lexical=np.array([len(query & d)/max(1,(len(query)*len(d))**0.5) for d in docs])
    pct=lambda s:(rankdata(s)-0.5)/len(s)
    text_scores=pct(lexical)
    text_available=np.array([bool(d) for d in docs])
    if text_query is not None:
        text_available=np.array([r.get("textEmbedding") is not None for r in rows])
        semantic=np.array([np.dot(text_query,r["textEmbedding"]) for r in rows if r.get("textEmbedding") is not None])
        text_scores=np.zeros(len(rows))
        text_scores[text_available]=pct(semantic)
    if q0 is not None:
        v=np.asarray([r["visualEmbedding"] for r in rows],dtype=float)
        q=np.array(q0,dtype=float)
        for sign,factor in [(1,.75),(-1,-.25)]:
            indices=[i for i,w in votes_by_index.items() if w*sign>0]
            if indices:
                q+=factor*np.average(v[indices],axis=0,weights=[abs(votes_by_index[i]) for i in indices])
        visual=pct(v@(q/max(np.linalg.norm(q),1e-12)))
        if np.any(style): visual=.8*visual+.2*pct(x@style)
        scores=np.where(text_available,(visual+text_scores)/2,visual)
    else:
        scores=text_scores
        if np.any(style): scores=.8*scores+.2*pct(x@style)
    categories=set(brief["categories"])
    order=sorted(range(len(rows)),key=lambda i:(-scores[i],-len(categories.intersection(rows[i]["categories"])),rows[i]["id"]))
    evidence={}
    for i in order:
        if votes_by_index.get(i)==-1: continue
        evidence.setdefault(rows[i]["creatorId"],[]).append(i)
    ranking=[]
    for creator,indices in evidence.items():
        best=indices[:3]
        common=sorted(categories.intersection(rows[best[0]]["categories"]))
        ranking.append({"creatorId":creator,"score":float(np.mean(scores[best])),
            "supportingClipIds":[rows[i]["id"] for i in best],
            "reasons":(["Categorii comune: "+", ".join(common)] if common else [])+
                      [rows[i]["caption"] for i in best if rows[i].get("caption")]})
    ranking.sort(key=lambda r:-r["score"])
    return {"preferences":prefs,"creatorRanking":ranking,
            "nextClipId":next((rows[i]["id"] for i in order if i not in votes_by_index and rows[i].get("swipable",True)),None)}
