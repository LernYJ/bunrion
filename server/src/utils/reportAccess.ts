import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Report } from '../../../shared/types';
import type { StoredReport } from '../store/types';

// 사진·좌표 공개 규칙 (shared/API.md) — 누구에게 어디까지 보여 줄지는 이 파일에서만 정한다.

/** 추측할 수 없는 열쇠. 32바이트 무작위 값이라 번호처럼 차례로 넣어 볼 수 없다 */
export function createViewToken(): string {
  return randomBytes(32).toString('base64url');
}

/** 저장소에는 열쇠 원본이 아니라 해시(되돌릴 수 없게 바꾼 값)만 둔다 → DB를 본 사람도 열쇠를 알 수 없다 */
export function hashViewToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** 요청에 담긴 열쇠가 이 제보의 열쇠인지 확인한다 */
export function isReportOwner(report: StoredReport, token: string | undefined): boolean {
  if (!token || !report.viewTokenHash) return false;
  const expected = Buffer.from(report.viewTokenHash);
  const actual = Buffer.from(hashViewToken(token));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/**
 * 누구에게나 보여 줘도 되는 칸만 골라 담는다.
 * 뺄 칸이 아니라 "넣을 칸"을 적는 이유: 나중에 저장소에 새 칸이 생겨도 실수로 새어 나가지 않는다.
 */
export function toPublicReport(report: StoredReport): Report {
  const photoCount = report.photoIds?.length;
  return {
    id: report.id,
    type: report.type,
    content: report.content,
    address: report.address,
    status: report.status,
    createdAt: report.createdAt,
    // 값이 없으면(undefined) JSON으로 바뀔 때 칸 자체가 사라진다
    urgency: report.urgency,
    updatedAt: report.updatedAt,
    photoCount: photoCount ? photoCount : undefined,
    isInvalid: report.isInvalid || undefined,
    isCanceled: report.isCanceled || undefined,
  };
}

/**
 * 제보한 사람과 담당자에게는 좌표(목록·상세)와 사진 주소(상세만)를 준다.
 * 열쇠(viewTokenHash)는 여기에도 넣지 않는다.
 */
export function toFullReport(report: StoredReport, photoUrls?: string[]): Report {
  return {
    ...toPublicReport(report),
    lat: report.lat,
    lng: report.lng,
    photoUrls: photoUrls?.length ? photoUrls : undefined,
  };
}
