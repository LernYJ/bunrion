-- '잘못된 신고' 표시 칸 추가. Supabase → SQL Editor에서 한 번 실행한다. 여러 번 실행해도 안전하다.
-- 제보를 지우지 않고 표시만 한다 → 실수로 눌러도 되돌릴 수 있다. 이미 있던 제보는 모두 false가 된다.
alter table public.reports
  add column if not exists "isInvalid" boolean not null default false;
