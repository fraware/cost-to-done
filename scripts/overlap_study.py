"""Recompute all six pairings of four historical SWE-bench Verified reports."""
import argparse
import hashlib
import itertools
import json
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

REVISION = "40f164d5b8f1d249bf95a6df8b74b577fd8e519d"
ROOT = f"https://raw.githubusercontent.com/SWE-bench/experiments/{REVISION}/evaluation/verified/"
OUTPUT = Path(__file__).resolve().parents[1] / "docs/data/overlap.js"
PINS = {
    "20240402_rag_claude3opus": "0fb5701e9dadc900caa4a105638abd3392aca5948098d45519dd1b3e2e111294",
    "20240402_rag_gpt4": "be92af9364bc976c274067ee3be7eb5561659a2699812b4587902f90585bac97",
    "20240402_sweagent_claude3opus": "18a7f9f8ac2ede71046c3d961ce4a7478b025549a5c4298ff811d60245e692b7",
    "20240402_sweagent_gpt4": "26971f1a55d711fd7c5f585443ce6945ff612f7ced94b3bca70268d2d030f65a",
}


def fetch_report(name: str, digest: str) -> bytes:
    """Retry temporary download failures. Reject changed bytes immediately."""
    suffix = name + "/results/results.json"
    urls = (ROOT + suffix,
            "https://api.github.com/repos/SWE-bench/experiments/contents/evaluation/verified/"
            + suffix + "?ref=" + REVISION)
    for attempt in range(6):
        request = Request(urls[attempt % 2], headers={"Accept": "application/vnd.github.raw+json"})
        try:
            with urlopen(request, timeout=25) as response:
                raw = response.read(200_000)
        except (URLError, TimeoutError, ConnectionError) as exc:
            if attempt == 5 or (isinstance(exc, HTTPError) and exc.code not in {408, 429, 500, 502, 503, 504}):
                raise
            time.sleep(2**attempt)
            continue
        if hashlib.sha256(raw).hexdigest() != digest:
            raise ValueError(f"{name}: downloaded bytes differ")
        return raw
    raise RuntimeError("exhausted report downloads")


def reconstruct(directory: Path, download: bool = False) -> dict:
    """Retain contradictory and missing generation labels as unknown."""
    jobs = []
    for name, digest in PINS.items():
        path = directory / (name + ".json")
        if download and not path.exists():
            directory.mkdir(parents=True, exist_ok=True)
            raw = fetch_report(name, digest)
            with path.open("xb") as stream:
                stream.write(raw)
        raw = path.read_bytes()
        if hashlib.sha256(raw).hexdigest() != digest:
            raise ValueError(f"{name}: source digest mismatch")
        data = json.loads(raw)
        yes, no, solved = (set(data[key]) for key in ("generated", "no_generation", "resolved"))
        if not solved <= yes or len(solved) != len(data["resolved"]):
            raise ValueError("unexpected resolved IDs")
        jobs.append((name, yes | no, solved, yes & no, len(data["no_generation"]) - len(no)))
    universe = sorted(set.union(*(item[1] for item in jobs)))
    result = []
    for name, support, solved, conflicts, duplicates in jobs:
        states = "".join("?" if t not in support or t in conflicts else
                         "1" if t in solved else "0" for t in universe)
        result.append(dict(name=name, digest=PINS[name], states=states, missing=len(universe)-len(support),
                           conflicts=len(conflicts), duplicates=duplicates, reported=len(solved)))
    return dict(revision=REVISION, tasks=universe, jobs=result)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--download", action="store_true")
    parser.add_argument("--write", action="store_true", help="regenerate site data instead of checking it")
    args = parser.parse_args()
    study = reconstruct(args.directory, args.download)
    content = "const study = " + json.dumps(study, sort_keys=True, separators=(",", ":")) + ";\n"
    if args.write:
        OUTPUT.write_text(content, encoding="utf-8")
    elif OUTPUT.read_bytes() != content.encode():
        raise SystemExit("Published overlap data differ from reconstruction")
    for a, b in itertools.combinations(study["jobs"], 2):
        pairs = [x+y for x, y in zip(a["states"], b["states"], strict=True)]
        counts = [pairs.count(x) for x in ("11", "10", "01", "00")]
        print(a["name"], b["name"], *counts, len(pairs)-sum(counts))


if __name__ == "__main__":
    main()
