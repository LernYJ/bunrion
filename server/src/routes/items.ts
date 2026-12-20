import { Router } from 'express';
import type { ErrorResponse, Item } from '../../../shared/types';
import itemsData from '../../data/items.json';
import { parseId } from '../utils/parseId';

// /api/items 아래의 주소들을 담당하는 라우터
// 품목 데이터: server/data/items.json (석현님 담당 파일)
// Item[] 타입을 붙여 두면, JSON의 필드 이름이나 값 종류가 약속과 다를 때 타입 검사(CI)에서 바로 걸린다
const items: Item[] = itemsData;

export const itemsRouter = Router();

// GET /api/items?q=검색어 → Item[]
itemsRouter.get('/', (req, res) => {
  // ?q=가 없거나 배열(?q=a&q=b)로 오면 빈 검색어로 취급
  const raw = typeof req.query.q === 'string' ? req.query.q : '';
  const q = raw.trim().toLowerCase(); // 앞뒤 공백 제거 + 대소문자 무시

  const result: Item[] =
    q === ''
      ? items // 검색어가 비면 전체 목록
      : items.filter(
          (item) =>
            item.name.toLowerCase().includes(q) || item.category.toLowerCase().includes(q),
        );

  res.json(result); // 결과가 없어도 404가 아니라 빈 배열 []
});

// GET /api/items/:id → Item (형식 오류 400, 없으면 404)
itemsRouter.get('/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    const body: ErrorResponse = { error: '유효하지 않은 품목 ID입니다.' };
    res.status(400).json(body);
    return;
  }

  const item = items.find((it) => it.id === id);
  if (!item) {
    const body: ErrorResponse = { error: '품목을 찾을 수 없습니다.' };
    res.status(404).json(body);
    return;
  }

  res.json(item);
});
