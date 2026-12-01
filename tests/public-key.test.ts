import { describe, expect, it } from 'vitest';
import { assertPublicKey } from '../vite.config';

const jwt = (role: string) => `x.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.y`;

describe('website build refuses secret Supabase keys', () => {
  it('accepts the publishable or anon key', () => {
    expect(() => assertPublicKey('sb_publishable_abc123')).not.toThrow();
    expect(() => assertPublicKey(jwt('anon'))).not.toThrow();
    expect(() => assertPublicKey(undefined)).not.toThrow();
  });
  it('rejects secret and service_role keys', () => {
    expect(() => assertPublicKey('sb_secret_abc123')).toThrow(/SECRET/);
    expect(() => assertPublicKey(jwt('service_role'))).toThrow(/service_role/);
  });
});
