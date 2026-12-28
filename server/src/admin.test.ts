import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from './app';
import { lockedAuth, setAdminAuth } from './auth/adminAuth';
import { DEMO_EMAIL, DEMO_PASSWORD, demoAuth } from './auth/demoAuth';
import { MAX_TRIES, resetLoginLimiter, startLogin, WINDOW_MS } from './auth/loginLimiter';
import { AuthUnavailableError } from './auth/types';
import { resetReports } from './store/memoryReports';

const located = {
  type: '무단투기',
  content: '골목에 쓰레기가 쌓여 있어요',
  address: '대전 서구 둔산동 1',
  lat: 36.3504,
  lng: 127.3845,
};

const login = (password = DEMO_PASSWORD) =>
  request(app).post('/api/admin/login').send({ email: DEMO_EMAIL, password });

/** 로그인해서 Authorization 헤더에 넣을 값을 돌려준다 */
const bearer = async () => `Bearer ${(await login()).body.accessToken}`;

beforeEach(() => {
  resetReports();
  resetLoginLimiter();
  setAdminAuth(demoAuth); // 테스트는 키 없이 시연 계정으로 돈다
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('POST /api/admin/login', () => {
  it('맞으면 200과 accessToken', async () => {
    const res = await login();
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTypeOf('string');
  });

  it('비밀번호나 이메일이 틀리면 같은 문장으로 401', async () => {
    const wrongPassword = await login('틀린 비밀번호');
    const wrongEmail = await request(app)
      .post('/api/admin/login')
      .send({ email: 'x@bunrion.kr', password: DEMO_PASSWORD });
    expect([wrongPassword.status, wrongEmail.status]).toEqual([401, 401]);
    expect(wrongPassword.body).toEqual(wrongEmail.body);
  });

  it.each([{}, { email: DEMO_EMAIL }, { email: ' ', password: 'a' }, { email: 1, password: 2 }])(
    '빈 칸이 있으면 400: %o',
    async (body) => {
      expect((await request(app).post('/api/admin/login').send(body)).status).toBe(400);
    },
  );

  it('로그인 서버에 연결하지 못하면 401이 아니라 503', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(demoAuth, 'login').mockRejectedValueOnce(new AuthUnavailableError('fetch failed'));
    const res = await login();
    expect(res.status).toBe(503);
    expect(res.text).not.toContain('fetch failed');
  });
});

describe('로그인 횟수 제한', () => {
  it(`${MAX_TRIES}번 틀리면 맞는 비밀번호도 429, Retry-After를 알려 준다`, async () => {
    for (let i = 0; i < MAX_TRIES; i++) expect((await login('틀림')).status).toBe(401);
    const blocked = await login();
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    expect(blocked.body.error).toBeTypeOf('string');
  });

  it('한꺼번에 보내도 정해진 횟수만 통과한다', async () => {
    const results = await Promise.all(Array.from({ length: 12 }, () => login('틀림')));
    expect(results.filter((res) => res.status === 401)).toHaveLength(MAX_TRIES);
  });

  it('이미 로그인한 담당자는 막히지 않는다', async () => {
    const token = await bearer();
    for (let i = 0; i <= MAX_TRIES; i++) await login('틀림');
    expect((await request(app).get('/api/reports').set('Authorization', token)).status).toBe(200);
  });

  it('성공하면 다시 처음부터 센다', async () => {
    for (let i = 0; i < MAX_TRIES - 1; i++) await login('틀림');
    expect((await login()).status).toBe(200);
    expect((await login('틀림')).status).toBe(401);
    expect((await login()).status).toBe(200);
  });

  it('1분이 지나면 풀린다. 막힌 동안 더 눌러도 길어지지 않는다', () => {
    for (let i = 0; i < MAX_TRIES; i++) expect(startLogin('a', 0)).toBe(0);
    expect(startLogin('a', WINDOW_MS - 1)).toBe(1);
    expect(startLogin('a', WINDOW_MS)).toBe(0);
  });

  it('Azure에서는 Client-IP로 사람을 구별한다 (포트가 달라도 같은 사람)', async () => {
    vi.stubEnv('WEBSITE_SITE_NAME', 'bunrion');
    for (let i = 0; i < MAX_TRIES; i++) await login('틀림').set('Client-IP', `1.2.3.4:${5000 + i}`);
    expect((await login().set('Client-IP', '1.2.3.4:9999')).status).toBe(429);
    expect((await login().set('Client-IP', '5.6.7.8:5000')).status).toBe(200);
  });

  it('Azure가 아니면 Client-IP를 믿지 않는다', async () => {
    vi.stubEnv('WEBSITE_SITE_NAME', '');
    for (let i = 0; i < MAX_TRIES; i++) await login('틀림').set('Client-IP', `1.2.3.${i}`);
    expect((await login().set('Client-IP', '9.9.9.9')).status).toBe(429);
  });
});

describe('시연 계정은 배포에서 켜지지 않는다', () => {
  it('키도 없고 dev.ts도 거치지 않으면 시연 계정으로 로그인할 수 없다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const demoToken = await bearer();
    setAdminAuth(lockedAuth); // adminAuth.ts의 기본값
    expect((await login()).status).toBe(503);
    expect((await request(app).get('/api/reports').set('Authorization', demoToken)).status).toBe(401);
  });

  it('demoAuth.ts는 dev.ts와 테스트에서만 부르고, 배포 묶음에서 빠져 있다', () => {
    const users = readdirSync('src', { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
      .filter((file) => /from '.*(demoAuth|\/dev)'/.test(readFileSync(path.join('src', file), 'utf8')));
    expect(users).toEqual(['dev.ts']);

    const buildConfig = readFileSync('tsconfig.build.json', 'utf8');
    expect(buildConfig).toContain('"src/dev.ts"');
    expect(buildConfig).toContain('"src/auth/demoAuth.ts"');
  });
});

describe('담당자만 할 수 있는 일', () => {
  beforeEach(async () => {
    await request(app).post('/api/reports').send(located);
  });

  it('토큰이 없으면 목록과 상태 변경은 401이고, 상태도 그대로다', async () => {
    const list = await request(app).get('/api/reports');
    const patched = await request(app).patch('/api/reports/1').send({ status: '완료' });
    expect([list.status, patched.status]).toEqual([401, 401]);
    expect(list.text).not.toContain(located.address);
    expect((await request(app).get('/api/reports/1')).body.status).toBe('접수');
  });

  it('제보한 사람의 열쇠(viewToken)로는 목록과 상태 변경을 할 수 없다', async () => {
    const { viewToken } = (await request(app).post('/api/reports').send(located)).body;
    const list = await request(app).get('/api/reports').set('X-Report-Token', viewToken);
    const patched = await request(app)
      .patch('/api/reports/2')
      .set('X-Report-Token', viewToken)
      .send({ status: '완료' });
    expect([list.status, patched.status]).toEqual([401, 401]);
  });

  it('담당자가 아니면 없는 번호나 틀린 값이어도 401이 먼저다', async () => {
    expect((await request(app).patch('/api/reports/99').send({})).status).toBe(401);
    expect((await request(app).get('/api/reports').query({ type: '없음' })).status).toBe(401);
  });

  it.each(['Bearer wrong', 'Bearer ', 'wrong', 'Basic YTpi'])(
    '토큰이 틀리면 목록과 상태 변경은 401이고, 상태도 그대로다: "%s"',
    async (value) => {
      const list = await request(app).get('/api/reports').set('Authorization', value);
      const patched = await request(app)
        .patch('/api/reports/1')
        .set('Authorization', value)
        .send({ status: '완료' });
      expect([list.status, patched.status]).toEqual([401, 401]);
      expect(list.body).toEqual({ error: '담당자 로그인이 필요합니다.' });
      expect((await request(app).get('/api/reports/1')).body.status).toBe('접수');
    },
  );

  it('로그인하면 목록·상세·상태 변경이 200이고 좌표가 있다. 열쇠는 어디에도 없다', async () => {
    const token = await bearer();
    const list = await request(app).get('/api/reports').set('Authorization', token);
    const detail = await request(app).get('/api/reports/1').set('Authorization', token);
    const patched = await request(app)
      .patch('/api/reports/1')
      .set('Authorization', token)
      .send({ status: '처리중' });

    for (const report of [list.body[0], detail.body, patched.body]) {
      expect(report).toMatchObject({ lat: located.lat, lng: located.lng });
    }
    for (const res of [list, detail, patched]) {
      expect(res.status).toBe(200);
      expect(res.text).not.toMatch(/viewToken/i);
    }
  });

  it('번호만으로 조회하거나 토큰이 틀리면, 상세는 401이 아니라 좌표만 빼고 200', async () => {
    const noToken = await request(app).get('/api/reports/1');
    const wrong = await request(app).get('/api/reports/1').set('Authorization', 'Bearer wrong');
    for (const res of [noToken, wrong]) {
      expect(res.status).toBe(200);
      expect(res.body.content).toBe(located.content);
      expect(res.text).not.toMatch(/"(lat|lng)"/);
    }
  });
});
