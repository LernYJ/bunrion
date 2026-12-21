import type { ErrorResponse } from '../../../shared/types';

/** 서버의 실패 응답 { error }에서 메시지를 꺼낸다. 없으면 기본 메시지를 돌려준다. */
export async function extractApiErrorMessage(
  res: Response,
  fallbackMessage: string,
): Promise<string> {
  try {
    const data = (await res.json()) as Partial<ErrorResponse>;
    if (typeof data?.error === 'string' && data.error.trim().length > 0) {
      return data.error;
    }
  } catch {
    // 응답 본문이 JSON이 아닐 때 기본 메시지 사용
  }
  return fallbackMessage;
}
