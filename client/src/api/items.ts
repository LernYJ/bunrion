import type { Item } from '../../../shared/types';
import { extractApiErrorMessage } from './http';

/** 품목 검색. 검색어가 비어 있으면 전체 목록, 결과가 없으면 빈 배열. */
export async function getItems(q = ''): Promise<Item[]> {
  const keyword = q.trim();
  const url = keyword ? `/api/items?${new URLSearchParams({ q: keyword })}` : '/api/items';

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(
      await extractApiErrorMessage(res, `품목 목록을 불러오지 못했습니다. (HTTP ${res.status})`),
    );
  }

  return (await res.json()) as Item[];
}

/** 품목 상세. 잘못된 id이거나 없는 품목이면 null. */
export async function getItem(id: number): Promise<Item | null> {
  if (!Number.isInteger(id) || id <= 0) {
    return null;
  }

  const res = await fetch(`/api/items/${id}`);
  if (res.status === 400 || res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new Error(
      await extractApiErrorMessage(res, `품목 정보를 불러오지 못했습니다. (HTTP ${res.status})`),
    );
  }

  return (await res.json()) as Item;
}
