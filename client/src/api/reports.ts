import type {
  CreateReportBody,
  CreateReportResponse,
  Report,
  ReportStatus,
  ReportType,
  UpdateReportInvalidBody,
  UpdateReportStatusBody,
} from '../../../shared/types';
import { adminHeaders, expireAdminSession } from './admin';
import { extractApiErrorMessage } from './http';

function sortByCreatedAtDesc(reports: Report[]): Report[] {
  return [...reports].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

/**
 * 신고 등록. 서버가 id·상태·시각을 채운 신고를 돌려준다. 입력이 잘못되면 서버 메시지로 throw.
 * 응답의 viewToken은 이때 한 번만 온다. 저장해 두었다가 getReport에 넘기면 좌표까지 볼 수 있다.
 */
export async function createReport(data: CreateReportBody): Promise<CreateReportResponse> {
  const res = await fetch('/api/reports', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    throw new Error(
      await extractApiErrorMessage(res, `신고를 등록하지 못했습니다. (HTTP ${res.status})`),
    );
  }

  return (await res.json()) as CreateReportResponse;
}

export type GetReportsFilter = {
  status?: ReportStatus | '';
  type?: ReportType | '';
  /** true면 반려한 제보만. 비우면 그것을 뺀 목록 */
  invalid?: boolean;
};

/**
 * 신고 목록 (최신순). 조건을 비우면 전체 목록. 담당자용이라 저장된 토큰을 함께 보낸다.
 * 401이면 저장된 토큰을 지우고 throw한다 → 화면은 로그인 화면으로 보낸다.
 */
export async function getReports(filter?: GetReportsFilter): Promise<Report[]> {
  const searchParams = new URLSearchParams();
  if (filter?.status) {
    searchParams.set('status', filter.status);
  }
  if (filter?.type) {
    searchParams.set('type', filter.type);
  }
  if (filter?.invalid) {
    searchParams.set('invalid', 'true');
  }

  const queryString = searchParams.toString();
  const url = queryString ? `/api/reports?${queryString}` : '/api/reports';

  const headers = adminHeaders();
  const res = await fetch(url, { headers });
  if (res.status === 401) {
    expireAdminSession(headers);
  }
  if (!res.ok) {
    throw new Error(
      await extractApiErrorMessage(res, `제보 목록을 불러오지 못했습니다. (HTTP ${res.status})`),
    );
  }

  const data = (await res.json()) as Report[];
  return sortByCreatedAtDesc(data);
}

/**
 * 신고 상세. 잘못된 id이거나 없는 신고면 null.
 * viewToken이 맞거나 담당자로 로그인했으면 lat, lng가 함께 온다. 둘 다 아니어도 오류는 아니고 그 칸만 빠진다.
 */
export async function getReport(id: number, viewToken?: string): Promise<Report | null> {
  if (!Number.isInteger(id) || id <= 0) {
    return null;
  }

  const res = await fetch(`/api/reports/${id}`, {
    headers: { ...adminHeaders(), ...(viewToken ? { 'X-Report-Token': viewToken } : {}) },
  });
  if (res.status === 400 || res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new Error(
      await extractApiErrorMessage(res, `제보 상세 정보를 불러오지 못했습니다. (HTTP ${res.status})`),
    );
  }

  return (await res.json()) as Report;
}

/** 접수 취소 (제보한 사람용). '접수' 상태일 때만 된다. 안 되면 서버 메시지로 throw */
export async function cancelReport(id: number, viewToken: string): Promise<Report> {
  const res = await fetch(`/api/reports/${id}/cancel`, {
    method: 'POST',
    headers: { 'X-Report-Token': viewToken },
  });
  if (!res.ok) {
    throw new Error(
      await extractApiErrorMessage(res, `접수를 취소하지 못했습니다. (HTTP ${res.status})`),
    );
  }

  return (await res.json()) as Report;
}

/** 신고 처리 상태 변경 (담당자용). 없는 신고면 null. 401이면 저장된 토큰을 지우고 throw한다. */
export async function updateReportStatus(
  id: number,
  status: ReportStatus,
): Promise<Report | null> {
  const headers = adminHeaders();
  const body: UpdateReportStatusBody = { status };
  const res = await fetch(`/api/reports/${id}`, {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (res.status === 401) {
    expireAdminSession(headers);
  }
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new Error(
      await extractApiErrorMessage(res, `처리 상태 변경에 실패했습니다. (HTTP ${res.status})`),
    );
  }

  return (await res.json()) as Report;
}

/** 제보를 반려하거나(true) 반려를 취소한다(false). 담당자용. 없는 신고면 null. 401이면 저장된 토큰을 지우고 throw한다. */
export async function updateReportInvalid(id: number, isInvalid: boolean): Promise<Report | null> {
  const headers = adminHeaders();
  const body: UpdateReportInvalidBody = { isInvalid };
  const res = await fetch(`/api/reports/${id}/invalid`, {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (res.status === 401) {
    expireAdminSession(headers);
  }
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new Error(
      await extractApiErrorMessage(res, `반려 처리에 실패했습니다. (HTTP ${res.status})`),
    );
  }

  return (await res.json()) as Report;
}
