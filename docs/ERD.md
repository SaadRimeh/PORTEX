# Entity relationship overview

```mermaid
erDiagram
  User ||--o{ UserRole : has
  Role ||--o{ UserRole : assigned
  Role ||--o{ RolePermission : grants
  Permission ||--o{ RolePermission : included
  User ||--o{ RefreshSession : owns
  User ||--o{ OrganizationMembership : belongs
  Organization ||--o{ OrganizationMembership : includes
  Organization ||--o{ Container : owns
  ShippingLine ||--o{ Vessel : operates
  ShippingLine ||--o{ Container : carries
  Vessel ||--o{ VesselVisit : makes
  VesselVisit ||--o{ BerthReservation : reserves
  Berth ||--o{ BerthReservation : hosts
  Container ||--o{ ContainerVisit : returns_as
  VesselVisit o|--o{ ContainerVisit : carries
  ContainerVisit ||--o{ ContainerStatusHistory : changes
  ContainerVisit ||--o{ ContainerMovement : moves
  ContainerVisit ||--o{ ContainerHold : blocks
  ContainerVisit ||--o| YardOccupancy : occupies
  YardBlock ||--o{ YardSlot : contains
  YardSlot ||--o| YardOccupancy : holds
  ContainerVisit ||--o| CustomsDeclaration : declares
  ContainerVisit ||--o{ GateTransaction : crosses
  Truck ||--o{ GateTransaction : transports
  Driver ||--o{ GateTransaction : drives
  Equipment ||--o{ EquipmentAssignment : assigned
  Equipment ||--o{ MaintenanceWorkOrder : serviced
  ContainerVisit o|--o{ OperationalWorkOrder : requires
  Organization ||--o{ Invoice : billed
  Invoice ||--o{ InvoiceItem : contains
  Invoice ||--o{ Payment : receives
  User ||--o{ Notification : receives
  User o|--o{ AuditLog : acts
```

The complete field-level model is authoritative in `backend/prisma/schema.prisma`.
