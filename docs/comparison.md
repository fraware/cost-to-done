# Local comparisons

[Open the comparison](https://fraware.github.io/cost-to-done/compare.html). Choose one of six historical comparisons or the synthetic spending example. Select a group and search by task ID. The grid retains the same order during filtering. A square represents a task. The table below lists its details.

## Harbor

Choose **Import local runs** and select two different Harbor job directories with the folder picker. Use a browser with directory selection support. The page reads the job summary and trial result JSON files. Other selected files are ignored. Direct and legacy trials layouts are supported separately. Each folder needs a summary with an exact n_total_trials count and one schema 1 trial per task. The limit per job is 2,000 trials and 32 MiB of result files. Match task names and SHA-256 checksums. The page uses the default reward key. A reward of one counts as a pass. An exception or absent reward counts as an error. When either side errors, the pair goes in the error group. Individual run totals retain each side’s own outcome.

The browser sums reported USD, including unsuccessful trials. A missing step charge makes the trial unpriced. Missing trial costs withhold the run total and ratio. Supplied zero is a price. Input amounts support twelve integer and twelve fractional digits. Prefer decimal strings. Browser JSON numbers follow native JavaScript parsing. Use the CLI for detailed provenance checks. These descriptive comparisons do not verify invoices or declared task identities.

## Inspect AI

Install the optional reader in a Python 3.12 virtual environment. From a checkout run the following.

```bash
python -m pip install '.[inspect]'
cost-to-done compare-inspect first.eval second.json --scorer match --output comparison.json
```

Use trusted local logs. The adapter uses Inspect AI 0.3.298 and accepts successful, complete, single-epoch logs. Choose the score key actually saved by the evaluation. Binary C/I and numeric 1/0 are supported. Each sample has one ID and an outcome. Errors count separately. The fingerprint covers the task name and version, score key, sample ID, input, target, choices, files and setup. It does not authenticate grader implementations, harnesses, sandbox contents or dataset provenance. Per-sample estimates sum recorded model usage total_cost values. Missing usage or any missing model price withholds that estimate. These estimates depend on Inspect’s recorded coverage and prices. Infrastructure and labor are excluded.

## Export and privacy

Open the comparison JSON in the same import panel. **Export comparison** saves all paired rows, including filtered-out tasks. Reopening the file recomputes the display. Schema 1 stores a source label and two ordered jobs. Each job has a name and a list of rows in the order task ID, task fingerprint, outcome, decimal USD or null. Public and synthetic examples have null fingerprints. The exchange format excludes raw prompts, responses, file paths and credentials by design. IDs and fingerprints still disclose information. Review before sharing. Browser analysis runs in memory with network connections disabled by page policy. Clear the inputs to discard the current view.

To reproduce the published media, prepare the fonts and serve docs at 127.0.0.1 port 8765. With Playwright, Chromium and FFmpeg installed, run `node scripts/capture_comparison.cjs`. The silent recording uses seven three-second views of the public interface.
