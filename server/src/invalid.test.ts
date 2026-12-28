import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import app from './app';
import { setAdminAuth } from './auth/adminAuth';
import { DEMO_EMAIL, DEMO_PASSWORD, demoAuth } from './auth/demoAuth';
import { resetReports } from './store/memoryReports';

describe('잘못된 신고로 처리', () => {
  let token = '';
  const mark = (id: number | string, isInvalid: unknown) =>
    request(app).patch(`/api/reports/${id}/invalid`).set('Authorization', token).send({ isInvalid });
  const listIds = async (query = {}) =>
    (await request(app).get('/api/reports').query(query).set('Authorization', token)).body.map(
      (report: { id: number }) => report.id,
    );

  beforeEach(async () => {
    resetReports();
    setAdminAuth(demoAuth);
    token = `Bearer ${await demoAuth.login(DEMO_EMAIL, DEMO_PASSWORD)}`;
    for (const content of ['진짜 제보', '장난 제보']) {
      await request(app).post('/api/reports').send({ type: '기타', content, address: '둔산동 1' });
    }
  });

  it('목록에서 빠지고, 번호로 조회하면 표시가 보이며, 되돌릴 수 있다', async () => {
    const marked = await mark(2, true);
    expect(marked.status).toBe(200);
    expect(marked.body.isInvalid).toBe(true);
    expect(await listIds()).toEqual([1]);
    expect(await listIds({ invalid: 'true' })).toEqual([2]);

    const detail = await request(app).get('/api/reports/2');
    expect(detail.body).toMatchObject({ isInvalid: true, content: '장난 제보', status: '접수' });
    expect(detail.text).not.toMatch(/viewToken/i);

    expect((await mark(2, false)).body).not.toHaveProperty('isInvalid');
    expect(await listIds()).toEqual([2, 1]);
  });

  it('담당자가 아니면 401이고 표시되지 않는다', async () => {
    const res = await request(app).patch('/api/reports/1/invalid').send({ isInvalid: true });
    expect(res.status).toBe(401);
    expect((await request(app).get('/api/reports/1')).body).not.toHaveProperty('isInvalid');
  });

  it('틀린 값은 400, 없는 번호는 404', async () => {
    expect((await mark(1, 'true')).status).toBe(400);
    expect((await mark('abc', true)).status).toBe(400);
    expect((await mark(99, true)).status).toBe(404);
    const list = await request(app).get('/api/reports?invalid=x').set('Authorization', token);
    expect(list.status).toBe(400);
  });

  it('제보할 때 isInvalid를 보내도 무시한다', async () => {
    const res = await request(app)
      .post('/api/reports')
      .send({ type: '기타', content: 'a', address: '둔산동 1', isInvalid: true });
    expect(res.body).not.toHaveProperty('isInvalid');
  });
});
