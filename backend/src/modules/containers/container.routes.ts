import { Router } from 'express';
import { asyncHandler, validate } from '../../common/http.ts';
import { requirePermission, organizationScope } from '../../middlewares/authorize.ts';
import { createContainerSchema, idParamSchema, slotAssignmentSchema, transitionSchema } from './container.validation.ts';
import { assignOrRelocateSlot, createContainer, getContainerVisit, listContainers, transitionContainer } from './container.service.ts';
import { recommendSlots } from '../yard/yard.service.ts';

export const containerRouter = Router();

containerRouter.get('/', requirePermission('container.read'), asyncHandler(async (request, response) => {
  response.json({ data: await listContainers(request.query, organizationScope(request)) });
}));

containerRouter.post('/', requirePermission('container.create'), validate(createContainerSchema), asyncHandler(async (request, response) => {
  const visit = await createContainer(request.body, request.auth!, request.requestId);
  response.status(201).json({ data: visit });
}));

containerRouter.get('/:id', requirePermission('container.read'), validate(idParamSchema, 'params'), asyncHandler(async (request, response) => {
  response.json({ data: await getContainerVisit(request.params.id as string, organizationScope(request)) });
}));

containerRouter.get('/:id/slot-recommendations', requirePermission('yard.read'), validate(idParamSchema, 'params'), asyncHandler(async (request, response) => {
  await getContainerVisit(request.params.id as string, organizationScope(request));
  response.json({ data: await recommendSlots(request.params.id as string) });
}));

containerRouter.post('/:id/transition', requirePermission('container.update'), validate(idParamSchema, 'params'), validate(transitionSchema), asyncHandler(async (request, response) => {
  response.json({ data: await transitionContainer(request.params.id as string, request.body.nextStatus, request.body.reason, request.auth!, request.requestId) });
}));

for (const [path, nextStatus, permission] of [
  ['discharge', 'DISCHARGED', 'container.move'],
  ['request-release', 'RELEASED', 'container.release'],
  ['release', 'RELEASED', 'container.release'],
] as const) {
  containerRouter.post(`/:id/${path}`, requirePermission(permission), validate(idParamSchema, 'params'), asyncHandler(async (request, response) => {
    response.json({ data: await transitionContainer(request.params.id as string, nextStatus, request.body?.reason, request.auth!, request.requestId) });
  }));
}

containerRouter.post('/:id/assign-slot', requirePermission('yard.assign'), validate(idParamSchema, 'params'), validate(slotAssignmentSchema), asyncHandler(async (request, response) => {
  response.status(201).json({ data: await assignOrRelocateSlot(request.params.id as string, request.body.slotId, request.body.reason, request.auth!, request.requestId) });
}));

containerRouter.post('/:id/relocate', requirePermission('yard.relocate'), validate(idParamSchema, 'params'), validate(slotAssignmentSchema), asyncHandler(async (request, response) => {
  response.status(201).json({ data: await assignOrRelocateSlot(request.params.id as string, request.body.slotId, request.body.reason, request.auth!, request.requestId) });
}));
