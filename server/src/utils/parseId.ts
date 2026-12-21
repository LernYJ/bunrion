// URL의 :id 값을 검사해서 양의 정수면 숫자로, 아니면 null을 돌려준다.
// 규칙(shared/API.md): /^\d+$/ 형식이고 0보다 커야 한다. → 아니면 400
export function parseId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null; // "abc", "-1", "1.5" 같은 값 차단
  const id = Number(raw);
  return id > 0 ? id : null; // "0" 차단
}
