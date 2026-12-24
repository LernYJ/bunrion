// 주민 화면용 가짜 백엔드.
// 화면들은 아래 4개 함수(getItems, getItem, createReport, getReport)만 쓴다.
// 이 4개 함수는 모두 request() 하나를 거친다.
// 백엔드가 준비되면 request() 내용만 파일 맨 아래 주석의 fetch 코드로 바꾸면 된다.

import type { CreateReportBody, Item, Report, ReportStatus, ReportType } from '../../../../shared/types';

/** 실패 응답(400, 404 등)을 화면에 전달하는 에러 */
export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

// ---- 가짜 데이터 ----

const ITEMS: Item[] = [
  {
    id: 1,
    name: '페트병',
    category: '플라스틱',
    howTo: '내용물을 비우고 물로 헹군 뒤, 라벨을 떼고 찌그러뜨려 뚜껑을 닫아 투명 페트병 전용 수거함에 배출해요.',
    caution: '떼어 낸 라벨은 비닐류로 따로 배출해요. 색이 있는 페트병은 투명 페트병이 아니라 일반 플라스틱으로 배출해요.',
    isCommonMistake: true,
  },
  {
    id: 2,
    name: '영수증',
    category: '일반쓰레기',
    howTo: '종량제 봉투에 넣어 배출해요.',
    caution: '대부분 감열지(열로 글씨가 찍히는 종이)라 종이류로 재활용되지 않아요. 개인정보가 있으면 잘게 찢어서 버려요.',
    isCommonMistake: true,
  },
  {
    id: 3,
    name: '우유팩',
    category: '종이팩',
    howTo: '내용물을 비우고 헹군 뒤 펼쳐서 말려 종이팩 전용 수거함에 배출해요. 수거함이 없으면 일반 종이와 구분해 따로 묶어 배출해요.',
    caution: '일반 종이와 섞이면 재활용이 어려워요. 빨대와 비닐 뚜껑은 떼어 내요.',
    isCommonMistake: true,
  },
  {
    id: 4,
    name: '유리병',
    category: '유리',
    howTo: '뚜껑을 분리하고 내용물을 비운 뒤 헹궈서 유리병 수거함에 배출해요.',
    caution: '깨진 유리, 거울, 도자기, 내열 유리는 유리병이 아니에요. 신문지에 싸서 종량제 봉투나 불연성 마대에 배출해요.',
    isCommonMistake: false,
  },
  {
    id: 5,
    name: '신문지',
    category: '종이',
    howTo: '물기에 젖지 않게 반듯하게 펴서 끈으로 묶어 배출해요.',
    caution: '비닐 코팅된 광고지, 테이프, 스프링은 제거하고 배출해요.',
    isCommonMistake: false,
  },
];

// 새로고침하면 처음 상태로 돌아간다. 조회 연습용으로 상태별 제보 3건을 미리 넣어 둔다.
const reports: Report[] = [
  {
    id: 1,
    type: '무단투기',
    content: '골목 입구에 대형 쓰레기봉투가 쌓여 있어요.',
    address: '대전 서구 둔산동 123',
    status: '접수',
    createdAt: '2026-12-19T12:00:00.000Z',
  },
  {
    id: 2,
    type: '수거누락',
    content: '재활용품이 이틀째 수거되지 않았어요.',
    address: '대전 유성구 봉명동 45',
    status: '처리중',
    createdAt: '2026-12-18T09:30:00.000Z',
  },
  {
    id: 3,
    type: '오배출',
    content: '음식물 쓰레기가 일반 종량제 봉투에 섞여 버려져 있어요.',
    address: '대전 중구 은행동 7',
    status: '완료',
    createdAt: '2026-12-15T15:10:00.000Z',
  },
];

const REPORT_TYPE_VALUES: ReportType[] = ['무단투기', '오배출', '수거누락', '기타'];

// ---- 가짜 서버 (shared/API.md 규칙을 그대로 흉내 냄) ----

