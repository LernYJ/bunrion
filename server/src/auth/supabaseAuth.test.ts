import express from 'express';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createSupabaseAuth } from './supabaseAuth';
import { AuthUnavailableError } from './types';

// 진짜 Supabase 대신 정해 둔 답만 주는 가짜 서버로 확인한다 → CI에 비밀 키가 필요 없다
describe('Supabase 담당자 로그인', () => {
  const admin = { id: 'a', app_metadata: { role: 'admin' } };
  // 누군가 가입해서 스스로 admin이라고 적은 계정. user_metadata는 본인이 바꿀 수 있다
  const visitor = { id: 'b', app_metadata: { provider: 'email' }, user_metadata: { role: 'admin' } };

  let server: Server;
  let auth: ReturnType<typeof createSupabaseAuth>;

  beforeAll(async () => {
    const fake = express();
    fake.use(express.json());
    fake.post('/auth/v1/token', (req, res) => {
      const { email, password } = req.body;
      if (email === 'busy@test.kr') {
        res.status(429).json({ error_code: 'over_request_rate_limit', msg: 'Request rate limit reached' });
      } else if (email === 'badkey@test.kr') {
        res.status(401).json({ message: 'Invalid API key' });
      } else if (password !== 'right') {
        res.status(400).json({ error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
      } else {
        const user = email === 'admin@test.kr' ? admin : visitor;
        res.json({ access_token: `${user.id}-token`, refresh_token: 'r', expires_in: 3600, token_type: 'bearer', user });
      }
    });
    fake.get('/auth/v1/user', (req, res) => {
      const token = req.get('Authorization');
      if (token === 'Bearer a-token') res.json(admin);
      else if (token === 'Bearer b-token') res.json(visitor);
      else res.status(403).json({ error_code: 'bad_jwt', msg: 'invalid JWT' });
    });
    server = createServer(fake);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    auth = createSupabaseAuth(`http://127.0.0.1:${port}`, 'sb_secret_test');
  });

  afterAll(() => {
    server.close();
  });

  it('담당자는 토큰을 받고, 그 토큰이 통한다', async () => {
    const token = await auth.login('admin@test.kr', 'right');
    expect(token).toBe('a-token');
    expect(await auth.verify(token as string)).toBe(true);
  });

  it('비밀번호나 토큰이 틀리면 null / false', async () => {
    expect(await auth.login('admin@test.kr', 'wrong')).toBeNull();
    expect(await auth.verify('wrong')).toBe(false);
  });

  it('가입만 한 사람은 로그인도, 토큰 사용도 안 된다', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await auth.login('visitor@test.kr', 'right')).toBeNull();
    expect(await auth.verify('b-token')).toBe(false);
    log.mockRestore();
  });

  it('요청 제한, 키 오류, 연결 실패는 "비밀번호가 틀렸다"고 하지 않는다', async () => {
    await expect(auth.login('busy@test.kr', 'right')).rejects.toBeInstanceOf(AuthUnavailableError);
    await expect(auth.login('badkey@test.kr', 'right')).rejects.toBeInstanceOf(AuthUnavailableError);
    const offline = createSupabaseAuth('http://127.0.0.1:1', 'sb_secret_test');
    await expect(offline.verify('a-token')).rejects.toBeInstanceOf(AuthUnavailableError);
  });
});
