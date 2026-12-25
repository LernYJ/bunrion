import { memoryReports } from './memoryReports';
import { createSupabaseReports } from './supabaseReports';
import type { ReportStore } from './types';

// 라우터가 쓰는 제보 저장소. 저장 방식은 여기서만 정한다.
// 두 값이 모두 있으면 Supabase, 아니면 메모리 → 팀원은 키 없이 개발하고, 테스트와 CI도 메모리로 돈다.
const url = process.env.SUPABASE_URL?.trim();
const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();

export const usesSupabase = Boolean(url && secretKey);

export const reportStore: ReportStore =
  url && secretKey ? createSupabaseReports(url, secretKey) : memoryReports;
