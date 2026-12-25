import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import app from './app';
import { memoryReports, resetReports } from './store/memoryReports';
import { StorageError } from './store/types';

const valid = { type: '무단투기', content: '골목에 쓰레기가 쌓여 있어요', address: '대전 서구 둔산동 1' };

beforeEach(() => {
  resetReports(); // 테스트끼리 데이터가 섞이지 않게 매번 비운다
});

// ---- 로드맵의 필수 테스트 3개 ----

describe('필수 1: 제보가 저장되는가', () => {
  it('POST → 201, 서버가 id·status·createdAt을 채움, urgency는 무시', async () => {
    const res = await request(app)
      .post('/api/reports')
      .send({ ...valid, urgency: 3 });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 1, ...valid, status: '접수' });
    expect(typeof res.body.createdAt).toBe('string');
    expect(res.body).not.toHaveProperty('urgency');

    const saved = await request(app).get('/api/reports/1');
    expect(saved.status).toBe(200);
    expect(saved.body.content).toBe(valid.content);
  });
});

describe('필수 2: 빈 내용은 거부되는가', () => {
  it.each(['', '   '])('content가 "%s"이면 400', async (content) => {
    const res = await request(app).post('/api/reports').send({ ...valid, content });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTypeOf('string');
  });
});

describe('필수 3: 상태가 바뀌는가', () => {
  it('PATCH → 바뀐 Report, 역방향(완료 → 접수)도 허용', async () => {
    await request(app).post('/api/reports').send(valid);

    const done = await request(app).patch('/api/reports/1').send({ status: '완료' });
    expect(done.status).toBe(200);
    expect(done.body.status).toBe('완료');

    const back = await request(app).patch('/api/reports/1').send({ status: '접수' });
    expect(back.status).toBe(200);
    expect(back.body.status).toBe('접수');
  });
});

// ---- API.md의 나머지 규칙 ----

describe('POST /api/reports 검사', () => {
  it('address가 공백이면 400', async () => {
    const res = await request(app).post('/api/reports').send({ ...valid, address: ' ' });
    expect(res.status).toBe(400);
  });

  it('type이 4종이 아니면 400', async () => {
    const res = await request(app).post('/api/reports').send({ ...valid, type: '쓰레기' });
    expect(res.status).toBe(400);
  });

  it('JSON 형식이 깨지면 400 + { error }', async () => {
    const res = await request(app)
      .post('/api/reports')
      .set('Content-Type', 'application/json')
      .send('{"type": ');
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTypeOf('string');
  });
});

describe('GET /api/reports 필터', () => {
  beforeEach(async () => {
    await request(app).post('/api/reports').send(valid);
    await request(app).post('/api/reports').send({ ...valid, type: '오배출' });
  });

  it('조건이 없거나 빈 값이면 전체, 최신순', async () => {
    const res = await request(app).get('/api/reports').query({ type: '', status: '' });
    expect(res.status).toBe(200);
    expect(res.body.map((r: { id: number }) => r.id)).toEqual([2, 1]);
  });

  it('type으로 거르기', async () => {
    const res = await request(app).get('/api/reports').query({ type: '오배출' });
    expect(res.body).toHaveLength(1);
    expect(res.body[0].type).toBe('오배출');
  });

  it('없는 type/status 값이면 400', async () => {
    expect((await request(app).get('/api/reports').query({ type: '무단투귀' })).status).toBe(400);
    expect((await request(app).get('/api/reports').query({ status: '끝' })).status).toBe(400);
  });
});

describe('GET·PATCH /api/reports/:id 오류', () => {
  it('없는 id면 404', async () => {
    expect((await request(app).get('/api/reports/99')).status).toBe(404);
    expect((await request(app).patch('/api/reports/99').send({ status: '완료' })).status).toBe(404);
  });

  it('id 형식이 틀리면 400', async () => {
    expect((await request(app).get('/api/reports/abc')).status).toBe(400);
    expect((await request(app).patch('/api/reports/0').send({ status: '완료' })).status).toBe(400);
  });

  it('PATCH body가 비었거나 status가 틀리면 400', async () => {
    await request(app).post('/api/reports').send(valid);
    expect((await request(app).patch('/api/reports/1').send({})).status).toBe(400);
    expect((await request(app).patch('/api/reports/1').send({ status: '끝남' })).status).toBe(400);
  });
});

