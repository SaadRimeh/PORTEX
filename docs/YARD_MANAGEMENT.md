# Yard management

Blocks A–F are seeded for import, export, reefer, hazardous, empty and transshipment traffic. Each slot has block/bay/row/tier, length and weight support, power and hazardous flags, availability, restriction and reservation state.

```mermaid
sequenceDiagram
  actor O as Yard operator
  participant A as API
  participant D as PostgreSQL
  O->>A: request ranked recommendations
  A->>D: eligible empty slots
  A-->>O: score + explanations
  O->>A: confirm selected slot + reason
  A->>D: lock visit then source/destination stacks in deterministic order
  A->>D: revalidate size/weight/power/hazard/restriction/support/top access
  A->>D: replace occupancy + movement + audit + outbox
  D-->>A: commit
  A-->>O: confirmed movement
```

Recommendation ranking is deterministic: it filters hard restrictions and unsupported upper tiers, then ranks designated block, reefer/hazard capability, distance and lower tier. The score explains its positive factors and never places a container automatically. Placement requires every lower tier to be occupied, and relocation/retrieval rejects a container with an occupied tier above it.

The UI provides zoom/pan, occupancy color, container search highlight, block selection and a non-canvas detail panel. Current logical slots can represent 20/40/45-foot footprints. A production terminal should model physical 20-foot ground cells and reserve every cell of 40/45-foot equipment; this demonstration does not yet provide that multi-cell geometry.
