"""Small, same-origin test harness for the shipped UI snapshot."""
from django.http import FileResponse, Http404, HttpResponse, StreamingHttpResponse
import re
from django.views.decorators.http import require_GET
from ml.catalog import ROOT

@require_GET
def asset(request, name):
    root = ROOT / "fixtures/ui"
    import os
    from pathlib import Path
    if name == "creators.json" and os.getenv("ROI_DATA_DIR"):
        path = Path(os.environ["ROI_DATA_DIR"]) / "creators.json"
    elif name.startswith("assets/img/"):
        path = root / "img" / name.removeprefix("assets/img/")
        if path.suffix != ".webp" or path.resolve().parent != root / "img":
            raise Http404
    elif name in {"index.html","client.js","creators.json","brief.json"}:
        path = root / name
    else:
        raise Http404
    if not path.is_file():
        raise Http404
    return FileResponse(path.open("rb"))

@require_GET
def real_media(request, clip_id):
    """Local integration harness only. Never expose without an authenticated proxy."""
    import os, json
    from pathlib import Path
    folder=os.getenv('ROI_DATA_DIR')
    if not folder: raise Http404
    root=Path(folder).resolve()
    entries=json.loads((root/'manifest.json').read_text())['clips']
    row=next((r for r in entries if r['id']==clip_id),None)
    if row is None: raise Http404
    relative = Path(row['path'])
    path = (root / relative).resolve()
    if relative.is_absolute() or not path.is_relative_to(root) or not path.is_file() or path.suffix.lower() != '.mp4':
        raise Http404
    size = path.stat().st_size
    requested = request.headers.get('Range', '')
    match = re.fullmatch(r'bytes=(\d*)-(\d*)', requested)
    if match is None:
        response = FileResponse(path.open('rb'), content_type='video/mp4')
        response['Accept-Ranges'] = 'bytes'
        return response
    first, last = match.groups()
    def unsatisfiable():
        response = HttpResponse(status=416)
        response['Content-Range'] = f'bytes */{size}'
        response['Accept-Ranges'] = 'bytes'
        return response
    try:
        if size == 0 or (not first and not last): return unsatisfiable()
        if first:
            start = int(first)
            end = min(int(last), size - 1) if last else size - 1
        else:
            suffix = int(last)
            if suffix <= 0: return unsatisfiable()
            start, end = max(0, size - suffix), size - 1
    except ValueError:
        return unsatisfiable()
    if start >= size or end < start: return unsatisfiable()
    length = end - start + 1
    def chunks():
        with path.open('rb') as f:
            f.seek(start)
            remaining = length
            while remaining:
                chunk = f.read(min(65536, remaining))
                if not chunk: break
                remaining -= len(chunk)
                yield chunk
    response = StreamingHttpResponse(chunks(), status=206, content_type='video/mp4')
    response['Content-Range'] = f'bytes {start}-{end}/{size}'
    response['Content-Length'] = str(length)
    response['Accept-Ranges'] = 'bytes'
    return response
