import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { STEP_ICONS, type Item } from '../../shared/types';
import itemsData from '../data/items.json';
import app from './app';

describe('GET /api/items', () => {
  it('검색어가 없으면 전체 목록', async () => {
    const res = await request(app).get('/api/items');
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it('이름으로 검색', async () => {
    const res = await request(app).get('/api/items').query({ q: '페트' });
    expect(res.status).toBe(200);
    expect(res.body.map((i: { name: string }) => i.name)).toContain('투명 페트병');
  });

  it('분류로도 검색 + 앞뒤 공백 무시', async () => {
    const res = await request(app).get('/api/items').query({ q: '  일반쓰레기  ' });
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    for (const item of res.body) expect(item.category).toBe('일반쓰레기');
  });

  it('결과가 없으면 빈 배열', async () => {
    const res = await request(app).get('/api/items').query({ q: '존재하지않는품목' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

describe('GET /api/items/:id', () => {
  it('있는 id면 200', async () => {
    const res = await request(app).get('/api/items/1');
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(1);
  });

  it('없는 id면 404', async () => {
    const res = await request(app).get('/api/items/9999');
    expect(res.status).toBe(404);
    expect(res.body.error).toBeTypeOf('string');
  });

  it.each(['abc', '0', '-1', '1.5'])('형식이 틀린 id(%s)면 400', async (bad) => {
    const res = await request(app).get(`/api/items/${bad}`);
    expect(res.status).toBe(400);
  });
});

// items.json을 고쳤을 때 약속(shared/types.ts)과 다르면 여기서 걸린다. 실패하면 몇 번 품목인지 메시지에 나온다
describe('items.json 데이터 검사', () => {
  const items = itemsData as Item[];

  it('모든 품목에 기본 칸이 있고, 번호가 겹치지 않는다', () => {
    for (const item of items) {
      const label = `${item.id}번 ${item.name}`;
      expect(Number.isInteger(item.id) && item.id > 0, `${label}: id는 1 이상의 숫자`).toBe(true);
      for (const key of ['name', 'category', 'howTo', 'caution'] as const) {
        expect(item[key], `${label}: ${key} 칸은 글자`).toBeTypeOf('string');
      }
      expect(item.isCommonMistake, `${label}: isCommonMistake는 true/false`).toBeTypeOf('boolean');
    }
    expect(new Set(items.map((item) => item.id)).size, '번호(id)가 겹치는 품목이 있음').toBe(items.length);
  });

  it('모든 steps[].icon이 STEP_ICONS 안에 있다', () => {
    for (const item of items) {
      for (const step of item.steps ?? []) {
        expect(STEP_ICONS, `${item.id}번 ${item.name}: icon "${step.icon}"`).toContain(step.icon);
      }
    }
  });
});
