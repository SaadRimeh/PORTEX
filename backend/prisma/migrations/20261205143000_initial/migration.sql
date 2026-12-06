-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "ContainerCategory" AS ENUM ('IMPORT', 'EXPORT', 'TRANSSHIPMENT', 'EMPTY');

-- CreateEnum
CREATE TYPE "ContainerOperationalStatus" AS ENUM ('EXPECTED', 'BOOKED', 'ARRIVED', 'GATE_IN', 'DISCHARGED', 'IN_YARD', 'READY_TO_LOAD', 'LOADED', 'RELEASED', 'GATE_OUT', 'DEPARTED');

-- CreateEnum
CREATE TYPE "CustomsStatus" AS ENUM ('NOT_SUBMITTED', 'PENDING', 'INSPECTION_REQUIRED', 'UNDER_INSPECTION', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('UNCLEARED', 'PARTIALLY_PAID', 'CLEARED');

-- CreateEnum
CREATE TYPE "HoldType" AS ENUM ('CUSTOMS', 'FINANCIAL', 'OPERATIONAL', 'SECURITY', 'DAMAGE', 'DOCUMENTATION');

-- CreateEnum
CREATE TYPE "HoldStatus" AS ENUM ('ACTIVE', 'RELEASED');

-- CreateEnum
CREATE TYPE "VisitStatus" AS ENUM ('PLANNED', 'ARRIVED', 'OPERATING', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "EquipmentState" AS ENUM ('AVAILABLE', 'ASSIGNED', 'OPERATING', 'IDLE', 'MAINTENANCE', 'OUT_OF_SERVICE');

-- CreateEnum
CREATE TYPE "WorkOrderStatus" AS ENUM ('PENDING', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'VOID');

-- CreateEnum
CREATE TYPE "GateDirection" AS ENUM ('IN', 'OUT');

-- CreateEnum
CREATE TYPE "AppointmentStatus" AS ENUM ('PENDING', 'APPROVED', 'ARRIVED', 'COMPLETED', 'CANCELLED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "NotificationSeverity" AS ENUM ('INFO', 'SUCCESS', 'WARNING', 'CRITICAL');

-- CreateTable
CREATE TABLE "Organization" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "failedLoginCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "passwordChangedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Role" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "system" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Permission" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Permission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserRole" (
    "userId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserRole_pkey" PRIMARY KEY ("userId","roleId")
);

-- CreateTable
CREATE TABLE "RolePermission" (
    "roleId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,

    CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("roleId","permissionId")
);

-- CreateTable
CREATE TABLE "OrganizationMembership" (
    "userId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "title" TEXT,

    CONSTRAINT "OrganizationMembership_pkey" PRIMARY KEY ("userId","organizationId")
);

-- CreateTable
CREATE TABLE "RefreshSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "replacedById" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RefreshSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoginAttempt" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "success" BOOLEAN NOT NULL,
    "reason" TEXT,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoginAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShippingLine" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShippingLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vessel" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "imoNumber" TEXT NOT NULL,
    "mmsi" TEXT,
    "callSign" TEXT,
    "flag" TEXT,
    "type" TEXT,
    "loaMeters" DECIMAL(8,2) NOT NULL,
    "beamMeters" DECIMAL(8,2),
    "draftMeters" DECIMAL(6,2) NOT NULL,
    "teuCapacity" INTEGER,
    "shippingLineId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Vessel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Berth" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "lengthMeters" DECIMAL(8,2) NOT NULL,
    "maxDraftMeters" DECIMAL(6,2) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Berth_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VesselVisit" (
    "id" TEXT NOT NULL,
    "vesselId" TEXT NOT NULL,
    "voyageNumber" TEXT NOT NULL,
    "eta" TIMESTAMP(3) NOT NULL,
    "etd" TIMESTAMP(3) NOT NULL,
    "actualArrival" TIMESTAMP(3),
    "actualDeparture" TIMESTAMP(3),
    "status" "VisitStatus" NOT NULL DEFAULT 'PLANNED',
    "expectedImport" INTEGER NOT NULL DEFAULT 0,
    "expectedExport" INTEGER NOT NULL DEFAULT 0,
    "expectedTransshipment" INTEGER NOT NULL DEFAULT 0,
    "completedMoves" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VesselVisit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BerthReservation" (
    "id" TEXT NOT NULL,
    "berthId" TEXT NOT NULL,
    "vesselVisitId" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "bufferMinutes" INTEGER NOT NULL DEFAULT 30,
    "status" TEXT NOT NULL DEFAULT 'CONFIRMED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BerthReservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Container" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "isoSizeType" TEXT NOT NULL,
    "sizeFeet" INTEGER NOT NULL,
    "heightCode" TEXT NOT NULL,
    "equipmentType" TEXT NOT NULL,
    "tareKg" DECIMAL(12,3),
    "shippingLineId" TEXT,
    "ownerOrganizationId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Container_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContainerVisit" (
    "id" TEXT NOT NULL,
    "containerId" TEXT NOT NULL,
    "vesselVisitId" TEXT,
    "category" "ContainerCategory" NOT NULL,
    "operationalStatus" "ContainerOperationalStatus" NOT NULL,
    "customsStatus" "CustomsStatus" NOT NULL DEFAULT 'NOT_SUBMITTED',
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'UNCLEARED',
    "damageStatus" TEXT NOT NULL DEFAULT 'NONE',
    "billOfLading" TEXT,
    "bookingNumber" TEXT,
    "sealNumber" TEXT,
    "grossWeightKg" DECIMAL(12,3),
    "vgmWeightKg" DECIMAL(12,3),
    "cargoDescription" TEXT,
    "origin" TEXT,
    "destination" TEXT,
    "arrivalAt" TIMESTAMP(3),
    "storageStartedAt" TIMESTAMP(3),
    "releasedAt" TIMESTAMP(3),
    "departedAt" TIMESTAMP(3),
    "reeferRequired" BOOLEAN NOT NULL DEFAULT false,
    "requiredTemperature" DECIMAL(5,2),
    "hazardousClass" TEXT,
    "outOfGauge" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContainerVisit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContainerStatusHistory" (
    "id" TEXT NOT NULL,
    "containerVisitId" TEXT NOT NULL,
    "previousStatus" "ContainerOperationalStatus",
    "newStatus" "ContainerOperationalStatus" NOT NULL,
    "operation" TEXT NOT NULL,
    "reason" TEXT,
    "changedById" TEXT NOT NULL,
    "correlationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContainerStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "YardBlock" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "maxTier" INTEGER NOT NULL,
    "maxWeightKg" DECIMAL(14,3) NOT NULL,
    "reeferPower" BOOLEAN NOT NULL DEFAULT false,
    "hazardous" BOOLEAN NOT NULL DEFAULT false,
    "restricted" BOOLEAN NOT NULL DEFAULT false,
    "distanceToGate" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "YardBlock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "YardSlot" (
    "id" TEXT NOT NULL,
    "blockId" TEXT NOT NULL,
    "bay" INTEGER NOT NULL,
    "row" INTEGER NOT NULL,
    "tier" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "lengthFeet" INTEGER NOT NULL,
    "maxWeightKg" DECIMAL(12,3) NOT NULL,
    "reeferPlug" BOOLEAN NOT NULL DEFAULT false,
    "hazardousAllowed" BOOLEAN NOT NULL DEFAULT false,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "reserved" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "YardSlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "YardOccupancy" (
    "id" TEXT NOT NULL,
    "yardSlotId" TEXT NOT NULL,
    "containerVisitId" TEXT NOT NULL,
    "occupiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "YardOccupancy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContainerMovement" (
    "id" TEXT NOT NULL,
    "containerVisitId" TEXT NOT NULL,
    "fromSlotId" TEXT,
    "toSlotId" TEXT,
    "type" TEXT NOT NULL,
    "reason" TEXT,
    "confirmedById" TEXT NOT NULL,
    "correlationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContainerMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContainerHold" (
    "id" TEXT NOT NULL,
    "containerVisitId" TEXT NOT NULL,
    "type" "HoldType" NOT NULL,
    "status" "HoldStatus" NOT NULL DEFAULT 'ACTIVE',
    "reason" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "releasedById" TEXT,
    "releasedAt" TIMESTAMP(3),
    "releaseReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContainerHold_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomsDeclaration" (
    "id" TEXT NOT NULL,
    "containerVisitId" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "status" "CustomsStatus" NOT NULL DEFAULT 'PENDING',
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decisionAt" TIMESTAMP(3),
    "officerId" TEXT,
    "inspectionAt" TIMESTAMP(3),
    "notes" TEXT,
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomsDeclaration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Truck" (
    "id" TEXT NOT NULL,
    "plateNumber" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "trailerNumber" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Truck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Driver" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "identityRef" TEXT NOT NULL,
    "licenseNumber" TEXT NOT NULL,
    "contactMasked" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Driver_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TruckAppointment" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "truckId" TEXT NOT NULL,
    "driverId" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "direction" "GateDirection" NOT NULL,
    "status" "AppointmentStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TruckAppointment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GateTransaction" (
    "id" TEXT NOT NULL,
    "verificationId" TEXT NOT NULL,
    "direction" "GateDirection" NOT NULL,
    "containerVisitId" TEXT NOT NULL,
    "truckId" TEXT NOT NULL,
    "driverId" TEXT NOT NULL,
    "appointmentId" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "sealNumber" TEXT,
    "conditionNotes" TEXT,
    "completedById" TEXT NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GateTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Equipment" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "manufacturer" TEXT,
    "model" TEXT,
    "serialNumber" TEXT,
    "ratedCapacityKg" DECIMAL(12,3),
    "location" TEXT,
    "operatingHours" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "state" "EquipmentState" NOT NULL DEFAULT 'AVAILABLE',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Equipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EquipmentAssignment" (
    "id" TEXT NOT NULL,
    "equipmentId" TEXT NOT NULL,
    "workOrderId" TEXT,
    "assignedToId" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "EquipmentAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaintenanceWorkOrder" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "equipmentId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "priority" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "WorkOrderStatus" NOT NULL DEFAULT 'PENDING',
    "plannedAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "downtimeMinutes" INTEGER,
    "cost" DECIMAL(14,2),
    "assignedToId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MaintenanceWorkOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OperationalWorkOrder" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "priority" TEXT NOT NULL,
    "containerVisitId" TEXT,
    "source" TEXT,
    "destination" TEXT,
    "assignedUserId" TEXT,
    "assignedEquipmentId" TEXT,
    "status" "WorkOrderStatus" NOT NULL DEFAULT 'PENDING',
    "plannedStart" TIMESTAMP(3),
    "actualStart" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "notes" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OperationalWorkOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkOrderHistory" (
    "id" TEXT NOT NULL,
    "workOrderId" TEXT NOT NULL,
    "previousStatus" "WorkOrderStatus",
    "newStatus" "WorkOrderStatus" NOT NULL,
    "changedById" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkOrderHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tariff" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "chargeType" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "amount" DECIMAL(14,4) NOT NULL,
    "freeDays" INTEGER NOT NULL DEFAULT 0,
    "taxRate" DECIMAL(7,4) NOT NULL DEFAULT 0,
    "activeFrom" TIMESTAMP(3) NOT NULL,
    "activeTo" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tariff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "status" "InvoiceStatus" NOT NULL DEFAULT 'DRAFT',
    "subtotal" DECIMAL(16,2) NOT NULL,
    "taxTotal" DECIMAL(16,2) NOT NULL,
    "total" DECIMAL(16,2) NOT NULL,
    "paidAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "issuedAt" TIMESTAMP(3),
    "dueAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvoiceItem" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "containerVisitId" TEXT,
    "description" TEXT NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "unitPrice" DECIMAL(14,4) NOT NULL,
    "taxRate" DECIMAL(7,4) NOT NULL,
    "lineTotal" DECIMAL(16,2) NOT NULL,
    "tariffSnapshot" JSONB NOT NULL,

    CONSTRAINT "InvoiceItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "amount" DECIMAL(16,2) NOT NULL,
    "currency" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "receivedById" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "voidedAt" TIMESTAMP(3),

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReeferReading" (
    "id" TEXT NOT NULL,
    "containerVisitId" TEXT NOT NULL,
    "temperature" DECIMAL(5,2) NOT NULL,
    "minTemperature" DECIMAL(5,2) NOT NULL,
    "maxTemperature" DECIMAL(5,2) NOT NULL,
    "powerOn" BOOLEAN NOT NULL,
    "simulated" BOOLEAN NOT NULL DEFAULT true,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReeferReading_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "severity" "NotificationSeverity" NOT NULL DEFAULT 'INFO',
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "entityType" TEXT,
    "entityId" TEXT,
    "dedupeKey" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "usernameSnapshot" TEXT,
    "rolesSnapshot" JSONB,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "previousValue" JSONB,
    "newValue" JSONB,
    "result" TEXT NOT NULL,
    "reason" TEXT,
    "ipAddress" TEXT,
    "requestId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IdempotencyRecord" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "responseCode" INTEGER NOT NULL,
    "responseBody" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IdempotencyRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OutboxEvent" (
    "id" TEXT NOT NULL,
    "aggregateType" TEXT NOT NULL,
    "aggregateId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "organizationId" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,

    CONSTRAINT "OutboxEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SystemSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "description" TEXT,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "Organization_code_key" ON "Organization"("code");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE INDEX "User_active_deletedAt_idx" ON "User"("active", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Role_code_key" ON "Role"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Permission_code_key" ON "Permission"("code");

-- CreateIndex
CREATE INDEX "OrganizationMembership_organizationId_idx" ON "OrganizationMembership"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "RefreshSession_tokenHash_key" ON "RefreshSession"("tokenHash");

-- CreateIndex
CREATE INDEX "RefreshSession_userId_familyId_idx" ON "RefreshSession"("userId", "familyId");

-- CreateIndex
CREATE INDEX "RefreshSession_expiresAt_idx" ON "RefreshSession"("expiresAt");

-- CreateIndex
CREATE INDEX "LoginAttempt_username_createdAt_idx" ON "LoginAttempt"("username", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ShippingLine_code_key" ON "ShippingLine"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Vessel_imoNumber_key" ON "Vessel"("imoNumber");

-- CreateIndex
CREATE INDEX "Vessel_name_idx" ON "Vessel"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Berth_code_key" ON "Berth"("code");

-- CreateIndex
CREATE INDEX "VesselVisit_eta_etd_idx" ON "VesselVisit"("eta", "etd");

-- CreateIndex
CREATE INDEX "VesselVisit_status_idx" ON "VesselVisit"("status");

-- CreateIndex
CREATE UNIQUE INDEX "VesselVisit_vesselId_voyageNumber_key" ON "VesselVisit"("vesselId", "voyageNumber");

-- CreateIndex
CREATE INDEX "BerthReservation_berthId_startsAt_endsAt_idx" ON "BerthReservation"("berthId", "startsAt", "endsAt");

-- CreateIndex
CREATE UNIQUE INDEX "BerthReservation_vesselVisitId_key" ON "BerthReservation"("vesselVisitId");

-- CreateIndex
CREATE UNIQUE INDEX "Container_number_key" ON "Container"("number");

-- CreateIndex
CREATE INDEX "Container_ownerOrganizationId_idx" ON "Container"("ownerOrganizationId");

-- CreateIndex
CREATE INDEX "ContainerVisit_operationalStatus_category_idx" ON "ContainerVisit"("operationalStatus", "category");

-- CreateIndex
CREATE INDEX "ContainerVisit_customsStatus_paymentStatus_idx" ON "ContainerVisit"("customsStatus", "paymentStatus");

-- CreateIndex
CREATE INDEX "ContainerVisit_vesselVisitId_idx" ON "ContainerVisit"("vesselVisitId");

-- CreateIndex
CREATE INDEX "ContainerStatusHistory_containerVisitId_createdAt_idx" ON "ContainerStatusHistory"("containerVisitId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "YardBlock_code_key" ON "YardBlock"("code");

-- CreateIndex
CREATE UNIQUE INDEX "YardSlot_code_key" ON "YardSlot"("code");

-- CreateIndex
CREATE INDEX "YardSlot_blockId_enabled_reserved_idx" ON "YardSlot"("blockId", "enabled", "reserved");

-- CreateIndex
CREATE UNIQUE INDEX "YardSlot_blockId_bay_row_tier_key" ON "YardSlot"("blockId", "bay", "row", "tier");

-- CreateIndex
CREATE UNIQUE INDEX "YardOccupancy_yardSlotId_key" ON "YardOccupancy"("yardSlotId");

-- CreateIndex
CREATE UNIQUE INDEX "YardOccupancy_containerVisitId_key" ON "YardOccupancy"("containerVisitId");

-- CreateIndex
CREATE INDEX "ContainerMovement_containerVisitId_createdAt_idx" ON "ContainerMovement"("containerVisitId", "createdAt");

-- CreateIndex
CREATE INDEX "ContainerHold_containerVisitId_status_idx" ON "ContainerHold"("containerVisitId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "CustomsDeclaration_containerVisitId_key" ON "CustomsDeclaration"("containerVisitId");

-- CreateIndex
CREATE UNIQUE INDEX "CustomsDeclaration_reference_key" ON "CustomsDeclaration"("reference");

-- CreateIndex
CREATE INDEX "CustomsDeclaration_status_submittedAt_idx" ON "CustomsDeclaration"("status", "submittedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Truck_plateNumber_key" ON "Truck"("plateNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Driver_identityRef_key" ON "Driver"("identityRef");

-- CreateIndex
CREATE UNIQUE INDEX "Driver_licenseNumber_key" ON "Driver"("licenseNumber");

-- CreateIndex
CREATE UNIQUE INDEX "TruckAppointment_reference_key" ON "TruckAppointment"("reference");

-- CreateIndex
CREATE INDEX "TruckAppointment_startsAt_endsAt_status_idx" ON "TruckAppointment"("startsAt", "endsAt", "status");

-- CreateIndex
CREATE UNIQUE INDEX "GateTransaction_verificationId_key" ON "GateTransaction"("verificationId");

-- CreateIndex
CREATE UNIQUE INDEX "GateTransaction_idempotencyKey_key" ON "GateTransaction"("idempotencyKey");

-- CreateIndex
CREATE INDEX "GateTransaction_direction_completedAt_idx" ON "GateTransaction"("direction", "completedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Equipment_code_key" ON "Equipment"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Equipment_serialNumber_key" ON "Equipment"("serialNumber");

-- CreateIndex
CREATE INDEX "Equipment_type_state_idx" ON "Equipment"("type", "state");

-- CreateIndex
CREATE INDEX "EquipmentAssignment_equipmentId_active_idx" ON "EquipmentAssignment"("equipmentId", "active");

-- CreateIndex
CREATE UNIQUE INDEX "MaintenanceWorkOrder_reference_key" ON "MaintenanceWorkOrder"("reference");

-- CreateIndex
CREATE INDEX "MaintenanceWorkOrder_status_plannedAt_idx" ON "MaintenanceWorkOrder"("status", "plannedAt");

-- CreateIndex
CREATE UNIQUE INDEX "OperationalWorkOrder_reference_key" ON "OperationalWorkOrder"("reference");

-- CreateIndex
CREATE INDEX "OperationalWorkOrder_status_priority_idx" ON "OperationalWorkOrder"("status", "priority");

-- CreateIndex
CREATE INDEX "WorkOrderHistory_workOrderId_createdAt_idx" ON "WorkOrderHistory"("workOrderId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Tariff_code_key" ON "Tariff"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_number_key" ON "Invoice"("number");

-- CreateIndex
CREATE INDEX "Invoice_organizationId_status_idx" ON "Invoice"("organizationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_reference_key" ON "Payment"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_idempotencyKey_key" ON "Payment"("idempotencyKey");

-- CreateIndex
CREATE INDEX "Payment_invoiceId_receivedAt_idx" ON "Payment"("invoiceId", "receivedAt");

-- CreateIndex
CREATE INDEX "ReeferReading_containerVisitId_createdAt_idx" ON "ReeferReading"("containerVisitId", "createdAt");

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_createdAt_idx" ON "Notification"("userId", "readAt", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_userId_dedupeKey_key" ON "Notification"("userId", "dedupeKey");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_createdAt_idx" ON "AuditLog"("entityType", "entityId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_userId_createdAt_idx" ON "AuditLog"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "IdempotencyRecord_key_key" ON "IdempotencyRecord"("key");

-- CreateIndex
CREATE INDEX "IdempotencyRecord_expiresAt_idx" ON "IdempotencyRecord"("expiresAt");

-- CreateIndex
CREATE INDEX "OutboxEvent_processedAt_occurredAt_idx" ON "OutboxEvent"("processedAt", "occurredAt");

-- AddForeignKey
ALTER TABLE "UserRole" ADD CONSTRAINT "UserRole_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserRole" ADD CONSTRAINT "UserRole_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrganizationMembership" ADD CONSTRAINT "OrganizationMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrganizationMembership" ADD CONSTRAINT "OrganizationMembership_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RefreshSession" ADD CONSTRAINT "RefreshSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vessel" ADD CONSTRAINT "Vessel_shippingLineId_fkey" FOREIGN KEY ("shippingLineId") REFERENCES "ShippingLine"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VesselVisit" ADD CONSTRAINT "VesselVisit_vesselId_fkey" FOREIGN KEY ("vesselId") REFERENCES "Vessel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BerthReservation" ADD CONSTRAINT "BerthReservation_berthId_fkey" FOREIGN KEY ("berthId") REFERENCES "Berth"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BerthReservation" ADD CONSTRAINT "BerthReservation_vesselVisitId_fkey" FOREIGN KEY ("vesselVisitId") REFERENCES "VesselVisit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Container" ADD CONSTRAINT "Container_shippingLineId_fkey" FOREIGN KEY ("shippingLineId") REFERENCES "ShippingLine"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Container" ADD CONSTRAINT "Container_ownerOrganizationId_fkey" FOREIGN KEY ("ownerOrganizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContainerVisit" ADD CONSTRAINT "ContainerVisit_containerId_fkey" FOREIGN KEY ("containerId") REFERENCES "Container"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContainerVisit" ADD CONSTRAINT "ContainerVisit_vesselVisitId_fkey" FOREIGN KEY ("vesselVisitId") REFERENCES "VesselVisit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContainerStatusHistory" ADD CONSTRAINT "ContainerStatusHistory_containerVisitId_fkey" FOREIGN KEY ("containerVisitId") REFERENCES "ContainerVisit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "YardSlot" ADD CONSTRAINT "YardSlot_blockId_fkey" FOREIGN KEY ("blockId") REFERENCES "YardBlock"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "YardOccupancy" ADD CONSTRAINT "YardOccupancy_yardSlotId_fkey" FOREIGN KEY ("yardSlotId") REFERENCES "YardSlot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "YardOccupancy" ADD CONSTRAINT "YardOccupancy_containerVisitId_fkey" FOREIGN KEY ("containerVisitId") REFERENCES "ContainerVisit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContainerMovement" ADD CONSTRAINT "ContainerMovement_containerVisitId_fkey" FOREIGN KEY ("containerVisitId") REFERENCES "ContainerVisit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContainerMovement" ADD CONSTRAINT "ContainerMovement_fromSlotId_fkey" FOREIGN KEY ("fromSlotId") REFERENCES "YardSlot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContainerMovement" ADD CONSTRAINT "ContainerMovement_toSlotId_fkey" FOREIGN KEY ("toSlotId") REFERENCES "YardSlot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContainerHold" ADD CONSTRAINT "ContainerHold_containerVisitId_fkey" FOREIGN KEY ("containerVisitId") REFERENCES "ContainerVisit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsDeclaration" ADD CONSTRAINT "CustomsDeclaration_containerVisitId_fkey" FOREIGN KEY ("containerVisitId") REFERENCES "ContainerVisit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TruckAppointment" ADD CONSTRAINT "TruckAppointment_truckId_fkey" FOREIGN KEY ("truckId") REFERENCES "Truck"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TruckAppointment" ADD CONSTRAINT "TruckAppointment_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GateTransaction" ADD CONSTRAINT "GateTransaction_containerVisitId_fkey" FOREIGN KEY ("containerVisitId") REFERENCES "ContainerVisit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GateTransaction" ADD CONSTRAINT "GateTransaction_truckId_fkey" FOREIGN KEY ("truckId") REFERENCES "Truck"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GateTransaction" ADD CONSTRAINT "GateTransaction_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GateTransaction" ADD CONSTRAINT "GateTransaction_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "TruckAppointment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentAssignment" ADD CONSTRAINT "EquipmentAssignment_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaintenanceWorkOrder" ADD CONSTRAINT "MaintenanceWorkOrder_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OperationalWorkOrder" ADD CONSTRAINT "OperationalWorkOrder_containerVisitId_fkey" FOREIGN KEY ("containerVisitId") REFERENCES "ContainerVisit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkOrderHistory" ADD CONSTRAINT "WorkOrderHistory_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "OperationalWorkOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceItem" ADD CONSTRAINT "InvoiceItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceItem" ADD CONSTRAINT "InvoiceItem_containerVisitId_fkey" FOREIGN KEY ("containerVisitId") REFERENCES "ContainerVisit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReeferReading" ADD CONSTRAINT "ReeferReading_containerVisitId_fkey" FOREIGN KEY ("containerVisitId") REFERENCES "ContainerVisit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Database-level concurrency guards that Prisma's schema language cannot express.
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "BerthReservation"
ADD CONSTRAINT "BerthReservation_no_active_overlap"
EXCLUDE USING gist (
  "berthId" WITH =,
  tsrange(
    "startsAt" - make_interval(mins => "bufferMinutes"),
    "endsAt" + make_interval(mins => "bufferMinutes"),
    '[)'
  ) WITH &&
)
WHERE ("status" <> 'CANCELLED');

CREATE UNIQUE INDEX "EquipmentAssignment_one_active_per_equipment"
ON "EquipmentAssignment" ("equipmentId")
WHERE "active" = true;
