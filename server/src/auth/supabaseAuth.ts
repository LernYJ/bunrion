import { createClient, type AuthError, type User } from '@supabase/supabase-js';
import { AuthUnavailableError, type AdminAuth } from './types';

// Supabase 계정으로 담당자를 확인한다.
// DB용 연결(store/supabaseReports.ts)과 절대 같이 쓰지 않는다:
// 로그인에 성공한 연결은 그때부터 "로그인한 사람"의 권한으로 움직여서, 같이 쓰면 제보 저장까지 막힌다.

/**
 * 계정이 있다고 모두 담당자는 아니다. app_metadata에 role: admin이 있어야 한다.
 * app_metadata는 서버와 Supabase 관리 화면에서만 바꿀 수 있다. (user_metadata는 본인이 바꿀 수 있으므로 쓰면 안 된다)
 */
function isAdminUser(user: User | null): boolean {
  return user?.app_metadata?.role === 'admin';
}

/** 계정이나 토큰이 틀린 것이면 그냥 돌아가고, 그 밖의 문제(연결 끊김, 키 오류, 요청 제한)면 오류를 던진다 */
function throwIfUnavailable(error: AuthError): void {
  const status = error.status ?? 0;
  const isRejected = status >= 400 && status < 500 && status !== 429 && !/api key/i.test(error.message);
  if (!isRejected) throw new AuthUnavailableError(error.message);
}

export function createSupabaseAuth(url: string, secretKey: string): AdminAuth {
  // 부를 때마다 새 연결을 만든다 → 앞사람의 로그인 상태가 다음 요청에 남지 않는다
  const connect = () =>
    createClient(url, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: {
        // 답이 없으면 8초 뒤 포기한다
        fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(8000) }),
      },
    }).auth;

  return {
    async login(email, password) {
      const { data, error } = await connect().signInWithPassword({ email, password });
      if (error) {
        throwIfUnavailable(error);
        return null;
      }
      if (!isAdminUser(data.user)) {
        console.warn('로그인은 맞지만 담당자 표시(app_metadata.role = admin)가 없는 계정입니다.');
        return null;
      }
      return data.session.access_token;
    },

    // 토큰을 Supabase에 물어본다 → 계정을 지우거나 담당자 표시를 빼면 바로 막힌다
    async verify(token) {
      const { data, error } = await connect().getUser(token);
      if (error) {
        throwIfUnavailable(error);
        return false;
      }
      return isAdminUser(data.user);
    },
  };
}
