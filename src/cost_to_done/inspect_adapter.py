"""Translate completed, single-epoch Inspect AI logs to local comparison JSON."""

import hashlib
import json
from decimal import Decimal
from pathlib import Path

from .core import ReceiptError
from .private_files import publish_private_texts


def _fingerprint(value: object) -> str:
    payload = json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False)
    return hashlib.sha256(payload.encode()).hexdigest()


def _charge(sample) -> str | None:
    """Sum Inspect model estimates only when each recorded model has a cost."""
    usage = sample.model_usage or {}
    amounts = [item.total_cost for item in usage.values()]
    if not amounts or None in amounts:
        return None
    total = Decimal(0)
    for value in amounts:
        amount = Decimal(str(value))
        if not amount.is_finite() or not 0 <= amount < 10**12:
            raise ReceiptError("Invalid Inspect model charge")
        total += amount
    rounded = total.quantize(Decimal("1e-12"))
    if rounded >= 10**12 or (total and not rounded):
        raise ReceiptError("Sample cost outside supported precision")
    return format(rounded, "f")


def _outcome(sample, scorer: str) -> str:
    if sample.invalidation is not None:
        raise ReceiptError("Invalidated sample")
    if sample.error is not None:
        return "error"
    score = (sample.scores or {}).get(scorer)
    if score is None:
        raise ReceiptError("Every graded sample must contain the selected scorer")
    value = score.value
    if type(value) in (float, int) and value in (0, 1):
        return "pass" if value else "fail"
    if value in ("C", "I"):
        return "pass" if value == "C" else "fail"
    raise ReceiptError("Use a binary scorer with C/I or numeric 1/0 results")


def _read(path: Path, label: str, scorer: str) -> dict:
    try:
        from inspect_ai.log import read_eval_log
    except ImportError as exc:
        raise ReceiptError("Install the inspect extra to load Inspect AI logs") from exc
    if not path.is_file() or path.suffix not in {".eval", ".json"}:
        raise ReceiptError("Expected a local .eval or .json log")
    try:
        log = read_eval_log(path)
    except Exception as exc:
        raise ReceiptError("Inspect AI could not read this log") from exc
    samples = log.samples or []
    count = log.total_samples if log.total_samples is not None else getattr(log.results, "total_samples", None)
    if (log.status != "success" or log.invalidated or not 1 <= len(samples) <= 2000
            or count != len(samples)):
        raise ReceiptError("Use a successful, complete log with 1–2,000 samples")
    rows = {}
    for sample in samples:
        key = str(sample.id)
        if (sample.epoch != 1 or key in rows or not key.strip() or len(key) > 256
                or any(ord(c) < 32 or 0x202A <= ord(c) <= 0x202E or 0x2066 <= ord(c) <= 0x2069 for c in key)):
            raise ReceiptError("Expected one epoch and unique, printable sample IDs")
        values = sample.model_dump(mode="json", include={"id", "input", "target", "choices", "files", "setup"})
        identity = _fingerprint([log.eval.task, log.eval.task_version, scorer, values])
        rows[key] = [key, identity, _outcome(sample, scorer), _charge(sample)]
    return {"name": label, "rows": [rows[k] for k in sorted(rows)]}


def compare_inspect(left: Path, right: Path, scorer: str, output: Path) -> None:
    """Publish only paired outcomes, task fingerprints and estimated charges."""
    if not scorer.strip() or left.resolve() == right.resolve():
        raise ReceiptError("Choose distinct logs and a named scorer")
    a, b = _read(left, "Left", scorer), _read(right, "Right", scorer)
    if [r[:2] for r in a["rows"]] != [r[:2] for r in b["rows"]]:
        raise ReceiptError("Inspect task definitions or sample IDs differ")
    bundle = {"schema": 1, "source": "Inspect AI", "jobs": [a, b]}
    publish_private_texts([(output, json.dumps(bundle, ensure_ascii=False, separators=(",", ":")) + "\n")])
