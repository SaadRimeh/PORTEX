import argon2 from 'argon2';
import { PrismaClient, type ContainerCategory, type ContainerOperationalStatus } from '@prisma/client';
import { calculateIso6346CheckDigit } from '../src/common/identifiers.ts';

const prisma = new PrismaClient();
const demoPassword = 'PortexDemo2026!';

const permissionCodes = [
  'dashboard.read','container.read','container.create','container.update','container.move','container.release','yard.read','yard.assign','yard.relocate',
  'vessel.read','vessel.create','vessel.plan','berth.read','berth.assign','gate.read','gate.in','gate.out','customs.inspect','customs.approve','customs.hold',
  'invoice.read','invoice.create','invoice.pay','equipment.read','equipment.manage','maintenance.read','maintenance.create','workorder.read','workorder.create',
  'workorder.complete','audit.read','user.manage','settings.manage','report.read',
] as const;

const rolePermissions: Record<string, string[]> = {
  admin: [...permissionCodes],
  operations: ['dashboard.read','container.read','container.update','container.move','container.release','yard.read','yard.assign','yard.relocate','vessel.read','berth.read','gate.read','customs.inspect','invoice.read','equipment.read','maintenance.read','workorder.read','workorder.create','workorder.complete','report.read'],
  yard: ['dashboard.read','container.read','container.move','yard.read','yard.assign','yard.relocate','equipment.read','workorder.read','workorder.complete'],
  gate: ['dashboard.read','container.read','gate.read','gate.in','gate.out','yard.read','workorder.read','workorder.create'],
  planner: ['dashboard.read','container.read','container.create','container.update','vessel.read','vessel.create','vessel.plan','berth.read','berth.assign','yard.read','workorder.read','workorder.create','report.read'],
  finance: ['dashboard.read','container.read','invoice.read','invoice.create','invoice.pay','report.read'],
  auditor: ['dashboard.read','container.read','yard.read','vessel.read','berth.read','gate.read','customs.inspect','invoice.read','equipment.read','maintenance.read','workorder.read','audit.read','report.read'],
  maintenance: ['dashboard.read','equipment.read','equipment.manage','maintenance.read','maintenance.create','workorder.read','workorder.create','workorder.complete','report.read'],
  customs: ['dashboard.read','container.read','container.update','customs.inspect','customs.approve','customs.hold','workorder.read','workorder.create','report.read'],
  agent: ['dashboard.read','container.read','container.create','vessel.read','berth.read','customs.inspect','invoice.read','report.read'],
};

function containerNumber(index: number): string {
  const body = `PTXU${String(index + 1).padStart(6, '0')}`;
  return `${body}${calculateIso6346CheckDigit(body)}`;
}

function imoNumber(index: number): string {
  const body = String(930000 + index).padStart(6, '0');
  const sum = [...body].reduce((total, digit, position) => total + Number(digit) * (7 - position), 0);
  return `${body}${sum % 10}`;
}

async function seedIdentity() {
  const permissions = new Map<string, string>();
  for (const code of permissionCodes) {
    const permission = await prisma.permission.upsert({ where: { code }, update: {}, create: { code, description: code.replace('.', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) } });
    permissions.set(code, permission.id);
  }
  const organizations = [];
  for (let index = 0; index < 5; index += 1) {
    organizations.push(await prisma.organization.upsert({ where: { code: `ORG${index + 1}` }, update: {}, create: { code: `ORG${index + 1}`, name: ['Levant Maritime Agency','Blue Horizon Logistics','Eastern Gate Shipping','Cedar Ocean Services','Atlas Freight Partners'][index]!, type: 'SHIPPING_AGENT' } }));
  }
  const passwordHash = await argon2.hash(demoPassword, { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 });
  for (const [index, code] of Object.keys(rolePermissions).entries()) {
    const role = await prisma.role.upsert({ where: { code }, update: { name: code[0]!.toUpperCase() + code.slice(1) }, create: { code, name: code[0]!.toUpperCase() + code.slice(1), description: `PORTEX ${code} role`, system: true } });
    await prisma.rolePermission.createMany({ data: rolePermissions[code]!.map((permissionCode) => ({ roleId: role.id, permissionId: permissions.get(permissionCode)! })), skipDuplicates: true });
    const user = await prisma.user.upsert({ where: { username: code }, update: { passwordHash, active: true }, create: { username: code, displayName: `${role.name} Demo`, passwordHash } });
    await prisma.userRole.upsert({ where: { userId_roleId: { userId: user.id, roleId: role.id } }, update: {}, create: { userId: user.id, roleId: role.id } });
    if (code === 'agent') await prisma.organizationMembership.upsert({ where: { userId_organizationId: { userId: user.id, organizationId: organizations[0]!.id } }, update: {}, create: { userId: user.id, organizationId: organizations[0]!.id, title: 'Shipping Agent' } });
    if (index === 0) await prisma.organizationMembership.upsert({ where: { userId_organizationId: { userId: user.id, organizationId: organizations[0]!.id } }, update: {}, create: { userId: user.id, organizationId: organizations[0]!.id, title: 'Administrator' } });
  }
  return organizations;
}

