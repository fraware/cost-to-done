# Cost to Done documentation

Choose a workflow according to the evidence you already have. Local reports need Python 3.11+ and no provider credentials. Execution guides have additional prerequisites and narrower trust boundaries.

## Start here

| Goal | Guide |
| --- | --- |
| Compare local runs in the browser or import Inspect AI | [Comparison guide](comparison.md) |
| Reconstruct the SWE-bench overlap study | [Study](overlap-study.md) |
| Install and generate a report | [Getting started](getting-started.md) |
| Compare existing Harbor jobs | [Matched Harbor comparison](compare-harbor.md) |
| Inspect one Harbor job | [Direct Harbor report](direct-harbor-report.md) |
| Prepare a committed Python repair task | [Repository task guide](repository-task.md) |
| Understand the metric and limitations | [Methodology](methodology.md) |

## Experimental evidence

These cohorts are distinct. All monetary observations are local rate-card estimates.

| Cohort | Source |
| --- | --- |
| First paid OpenAI pilot | [Two dated GPT-5.4 configurations](first-real-observations.md) |
| Native Responses pilot | [Two frontier configurations](frontier-observations.md) |
| Matched development panel | [18 paid trials](development-panel-observations.md) |
| Independent process replay | [Two separate paid trials](real-candidate-replay-observations.md) |
| External repository mock controls | [Preparation and matched rehearsal](repository-task.md) |
| Public upstream task controls | [Four CPython repairs and prospective evidence review](external-corpus-controls.md) |
| External public benchmark | [Terminal-Bench 4.1 aggregate analysis](terminal-bench-4-1.md) |
| External recovery accounting | [DeepSWE outcome and reported-cost reconstruction](deepswe-recovery-audit.md) |

## Execution and reproducibility

Read these guides before using paid or containerized execution.

- [Credential-isolated live runner](live-gateway.md)
- [OpenAI credential preflight](openai-access.md)
- [Model compatibility](model-compatibility.md)
- [Comparative protocol](comparative-protocol.md)
- [Prospective flagship design](flagship-design.md)
- [Candidate capture and replay](candidate-replay.md)
- [First task and control design](first-experiment.md)
- [Real-provider smoke protocol](real-model-smoke.md)
- [Model smoke test](model-smoke.md)
- [Provider diagnostics](real-provider-diagnostics.md)

## Technical reference

| Component | Documentation |
| --- | --- |
| Harbor import | [Result and receipt contract](harbor.md) |
| Accounting | [Budget ledger](budget-ledger.md), [receipt reconciliation](ledger-reconciliation.md) |
| Gateway | [Request admission](gateway.md), [native Responses](native-responses.md) |
| Isolation | [Network topology](network-isolation.md), [isolated Harbor](harbor-isolated.md) |
| Integration | [Harbor mock](harbor-mock.md), [live rehearsal](live-rehearsal.md), [Pi protocol](pi-protocol.md) |

## Project

[Vision](vision.md) · [Contributing](../CONTRIBUTING.md) · [Security](../SECURITY.md) · [Repository](https://github.com/fraware/cost-to-done)

The public HTML pages are [home](index.html), [calculator](calculator.html), and [sample report](report.html). The calculator and sample report contain hypothetical data.
