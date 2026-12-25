"""Validate the public task matrix independently of the download routine."""
import itertools
import json
import unittest
from collections import Counter
from pathlib import Path


class PublicStudyTests(unittest.TestCase):
    def test_support_and_exclusive_groups(self):
        source = Path(__file__).resolve().parents[1] / "docs/data/overlap.js"
        study = json.loads(source.read_text().removeprefix("const study = ").rstrip(";\n"))
        self.assertEqual(len(set(study["tasks"])), 500)
        rows = [job["states"] for job in study["jobs"]]
        self.assertEqual([x.count("?") for x in rows], [0, 0, 4, 8])
        expected = [(8, 27, 6, 459, 0), (21, 14, 58, 403, 4), (25, 10, 87, 370, 8),
                    (7, 6, 72, 411, 4), (12, 1, 100, 379, 8), (58, 21, 54, 359, 8)]
        for (a, b), counts in zip(itertools.combinations(rows, 2), expected, strict=True):
            grouped = Counter("?" if "?" in (x, y) else x+y for x, y in zip(a, b, strict=True))
            self.assertEqual(tuple(grouped[k] for k in ("11", "10", "01", "00", "?")), counts)