async function seedReferenceData() {
  const shippingLines = [];
  const lineNames = ['Fictional Ocean Lines','Levant Container Co.','Blue Meridian','Northstar Maritime','Atlas Oceanic','Cedar Sea Transport','Horizon Box Line','Eastern Wave Shipping'];
  for (let index = 0; index < lineNames.length; index += 1) shippingLines.push(await prisma.shippingLine.upsert({ where: { code: `L${String(index + 1).padStart(2,'0')}` }, update: {}, create: { code: `L${String(index + 1).padStart(2,'0')}`, name: lineNames[index]! } }));
  const vessels = [];
  for (let index = 0; index < 15; index += 1) vessels.push(await prisma.vessel.upsert({ where: { imoNumber: imoNumber(index) }, update: {}, create: { name: `MV PORTEX ${String(index + 1).padStart(2,'0')}`, imoNumber: imoNumber(index), mmsi: `677${String(100000 + index).slice(-6)}`, callSign: `PXT${String(index + 1).padStart(2,'0')}`, flag: ['Malta','Liberia','Panama'][index % 3]!, type: 'CONTAINER_SHIP', loaMeters: 210 + index * 4, beamMeters: 32 + index % 5, draftMeters: 10 + (index % 4), teuCapacity: 3200 + index * 240, shippingLineId: shippingLines[index % shippingLines.length]!.id } }));
  const berths = [];
  for (let index = 0; index < 6; index += 1) berths.push(await prisma.berth.upsert({ where: { code: `B${index + 1}` }, update: {}, create: { code: `B${index + 1}`, name: `Container Berth ${index + 1}`, lengthMeters: 300 + index * 20, maxDraftMeters: 14 + index * 0.5 } }));
  if (await prisma.vesselVisit.count() === 0) {
    const visits = [];
    const base = Date.UTC(2026, 11, 1, 6);
    for (let index = 0; index < 30; index += 1) visits.push(await prisma.vesselVisit.create({ data: { vesselId: vessels[index % vessels.length]!.id, voyageNumber: `PX${String(2600 + index)}`, eta: new Date(base + index * 12 * 3_600_000), etd: new Date(base + (index * 12 + 18) * 3_600_000), status: index < 3 ? 'OPERATING' : index < 8 ? 'ARRIVED' : 'PLANNED', expectedImport: 80 + index * 3, expectedExport: 70 + index * 2, expectedTransshipment: 20 + index } }));
    for (let index = 0; index < Math.min(6, visits.length); index += 1) await prisma.berthReservation.create({ data: { berthId: berths[index]!.id, vesselVisitId: visits[index]!.id, startsAt: visits[index]!.eta, endsAt: visits[index]!.etd, bufferMinutes: 30 } });
  }
  return { shippingLines, vessels, berths };
}

