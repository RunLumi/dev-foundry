---
name: lumi-ai-sizing
description: Estimate model tokens, context fit, inference cost and local hardware needs with Lumi Dev.
---

# AI workload sizing

Use `token-estimator`, `context-window`, `llm-cost-calculator`, `agent-cost-simulator`, or `local-llm-hardware` as needed. Inspect available assumptions and provide explicit workload rates, cache behavior, context, precision, model price and hardware inputs.

For a known open model, call `local-llm-hardware` with `model` (an id from its schema), `context` and `available` memory in GiB. It returns the published files, the memory each needs and the longest context. On a Mac, pass about 74% of the memory (two thirds with 8 GB) and leave out `reserveGiB`; 1 GiB is kept free anyway. For other models, give the architecture numbers.

Label outputs as estimates. Token ratios are illustrative unless exact provider tokenization is supplied. Prices and model details can change, so ask for current inputs when they affect a decision. Show the assumptions that dominate the result and a sensitivity case. Do not present estimates as a benchmark.
