import type {
  CreateReportBody,
  Report,
  ReportStatus,
  ReportType,
} from '../../../shared/types';

/** 저장할 새 제보 */
export type NewReport = CreateReportBody & {
  viewTokenHash: string;
};

/**
 * 저장소 안에 있는 제보. 좌표와 열쇠 정보까지 다 들어 있으므로 그대로 응답하면 안 된다.
 * 응답할 때는 반드시 utils/reportAccess.ts의 toPublicReport나 toFullReport를 거친다.
 */
export type StoredReport = Omit<Report, 'photoCount' | 'photoUrls'> & {
  photoIds?: string[];
  viewTokenHash: string | null; // 샘플 제보처럼 열쇠 없이 넣은 제보는 null
};

/** invalid: true면 '잘못된 신고'만, 아니면 그것을 뺀 목록 */
export type ReportFilter = { type?: ReportType; status?: ReportStatus; invalid?: boolean };

/**
 * 저장소가 해야 하는 일 6가지. 메모리든 Supabase든 이 모양만 지키면 라우터는 고칠 필요가 없다.
 * DB는 답이 올 때까지 기다려야 하므로 모두 Promise를 돌려준다.
 */
export type ReportStore = {
  create(data: NewReport): Promise<StoredReport>;
  list(filter: ReportFilter): Promise<StoredReport[]>; // 최신순. 취소된 제보는 항상 뺀다
  find(id: number): Promise<StoredReport | undefined>;
  // 아래 두 개는 취소된 제보면 바꾸지 않고 undefined를 준다
  updateStatus(id: number, status: ReportStatus): Promise<StoredReport | undefined>;
  setInvalid(id: number, isInvalid: boolean): Promise<StoredReport | undefined>; // 지우지 않고 표시만 한다
  cancel(id: number): Promise<StoredReport | undefined>; // '접수' 상태이고 반려·취소되지 않았을 때만. 아니면 undefined
};

/** 저장소(DB)와 연결되지 않거나 저장소가 거절했을 때. app.ts가 503과 한국어 안내로 바꾼다 */
export class StorageError extends Error {
  override name = 'StorageError';
}
