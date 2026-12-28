import type { ReportStatus } from '../../../shared/types';
import type { ReportStore, StoredReport } from './types';

// 제보를 서버 메모리(배열)에 저장한다. 서버를 끄면 사라진다. 개발과 테스트에 쓴다.
let reports: StoredReport[] = [];
let nextId = 1;

function cloneReport(report: StoredReport): StoredReport {
  return {
    ...report,
    ...(report.photoIds ? { photoIds: [...report.photoIds] } : {}),
  };
}

export const memoryReports: ReportStore = {
  async create(data) {
    const report: StoredReport = {
      id: nextId++,
      ...data,
      photoIds: data.photoIds?.length ? [...data.photoIds] : undefined,
      status: '접수', // 새 제보는 항상 '접수'로 시작
      createdAt: new Date().toISOString(),
    };
    reports.push(report);
    return cloneReport(report); // 복사본을 준다 → 밖에서 고쳐도 저장된 값은 그대로다
  },

  async list({ type, status, invalid = false }) {
    return reports
      .filter((r) => !r.isCanceled && Boolean(r.isInvalid) === invalid)
      .filter((r) => (type ? r.type === type : true))
      .filter((r) => (status ? r.status === status : true))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id) // 같은 시각이면 번호 큰 순
      .map(cloneReport);
  },

  async find(id) {
    const report = reports.find((r) => r.id === id);
    return report && cloneReport(report);
  },

  async updateStatus(id, status) {
    const report = reports.find((r) => r.id === id);
    if (!report || report.isCanceled) return undefined;
    report.status = status;
    report.updatedAt = new Date().toISOString();
    return cloneReport(report);
  },

  async setInvalid(id, isInvalid) {
    const report = reports.find((r) => r.id === id);
    if (!report || report.isCanceled) return undefined;
    report.isInvalid = isInvalid || undefined;
    return cloneReport(report);
  },

  async cancel(id) {
    const report = reports.find((r) => r.id === id);
    if (!report || report.status !== '접수' || report.isInvalid || report.isCanceled) return undefined;
    report.isCanceled = true;
    return cloneReport(report);
  },
};

// 테스트마다 깨끗한 상태에서 시작하기 위해 비운다
export function resetReports(): void {
  reports = [];
  nextId = 1;
}

// 개발용 샘플 제보 4건 (메모리 저장일 때만, 서버가 켜질 때 index.ts에서 한 번 넣는다)
export function seedReports(): void {
  const samples: Pick<StoredReport, 'type' | 'content' | 'address' | 'status'>[] = [
    { type: '무단투기', content: '골목 입구에 대형 쓰레기봉투가 쌓여 있어요.', address: '대전 서구 둔산동 1001', status: '접수' },
    { type: '수거누락', content: '원룸 앞 재활용품이 이틀째 수거되지 않았어요.', address: '대전 유성구 궁동 220', status: '처리중' },
    { type: '오배출', content: '음식물이 든 채로 플라스틱 수거함에 버려져 있어요.', address: '대전 중구 은행동 45', status: '접수' },
    { type: '기타', content: '수거함 뚜껑이 부서져 쓰레기가 날립니다.', address: '대전 동구 가양동 78', status: '완료' },
  ];
  for (const sample of samples) {
    reports.push({
      id: nextId++,
      ...sample,
      createdAt: new Date().toISOString(),
      viewTokenHash: null,
    });
  }
}