// ---- 사진·좌표 공개 규칙 (번호만 아는 사람에게 남의 좌표가 보이면 안 된다) ----

describe('좌표와 viewToken', () => {
  const located = { ...valid, lat: 36.3504, lng: 127.3845 };

  it('등록 응답에만 viewToken이 있고, 제보마다 다르다', async () => {
    const first = await request(app).post('/api/reports').send(located);
    const second = await request(app).post('/api/reports').send(located);
    expect(first.body).toMatchObject({ lat: located.lat, lng: located.lng });
    expect(first.body.viewToken.length).toBeGreaterThanOrEqual(32);
    expect(first.body.viewToken).not.toBe(second.body.viewToken);
  });

  it('열쇠가 맞을 때만 좌표를 준다. 없거나 틀리면 좌표만 빼고 200', async () => {
    const mine = (await request(app).post('/api/reports').send(located)).body.viewToken;
    const other = (await request(app).post('/api/reports').send(located)).body.viewToken;

    const ok = await request(app).get('/api/reports/1').set('X-Report-Token', mine);
    expect(ok.body).toMatchObject({ lat: located.lat, lng: located.lng });

    const noToken = await request(app).get('/api/reports/1');
    const wrong = await request(app).get('/api/reports/1').set('X-Report-Token', other);
    for (const res of [noToken, wrong]) {
      expect(res.status).toBe(200);
      expect(res.body.content).toBe(valid.content);
      expect(res.body).not.toHaveProperty('lat');
      expect(res.body).not.toHaveProperty('lng');
    }
  });

  it('목록·상세·상태 변경 응답에는 열쇠가 없고, 목록·상태 변경에는 좌표도 없다', async () => {
    const token = (await request(app).post('/api/reports').send(located)).body.viewToken;
    const list = await request(app).get('/api/reports').set('X-Report-Token', token);
    const detail = await request(app).get('/api/reports/1').set('X-Report-Token', token);
    const patched = await request(app)
      .patch('/api/reports/1')
      .set('X-Report-Token', token)
      .send({ status: '완료' });

    for (const res of [list, detail, patched]) expect(res.text).not.toMatch(/viewToken/i);
    for (const res of [list, patched]) expect(res.text).not.toMatch(/"(lat|lng)"/);
  });

  it('좌표가 하나만 오면 둘 다 버리고 접수한다', async () => {
    const res = await request(app).post('/api/reports').send({ ...valid, lat: 36.35 });
    expect(res.status).toBe(201);
    expect(res.body).not.toHaveProperty('lat');
    expect(res.body).not.toHaveProperty('lng');
  });

  it.each([
    { lat: 91, lng: 127 },
    { lat: 36, lng: -181 },
    { lat: '36.35', lng: 127 },
  ])('좌표가 잘못되면 400: %o', async (bad) => {
    const res = await request(app).post('/api/reports').send({ ...valid, ...bad });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTypeOf('string');
  });
});

describe('updatedAt', () => {
  it('바꾼 적이 없으면 없고, 상태를 바꾸면 생긴다', async () => {
    const created = await request(app).post('/api/reports').send(valid);
    expect(created.body).not.toHaveProperty('updatedAt');

    await request(app).patch('/api/reports/1').send({ status: '처리중' });
    const saved = await request(app).get('/api/reports/1');
    expect(new Date(saved.body.updatedAt).toISOString()).toBe(saved.body.updatedAt);
  });
});

describe('저장소에 연결하지 못했을 때', () => {
  it('503과 한국어 안내를 주고, 자세한 오류 내용은 숨긴다', async () => {
    const list = vi.spyOn(memoryReports, 'list').mockRejectedValueOnce(new StorageError('fetch failed'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(app).get('/api/reports');
    list.mockRestore();
    log.mockRestore();

    expect(res.status).toBe(503);
    expect(res.body.error).toContain('다시 시도해 주세요');
    expect(res.text).not.toContain('fetch failed');
  });
});
