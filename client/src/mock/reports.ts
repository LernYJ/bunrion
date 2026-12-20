import {
  REPORT_STATUSES,
  REPORT_TYPES,
  type Report,
  type ReportStatus,
  type ReportType,
  type UpdateReportStatusBody,
} from '../../../shared/types';

export { REPORT_STATUSES, REPORT_TYPES };
export type { Report, ReportStatus, ReportType, UpdateReportStatusBody };

const REPORTS_STORAGE_KEY = 'bunrion_admin_mock_reports_v1';
const ADMIN_AUTH_STORAGE_KEY = 'bunrion_admin_demo_auth';

export const MOCK_REPORTS: Report[] = [
  {
    id: 8,
    type: '무단투기',
    content: '시청역 3번 출구 화단 옆에 종량제 봉투를 쓰지 않은 일반쓰레기와 배달 용기가 밤사이 쌓여 있습니다.',
    address: '대전광역시 서구 둔산로 100 (둔산동 시청역 3번 출구 인근)',
    status: '접수',
    createdAt: '2026-12-20T09:15:00.000Z',
  },
  {
    id: 7,
    type: '수거누락',
    content: '궁동 골목 원룸촌 앞 재활용품 수거일인데 투명 페트병 마대 4포대가 이틀째 수거되지 않고 남아 있습니다.',
    address: '대전광역시 유성구 대학로 99 (궁동 로데오거리 뒤편 골목)',
    status: '접수',
    createdAt: '2026-12-20T07:40:00.000Z',
  },
  {
    id: 6,
    type: '오배출',
    content: '음식물이 묻은 플라스틱 용기와 비닐류가 종이류 수거함에 뒤섞여 배출되어 주변 악취가 발생하고 있습니다.',
    address: '대전광역시 중구 중앙로 101 (은행동 으능정이 문화의거리 입구)',
    status: '처리중',
    createdAt: '2026-12-19T18:20:00.000Z',
  },
  {
    id: 5,
    type: '기타',
    content: '정류장 옆 공공 분리수거함 스티커 안내문이 훼손되어 캔·플라스틱 투입구 구분이 보이지 않습니다.',
    address: '대전광역시 대덕구 계족로 663 (법동 보람아파트 정문 앞)',
    status: '접수',
    createdAt: '2026-12-19T14:05:00.000Z',
  },
  {
    id: 4,
    type: '오배출',
    content: '스티로폼 상자에 테이프와 택배 송장이 제거되지 않은 채 다량 적치되어 바람에 날리고 있습니다.',
    address: '대전광역시 서구 관저동로 90 (관저동 마치고개 사거리 정류장)',
    status: '처리중',
    createdAt: '2026-12-19T10:30:00.000Z',
  },
  {
    id: 3,
    type: '수거누락',
    content: '상가 뒷골목 대형 폐기물(의자 2개) 신고 필증을 부착했으나 예정 수거 시간 이후에도 수거되지 않았습니다.',
    address: '대전광역시 유성구 테크노중앙로 50 (관평동 상가 밀집 구역)',
    status: '완료',
    createdAt: '2026-12-18T16:50:00.000Z',
  },
  {
    id: 2,
    type: '무단투기',
    content: '공원 서쪽 산책로 벤치 뒤편에 깨진 유리병과 일회용 컵이 봉투 없이 방치되어 보행 안전이 우려됩니다.',
    address: '대전광역시 대덕구 송촌북로 12 (송촌동 동춘당공원 서쪽 산책로)',
    status: '완료',
    createdAt: '2026-12-18T11:10:00.000Z',
  },
  {
    id: 1,
    type: '기타',
    content: '후문 인근 의류수거함 주변에 젖은 종이 박스가 쌓여 통행로를 막고 있어 정비 요청드립니다.',
    address: '대전광역시 중구 대종로 480 (선화동 구 충남도청 후문 인근)',
    status: '완료',
    createdAt: '2026-12-17T15:25:00.000Z',
  },
];

let memoryReports: Report[] | null = null;

function cloneReports(reports: Report[]): Report[] {
  return reports.map((report) => ({ ...report }));
}

function isValidReportArray(value: unknown): value is Report[] {
  if (!Array.isArray(value)) return false;
  return value.every(
    (item) =>
      typeof item === 'object' &&
      item !== null &&
      typeof item.id === 'number' &&
      REPORT_TYPES.includes(item.type) &&
      typeof item.content === 'string' &&
      typeof item.address === 'string' &&
      REPORT_STATUSES.includes(item.status) &&
      typeof item.createdAt === 'string',
  );
}

