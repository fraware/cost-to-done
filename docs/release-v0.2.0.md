# Cost to Done v0.2.0

[Compare existing runs in your browser](https://fraware.github.io/cost-to-done/compare.html) or open the [demonstration](https://fraware.github.io/cost-to-done/launch-media/compare.mp4).

- Compare local Harbor jobs by shared resolutions, failures, errors and reported expenditure per pass.
- Export replayable comparisons from the browser or two completed Inspect AI logs using the optional inspect extra.
- Explore all six pairs from four historical SWE-bench Verified reports. Eight uncertain IDs are set aside in the SWE-agent pairing.
- Set minimum completion targets and share hypothetical retry scenarios.
- Preserve missing charges in multistep jobs. The receipt importer now rejects partial totals.
- Reuse per-task statistics in the cluster bootstrap and display tied ranks consistently.

This alpha release covers descriptive analysis. Recorded outcomes and model cost estimates remain subject to source quality. See the [comparison guide](https://github.com/fraware/cost-to-done/blob/v0.2.0/docs/comparison.md) and [study protocol](https://github.com/fraware/cost-to-done/blob/v0.2.0/docs/overlap-study.md).

Download the wheel and SHA256SUMS. Check the digest before installing.

```bash
sha256sum --check --ignore-missing SHA256SUMS
python -m pip install ./cost_to_done-0.2.0-py3-none-any.whl
cost-to-done demo --output demo.html
```
