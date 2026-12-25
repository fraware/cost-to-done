# When do two agents solve the same issue?

Four historical [SWE-bench Verified reports](https://github.com/SWE-bench/experiments/tree/40f164d5b8f1d249bf95a6df8b74b577fd8e519d/evaluation/verified) cover the April 2, 2024 RAG and SWE-agent submissions for Claude 3 Opus and GPT-4. We took the four reports bearing that date to form a two-by-two comparison and retained all six pairs. This retrospective selection supports a descriptive case study. It is not a random sample of models or evaluation runs.

[Inspect the tasks](https://fraware.github.io/cost-to-done/compare.html) · [Reconstruction code](../scripts/overlap_study.py) · [Derived states](data/overlap.js)

## What the totals hide

On 492 comparable IDs the two SWE-agent submissions shared 58 resolutions. The Opus submission resolved 21 additional issues and the GPT-4 submission resolved 54 others. Their union has 133 IDs. The 21 extra cases describe the upper limit of gains from choosing perfectly from these two recorded outcomes on that support. This calculation assumes access to the correct decision for every task. It measures neither a deployable router nor the gain from running a second attempt of the same model.

| Left | Right | Both | Left only | Right only | Neither | Unknown |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| RAG Opus | RAG GPT-4 | 8 | 27 | 6 | 459 | 0 |
| RAG Opus | SWE-agent Opus | 21 | 14 | 58 | 403 | 4 |
| RAG Opus | SWE-agent GPT-4 | 25 | 10 | 87 | 370 | 8 |
| RAG GPT-4 | SWE-agent Opus | 7 | 6 | 72 | 411 | 4 |
| RAG GPT-4 | SWE-agent GPT-4 | 12 | 1 | 100 | 379 | 8 |
| SWE-agent Opus | SWE-agent GPT-4 | 58 | 21 | 54 | 359 | 8 |

## Reconstruction

For each report form sets from the generated and no-generation arrays. The union across reports contains 500 distinct task IDs. Mark an ID unknown when it is absent from both arrays or present in both. On the other IDs, membership in the resolved set determines the binary outcome. Unresolved includes missing generations and execution failures. The unit is a task ID, even when repeated in one array.

Both RAG reports cover all 500 IDs. The SWE-agent Opus report lacks four. The GPT-4 report lacks five, lists three in both arrays and includes four redundant no-generation entries. Pairwise exclusion precedes counting. Under arbitrary reassignment of the eight uncertain pairs, the SWE-agent union ranges from 133 to 141 resolutions. The unique Opus count ranges from 21 to 29. These are deterministic bounds, not confidence intervals.

The six comparisons reuse runs and tasks. Reported outcomes depend on execution settings, historical software and sampling. Matching identifiers alone does not establish identical task or verifier bytes. The source lacks trial-level spend. No price, statistical superiority, independent model execution or causal effect is inferred.

## Independent reproduction protocol

From the repository root with Python 3.11 or later, use a fresh directory.

```bash
python scripts/overlap_study.py /tmp/ctd-public-reports --download
python scripts/overlap_study.py /tmp/ctd-public-reports
```

The first invocation retrieves four exact source files at a pinned commit. Both invocations check SHA-256 digests and compare recomputed task states byte for byte with the published data. The six output rows use the column order above. For an independent implementation, derive the sets directly from the source reports before comparing outputs. Record the repository revision, source digests, environment, counts and discrepancies. [Submit a public reproduction report](https://github.com/fraware/cost-to-done/issues/46) using public data only. Project CI is a repeatability check. External reproduction is pending.
