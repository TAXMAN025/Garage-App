import { isAllowed } from './auth.guard.js';

describe('role policy', () => {
  it('lets app roles through only when listed', () => {
    expect(isAllowed({ typ: 'user', sub: 'u', role: 'customer' }, ['customer'])).toBe(true);
    expect(isAllowed({ typ: 'user', sub: 'u', role: 'mechanic' }, ['customer'])).toBe(false);
    expect(isAllowed({ typ: 'user', sub: 'u', role: 'customer' }, ['admin'])).toBe(false);
  });

  it('treats admin as any staff role and super_admin as every admin role', () => {
    expect(isAllowed({ typ: 'admin', sub: 'a', role: 'support' }, ['admin'])).toBe(true);
    expect(isAllowed({ typ: 'admin', sub: 'a', role: 'support' }, ['finance'])).toBe(false);
    expect(isAllowed({ typ: 'admin', sub: 'a', role: 'super_admin' }, ['finance'])).toBe(true);
    expect(isAllowed({ typ: 'admin', sub: 'a', role: 'super_admin' }, ['customer'])).toBe(false);
  });
});
