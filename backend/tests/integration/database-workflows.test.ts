import { randomUUID } from 'node:crypto';
import argon2 from 'argon2';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.ts';
import { prisma } from '../../src/infrastructure/database.ts';

const runDatabaseTests = process.env.RUN_DB_TESTS === 'true';
const describeDatabase = describe.skipIf(!runDatabaseTests);
const demoPassword = 'PortexDemo2026!';
const roleNames = ['admin', 'operations', 'yard', 'gate', 'planner', 'finance', 'auditor', 'maintenance', 'customs', 'agent'] as const;

describeDatabase('PostgreSQL acceptance workflows', () => {
  const app = createApp();
  const startedAt = new Date();
  const createdInvoiceIds: string[] = [];
  const createdDeclarationIds: string[] = [];
  const createdGateTransactionIds: string[] = [];
  const createdHoldIds: string[] = [];
  const yardTestVisitIds: string[] = [];
  const administrativeTestUserIds: string[] = [];
  const originalCustomsStatuses = new Map<string, 'NOT_SUBMITTED' | 'PENDING' | 'INSPECTION_REQUIRED' | 'UNDER_INSPECTION' | 'APPROVED' | 'REJECTED'>();
  const originalVisitStates = new Map<string, { operationalStatus: 'EXPECTED' | 'BOOKED' | 'ARRIVED' | 'GATE_IN' | 'DISCHARGED' | 'IN_YARD' | 'READY_TO_LOAD' | 'LOADED' | 'RELEASED' | 'GATE_OUT' | 'DEPARTED'; arrivalAt: Date | null; storageStartedAt: Date | null; departedAt: Date | null; version: number }>();

  async function authenticate(username: string) {
    const response = await request(app).post('/api/v1/auth/login').send({ username, password: demoPassword });
    expect(response.status).toBe(200);
    expect(response.body.data.user.roles).toContain(username);
    return { token: response.body.data.accessToken as string, cookie: response.headers['set-cookie'] as unknown as string[] };
  }

  beforeAll(async () => {
    expect(await prisma.user.count()).toBeGreaterThanOrEqual(10);
    expect(await prisma.containerVisit.count()).toBeGreaterThanOrEqual(1_500);
  });

  afterAll(async () => {
    if (administrativeTestUserIds.length) {
      await prisma.refreshSession.deleteMany({ where: { userId: { in: administrativeTestUserIds } } });
      await prisma.auditLog.deleteMany({ where: { entityId: { in: administrativeTestUserIds }, createdAt: { gte: startedAt } } });
      await prisma.userRole.deleteMany({ where: { userId: { in: administrativeTestUserIds } } });
      const usernames = await prisma.user.findMany({ where: { id: { in: administrativeTestUserIds } }, select: { username: true } });
      await prisma.loginAttempt.deleteMany({ where: { username: { in: usernames.map(({ username }) => username) } } });
      await prisma.user.deleteMany({ where: { id: { in: administrativeTestUserIds } } });
    }
    if (createdHoldIds.length) await prisma.containerHold.deleteMany({ where: { id: { in: createdHoldIds } } });
    if (yardTestVisitIds.length) {
      await prisma.yardOccupancy.deleteMany({ where: { containerVisitId: { in: yardTestVisitIds } } });
      await prisma.containerMovement.deleteMany({ where: { containerVisitId: { in: yardTestVisitIds }, reason: { startsWith: 'Yard stack acceptance' } } });
      await prisma.containerStatusHistory.deleteMany({ where: { containerVisitId: { in: yardTestVisitIds }, operation: 'YARD_PLACEMENT', createdAt: { gte: startedAt } } });
      await prisma.outboxEvent.deleteMany({ where: { aggregateId: { in: yardTestVisitIds } } });
      await prisma.auditLog.deleteMany({ where: { entityId: { in: yardTestVisitIds }, createdAt: { gte: startedAt } } });
    }
    if (createdGateTransactionIds.length) {
      await prisma.outboxEvent.deleteMany({ where: { aggregateId: { in: createdGateTransactionIds } } });
      await prisma.auditLog.deleteMany({ where: { entityId: { in: createdGateTransactionIds } } });
      await prisma.gateTransaction.deleteMany({ where: { id: { in: createdGateTransactionIds } } });
      await prisma.containerStatusHistory.deleteMany({ where: { containerVisitId: { in: [...originalVisitStates.keys()] }, operation: { in: ['GATE_IN', 'GATE_OUT'] }, createdAt: { gte: startedAt } } });
    }
    for (const [id, state] of originalVisitStates) await prisma.containerVisit.update({ where: { id }, data: state });
    if (createdDeclarationIds.length) {
      await prisma.outboxEvent.deleteMany({ where: { aggregateId: { in: createdDeclarationIds } } });
      await prisma.auditLog.deleteMany({ where: { entityId: { in: createdDeclarationIds } } });
      await prisma.customsDeclaration.deleteMany({ where: { id: { in: createdDeclarationIds } } });
      for (const [id, customsStatus] of originalCustomsStatuses) await prisma.containerVisit.update({ where: { id }, data: { customsStatus } });
    }
    if (createdInvoiceIds.length) {
      const payments = await prisma.payment.findMany({ where: { invoiceId: { in: createdInvoiceIds } }, select: { id: true } });
      await prisma.outboxEvent.deleteMany({ where: { aggregateId: { in: createdInvoiceIds } } });
      await prisma.auditLog.deleteMany({ where: { OR: [{ entityId: { in: createdInvoiceIds } }, { entityId: { in: payments.map((item) => item.id) } }] } });
      await prisma.payment.deleteMany({ where: { invoiceId: { in: createdInvoiceIds } } });
      await prisma.invoiceItem.deleteMany({ where: { invoiceId: { in: createdInvoiceIds } } });
      await prisma.invoice.deleteMany({ where: { id: { in: createdInvoiceIds } } });
    }
    const users = await prisma.user.findMany({ where: { username: { in: [...roleNames] } }, select: { id: true } });
    await prisma.refreshSession.deleteMany({ where: { userId: { in: users.map((user) => user.id) }, createdAt: { gte: startedAt } } });
    await prisma.loginAttempt.deleteMany({ where: { username: { in: [...roleNames] }, createdAt: { gte: startedAt } } });
    await prisma.$disconnect();
  });

  it('authenticates all ten deterministic demo roles', async () => {
    for (const role of roleNames) await authenticate(role);
  });

  it('administers activation and passwords while revoking sessions and writing audit records', async () => {
    const admin = await authenticate('admin');
    const auditorRole = await prisma.role.findUniqueOrThrow({ where: { code: 'auditor' } });
    const username = `acceptance_${randomUUID().slice(0, 8)}`;
    const initialPassword = 'InitialPortex2026!';
    const resetPassword = 'ResetPortex2026!';
    const changedPassword = 'ChangedPortex2026!';
    const user = await prisma.user.create({
      data: {
        username,
        displayName: 'Administrative Acceptance User',
        passwordHash: await argon2.hash(initialPassword, { type: argon2.argon2id }),
        roles: { create: { roleId: auditorRole.id } },
      },
    });
    administrativeTestUserIds.push(user.id);

    const initialLogin = await request(app).post('/api/v1/auth/login').send({ username, password: initialPassword });
    expect(initialLogin.status).toBe(200);
    const initialToken = initialLogin.body.data.accessToken as string;

    const deactivated = await request(app).patch(`/api/v1/users/${user.id}/status`).set('Authorization', `Bearer ${admin.token}`).send({ active: false });
    expect(deactivated.status).toBe(200);
    expect(deactivated.body.data.active).toBe(false);
    expect((await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${initialToken}`)).status).toBe(401);
    expect((await request(app).post('/api/v1/auth/login').send({ username, password: initialPassword })).status).toBe(401);

    const activated = await request(app).patch(`/api/v1/users/${user.id}/status`).set('Authorization', `Bearer ${admin.token}`).send({ active: true });
    expect(activated.status).toBe(200);
    expect(activated.body.data.active).toBe(true);
    const reset = await request(app).post(`/api/v1/users/${user.id}/reset-password`).set('Authorization', `Bearer ${admin.token}`).send({ newPassword: resetPassword });
    expect(reset.status).toBe(200);
    expect((await request(app).post('/api/v1/auth/login').send({ username, password: initialPassword })).status).toBe(401);

    const resetLogin = await request(app).post('/api/v1/auth/login').send({ username, password: resetPassword });
    expect(resetLogin.status).toBe(200);
    const changed = await request(app).post('/api/v1/auth/change-password').set('Authorization', `Bearer ${resetLogin.body.data.accessToken as string}`).send({ currentPassword: resetPassword, newPassword: changedPassword });
    expect(changed.status).toBe(204);
    expect((await request(app).post('/api/v1/auth/login').send({ username, password: resetPassword })).status).toBe(401);
    expect((await request(app).post('/api/v1/auth/login').send({ username, password: changedPassword })).status).toBe(200);

    const auditActions = await prisma.auditLog.findMany({ where: { entityId: user.id, createdAt: { gte: startedAt } }, select: { action: true } });
    expect(auditActions.map(({ action }) => action)).toEqual(expect.arrayContaining(['USER_DEACTIVATED', 'USER_ACTIVATED', 'USER_PASSWORD_RESET', 'PASSWORD_CHANGED']));
    const adminUser = await prisma.user.findUniqueOrThrow({ where: { username: 'admin' }, select: { id: true } });
    const selfDeactivation = await request(app).patch(`/api/v1/users/${adminUser.id}/status`).set('Authorization', `Bearer ${admin.token}`).send({ active: false });
    expect(selfDeactivation.status).toBe(409);
  });

  it('rotates refresh tokens and revokes the family when an old token is reused', async () => {
    const login = await authenticate('operations');
    const oldCookie = login.cookie;
    const rotated = await request(app).post('/api/v1/auth/refresh').set('Cookie', oldCookie);
    expect(rotated.status).toBe(200);
    const newCookie = rotated.headers['set-cookie'] as unknown as string[];
    expect(newCookie).toBeTruthy();
    expect(newCookie[0]).not.toBe(oldCookie[0]);

    const reuse = await request(app).post('/api/v1/auth/refresh').set('Cookie', oldCookie);
    expect(reuse.status).toBe(401);
    expect(reuse.body.error.code).toBe('AUTHENTICATION_REQUIRED');
    expect((await request(app).post('/api/v1/auth/refresh').set('Cookie', newCookie)).status).toBe(401);
  });

  it('enforces permissions and shipping-agent organization isolation', async () => {
    const gate = await authenticate('gate');
    const forbidden = await request(app).post('/api/v1/invoices').set('Authorization', `Bearer ${gate.token}`).send({});
    expect(forbidden.status).toBe(403);

    const agent = await authenticate('agent');
    const agentUser = await prisma.user.findUniqueOrThrow({ where: { username: 'agent' }, include: { memberships: true } });
    const organizationId = agentUser.memberships[0]!.organizationId;
    const ownVisit = await prisma.containerVisit.findFirstOrThrow({ where: { customsDeclaration: null, container: { ownerOrganizationId: organizationId } } });
    const foreignVisit = await prisma.containerVisit.findFirstOrThrow({ where: { customsDeclaration: null, container: { ownerOrganizationId: { not: organizationId } } } });
    originalCustomsStatuses.set(ownVisit.id, ownVisit.customsStatus);

    const own = await request(app).post('/api/v1/customs').set('Authorization', `Bearer ${agent.token}`).send({ containerVisitId: ownVisit.id, reference: `TEST-${randomUUID()}` });
    expect(own.status).toBe(201);
    createdDeclarationIds.push(own.body.data.id as string);

    const foreign = await request(app).post('/api/v1/customs').set('Authorization', `Bearer ${agent.token}`).send({ containerVisitId: foreignVisit.id, reference: `TEST-${randomUUID()}` });
    expect(foreign.status).toBe(404);

    const listed = await request(app).get('/api/v1/containers?pageSize=100').set('Authorization', `Bearer ${agent.token}`);
    expect(listed.status).toBe(200);
    expect(listed.body.data.items.length).toBeGreaterThan(0);
    expect(listed.body.data.items.every((item: { container: { ownerOrganizationId: string } }) => item.container.ownerOrganizationId === organizationId)).toBe(true);
  });

  it('prevents concurrent overpayment and preserves the invoice balance', async () => {
    const finance = await authenticate('finance');
    const organization = await prisma.organization.findFirstOrThrow();
    const created = await request(app).post('/api/v1/invoices').set('Authorization', `Bearer ${finance.token}`).send({
      organizationId: organization.id,
      currency: 'USD',
      items: [{ description: 'Concurrency acceptance charge', quantity: 1, unitPrice: 100, taxRate: 0 }],
    });
    expect(created.status).toBe(201);
    const invoiceId = created.body.data.id as string;
    createdInvoiceIds.push(invoiceId);

    const payment = (reference: string) => request(app).post(`/api/v1/invoices/${invoiceId}/payments`).set('Authorization', `Bearer ${finance.token}`).send({ amount: 60, currency: 'USD', method: 'BANK_TRANSFER', reference, idempotencyKey: randomUUID() });
    const responses = await Promise.all([payment(`PAY-${randomUUID()}`), payment(`PAY-${randomUUID()}`)]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    const acceptedPayment = responses.find((response) => response.status === 201)!;
    const keyReuse = await request(app).post(`/api/v1/invoices/${invoiceId}/payments`).set('Authorization', `Bearer ${finance.token}`).send({ amount: 50, currency: 'USD', method: 'BANK_TRANSFER', reference: acceptedPayment.body.data.reference, idempotencyKey: acceptedPayment.body.data.idempotencyKey });
    expect(keyReuse.status).toBe(409);
    const invoice = await prisma.invoice.findUniqueOrThrow({ where: { id: invoiceId } });
    expect(invoice.paidAmount.toString()).toBe('60');
    expect(invoice.status).toBe('PARTIALLY_PAID');
  });

  it('performs idempotent gate-in/out and enforces active holds', async () => {
    const gate = await authenticate('gate');
    const truck = await prisma.truck.findFirstOrThrow();
    const driver = await prisma.driver.findFirstOrThrow();
    const exportVisit = await prisma.containerVisit.findFirstOrThrow({ where: { category: 'EXPORT', operationalStatus: 'BOOKED' } });
    originalVisitStates.set(exportVisit.id, { operationalStatus: exportVisit.operationalStatus, arrivalAt: exportVisit.arrivalAt, storageStartedAt: exportVisit.storageStartedAt, departedAt: exportVisit.departedAt, version: exportVisit.version });
    const gateInKey = randomUUID();
    const gateInPayload = { containerVisitId: exportVisit.id, truckId: truck.id, driverId: driver.id, idempotencyKey: gateInKey };
    const gateIn = await request(app).post('/api/v1/gate/in').set('Authorization', `Bearer ${gate.token}`).send(gateInPayload);
    expect(gateIn.status).toBe(201);
    createdGateTransactionIds.push(gateIn.body.data.id as string);
    const repeatedGateIn = await request(app).post('/api/v1/gate/in').set('Authorization', `Bearer ${gate.token}`).send(gateInPayload);
    expect(repeatedGateIn.status).toBe(201);
    expect(repeatedGateIn.body.data.id).toBe(gateIn.body.data.id);
    const otherDriver = await prisma.driver.findFirstOrThrow({ where: { id: { not: driver.id } } });
    const mismatchedGateIn = await request(app).post('/api/v1/gate/in').set('Authorization', `Bearer ${gate.token}`).send({ ...gateInPayload, driverId: otherDriver.id });
    expect(mismatchedGateIn.status).toBe(409);

    const releasedVisit = await prisma.containerVisit.findFirstOrThrow({ where: { category: 'IMPORT', operationalStatus: 'RELEASED', customsStatus: 'APPROVED', paymentStatus: 'CLEARED', holds: { none: { status: 'ACTIVE' } } } });
    originalVisitStates.set(releasedVisit.id, { operationalStatus: releasedVisit.operationalStatus, arrivalAt: releasedVisit.arrivalAt, storageStartedAt: releasedVisit.storageStartedAt, departedAt: releasedVisit.departedAt, version: releasedVisit.version });
    const hold = await prisma.containerHold.create({ data: { containerVisitId: releasedVisit.id, type: 'OPERATIONAL', reason: 'Gate acceptance test hold', createdById: (await prisma.user.findUniqueOrThrow({ where: { username: 'operations' } })).id } });
    createdHoldIds.push(hold.id);
    const blocked = await request(app).post('/api/v1/gate/out').set('Authorization', `Bearer ${gate.token}`).send({ containerVisitId: releasedVisit.id, truckId: truck.id, driverId: driver.id, idempotencyKey: randomUUID() });
    expect(blocked.status).toBe(409);
    await prisma.containerHold.delete({ where: { id: hold.id } });
    createdHoldIds.splice(createdHoldIds.indexOf(hold.id), 1);

    const gateOutKey = randomUUID();
    const gateOutPayload = { containerVisitId: releasedVisit.id, truckId: truck.id, driverId: driver.id, idempotencyKey: gateOutKey };
    const gateOut = await request(app).post('/api/v1/gate/out').set('Authorization', `Bearer ${gate.token}`).send(gateOutPayload);
    expect(gateOut.status).toBe(201);
    createdGateTransactionIds.push(gateOut.body.data.id as string);
    const repeatedGateOut = await request(app).post('/api/v1/gate/out').set('Authorization', `Bearer ${gate.token}`).send(gateOutPayload);
    expect(repeatedGateOut.status).toBe(201);
    expect(repeatedGateOut.body.data.id).toBe(gateOut.body.data.id);
  });

  it('requires supported stacks and prevents blocked relocation', async () => {
    const yard = await authenticate('yard');
    const groundCandidates = await prisma.yardSlot.findMany({ where: { tier: 1, occupancy: null, enabled: true, reserved: false, block: { restricted: false } }, include: { block: true }, take: 100 });
    let ground = groundCandidates[0];
    let upper = ground ? await prisma.yardSlot.findFirst({ where: { blockId: ground.blockId, bay: ground.bay, row: ground.row, tier: 2, occupancy: null, enabled: true, reserved: false } }) : null;
    for (const candidate of groundCandidates) {
      const candidateUpper = await prisma.yardSlot.findFirst({ where: { blockId: candidate.blockId, bay: candidate.bay, row: candidate.row, tier: 2, occupancy: null, enabled: true, reserved: false } });
      if (candidateUpper) { ground = candidate; upper = candidateUpper; break; }
    }
    expect(ground).toBeTruthy();
    expect(upper).toBeTruthy();
    const visits = await prisma.containerVisit.findMany({ where: { category: 'IMPORT', operationalStatus: 'DISCHARGED', occupancy: null, reeferRequired: false, hazardousClass: null, container: { sizeFeet: { lte: ground!.lengthFeet } } }, take: 2 });
    expect(visits).toHaveLength(2);
    for (const visit of visits) {
      yardTestVisitIds.push(visit.id);
      originalVisitStates.set(visit.id, { operationalStatus: visit.operationalStatus, arrivalAt: visit.arrivalAt, storageStartedAt: visit.storageStartedAt, departedAt: visit.departedAt, version: visit.version });
    }

    const recommendations = await request(app).get(`/api/v1/containers/${visits[0]!.id}/slot-recommendations`).set('Authorization', `Bearer ${yard.token}`);
    expect(recommendations.status).toBe(200);
    expect(recommendations.body.data.map((item: { slotId: string }) => item.slotId)).not.toContain(upper!.id);

    const unsupported = await request(app).post(`/api/v1/containers/${visits[0]!.id}/assign-slot`).set('Authorization', `Bearer ${yard.token}`).send({ slotId: upper!.id, reason: 'Yard stack acceptance unsupported tier' });
    expect(unsupported.status).toBe(409);
    expect(unsupported.body.error.message).toMatch(/lower tier/);

    const lowerPlacement = await request(app).post(`/api/v1/containers/${visits[0]!.id}/assign-slot`).set('Authorization', `Bearer ${yard.token}`).send({ slotId: ground!.id, reason: 'Yard stack acceptance lower placement' });
    expect(lowerPlacement.status).toBe(201);
    const upperPlacement = await request(app).post(`/api/v1/containers/${visits[1]!.id}/assign-slot`).set('Authorization', `Bearer ${yard.token}`).send({ slotId: upper!.id, reason: 'Yard stack acceptance upper placement' });
    expect(upperPlacement.status).toBe(201);

    const destination = await prisma.yardSlot.findFirstOrThrow({ where: { tier: 1, occupancy: null, enabled: true, reserved: false, block: { restricted: false }, lengthFeet: { gte: ground!.lengthFeet }, NOT: { blockId: ground!.blockId, bay: ground!.bay, row: ground!.row } } });
    const blockedMove = await request(app).post(`/api/v1/containers/${visits[0]!.id}/relocate`).set('Authorization', `Bearer ${yard.token}`).send({ slotId: destination.id, reason: 'Yard stack acceptance blocked relocation' });
    expect(blockedMove.status).toBe(409);
    expect(blockedMove.body.error.message).toMatch(/upper tier/);
  });

  it('enforces yard, berth, and equipment concurrency invariants in PostgreSQL', async () => {
    const reservation = await prisma.berthReservation.findFirstOrThrow();
    const unreservedVisit = await prisma.vesselVisit.findFirstOrThrow({ where: { reservations: { none: {} } } });
    await expect(prisma.berthReservation.create({ data: { berthId: reservation.berthId, vesselVisitId: unreservedVisit.id, startsAt: reservation.startsAt, endsAt: reservation.endsAt, bufferMinutes: 30 } })).rejects.toThrow(/exclusion constraint/);

    const equipment = await prisma.equipment.findFirstOrThrow({ where: { assignments: { none: { active: true } } } });
    const assignment = await prisma.equipmentAssignment.create({ data: { equipmentId: equipment.id, active: true } });
    await expect(prisma.equipmentAssignment.create({ data: { equipmentId: equipment.id, active: true } })).rejects.toMatchObject({ code: 'P2002' });
    await prisma.equipmentAssignment.delete({ where: { id: assignment.id } });

    const slot = await prisma.yardSlot.findFirstOrThrow({ where: { occupancy: null } });
    const visits = await prisma.containerVisit.findMany({ where: { occupancy: null }, take: 2 });
    expect(visits).toHaveLength(2);
    const occupancy = await prisma.yardOccupancy.create({ data: { yardSlotId: slot.id, containerVisitId: visits[0]!.id } });
    await expect(prisma.yardOccupancy.create({ data: { yardSlotId: slot.id, containerVisitId: visits[1]!.id } })).rejects.toMatchObject({ code: 'P2002' });
    await prisma.yardOccupancy.delete({ where: { id: occupancy.id } });
  });
});
