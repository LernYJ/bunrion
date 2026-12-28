-- '접수 취소' 표시 칸 추가. Supabase → SQL Editor에서 한 번 실행한다. 여러 번 실행해도 안전하다.
-- 코드를 머지하기 "전에" 실행한다. 이 칸이 없으면 새 코드가 제보를 읽지 못한다. 옛 코드는 이 칸을 무시하므로 먼저 만들어도 된다.
-- 제보를 지우지 않고 표시만 한다. 이미 있던 제보는 모두 false가 된다.
alter table public.reports
  add column if not exists "isCanceled" boolean not null default false;
