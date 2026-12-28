import express from 'express';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSupabaseReports } from './supabaseReports';
import { StorageError } from './types';

// 진짜 Supabase 대신 정해 둔 답만 주는 가짜 서버로 확인한다 → CI에 비밀 키가 필요 없다
describe('Supabase 저장', () => {
  const row = {
    id: 1,
    type: '무단투기',
    content: '내용',
    address: '주소',
    status: '접수',
    createdAt: '2026-12-24T06:00:00.123456+00:00',
    updatedAt: null,
    urgency: null,
    lat: null,
    lng: null,
    photoIds: null,
    isInvalid: false,
    isCanceled: false,
    viewTokenHash: null,
  };
  let server: Server;
  let store: ReturnType<typeof createSupabaseReports>;

  beforeAll(async () => {
    const fake = express();
    fake.get('/rest/v1/reports', (_req, res) => {
      res.json([row]);
    });
    fake.post('/rest/v1/reports', (_req, res) => {
      res.status(403).json({ message: 'permission denied for table reports', code: '42501' });
    });
    server = createServer(fake);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    store = createSupabaseReports(`http://127.0.0.1:${port}`, 'sb_secret_test');
  });

  afterAll(() => {
    server.close();
  });

  it('DB의 null은 빼고, 시각은 약속한 모양(...Z)으로 바꾼다', async () => {
    const report = await store.find(1);
    expect(report?.createdAt).toBe('2026-12-24T06:00:00.123Z');
    expect(JSON.parse(JSON.stringify(report))).not.toHaveProperty('lat');
    expect(JSON.parse(JSON.stringify(report))).not.toHaveProperty('updatedAt');
  });

  it('DB가 거절하면 StorageError를 던진다', async () => {
    const data = { type: '기타', content: 'a', address: 'b', viewTokenHash: 'c' } as const;
    await expect(store.create(data)).rejects.toBeInstanceOf(StorageError);
  });
});
