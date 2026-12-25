"""Offline controls for the optional log adapter and its fail-closed boundaries."""
import unittest
from types import SimpleNamespace as Obj

from cost_to_done.core import ReceiptError
from cost_to_done.inspect_adapter import _charge, _outcome


class InspectTests(unittest.TestCase):
    def test_usage(self):
        def price(*values):
            return _charge(Obj(model_usage={i: Obj(total_cost=v) for i, v in enumerate(values)}))

        self.assertIsNone(price())
        self.assertIsNone(price(0.1, None))
        self.assertEqual(price(0), "0.000000000000")
        self.assertEqual(price(0.1, 0.2), "0.300000000000")
        for value in (float("nan"), -1, 1e-14, float("inf")):
            with self.assertRaises(ReceiptError):
                price(value)

    def test_binary_scores_and_errors(self):
        sample = Obj(error=None, invalidation=None, scores={})
        for score, expected in [(0, "fail"), (1, "pass"), ("C", "pass"), ("I", "fail")]:
            sample.scores["test"] = Obj(value=score)
            self.assertEqual(_outcome(sample, "test"), expected)
        for value in (True, 0.5, "P", None, {"partial": 0.4}):
            sample.scores["test"] = Obj(value=value)
            with self.assertRaises(ReceiptError):
                _outcome(sample, "test")
        sample.error = "error"
        self.assertEqual(_outcome(sample, "test"), "error")
        sample.invalidation = "invalid"
        with self.assertRaises(ReceiptError):
            _outcome(sample, "test")
