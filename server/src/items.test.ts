import request from 'supertest';
import { describe, expect, it } from 'vitest';
import itemsData from '../data/items.json';
import { STEP_ICONS } from '../../shared/types';
import app from './app';

describe('품목 데이터', () => {
  it('기본 필드가 올바르고 id가 양의 정수이며 중복되지 않는다', () => {
    const ids = new Set<number>();

    for (const [index, item] of itemsData.entries()) {
      expect(item.id, `items[${index}].id`).toBeTypeOf('number');
      expect(Number.isInteger(item.id), `items[${index}].id`).toBe(true);
      expect(item.id, `items[${index}].id`).toBeGreaterThan(0);
      expect(item.name, `items[${index}].name`).toBeTypeOf('string');
      expect(item.category, `items[${index}].category`).toBeTypeOf('string');
      expect(item.howTo, `items[${index}].howTo`).toBeTypeOf('string');
      expect(item.caution, `items[${index}].caution`).toBeTypeOf('string');
      expect(item.isCommonMistake, `items[${index}].isCommonMistake`).toBeTypeOf('boolean');
      expect(ids.has(item.id), `duplicate id: ${item.id}`).toBe(false);
      ids.add(item.id);
    }
  });

  it('steps가 있으면 각 아이콘이 허용 목록에 포함된다', () => {
    for (const [itemIndex, item] of itemsData.entries()) {
      if (item.steps === undefined) continue;

      for (const [stepIndex, step] of item.steps.entries()) {
        expect(
          STEP_ICONS,
          `items[${itemIndex}].steps[${stepIndex}].icon`,
        ).toContain(step.icon);
      }
    }
  });
});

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
