// 주민 화면이 client/src/api/ 함수를 쓸 때 필요한 도우미 2개.

/**
 * 주소창의 번호(문자열)를 api/ 함수가 받는 숫자로 바꾼다. 양의 정수가 아니면 null.
 * Number('1e1')은 10이 되므로, 바꾸기 전에 숫자로만 된 글자인지 먼저 검사한다 (shared/API.md의 :id 규칙과 같음).
 */
export function parseId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return id > 0 ? id : null;
}

/**
 * 에러를 화면에 보여 줄 문장으로 바꾼다.
 * api/ 함수가 던진 에러에는 한국어 안내가 들어 있어 그대로 보여 준다.
 * 인터넷이 끊기거나(TypeError) 응답이 JSON이 아니면(SyntaxError) 브라우저의 영어 문구가 들어 있으므로 기본 안내로 바꾼다.
 */
export function errorMessage(err: unknown): string {
  if (err instanceof TypeError || err instanceof SyntaxError) return '잠시 후 다시 시도해 주세요.';
  if (err instanceof Error && err.message) return err.message;
  return '잠시 후 다시 시도해 주세요.';
}
