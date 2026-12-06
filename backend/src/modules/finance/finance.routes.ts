import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { asyncHandler, parsePagination, validate } from '../../common/http.ts';
import { requirePermission, organizationScope } from '../../middlewares/authorize.ts';
import { prisma } from '../../infrastructure/database.ts';
import { conflict, notFound } from '../../common/errors.ts';
import { writeAudit } from '../../common/audit.ts';

const invoiceSchema = z.object({
  organizationId: z.string().cuid(), currency: z.string().length(3).transform((value) => value.toUpperCase()), dueAt: z.coerce.date().optional(),
  items: z.array(z.object({ containerVisitId: z.string().cuid().optional(), description: z.string().min(2).max(300), quantity: z.coerce.number().positive(), unitPrice: z.coerce.number().nonnegative(), taxRate: z.coerce.number().min(0).max(1).default(0), tariffCode: z.string().max(32).optional() })).min(1),
});
const paymentSchema = z.object({ amount: z.coerce.number().positive(), currency: z.string().length(3).transform((value) => value.toUpperCase()), method: z.enum(['CASH', 'BANK_TRANSFER', 'CARD', 'CREDIT_ACCOUNT']), reference: z.string().min(3).max(80), idempotencyKey: z.string().uuid() });
const idSchema = z.object({ id: z.string().cuid() });
export const financeRouter = Router();

financeRouter.get('/invoices', requirePermission('invoice.read'), asyncHandler(async (request, response) => {
  const { page, pageSize, skip } = parsePagination(request.query);
  const scope = organizationScope(request);
  const where = scope ? { organizationId: { in: scope } } : {};
  const [items, total] = await Promise.all([prisma.invoice.findMany({ where, skip, take: pageSize, orderBy: { createdAt: 'desc' }, include: { organization: true, items: true, payments: true } }), prisma.invoice.count({ where })]);
  response.json({ data: { items, meta: { page, pageSize, total, pageCount: Math.ceil(total / pageSize) } } });
}));

financeRouter.post('/invoices', requirePermission('invoice.create'), validate(invoiceSchema), asyncHandler(async (request, response) => {
  const number = `INV-${new Date().getUTCFullYear()}-${String(Date.now()).slice(-8)}`;
  const lineItems = request.body.items.map((item: z.infer<typeof invoiceSchema>['items'][number]) => {
    const subtotal = new Prisma.Decimal(item.quantity).mul(item.unitPrice);
    const lineTotal = subtotal.mul(new Prisma.Decimal(1).plus(item.taxRate)).toDecimalPlaces(2);
    return { ...item, lineTotal, tariffSnapshot: { code: item.tariffCode ?? 'MANUAL', unitPrice: item.unitPrice, taxRate: item.taxRate } };
  });
  const subtotal = lineItems.reduce((total: Prisma.Decimal, item: { quantity: number; unitPrice: number }) => total.plus(new Prisma.Decimal(item.quantity).mul(item.unitPrice)), new Prisma.Decimal(0)).toDecimalPlaces(2);
  const total = lineItems.reduce((sum: Prisma.Decimal, item: { lineTotal: Prisma.Decimal }) => sum.plus(item.lineTotal), new Prisma.Decimal(0)).toDecimalPlaces(2);
  const invoice = await prisma.invoice.create({ data: { number, organizationId: request.body.organizationId, currency: request.body.currency, status: 'ISSUED', subtotal, taxTotal: total.minus(subtotal), total, issuedAt: new Date(), ...(request.body.dueAt ? { dueAt: request.body.dueAt } : {}), items: { create: lineItems } }, include: { items: true } });
  await writeAudit({ actor: request.auth!, action: 'invoice.create', entityType: 'Invoice', entityId: invoice.id, newValue: { number, total: total.toString(), currency: invoice.currency }, requestId: request.requestId });
  response.status(201).json({ data: invoice });
}));

financeRouter.post('/invoices/:id/payments', requirePermission('invoice.pay'), validate(idSchema, 'params'), validate(paymentSchema), asyncHandler(async (request, response) => {
  const payment = await prisma.$transaction(async (transaction) => {
    const invoiceId = request.params.id as string;
    await transaction.$queryRaw`SELECT id FROM "Invoice" WHERE id = ${invoiceId} FOR UPDATE`;
    const existing = await transaction.payment.findUnique({ where: { idempotencyKey: request.body.idempotencyKey } });
    if (existing) {
      const sameRequest = existing.invoiceId === invoiceId
        && existing.amount.equals(new Prisma.Decimal(request.body.amount))
        && existing.currency === request.body.currency
        && existing.method === request.body.method
        && existing.reference === request.body.reference;
      if (!sameRequest) throw conflict('Idempotency key was already used for a different payment');
      return existing;
    }
    const invoice = await transaction.invoice.findUnique({ where: { id: invoiceId } });
    if (!invoice) throw notFound('Invoice');
    if (invoice.status === 'VOID' || invoice.status === 'PAID') throw conflict('Invoice does not accept payments');
    if (invoice.currency !== request.body.currency) throw conflict('Payment currency must match invoice currency');
    const amount = new Prisma.Decimal(request.body.amount);
    const balance = invoice.total.minus(invoice.paidAmount);
    if (amount.greaterThan(balance)) throw conflict('Payment exceeds outstanding balance');
    const paidAmount = invoice.paidAmount.plus(amount);
    const status = paidAmount.equals(invoice.total) ? 'PAID' : 'PARTIALLY_PAID';
    const created = await transaction.payment.create({ data: { invoiceId: invoice.id, amount, currency: request.body.currency, method: request.body.method, reference: request.body.reference, idempotencyKey: request.body.idempotencyKey, receivedById: request.auth!.id } });
    await transaction.invoice.update({ where: { id: invoice.id }, data: { paidAmount, status } });
    if (status === 'PAID') {
      const visits = await transaction.invoiceItem.findMany({ where: { invoiceId: invoice.id, containerVisitId: { not: null } }, select: { containerVisitId: true } });
      await transaction.containerVisit.updateMany({ where: { id: { in: visits.flatMap((item) => item.containerVisitId ? [item.containerVisitId] : []) } }, data: { paymentStatus: 'CLEARED' } });
    }
    await transaction.outboxEvent.create({ data: { aggregateType: 'Invoice', aggregateId: invoice.id, eventType: 'invoice.paid', organizationId: invoice.organizationId, payload: { invoiceId: invoice.id, paymentId: created.id, amount: amount.toString(), status } } });
    return created;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  await writeAudit({ actor: request.auth!, action: 'invoice.payment', entityType: 'Payment', entityId: payment.id, newValue: { amount: payment.amount.toString(), reference: payment.reference }, requestId: request.requestId });
  response.status(201).json({ data: payment });
}));
