import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_PHOTO_BYTES } from '../../shared/types';
import app from './app';
import { setAdminAuth } from './auth/adminAuth';
import { DEMO_EMAIL, DEMO_PASSWORD, demoAuth } from './auth/demoAuth';
import { resetPhotos } from './store/memoryPhotos';
import { memoryReports, resetReports } from './store/memoryReports';
import { StorageError } from './store/types';

// 최소 유효 JPEG 헤더(FF D8 FF E0) + 종료 마커(FF D9)
const MINIMAL_JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9,
]);

const validReport = {
  type: '무단투기',
  content: '골목 입구에 쓰레기가 쌓여 있어요',
  address: '대전 서구 둔산동 100',
};

let adminBearer = '';

beforeEach(async () => {
  resetReports();
  resetPhotos();
  setAdminAuth(demoAuth);
  adminBearer = `Bearer ${await demoAuth.login(DEMO_EMAIL, DEMO_PASSWORD)}`;
});

describe('POST /api/photos 및 제보 사진 연동', () => {
  it('1) 정상 JPEG 1장 업로드 후 제보 등록·상세(photoUrls)·목록(photoCount) 확인', async () => {
    const upload = await request(app)
      .post('/api/photos')
      .set('Content-Type', 'image/jpeg')
      .send(MINIMAL_JPEG);

    expect(upload.status).toBe(201);
    expect(typeof upload.body.photoId).toBe('string');
    expect(upload.body.photoId.length).toBeGreaterThan(0);

    const created = await request(app)
      .post('/api/reports')
      .send({ ...validReport, photoIds: [upload.body.photoId] });

    expect(created.status).toBe(201);
    expect(created.body.photoCount).toBe(1);
    expect(created.body.photoUrls).toHaveLength(1);

    // 제보한 사람(X-Report-Token)은 상세에서 photoUrls를 받고 실제 JPEG를 조회할 수 있다
    const ownerDetail = await request(app)
      .get(`/api/reports/${created.body.id}`)
      .set('X-Report-Token', created.body.viewToken);
    expect(ownerDetail.status).toBe(200);
    expect(ownerDetail.body.photoCount).toBe(1);
    expect(ownerDetail.body.photoUrls).toHaveLength(1);

    const imgRes = await request(app).get(ownerDetail.body.photoUrls[0]);
    expect(imgRes.status).toBe(200);
    expect(imgRes.headers['content-type']).toContain('image/jpeg');

    // 토큰이 없는 상세 요청에는 photoCount만 주고 photoUrls는 뺀다
    const publicDetail = await request(app).get(`/api/reports/${created.body.id}`);
    expect(publicDetail.status).toBe(200);
    expect(publicDetail.body.photoCount).toBe(1);
    expect(publicDetail.body).not.toHaveProperty('photoUrls');

    // 목록에는 photoCount만 넣고 photoUrls는 넣지 않는다 (담당자 토큰 필요)
    const list = await request(app).get('/api/reports').set('Authorization', adminBearer);
    expect(list.status).toBe(200);
    expect(list.body[0].photoCount).toBe(1);
    expect(list.body[0]).not.toHaveProperty('photoUrls');
  });

  it('2) 사진이 아닌 파일(PNG·텍스트·빈 본문)은 Content-Type과 무관하게 400', async () => {
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const fakeJpeg = await request(app)
      .post('/api/photos')
      .set('Content-Type', 'image/jpeg')
      .send(pngHeader);
    expect(fakeJpeg.status).toBe(400);
    expect(fakeJpeg.body.error).toBeTypeOf('string');

    const textBody = await request(app)
      .post('/api/photos')
      .set('Content-Type', 'text/plain')
      .send('not a photo');
    expect(textBody.status).toBe(400);
    expect(textBody.body.error).toBeTypeOf('string');

    const emptyBody = await request(app)
      .post('/api/photos')
      .set('Content-Type', 'image/jpeg')
      .send(Buffer.alloc(0));
    expect(emptyBody.status).toBe(400);
    expect(emptyBody.body.error).toBeTypeOf('string');
  });

  it('3) 3MB를 초과하는 너무 큰 파일은 413', async () => {
    const oversized = Buffer.alloc(MAX_PHOTO_BYTES + 1, 0);
    oversized[0] = 0xff;
    oversized[1] = 0xd8;
    oversized[2] = 0xff;

    const res = await request(app)
      .post('/api/photos')
      .set('Content-Type', 'image/jpeg')
      .send(oversized);

    expect(res.status).toBe(413);
    expect(res.body.error).toBeTypeOf('string');
  });

  it('4) 사진 4장을 첨부하면 400', async () => {
    const ids: string[] = [];
    for (let i = 0; i < 4; i++) {
      const res = await request(app)
        .post('/api/photos')
        .set('Content-Type', 'image/jpeg')
        .send(MINIMAL_JPEG);
      ids.push(res.body.photoId);
    }

    const res = await request(app)
      .post('/api/reports')
      .send({ ...validReport, photoIds: ids });

    expect(res.status).toBe(400);
    expect(res.body.error).toBeTypeOf('string');
  });

  it('5) 없는 photoId 또는 이미 다른 제보에 쓴 photoId는 400', async () => {
    const missing = await request(app)
      .post('/api/reports')
      .send({ ...validReport, photoIds: ['00000000-0000-4000-8000-000000000000'] });
    expect(missing.status).toBe(400);
    expect(missing.body.error).toBeTypeOf('string');

    const upload = await request(app)
      .post('/api/photos')
      .set('Content-Type', 'image/jpeg')
      .send(MINIMAL_JPEG);
    const first = await request(app)
      .post('/api/reports')
      .send({ ...validReport, photoIds: [upload.body.photoId] });
    expect(first.status).toBe(201);

    const reused = await request(app)
      .post('/api/reports')
      .send({ ...validReport, photoIds: [upload.body.photoId] });
    expect(reused.status).toBe(400);
    expect(reused.body.error).toBeTypeOf('string');
  });

  it('6) 제보 저장이 실패하면 같은 사진으로 다시 제출할 수 있다', async () => {
    const upload = await request(app)
      .post('/api/photos')
      .set('Content-Type', 'image/jpeg')
      .send(MINIMAL_JPEG);
    const body = { ...validReport, photoIds: [upload.body.photoId] };

    vi.spyOn(memoryReports, 'create').mockRejectedValueOnce(new StorageError('DB 끊김'));
    const failed = await request(app).post('/api/reports').send(body);
    expect(failed.status).toBe(503);

    const retried = await request(app).post('/api/reports').send(body);
    expect(retried.status).toBe(201);
  });
});
