-- 제보 사진 번호(photoIds) 칸 추가. Supabase → SQL Editor에서 한 번 실행한다.
-- 01_schema.sql이 이미 report-photos 비공개 버킷을 만들었으므로, 여기서는 reports 테이블 칸만 추가한다.
begin;

alter table public.reports
  add column if not exists "photoIds" text[];

commit;
