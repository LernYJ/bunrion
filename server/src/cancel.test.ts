import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import app from './app';
import { setAdminAuth } from './auth/adminAuth';
import { DEMO_EMAIL, DEMO_PASSWORD, demoAuth } from './auth/demoAuth';
import { resetReports } from './store/memoryReports';

describe('접수 취소', () => {
  let admin = '';
  let mine = '';
  let other = '';
  const cancel = (id: number | string, viewToken?: string) => {
    const req = request(app).post(`/api/reports/${id}/cancel`);
    return viewToken ? req.set('X-Report-Token', viewToken) : req;
  };
  const setStatus = (id: number, status: string) =>
    request(app).patch(`/api/reports/${id}`).set('Authorization', admin).send({ status });
  const setInvalid = (id: number, isInvalid: boolean) =>
    request(app).patch(`/api/reports/${id}/invalid`).set('Authorization', admin).send({ isInvalid });
  const listIds = async (query = {}) =>
    (await request(app).get('/api/reports').query(query).set('Authorization', admin)).body.map(
      (report: { id: number }) => report.id,
    );

  beforeEach(async () => {
    resetReports();
    setAdminAuth(demoAuth);
    admin = `Bearer ${await demoAuth.login(DEMO_EMAIL, DEMO_PASSWORD)}`;
    const create = async (content: string) =>
      (await request(app).post('/api/reports').send({ type: '기타', content, address: '둔산동 1' })).body.viewToken;
    mine = await create('내 제보');
    other = await create('다른 제보');
  });

  it('제보한 사람이 취소하면 목록에서 빠지고, 번호로 조회하면 표시가 보인다', async () => {
    const res = await cancel(1, mine);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 1, isCanceled: true, status: '접수' });
    expect(res.text).not.toMatch(/viewToken/i);
    expect(await listIds()).toEqual([2]);
    expect(await listIds({ invalid: 'true' })).toEqual([]);
    expect((await request(app).get('/api/reports/1')).body.isCanceled).toBe(true);
    expect((await request(app).get('/api/reports/2')).body).not.toHaveProperty('isCanceled');
  });

  it('두 번 눌러도 오류가 아니다', async () => {
    await cancel(1, mine);
    expect((await cancel(1, mine)).status).toBe(200);
  });

  it('열쇠가 없거나 다른 제보의 열쇠, 담당자 토큰으로는 취소할 수 없다', async () => {
    expect((await cancel(1)).status).toBe(403);
    expect((await cancel(1, other)).status).toBe(403);
    expect((await cancel(1).set('Authorization', admin)).status).toBe(403);
    expect(await listIds()).toEqual([2, 1]);
  });

  it('처리를 시작했거나 반려된 제보는 409', async () => {
    await setStatus(1, '처리중');
    expect((await cancel(1, mine)).status).toBe(409);
    await setStatus(1, '완료');
    expect((await cancel(1, mine)).status).toBe(409);
    await setInvalid(2, true);
    expect((await cancel(2, other)).status).toBe(409);
    expect((await request(app).get('/api/reports/1')).body).not.toHaveProperty('isCanceled');
  });

  it('취소한 제보는 담당자가 상태를 바꾸거나 반려할 수 없다', async () => {
    await cancel(1, mine);
    expect((await setStatus(1, '처리중')).status).toBe(409);
    expect((await setInvalid(1, true)).status).toBe(409);
    expect((await request(app).get('/api/reports/1')).body).toMatchObject({ status: '접수', isCanceled: true });
  });

  it('틀린 번호는 400, 없는 번호는 404', async () => {
    expect((await cancel('abc', mine)).status).toBe(400);
    expect((await cancel(99, mine)).status).toBe(404);
  });

  it('제보할 때 isCanceled를 보내도 무시한다', async () => {
    const res = await request(app)
      .post('/api/reports')
      .send({ type: '기타', content: 'a', address: '둔산동 1', isCanceled: true });
    expect(res.body).not.toHaveProperty('isCanceled');
  });
});
