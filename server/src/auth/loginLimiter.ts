import type { Request } from 'express';

// 로그인을 짧은 시간에 여러 번 틀리면 잠깐 막는다 (비밀번호를 계속 넣어 보는 공격을 느리게 한다).
// 계정이 아니라 접속한 곳(IP)마다 센다 → 누가 일부러 틀려도 다른 곳에 있는 담당자는 로그인할 수 있다.
export const MAX_TRIES = 5;
export const WINDOW_MS = 60 * 1000; // 1분. 막힌 뒤에도 길어야 1분이면 풀린다

const tries = new Map<string, number[]>(); // IP → 최근 1분 동안 시도한 시각들

/** 시도해도 되면 0, 막혔으면 몇 초 뒤에 풀리는지 돌려준다. 막힌 동안의 요청은 세지 않는다 */
export function startLogin(ip: string, now = Date.now()): number {
  // IP가 계속 쌓이지 않게, 많아지면 1분이 지난 기록을 지운다
  if (tries.size > 1000) {
    for (const [key, times] of tries) {
      if (now - times[times.length - 1] >= WINDOW_MS) tries.delete(key);
    }
  }

  const recent = (tries.get(ip) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_TRIES) return Math.ceil((recent[0] + WINDOW_MS - now) / 1000);

  // 결과가 나오기 전에 먼저 센다 → 한꺼번에 100번을 보내도 5번만 통과한다
  tries.set(ip, [...recent, now]);
  return 0;
}

/** 로그인에 성공하면 그 IP의 기록을 지운다 */
export function clearLoginTries(ip: string): void {
  tries.delete(ip);
}

export function resetLoginLimiter(): void {
  tries.clear();
}

/**
 * 접속한 사람의 IP.
 * Azure에서는 모든 요청이 앞단(프록시)을 거쳐 와서 연결 주소만 보면 모두 같은 사람으로 보인다.
 * 대신 앞단이 진짜 주소를 Client-IP 헤더에 넣어 준다. 접속자가 가짜 값을 보내도 앞단이 덮어쓴다.
 * (X-Forwarded-For는 접속자가 보낸 값이 섞일 수 있어 쓰지 않는다)
 * Azure가 아닌 곳에서는 덮어써 줄 앞단이 없으므로 이 헤더를 믿지 않는다. WEBSITE_SITE_NAME은 Azure가 자동으로 넣는 값이다.
 */
export function getClientIp(req: Request): string {
  const header = process.env.WEBSITE_SITE_NAME ? req.get('Client-IP') : undefined;
  if (header) return header.trim().replace(/^\[(.+)\](:\d+)?$/, '$1').replace(/^([\d.]+):\d+$/, '$1'); // 포트 번호를 뗀다
  return req.socket.remoteAddress ?? 'unknown';
}
