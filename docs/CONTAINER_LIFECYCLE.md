# Container lifecycles

```mermaid
stateDiagram-v2
  [*] --> EXPECTED
  EXPECTED --> ARRIVED
  ARRIVED --> DISCHARGED
  DISCHARGED --> IN_YARD
  IN_YARD --> RELEASED
  RELEASED --> GATE_OUT
```

```mermaid
stateDiagram-v2
  [*] --> BOOKED
  BOOKED --> GATE_IN
  GATE_IN --> IN_YARD
  IN_YARD --> READY_TO_LOAD
  READY_TO_LOAD --> LOADED
  LOADED --> DEPARTED
```

```mermaid
stateDiagram-v2
  [*] --> EXPECTED
  EXPECTED --> ARRIVED
  ARRIVED --> DISCHARGED
  DISCHARGED --> IN_YARD
  IN_YARD --> READY_TO_LOAD
  READY_TO_LOAD --> LOADED
  LOADED --> DEPARTED
```

Every transition writes previous/new status, operation, actor, time, optional reason and correlation/request ID. Generic status patching is intentionally absent.

Gate-out sequence:

```mermaid
flowchart TD
  A[Identify appointment, truck, driver, container] --> B{Lifecycle allows GATE_OUT?}
  B -- no --> X[Reject]
  B -- yes --> C{Customs approved?}
  C -- no --> X
  C -- yes --> D{Financially cleared?}
  D -- no --> X
  D -- yes --> E{No active holds?}
  E -- no --> X
  E -- yes --> F[Lock visit and retrieve occupancy]
  F --> G[Create idempotent transaction and history]
  G --> H[Commit, audit, outbox, pass verification ID]
```
