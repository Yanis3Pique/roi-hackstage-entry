import json
import math
import os
import tempfile
from pathlib import Path
from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[1]
SPEC = json.loads((ROOT / "backend/contract.json").read_text())
TRAITS = tuple(SPEC["components"]["schemas"]["Clip"]["properties"]["traits"]["properties"])

def _finite_json(value):
    if isinstance(value, float) and not math.isfinite(value):
        raise ValueError("Non-finite JSON number")
    if isinstance(value, dict):
        for item in value.values(): _finite_json(item)
    elif isinstance(value, (list, tuple)):
        for item in value: _finite_json(item)


def validate(name, value):
    _finite_json(value)
    schema = {"components": SPEC["components"], "$ref": "#/components/schemas/" + name}
    Draft202012Validator(schema, format_checker=FormatChecker()).validate(value)

def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = None
    try:
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=path.parent, delete=False) as out:
            tmp = Path(out.name)
            json.dump(value, out, ensure_ascii=False, allow_nan=False)
        os.replace(tmp, path)
    finally:
        if tmp is not None:
            tmp.unlink(missing_ok=True)
