// 내 제보 보관함: 이 브라우저에서 제보한 번호와 viewToken을 localStorage에 저장하고 읽는다.
// 저장 모양: [{ id, viewToken? }] (최신 제보가 맨 앞). 사진 주소(photoUrls)는 금방 만료되므로 저장하지 않는다.
// 저장소를 못 쓰거나 값이 깨져 있어도 오류를 던지지 않는다.

const STORAGE_KEY = 'bunrion_my_reports';

export type SavedReport = {
  id: number;
  viewToken?: string; // 없을 수도 있다. 없어도 번호, 내용, 상태는 조회된다
};

function toSavedReport(value: unknown): SavedReport | null {
  if (typeof value !== 'object' || value === null) return null;
  const { id, viewToken } = value as Record<string, unknown>;
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) return null;
  return typeof viewToken === 'string' && viewToken ? { id, viewToken } : { id };
}

/** 저장된 제보 목록. 모양이 틀린 값과 중복된 번호는 건너뛴다. */
export function readSavedReports(): SavedReport[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    const byId = new Map<number, SavedReport>();
    for (const value of parsed) {
      const saved = toSavedReport(value);
      if (saved && !byId.has(saved.id)) byId.set(saved.id, saved);
    }
    return [...byId.values()];
  } catch {
    return [];
  }
}

/** 제보에 성공했을 때 부른다. 번호와 viewToken만 골라 맨 앞에 저장한다. */
export function saveReport({ id, viewToken }: SavedReport): void {
  const saved = toSavedReport({ id, viewToken });
  if (!saved) return;
  const others = readSavedReports().filter((item) => item.id !== id);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([saved, ...others]));
  } catch {
    // 저장소가 막혀 있거나 가득 찼을 때. 제보는 이미 접수됐으므로 화면은 그대로 둔다
  }
}
