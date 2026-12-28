import { createSupabaseAuth } from './supabaseAuth';
import { AuthUnavailableError, type AdminAuth } from './types';

// 담당자를 확인하는 방법을 정하는 곳.
// 키가 있으면 Supabase, 없으면 "아무도 로그인할 수 없음"이 기본값이다 → 배포에서 환경 변수를 빠뜨리면 열리지 않고 잠긴다.
// 시연 계정은 npm run dev로 켤 때만 dev.ts가 따로 넣어 준다. 이 파일에서 demoAuth를 부르지 않는다.
const url = process.env.SUPABASE_URL?.trim();
const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();

export const lockedAuth: AdminAuth = {
  async login() {
    throw new AuthUnavailableError(
      '담당자 로그인이 설정되지 않았습니다. SUPABASE_URL과 SUPABASE_SECRET_KEY를 확인하세요.',
    );
  },
  async verify() {
    return false;
  },
};

let current: AdminAuth = url && secretKey ? createSupabaseAuth(url, secretKey) : lockedAuth;

export function getAdminAuth(): AdminAuth {
  return current;
}

/** dev.ts와 테스트에서만 쓴다 */
export function setAdminAuth(auth: AdminAuth): void {
  current = auth;
}
