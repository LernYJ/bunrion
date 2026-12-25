/**
 * 담당자 로그인이 해야 하는 일 2가지. 배포에서는 Supabase, 키가 없는 개발 환경에서는 시연 계정이 이 모양을 지킨다.
 */
export type AdminAuth = {
  /** 담당자가 맞으면 토큰, 이메일·비밀번호가 틀렸거나 담당자가 아니면 null */
  login(email: string, password: string): Promise<string | null>;
  /** 지금도 쓸 수 있는 담당자 토큰인지 */
  verify(token: string): Promise<boolean>;
};

/** 로그인 서버에 연결하지 못했거나 설정이 빠졌을 때. "비밀번호가 틀렸다"와 구별한다. app.ts가 503으로 바꾼다 */
export class AuthUnavailableError extends Error {
  override name = 'AuthUnavailableError';
}
