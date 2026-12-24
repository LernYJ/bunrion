import type {
  CreateReportBody,
  Report,
  ReportStatus,
  ReportType,
} from '../../../shared/types';

/** 저장할 새 제보. 사진(photoIds)은 사진 PR에서 추가한다 */
export type NewReport = Omit<CreateReportBody, 'photoIds'> & {
  viewTokenHash: string;
};

/**
 * 저장소 안에 있는 제보. 좌표와 열쇠 정보까지 다 들어 있으므로 그대로 응답하면 안 된다.
 * 응답할 때는 반드시 utils/reportAccess.ts의 toPublicReport나 toOwnerReport를 거친다.
 */
export type StoredReport = Omit<Report, 'photoCount' | 'photoUrls'> & {
  viewTokenHash: string | null; // 샘플 제보처럼 열쇠 없이 넣은 제보는 null
};

export type ReportFilter = { type?: ReportType; status?: ReportStatus };

/**
 * 저장소가 해야 하는 일 4가지. 메모리든 Supabase든 이 모양만 지키면 라우터는 고칠 필요가 없다.
 * DB는 답이 올 때까지 기다려야 하므로 모두 Promise를 돌려준다.
 */
export type ReportStore = {
  create(data: NewReport): Promise<StoredReport>;
  list(filter: ReportFilter): Promise<StoredReport[]>; // 최신순
  find(id: number): Promise<StoredReport | undefined>;
  updateStatus(id: number, status: ReportStatus): Promise<StoredReport | undefined>;
};

/** 저장소(DB)와 연결되지 않거나 저장소가 거절했을 때. app.ts가 503과 한국어 안내로 바꾼다 */
export class StorageError extends Error {
  override name = 'StorageError';
}
