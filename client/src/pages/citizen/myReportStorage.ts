// 이 브라우저에서 접수한 제보 번호 자동 보관함 (localStorage, 최근 10건)

export const MY_REPORT_STORAGE_KEY = 'bunrion_my_report_ids';
export const MAX_SAVED_MY_REPORTS = 10;

function normalizeIds(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const result: number[] = [];
  for (const value of raw) {
    const num = typeof value === 'number' ? value : Number(value);
    if (Number.isInteger(num) && num > 0 && !seen.has(num)) {
      seen.add(num);
      result.push(num);
      if (result.length >= MAX_SAVED_MY_REPORTS) break;
    }
  }
  return result;
}

function writeIds(ids: number[]): number[] {
  const next = normalizeIds(ids);
  try {
    window.localStorage.setItem(MY_REPORT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // 시크릿 모드·저장 공간 부족 등에서는 메모리 흐름만 유지한다
  }
  return next;
}

/** 저장된 내 제보 번호 목록을 최신순으로 반환 */
export function readMyReportIds(): number[] {
  try {
    const raw = window.localStorage.getItem(MY_REPORT_STORAGE_KEY);
    if (!raw) return [];
    return normalizeIds(JSON.parse(raw));
  } catch {
    return [];
  }
}

/** 새로 접수한 제보 번호를 목록 맨 앞에 추가(중복 제거, 최대 10건) */
export function saveMyReportId(id: number): number[] {
  if (!Number.isInteger(id) || id <= 0) return readMyReportIds();
  const current = readMyReportIds();
  return writeIds([id, ...current.filter((item) => item !== id)]);
}

/** 보관함에서 특정 제보 번호 제거 */
export function removeMyReportId(id: number): number[] {
  return writeIds(readMyReportIds().filter((item) => item !== id));
}

/** 404 등으로 사라진 제보 번호 일괄 정리 */
export function removeMyReportIds(idsToRemove: number[]): number[] {
  if (idsToRemove.length === 0) return readMyReportIds();
  const target = new Set(idsToRemove);
  return writeIds(readMyReportIds().filter((item) => !target.has(item)));
}
