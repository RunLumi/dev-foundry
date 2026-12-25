import {models} from './llm-models.mjs';
export const flagshipMetadata = {
  "llm-cost-calculator": {
    "description": "Estimate LLM cost, cache savings, budget limits and workload growth using explicit token prices.",
    "notes": "Input and cached token quantities are separate. Cost = tokens × unit price / 1,000,000 + other per-request cost, plus fixed monthly cost. Prices are user inputs, not live provider prices. Yearly cost assumes unchanged monthly consumption.",
    "extra": [
      {
        "key": "otherCost",
        "label": "Other USD / request",
        "value": 0,
        "kind": "number"
      },
      {
        "key": "fixedMonthly",
        "label": "Fixed USD / month",
        "value": 0,
        "kind": "number"
      },
      {
        "key": "budget",
        "label": "Monthly budget USD (0 = disabled)",
        "value": 0,
        "kind": "number"
      }
    ]
  },
  "local-llm-hardware": {
    "title": "Can I Run This LLM? VRAM Calculator",
    "description": "Choose your computer and see which open models fit its memory, which file to download and how long a context it leaves room for. Runs in your browser.",
    "notes": "The model list uses published file sizes and sizes the context as llama.cpp allocates it, for one conversation. It estimates memory, not speed or quality. The formula for other models: weights use parameter count × bits; KV memory uses 2 × layers × KV heads × head dimension × bytes × context × batch. Includes explicit overhead and reserved memory. Uniform decoder architecture assumption; not a measured hardware benchmark.",
    "optional": ["params", "bits", "layers", "kvHeads", "headDim", "batch", "kvBits", "overhead"],
    "extra": [
      {
        "key": "model",
        "label": "Listed model id; replaces the architecture numbers. Empty: use the numbers",
        "value": "",
        "kind": "text",
        "agentOnly": true,
        "optional": true,
        "options": ["", ...models.map(m => m.id)]
      },
      {
        "key": "reserveGiB",
        "label": "Reserved system memory (GiB)",
        "value": 2,
        "kind": "number",
        "optional": true,
        "agentDefault": false
      }
    ]
  },
  "distributed-system-simulator": {
    "description": "Simulate traffic bursts, downstream outages, finite queues, retries and recovery in a bounded time model.",
    "notes": "One-second deterministic expected-value model. Retry failures re-enter next tick, admitted ahead of new cache misses. FIFO queue, finite admission limit, independently failed service attempts. Inspect conservation error; production timing, correlated failures and feedback are not represented.",
    "extra": [
      {
        "key": "queueLimit",
        "label": "Maximum admitted queue",
        "value": 10000,
        "kind": "number"
      },
      {
        "key": "burstStart",
        "label": "Burst start (zero-based second)",
        "value": 5,
        "kind": "number"
      },
      {
        "key": "burstDuration",
        "label": "Burst duration (seconds)",
        "value": 5,
        "kind": "number"
      },
      {
        "key": "burstMultiplier",
        "label": "Burst traffic multiplier",
        "value": 3,
        "kind": "number"
      },
      {
        "key": "outageStart",
        "label": "Outage start (zero-based second)",
        "value": 12,
        "kind": "number"
      },
      {
        "key": "outageDuration",
        "label": "Outage duration (seconds)",
        "value": 4,
        "kind": "number"
      },
      {
        "key": "outageCapacityPercent",
        "label": "Capacity during outage (%)",
        "value": 0,
        "kind": "number"
      }
    ]
  }
};
