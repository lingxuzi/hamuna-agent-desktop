import { it, expect } from 'vitest';
it('probe importOriginal shape', async () => {
  const mod = await import('undici');
  console.log('toStringTag:', (mod as any)[Symbol.toStringTag]);
  console.log('fetch desc writable:', JSON.stringify(Object.getOwnPropertyDescriptor(mod, 'fetch') ?? 'none'));
});
