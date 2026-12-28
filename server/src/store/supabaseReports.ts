import { createClient } from '@supabase/supabase-js';
import type { ReportStatus, ReportType } from '../../../shared/types';
import { StorageError, type ReportStore, type StoredReport } from './types';

// 제보를 Supabase(PostgreSQL)의 reports 테이블에 저장한다. 테이블은 server/supabase/01_schema.sql로 만든다.

const COLUMNS =
  'id, type, content, address, status, createdAt, updatedAt, urgency, lat, lng, photoIds, isInvalid, isCanceled, viewTokenHash';

/** 테이블의 한 줄. DB는 빈 칸을 null로 준다 */
type ReportRow = {
  id: number;
  type: ReportType;
  content: string;
  address: string;
  status: ReportStatus;
  createdAt: string;
  updatedAt: string | null;
  urgency: 1 | 2 | 3 | null;
  lat: number | null;
  lng: number | null;
  photoIds: string[] | null;
  isInvalid: boolean;
  isCanceled: boolean;
  viewTokenHash: string | null;
};

// 약속(shared/types.ts)에서는 빈 칸이 null이 아니라 "없음"이고, 시각은 ...Z로 끝나는 ISO 형식이다
function toStoredReport(row: ReportRow): StoredReport {
  return {
    ...row,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : undefined,
    urgency: row.urgency ?? undefined,
    lat: row.lat ?? undefined,
    lng: row.lng ?? undefined,
    photoIds: row.photoIds?.length ? row.photoIds : undefined,
    isInvalid: row.isInvalid || undefined,
    isCanceled: row.isCanceled || undefined,
  };
}

export function createSupabaseReports(url: string, secretKey: string): ReportStore {
  const supabase = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false }, // 서버는 로그인한 사용자가 아니다
    db: { timeout: 8000 }, // 답이 없으면 8초 뒤 포기한다 → 화면이 끝없이 기다리지 않는다
  });

  // supabase-js는 실패해도 오류를 던지지 않고 error에 담아 준다 → 꼭 확인해야 한다
  function check<T>(result: { data: T; error: { message: string } | null }): T {
    if (result.error) throw new StorageError(result.error.message);
    return result.data;
  }

  return {
    async create(data) {
      // id, status, createdAt은 테이블의 기본값이 채운다
      const row = check(
        await supabase.from('reports').insert(data).select(COLUMNS).single<ReportRow>(),
      );
      return toStoredReport(row as ReportRow);
    },

    async list({ type, status, invalid = false }) {
      let query = supabase
        .from('reports')
        .select(COLUMNS)
        .eq('isInvalid', invalid)
        .eq('isCanceled', false);
      if (type) query = query.eq('type', type);
      if (status) query = query.eq('status', status);
      // Supabase는 한 번에 최대 1,000줄까지 준다. 그보다 많아지면 페이지를 나눠야 한다
      const rows = check(
        await query
          .order('createdAt', { ascending: false })
          .order('id', { ascending: false })
          .overrideTypes<ReportRow[], { merge: false }>(),
      );
      return (rows ?? []).map(toStoredReport);
    },

    async find(id) {
      if (!Number.isSafeInteger(id)) return undefined; // DB가 담을 수 없는 큰 번호 → 없는 제보로 본다
      const row = check(
        await supabase.from('reports').select(COLUMNS).eq('id', id).maybeSingle<ReportRow>(),
      );
      return row ? toStoredReport(row) : undefined;
    },

    async setInvalid(id, isInvalid) {
      if (!Number.isSafeInteger(id)) return undefined;
      const row = check(
        await supabase
          .from('reports')
          .update({ isInvalid })
          .eq('id', id)
          .eq('isCanceled', false)
          .select(COLUMNS)
          .maybeSingle<ReportRow>(),
      );
      return row ? toStoredReport(row) : undefined;
    },

    async cancel(id) {
      if (!Number.isSafeInteger(id)) return undefined;
      // 조건을 update에 함께 건다 → 담당자가 같은 순간 '처리중'으로 바꿔도 둘 중 하나만 된다
      const row = check(
        await supabase
          .from('reports')
          .update({ isCanceled: true })
          .eq('id', id)
          .eq('status', '접수')
          .eq('isInvalid', false)
          .eq('isCanceled', false)
          .select(COLUMNS)
          .maybeSingle<ReportRow>(),
      );
      return row ? toStoredReport(row) : undefined;
    },

    async updateStatus(id, status) {
      if (!Number.isSafeInteger(id)) return undefined;
      const row = check(
        await supabase
          .from('reports')
          .update({ status, updatedAt: new Date().toISOString() })
          .eq('id', id)
          .eq('isCanceled', false)
          .select(COLUMNS)
          .maybeSingle<ReportRow>(),
      );
      return row ? toStoredReport(row) : undefined;
    },
  };
}