async function seedYard() {
  const categories = ['IMPORT','EXPORT','REEFER','HAZARDOUS','EMPTY','TRANSSHIPMENT'];
  for (let blockIndex = 0; blockIndex < 6; blockIndex += 1) {
    const code = String.fromCharCode(65 + blockIndex);
    const block = await prisma.yardBlock.upsert({ where: { code }, update: {}, create: { code, name: `Block ${code}`, category: categories[blockIndex]!, maxTier: 4, maxWeightKg: 32000000, reeferPower: code === 'C', hazardous: code === 'D', distanceToGate: 100 + blockIndex * 60 } });
    const slots = [];
    for (let bay = 1; bay <= 10; bay += 1) for (let row = 1; row <= 5; row += 1) for (let tier = 1; tier <= 4; tier += 1) slots.push({ blockId: block.id, bay, row, tier, code: `${code}-${String(bay).padStart(2,'0')}-${String(row).padStart(2,'0')}-${String(tier).padStart(2,'0')}`, lengthFeet: bay % 5 === 0 ? 45 : bay % 2 === 0 ? 40 : 20, maxWeightKg: 38000, reeferPlug: code === 'C', hazardousAllowed: code === 'D' });
    await prisma.yardSlot.createMany({ data: slots, skipDuplicates: true });
  }
}

async function seedContainers(organizations: Awaited<ReturnType<typeof seedIdentity>>, shippingLines: Awaited<ReturnType<typeof seedReferenceData>>['shippingLines']) {
  if (await prisma.container.count() < 1500) {
    await prisma.container.createMany({ data: Array.from({ length: 1500 }, (_, index) => ({ number: containerNumber(index), isoSizeType: index % 7 === 0 ? '45R1' : index % 3 === 0 ? '42G1' : '22G1', sizeFeet: index % 7 === 0 ? 45 : index % 3 === 0 ? 40 : 20, heightCode: index % 3 === 0 ? 'HIGH_CUBE' : 'STANDARD', equipmentType: index % 11 === 0 ? 'REEFER' : index % 37 === 0 ? 'HAZARDOUS' : 'DRY', ownerOrganizationId: organizations[index % organizations.length]!.id, shippingLineId: shippingLines[index % shippingLines.length]!.id })), skipDuplicates: true });
  }
  if (await prisma.containerVisit.count() < 1500) {
    const containers = await prisma.container.findMany({ orderBy: { number: 'asc' }, take: 1500 });
    const vesselVisits = await prisma.vesselVisit.findMany({ orderBy: { eta: 'asc' } });
    const data = containers.map((container, index) => {
      const category = (['IMPORT','EXPORT','TRANSSHIPMENT','EMPTY'] as ContainerCategory[])[index % 4]!;
      const flow: Record<ContainerCategory, ContainerOperationalStatus[]> = { IMPORT:['EXPECTED','ARRIVED','DISCHARGED','IN_YARD','RELEASED'], EXPORT:['BOOKED','GATE_IN','IN_YARD','READY_TO_LOAD','LOADED'], TRANSSHIPMENT:['EXPECTED','ARRIVED','DISCHARGED','IN_YARD','READY_TO_LOAD','LOADED'], EMPTY:['BOOKED','GATE_IN','IN_YARD','READY_TO_LOAD'] };
      const operationalStatus = flow[category]![index % flow[category]!.length]!;
      const cleared = operationalStatus === 'RELEASED' || operationalStatus === 'READY_TO_LOAD' || operationalStatus === 'LOADED';
      return { containerId: container.id, vesselVisitId: vesselVisits[index % vesselVisits.length]?.id ?? null, category, operationalStatus, customsStatus: cleared ? 'APPROVED' as const : index % 5 === 0 ? 'PENDING' as const : 'NOT_SUBMITTED' as const, paymentStatus: cleared ? 'CLEARED' as const : index % 3 === 0 ? 'PARTIALLY_PAID' as const : 'UNCLEARED' as const, billOfLading: category === 'IMPORT' ? `BL-${String(index + 1).padStart(7,'0')}` : null, bookingNumber: category !== 'IMPORT' ? `BK-${String(index + 1).padStart(7,'0')}` : null, sealNumber: `SL${String(100000 + index)}`, grossWeightKg: 8000 + (index % 25) * 800, cargoDescription: ['General cargo','Machinery parts','Food products','Textile goods'][index % 4]!, origin: ['Alexandria','Piraeus','Mersin','Jebel Ali'][index % 4]!, destination: ['Latakia','Beirut','Amman ICD','Damascus ICD'][index % 4]!, arrivalAt: new Date(Date.UTC(2026, 10, 1) + (index % 30) * 86_400_000), storageStartedAt: new Date(Date.UTC(2026, 10, 2) + (index % 30) * 86_400_000), reeferRequired: container.equipmentType === 'REEFER', requiredTemperature: container.equipmentType === 'REEFER' ? -18 : null, hazardousClass: container.equipmentType === 'HAZARDOUS' ? '3' : null };
    });
    for (let start = 0; start < data.length; start += 250) await prisma.containerVisit.createMany({ data: data.slice(start, start + 250) });
  }
  const inYard = await prisma.containerVisit.findMany({ where: { operationalStatus: { in: ['IN_YARD','READY_TO_LOAD'] }, occupancy: null }, take: 500, include: { container: true } });
  const slots = await prisma.yardSlot.findMany({ where: { occupancy: null, enabled: true, reserved: false }, orderBy: { code: 'asc' }, take: inYard.length });
  for (let index = 0; index < Math.min(inYard.length, slots.length); index += 1) await prisma.yardOccupancy.create({ data: { containerVisitId: inYard[index]!.id, yardSlotId: slots[index]!.id } });
}

