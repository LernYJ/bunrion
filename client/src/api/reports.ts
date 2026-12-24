import type {
  CreateReportBody,
  CreateReportResponse,
  Report,
  ReportStatus,
  ReportType,
  UpdateReportStatusBody,
} from '../../../shared/types';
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
};

/** 신고 목록 (최신순). 조건을 비우면 전체 목록. */
export async function getReports(filter?: GetReportsFilter): Promise<Report[]> {
  const searchParams = new URLSearchParams();
  if (filter?.status) {
    searchParams.set('status', filter.status);
  }
  if (filter?.type) {
    searchParams.set('type', filter.type);
  }

  const queryString = searchParams.toString();
  const url = queryString ? `/api/reports?${queryString}` : '/api/reports';

  const res = await fetch(url);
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
 * viewToken이 맞으면 lat, lng가 함께 온다. 없거나 틀려도 오류는 아니고 그 칸만 빠진다.
 */
export async function getReport(id: number, viewToken?: string): Promise<Report | null> {
  if (!Number.isInteger(id) || id <= 0) {
    return null;
  }

  const res = await fetch(`/api/reports/${id}`, {
    headers: viewToken ? { 'X-Report-Token': viewToken } : {},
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

/** 신고 처리 상태 변경. 없는 신고면 null. */
export async function updateReportStatus(
  id: number,
  status: ReportStatus,
): Promise<Report | null> {
  const body: UpdateReportStatusBody = { status };
  const res = await fetch(`/api/reports/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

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
