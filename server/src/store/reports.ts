import { memoryReports } from './memoryReports';
import type { ReportStore } from './types';

// 라우터가 쓰는 제보 저장소. 저장 방식은 여기서만 정한다.
// 지금은 메모리만 있다. 다음 PR에서 Supabase를 추가한다.
export const reportStore: ReportStore = memoryReports;
