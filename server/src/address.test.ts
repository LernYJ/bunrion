import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { ADDRESS_NOT_SPECIFIC, isSpecificAddress } from '../../shared/address';
import app from './app';
import { resetReports } from './store/memoryReports';

describe('제보 주소 확인', () => {
  beforeEach(() => resetReports());

  it.each([
    '둔산동 123',
    '대전 서구 둔산로 100',
    '대전 서구 둔산로100',
    '대전 서구 둔산2동 1001번지',
    '대전 중구 은행동 45-1 앞',
    '대전 유성구 대덕대로 233번길 17',
    '대전 유성구 대덕대로233번길17',
    '대전 유성구 봉명동 산 12-1',
    '대전 중구 중앙로 지하 145',
    '대전 서구 둔산로 100 (둔산아파트)',
    '둔산로 100 분리수거장 앞',
    '둔산로 100 시청 앞',
    '둔산로 100 개나리아파트',
    '대전광역시 서구 둔산동 둔산로 100',
  ])('통과: %s', (address) => {
    expect(isSpecificAddress(address)).toBe(true);
  });

  it.each([
    '대전 전체',
    '대전',
    '대전 서구',
    '대전 서구 둔산동',
    '대전 서구 둔산로',
    '대전 유성구 대덕대로 233번길',
    '둔산동 3층',
    '101동 1203호',
    '123',
  ])('거부: %s', (address) => {
    expect(isSpecificAddress(address)).toBe(false);
  });

  const send = (extra: object) =>
    request(app)
      .post('/api/reports')
      .send({ type: '기타', content: '쓰레기', address: '대전 전체', ...extra });

  it('핀이 없고 번지도 없으면 400', async () => {
    const res = await send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toBe(ADDRESS_NOT_SPECIFIC);
  });

  it('핀이 있으면 번지가 없어도 201', async () => {
    expect((await send({ lat: 36.35, lng: 127.38 })).status).toBe(201);
  });

  it('lat 하나만 오면 핀이 없는 것으로 본다', async () => {
    expect((await send({ lat: 36.35 })).status).toBe(400);
  });

  it('빈 주소는 원래 안내 그대로', async () => {
    expect((await send({ address: ' ' })).body.error).toBe('주소를 입력해 주세요.');
  });
});