async function seedFleetAndWork() {
  if (await prisma.truck.count() === 0) await prisma.truck.createMany({ data: Array.from({ length: 100 }, (_, index) => ({ plateNumber: `PX-${String(1000 + index)}`, company: `Haulier ${1 + index % 12}`, trailerNumber: `TR-${String(5000 + index)}` })) });
  if (await prisma.driver.count() === 0) await prisma.driver.createMany({ data: Array.from({ length: 100 }, (_, index) => ({ name: `Demo Driver ${String(index + 1).padStart(3,'0')}`, identityRef: `ID-REDACTED-${String(index + 1).padStart(3,'0')}`, licenseNumber: `DL-${String(100000 + index)}`, contactMasked: `+963 *** **${String(index).padStart(2,'0')}` })) });
  if (await prisma.equipment.count() === 0) await prisma.equipment.createMany({ data: Array.from({ length: 60 }, (_, index) => ({ code: `EQ-${String(index + 1).padStart(3,'0')}`, name: `Terminal Equipment ${index + 1}`, type: ['STS','RTG','RMG','REACH_STACKER','TERMINAL_TRACTOR','FORKLIFT','EMPTY_HANDLER','WEIGHBRIDGE'][index % 8]!, manufacturer: ['Konecranes','Liebherr','Kalmar'][index % 3]!, model: `M-${100 + index}`, serialNumber: `SN-PX-${10000 + index}`, ratedCapacityKg: 30000 + (index % 5) * 10000, location: `Zone ${String.fromCharCode(65 + index % 6)}`, operatingHours: 1000 + index * 123, state: index % 13 === 0 ? 'MAINTENANCE' : 'AVAILABLE' })), skipDuplicates: true });
  const equipment = await prisma.equipment.findMany(); const visits = await prisma.containerVisit.findMany({ take: 300 }); const users = await prisma.user.findMany();
  if (await prisma.maintenanceWorkOrder.count() === 0) for (let index = 0; index < 50; index += 1) await prisma.maintenanceWorkOrder.create({ data: { reference: `MWO-${String(index + 1).padStart(5,'0')}`, equipmentId: equipment[index % equipment.length]!.id, type: index % 3 === 0 ? 'CORRECTIVE' : 'PREVENTIVE', priority: index % 10 === 0 ? 'CRITICAL' : 'NORMAL', description: `Scheduled demonstration maintenance task ${index + 1}`, status: index < 10 ? 'COMPLETED' : index < 20 ? 'IN_PROGRESS' : 'PENDING', plannedAt: new Date(Date.UTC(2026, 11, 1) + index * 86_400_000), completedAt: index < 10 ? new Date(Date.UTC(2026, 10, 20) + index * 86_400_000) : null, downtimeMinutes: index < 10 ? 60 + index * 12 : null, cost: index < 10 ? 250 + index * 35 : null } });
  if (await prisma.operationalWorkOrder.count() === 0) for (let index = 0; index < 200; index += 1) await prisma.operationalWorkOrder.create({ data: { reference: `WO-${String(index + 1).padStart(6,'0')}`, type: ['DISCHARGE','LOADING','YARD_PLACEMENT','RELOCATION','RETRIEVAL','CUSTOMS_INSPECTION'][index % 6]!, priority: index % 15 === 0 ? 'CRITICAL' : index % 5 === 0 ? 'HIGH' : 'NORMAL', containerVisitId: visits[index % visits.length]!.id, source: 'Operational queue', destination: `Block ${String.fromCharCode(65 + index % 6)}`, assignedUserId: users[index % users.length]!.id, assignedEquipmentId: equipment[index % equipment.length]!.id, status: index < 80 ? 'COMPLETED' : index < 130 ? 'IN_PROGRESS' : 'PENDING', plannedStart: new Date(Date.UTC(2026, 11, 1) + index * 3_600_000), completedAt: index < 80 ? new Date(Date.UTC(2026, 11, 1) + (index + 2) * 3_600_000) : null } });
}

