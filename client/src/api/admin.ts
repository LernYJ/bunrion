import type { AdminLoginBody, AdminLoginResponse } from '../../../shared/types';
import { extractApiErrorMessage } from './http';

// 담당자 로그인과 토큰 보관. 토큰은 이 탭에서만 쓰고, 탭을 닫으면 사라진다(sessionStorage).
const TOKEN_KEY = 'bunrion_admin_token';

/** 로그인·로그아웃·만료로 로그인 상태가 바뀔 때 window에 보내는 신호 이름 */
export const ADMIN_TOKEN_CHANGE_EVENT = 'bunrion-admin-token-change';

type AdminHeaders = { Authorization?: string };

/** 저장된 담당자 토큰. 없으면 null → 로그인하지 않은 상태 */
export function getAdminToken(): string | null {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null; // 브라우저가 저장소를 막아 둔 경우
  }
}

/** 로그아웃. 저장된 토큰을 지운다 */
export function logoutAdmin(): void {
  try {
    window.sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // 저장소를 못 쓰면 지울 것도 없다
  }
  window.dispatchEvent(new Event(ADMIN_TOKEN_CHANGE_EVENT));
}

/**
 * 담당자 로그인. 성공하면 토큰을 저장한다.
 * 틀림(401), 여러 번 시도(429), 연결 실패(503)는 서버의 한국어 문장으로 throw한다.
 */
export async function loginAdmin(email: string, password: string): Promise<void> {
  const body: AdminLoginBody = { email, password };
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(await extractApiErrorMessage(res, `로그인하지 못했습니다. (HTTP ${res.status})`));
  }

  const { accessToken } = (await res.json()) as AdminLoginResponse;
  try {
    window.sessionStorage.setItem(TOKEN_KEY, accessToken);
  } catch {
    throw new Error('브라우저 저장소를 쓸 수 없어 로그인하지 못했습니다. 시크릿 모드나 저장소 차단 설정을 확인해 주세요.');
  }
  window.dispatchEvent(new Event(ADMIN_TOKEN_CHANGE_EVENT));
}

/** 담당자 토큰을 담은 헤더. 로그인하지 않았으면 빈 값이라 요청은 지금까지와 똑같다 */
export function adminHeaders(): AdminHeaders {
  const token = getAdminToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** 서버가 401을 주면 토큰을 지운다. 기다리는 사이 새로 로그인했다면 새 토큰은 지우지 않는다 */
export function expireAdminSession(sent: AdminHeaders): void {
  if (sent.Authorization === adminHeaders().Authorization) logoutAdmin();
}