type Method = 'GET' | 'POST';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** `:id`가 양의 정수인지 검사. 아니면 null */
function parseId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return id > 0 ? id : null;
}

function mockServer(method: Method, path: string, body?: unknown): unknown {
  const url = new URL(path, 'http://mock.local');
  const [, api, resource, rawId] = url.pathname.split('/'); // ['', 'api', 'items', '1']

  if (api !== 'api') throw new ApiError(404, '없는 주소입니다.');

  // GET /api/items?q=검색어
  if (method === 'GET' && resource === 'items' && rawId === undefined) {
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    if (!q) return ITEMS;
    return ITEMS.filter(
      (item) => item.name.toLowerCase().includes(q) || item.category.toLowerCase().includes(q),
    );
  }

  // GET /api/items/:id
  if (method === 'GET' && resource === 'items') {
    const id = parseId(rawId);
    if (id === null) throw new ApiError(400, '유효하지 않은 품목 ID입니다.');
    const item = ITEMS.find((it) => it.id === id);
    if (!item) throw new ApiError(404, '품목을 찾을 수 없습니다.');
    return item;
  }

  // POST /api/reports
  if (method === 'POST' && resource === 'reports' && rawId === undefined) {
    const { type, content, address } = (body ?? {}) as Partial<CreateReportBody>;
    if (!type || !REPORT_TYPE_VALUES.includes(type)) throw new ApiError(400, '유효하지 않은 신고 종류입니다.');
    if (typeof content !== 'string' || content.trim().length === 0) {
      throw new ApiError(400, '신고 내용을 입력해 주세요.');
    }
    if (typeof address !== 'string' || address.trim().length === 0) {
      throw new ApiError(400, '주소를 입력해 주세요.');
    }
    const status: ReportStatus = '접수';
    const report: Report = {
      id: Math.max(0, ...reports.map((r) => r.id)) + 1,
      type,
      content: content.trim(),
      address: address.trim(),
      status,
      createdAt: new Date().toISOString(),
    };
    reports.push(report);
    return report;
  }

  // GET /api/reports/:id
  if (method === 'GET' && resource === 'reports' && rawId !== undefined) {
    const id = parseId(rawId);
    if (id === null) throw new ApiError(400, '유효하지 않은 신고 ID입니다.');
    const report = reports.find((r) => r.id === id);
    if (!report) throw new ApiError(404, '신고를 찾을 수 없습니다.');
    return report;
  }

  throw new ApiError(404, '없는 주소입니다.');
}

// ---- 백엔드 연결 시 이 함수만 바꾼다 ----

async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  void wait;
  void mockServer;
  const res = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as { error?: string } | null;
  if (!res.ok) throw new ApiError(res.status, data?.error ?? '요청에 실패했습니다.');
  return data as T;
}

// ---- 화면에서 쓰는 함수 (백엔드 연결 후에도 그대로) ----

/** GET /api/items?q=검색어 */
export function getItems(q = ''): Promise<Item[]> {
  const query = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
  return request<Item[]>('GET', `/api/items${query}`);
}

/** GET /api/items/:id */
export function getItem(id: string): Promise<Item> {
  return request<Item>('GET', `/api/items/${encodeURIComponent(id)}`);
}

/** POST /api/reports */
export function createReport(body: CreateReportBody): Promise<Report> {
  return request<Report>('POST', '/api/reports', body);
}

/** GET /api/reports/:id */
export function getReport(id: string): Promise<Report> {
  return request<Report>('GET', `/api/reports/${encodeURIComponent(id)}`);
}

/** GET /api/reports/:id — 400/404는 null 반환, 그 외 오류는 throw (자동 보관함용) */
export async function getReportOptional(id: number | string): Promise<Report | null> {
  try {
    return await getReport(String(id));
  } catch (err) {
    if (err instanceof ApiError && (err.status === 400 || err.status === 404)) {
      return null;
    }
    throw err;
  }
}

/** 에러를 화면에 보여 줄 문장으로 */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return '잠시 후 다시 시도해 주세요.';
}
