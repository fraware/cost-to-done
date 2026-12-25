"""Exercise the native reader with local mock model logs in both formats."""
import json
import tempfile
from pathlib import Path

from inspect_ai import Task, eval
from inspect_ai.dataset import Sample
from inspect_ai.log import read_eval_log, write_eval_log
from inspect_ai.scorer import match
from inspect_ai.solver import generate

from cost_to_done.cli import main
from cost_to_done.core import ReceiptError
from cost_to_done.inspect_adapter import compare_inspect


def run(root):
    task = Task(dataset=[Sample(input="private prompt", target="Hello", id="one")],
                solver=generate(), scorer=match(), name="check")
    result = eval(task, model="mockllm/model", log_dir=str(root), display="none")[0]
    log = read_eval_log(result.location)
    a, b, out = root/"a.eval", root/"b.json", root/"comparison.json"
    write_eval_log(log, a, format="eval")
    sample = log.samples[0]
    sample.scores["match"].value = "C"
    next(iter(sample.model_usage.values())).total_cost = 0.015
    write_eval_log(log, b, format="json")
    assert main(["compare-inspect", str(a), str(b), "--scorer", "match", "--output", str(out)]) == 0
    data = out.read_text()
    assert "private prompt" not in data and "Hello" not in data
    left, right = json.loads(data)["jobs"]
    assert left["rows"][0][2:] == ["fail", None]
    assert right["rows"][0][2:] == ["pass", "0.015000000000"]
    for field, value in [("epoch", 2), ("target", "changed"), ("id", "other")]:
        fresh = read_eval_log(b)
        setattr(fresh.samples[0], field, value)
        path = root/(field+".json")
        write_eval_log(fresh, path, format="json")
        try:
            compare_inspect(a, path, "match", root/"invalid.json")
        except ReceiptError:
            continue
        raise AssertionError(field)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        run(Path(tmp))
