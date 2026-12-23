import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { serveClient } from './serveClient';

describe('serveClient (배포용 화면 보여 주기)', () => {
  let dir: string;
  const app = express();

  beforeAll(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'bunrion-'));
    writeFileSync(path.join(dir, 'index.html'), '<div id="root"></div>');
    writeFileSync(path.join(dir, 'main.js'), 'console.log(1)');
    app.get('/api/health', (_req, res) => {
      res.json({ ok: true });
    });
    serveClient(app, dir);
  });

  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it.each(['/', '/report', '/admin/reports/3'])('화면 주소 %s는 새로고침해도 index.html', async (url) => {
    const res = await request(app).get(url);
    expect(res.status).toBe(200);
    expect(res.text).toContain('id="root"');
  });

  it('실제 파일은 그대로 보낸다', async () => {
    const res = await request(app).get('/main.js');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('javascript');
  });

  it('API는 가로채지 않고, 없는 API와 없는 파일은 404', async () => {
    expect((await request(app).get('/api/health')).body).toEqual({ ok: true });
    expect((await request(app).get('/api/nope')).status).toBe(404);
    expect((await request(app).get('/nope.js')).status).toBe(404);
  });

  it('화면 폴더가 없으면 아무 일도 하지 않는다', () => {
    expect(serveClient(express(), path.join(dir, 'none'))).toBe(false);
  });
});
