import { describe, expect, it } from 'vitest';
import { authorizedOutboxRooms } from '../../src/infrastructure/outbox.ts';

describe('outbox authorization', () => {
  it('broadcasts global operational events only to staff roles', () => {
    const rooms = authorizedOutboxRooms(null);
    expect(rooms).toContain('role:operations');
    expect(rooms).not.toContain('role:agent');
  });

  it('adds only the owning organization to organization-scoped events', () => {
    const rooms = authorizedOutboxRooms('org-1');
    expect(rooms).toContain('organization:org-1');
    expect(rooms).not.toContain('organization:org-2');
    expect(rooms).not.toContain('role:agent');
  });
});