function loadReportsStore(): Report[] {
  if (memoryReports !== null) {
    return memoryReports;
  }

  if (typeof window !== 'undefined') {
    try {
      const saved = window.sessionStorage.getItem(REPORTS_STORAGE_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (isValidReportArray(parsed)) {
          memoryReports = cloneReports(parsed);
          return memoryReports;
        }
      }
    } catch {
      // sessionStorage 파싱 실패 시 기본 목 데이터로 복구
    }
  }

  memoryReports = cloneReports(MOCK_REPORTS);
  return memoryReports;
}

function persistReportsStore(reports: Report[]): void {
  memoryReports = cloneReports(reports);
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(memoryReports));
    } catch {
      // storage 접근 제한 환경에서도 메모리 상태 유지
    }
  }
}

function sortByCreatedAtDesc(reports: Report[]): Report[] {
  return [...reports].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export type FetchAdminReportsParams = {
  status?: ReportStatus | '';
  type?: ReportType | '';
};

/** 추후 GET /api/reports 로 교체 예정 */
export async function fetchAdminReports(params?: FetchAdminReportsParams): Promise<Report[]> {
  const store = loadReportsStore();
  const filtered = store.filter((report) => {
    if (params?.status && report.status !== params.status) return false;
    if (params?.type && report.type !== params.type) return false;
    return true;
  });
  return sortByCreatedAtDesc(cloneReports(filtered));
}

/** 추후 GET /api/reports/:id 로 교체 예정 */
export async function fetchAdminReportById(id: number): Promise<Report | null> {
  if (!Number.isInteger(id) || id <= 0) {
    return null;
  }
  const store = loadReportsStore();
  const found = store.find((report) => report.id === id);
  return found ? { ...found } : null;
}

/** 추후 PATCH /api/reports/:id { status } 로 교체 예정 */
export async function patchAdminReportStatus(
  id: number,
  body: UpdateReportStatusBody,
): Promise<Report | null> {
  if (!Number.isInteger(id) || id <= 0 || !REPORT_STATUSES.includes(body.status)) {
    return null;
  }
  const store = loadReportsStore();
  const index = store.findIndex((report) => report.id === id);
  if (index === -1) {
    return null;
  }
  const updated: Report = {
    ...store[index],
    status: body.status,
  };
  const nextStore = [...store];
  nextStore[index] = updated;
  persistReportsStore(nextStore);
  return { ...updated };
}

export function getAdminDemoSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(ADMIN_AUTH_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setAdminDemoSession(loggedIn: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (loggedIn) {
      window.sessionStorage.setItem(ADMIN_AUTH_STORAGE_KEY, 'true');
    } else {
      window.sessionStorage.removeItem(ADMIN_AUTH_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function formatReportDateKst(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  const parts = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${map.year}-${map.month}-${map.day} ${map.hour}:${map.minute}`;
}

export const REPORT_STATUS_STYLE: Record<
  ReportStatus,
  { bg: string; color: string; border: string }
> = {
  접수: { bg: '#FEF2F2', color: '#B91C1C', border: '#FECACA' },
  처리중: { bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE' },
  완료: { bg: '#ECFDF5', color: '#047857', border: '#A7F3D0' },
};

export const DAEJEON_DISTRICTS = ['서구', '유성구', '중구', '대덕구', '동구'] as const;
export type ReportDistrict = (typeof DAEJEON_DISTRICTS)[number] | '기타';

export function extractReportDistrict(address: string): ReportDistrict {
  const matched = address.match(/(?:^|\s)(서구|유성구|중구|대덕구|동구)(?=\s|$)/);
  if (matched && matched[1]) {
    return matched[1] as (typeof DAEJEON_DISTRICTS)[number];
  }
  return '기타';
}

export const REPORT_TYPE_STYLE: Record<ReportType, { bg: string; color: string }> = {
  무단투기: { bg: '#FFF7ED', color: '#C2410C' },
  오배출: { bg: '#FEFCE8', color: '#A16207' },
  수거누락: { bg: '#F0F9FF', color: '#0369A1' },
  기타: { bg: '#F1F5F9', color: '#475569' },
};
