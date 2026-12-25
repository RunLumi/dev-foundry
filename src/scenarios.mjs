export const scenarios = [
  {
    "tool": "distributed-system-simulator",
    "id": "outage-recovery",
    "title": "Can a system recover from a downstream outage?",
    "description": "Send 100 requests per second to a service with 200 attempts per second. Stop service for 10 seconds and observe backlog recovery.",
    "values": {
      "rps": 100,
      "hit": 0,
      "failure": 0,
      "retries": 0,
      "capacity": 200,
      "steps": 60,
      "queueLimit": 10000,
      "burstStart": 0,
      "burstDuration": 0,
      "burstMultiplier": 1,
      "outageStart": 10,
      "outageDuration": 10,
      "outageCapacityPercent": 0
    },
    "expected": {
      "incomingRequests": 6000,
      "completedRequests": 6000,
      "peakBacklog": 1000,
      "finalBacklog": 0
    }
  },
  {
    "tool": "distributed-system-simulator",
    "id": "overloaded-queue",
    "title": "When arrivals exceed capacity",
    "description": "A 120 requests-per-second workload meets a service that handles 100. A finite queue eventually sheds requests.",
    "values": {
      "rps": 120,
      "hit": 0,
      "failure": 0,
      "retries": 0,
      "capacity": 100,
      "steps": 60,
      "queueLimit": 500,
      "burstStart": 0,
      "burstDuration": 0,
      "burstMultiplier": 1,
      "outageStart": 0,
      "outageDuration": 0,
      "outageCapacityPercent": 0
    },
    "expected": {
      "incomingRequests": 7200,
      "completedRequests": 6000,
      "finalBacklog": 400,
      "droppedRequests": 800
    }
  },
  {
    "tool": "distributed-system-simulator",
    "id": "retry-pressure",
    "title": "How retries consume spare capacity",
    "description": "Under fixed independent failures, compare retries against a limited downstream service. Expected-value cohorts are not production latency predictions.",
    "values": {
      "rps": 100,
      "hit": 0,
      "failure": 30,
      "retries": 3,
      "capacity": 120,
      "steps": 60,
      "queueLimit": 1000,
      "burstStart": 0,
      "burstDuration": 0,
      "burstMultiplier": 1,
      "outageStart": 0,
      "outageDuration": 0,
      "outageCapacityPercent": 0
    },
    "expected": {
      "incomingRequests": 6000,
      "conservationError": 0
    }
  },
  {
    "tool": "llm-cost-calculator",
    "id": "monthly-budget",
    "title": "Estimate the cost of 100,000 AI requests",
    "description": "Illustrative pricing: 4,000 uncached input tokens and 800 output tokens per request, plus 1,000 separately priced cached tokens. These are not live vendor prices.",
    "values": {
      "input": 4000,
      "cached": 1000,
      "output": 800,
      "inputPrice": 2,
      "cachedPrice": 0.5,
      "outputPrice": 8,
      "requests": 100000,
      "otherCost": 0,
      "fixedMonthly": 30,
      "budget": 2000
    },
    "expected": {
      "usdPerMonth": 1520,
      "budgetRemainingUSD": 480
    }
  },
  {
    "tool": "local-llm-hardware",
    "id": "eight-billion-four-bit",
    "title": "Can an 8B four-bit model fit in 16 GiB?",
    "description": "Estimate memory using 32 layers, 8 KV heads, 128 head dimension, 16-bit KV cache, and explicit runtime and OS reserves. This is a synthetic architecture example, not a device benchmark.",
    "values": {
      "model": "",
      "params": 8,
      "bits": 4,
      "layers": 32,
      "kvHeads": 8,
      "headDim": 128,
      "context": 8192,
      "batch": 1,
      "kvBits": 16,
      "overhead": 20,
      "available": 16,
      "reserveGiB": 2
    },
    "expected": {
      "kvCacheGiB": 1,
      "fitsEstimate": true
    }
  },
  {
    "tool": "local-llm-hardware",
    "id": "long-context-pressure",
    "title": "Why long context increases memory demand",
    "description": "Increase the same illustrative 8B architecture to 131,072 context tokens and observe the KV cache cost.",
    "values": {
      "model": "",
      "params": 8,
      "bits": 4,
      "layers": 32,
      "kvHeads": 8,
      "headDim": 128,
      "context": 131072,
      "batch": 1,
      "kvBits": 16,
      "overhead": 20,
      "available": 16,
      "reserveGiB": 2
    },
    "expected": {
      "kvCacheGiB": 16,
      "fitsEstimate": false
    }
  },
  {
    "tool": "api-compatibility",
    "id": "required-query-param",
    "title": "Detect a newly required query parameter",
    "description": "Existing clients may omit the optional page parameter. Making it required breaks that contract.",
    "values": {
      "before": "{\n  \"openapi\": \"3.0.3\",\n  \"paths\": {\n    \"/users\": {\n      \"get\": {\n        \"parameters\": [\n          {\n            \"in\": \"query\",\n            \"name\": \"page\",\n            \"required\": false,\n            \"schema\": {\n              \"type\": \"integer\"\n            }\n          }\n        ],\n        \"responses\": {\n          \"200\": {\n            \"description\": \"OK\"\n          }\n        }\n      }\n    }\n  }\n}",
      "after": "{\n  \"openapi\": \"3.0.3\",\n  \"paths\": {\n    \"/users\": {\n      \"get\": {\n        \"parameters\": [\n          {\n            \"in\": \"query\",\n            \"name\": \"page\",\n            \"required\": true,\n            \"schema\": {\n              \"type\": \"integer\"\n            }\n          }\n        ],\n        \"responses\": {\n          \"200\": {\n            \"description\": \"OK\"\n          }\n        }\n      }\n    }\n  }\n}"
    },
    "expected": {
      "breaking": 1
    }
  },
  {
    "tool": "api-compatibility",
    "id": "removed-operation",
    "title": "Detect a removed API operation",
    "description": "The old specification exposes GET /health; the new specification removes it.",
    "values": {
      "before": "{\n  \"openapi\": \"3.0.3\",\n  \"paths\": {\n    \"/health\": {\n      \"get\": {\n        \"responses\": {\n          \"200\": {\n            \"description\": \"OK\"\n          }\n        }\n      }\n    }\n  }\n}",
      "after": "{\n  \"openapi\": \"3.0.3\",\n  \"paths\": {}\n}"
    },
    "expected": {
      "breaking": 1
    }
  },
  {
    "tool": "sql-playground",
    "id": "join-example",
    "title": "Reproduce a SQLite inner join",
    "description": "Join a two-row users table to a two-row orders table. Both orders belong to Ada.",
    "values": {
      "setup": "CREATE TABLE users(id INTEGER PRIMARY KEY,name TEXT); INSERT INTO users VALUES(1,'Ada'),(2,'Linus'); CREATE TABLE orders(id INTEGER,user_id INTEGER,total INTEGER); INSERT INTO orders VALUES(1,1,25),(2,1,50);",
      "query": "SELECT users.name, SUM(orders.total) AS total FROM users JOIN orders ON users.id=orders.user_id GROUP BY users.name;"
    },
    "expected": {}
  },
  {
    "tool": "cidr-calculator",
    "id": "vpc-free-space",
    "title": "Find an overlap and room for two subnets in a VPC",
    "description": "Five ranges are in use in 10.0.0.0/20. One lies inside another. An API with 400 hosts and a /26 for jobs still have to fit, by the rules of AWS.",
    "values": {
      "cidr": "10.0.0.0/20",
      "provider": "aws",
      "used": "10.0.0.0/24 web-a\n10.0.1.0/24 web-b\n10.0.4.0/22 kubernetes\n10.0.6.0/24 database\n10.0.8.0/26 cache",
      "needed": "api 400 hosts\njobs /26"
    },
    "expected": {
      "overlapCount": 1,
      "freeAddresses": 1920
    }
  }
];
export const findScenario=(tool,id)=>scenarios.find(s=>s.tool===tool&&s.id===id);
