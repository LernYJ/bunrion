-- 제보 사진 번호(photoIds) 저장 칸 추가. Supabase → SQL Editor에서 한 번 실행한다.
-- 1) 01_schema.sql이 이미 비공개 버킷 'report-photos'(JPEG, 3MB 이하)를 만들어 두었다.
-- 2) 별도 연결 테이블 대신 public.reports의 "photoIds" text[] 칸에 저장한다.
--    (public.reports는 01_schema.sql에서 RLS 활성화 + 공개 정책 없음 + service_role 전용 권한이 이미 적용되어 있다.)
begin;

alter table public.reports
  add column if not exists "photoIds" text[];

commit;
