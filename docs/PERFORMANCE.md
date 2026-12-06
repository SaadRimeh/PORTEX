# Performance

The k6 script exercises login setup, dashboard, container search and yard reads. Run with 50, 100, 250, 500 and 1,000 virtual users only on an isolated environment:

```bash
k6 run -e VUS=100 -e DURATION=5m -e BASE_URL=http://host:8080/api/v1 load-tests/portex.js
```

Capture machine CPU/RAM/disk, PostgreSQL connections/locks/cache, Redis memory, backend event-loop and heap, request RPS/error rate and average/P95/P99 latency. The initial script thresholds are error rate below 1%, P95 below 750 ms and P99 below 1,500 ms; they are targets, not measured claims. Store raw output and configuration with the report.

Likely tuning sequence: inspect query plans, remove N+1 reads, add evidence-based indexes, paginate heavy views, bound DB pools, cache only safe/stable aggregates, separate outbox dispatcher, and scale stateless APIs behind Nginx. Never cache clearance decisions used by gate-out.