async function seedFinance(organizations: Awaited<ReturnType<typeof seedIdentity>>) {
  const financeUser = await prisma.user.findUniqueOrThrow({ where: { username: 'finance' } });
  if (await prisma.tariff.count() === 0) await prisma.tariff.createMany({ data: [{ code:'HANDLING20',name:'20 ft handling',chargeType:'HANDLING',amount:85,activeFrom:new Date('2026-01-01') },{ code:'HANDLING40',name:'40/45 ft handling',chargeType:'HANDLING',amount:135,activeFrom:new Date('2026-01-01') },{ code:'STORAGE',name:'Terminal storage per day',chargeType:'STORAGE',amount:12,freeDays:5,activeFrom:new Date('2026-01-01') },{ code:'REEFER',name:'Reefer electricity per day',chargeType:'REEFER_ELECTRICITY',amount:28,activeFrom:new Date('2026-01-01') }] });
  if (await prisma.invoice.count() === 0) {
    for (let index = 0; index < 300; index += 1) {
      const total = 100 + (index % 20) * 25; const paid = index < 200 ? total : 0;
      const invoice = await prisma.invoice.create({ data: { number:`INV-2026-${String(index + 1).padStart(6,'0')}`,organizationId:organizations[index % organizations.length]!.id,currency:'USD',status:index < 200 ? 'PAID' : 'ISSUED',subtotal:total,taxTotal:0,total,paidAmount:paid,issuedAt:new Date(Date.UTC(2026,9,1)+(index%60)*86_400_000),dueAt:new Date(Date.UTC(2026,10,1)+(index%60)*86_400_000),items:{create:{description:'Terminal handling services',quantity:1,unitPrice:total,taxRate:0,lineTotal:total,tariffSnapshot:{code:'HANDLING',unitPrice:total,taxRate:0}}} } });
      if (index < 200) await prisma.payment.create({ data:{invoiceId:invoice.id,reference:`PAY-${String(index+1).padStart(6,'0')}`,idempotencyKey:`00000000-0000-4000-8000-${String(index+1).padStart(12,'0')}`,amount:total,currency:'USD',method:'BANK_TRANSFER',receivedById:financeUser.id} });
    }
  }
}

async function main() {
  if (process.env.APP_RUNTIME === 'production' && process.env.RUN_DEMO_SEED !== 'true') throw new Error('Demo seed is disabled in production');
  console.log('Seeding deterministic fictional PORTEX demonstration data…');
  const organizations = await seedIdentity();
  const reference = await seedReferenceData();
  await seedYard();
  await seedContainers(organizations, reference.shippingLines);
  await seedFleetAndWork();
  await seedFinance(organizations);
  console.log(JSON.stringify({ users: await prisma.user.count(), organizations: await prisma.organization.count(), containers: await prisma.container.count(), containerVisits: await prisma.containerVisit.count(), yardSlots: await prisma.yardSlot.count(), workOrders: await prisma.operationalWorkOrder.count(), invoices: await prisma.invoice.count() }));
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(async () => { await prisma.$disconnect(); });
