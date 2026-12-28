-- 분리온 DB 만들기. Supabase → SQL Editor에 전체를 붙여 넣고 한 번 실행한다.
-- begin ~ commit: 중간에 하나라도 실패하면 전부 없던 일이 된다.
begin;

-- 1) 제보 테이블. 칸 이름은 shared/types.ts의 Report와 같다.
--    대문자가 섞인 이름은 큰따옴표로 감싸야 그대로 저장된다.
create table public.reports (
  id bigint generated always as identity primary key, -- 1, 2, 3… DB가 자동으로 붙인다
  type text not null check (type in ('무단투기', '오배출', '수거누락', '기타')),
  content text not null check (btrim(content) <> ''),
  address text not null check (btrim(address) <> ''),
  status text not null default '접수' check (status in ('접수', '처리중', '완료')),
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz,
  urgency smallint check (urgency between 1 and 3),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  "viewTokenHash" text, -- 열쇠(viewToken) 원본이 아니라 되돌릴 수 없게 바꾼 값
  constraint lat_lng_together check ((lat is null) = (lng is null))
);

-- 2) RLS(줄 단위 접근 제한)를 켜고 정책은 만들지 않는다 → 공개 키로는 한 줄도 읽거나 쓸 수 없다.
alter table public.reports enable row level security;

-- 3) 공개 역할의 권한을 모두 빼고, 비밀 키를 쓰는 우리 서버(service_role)에만 필요한 권한을 준다.
--    새 Supabase 프로젝트는 이 grant가 없으면 서버도 "permission denied"로 막힌다. 지우기(delete)는 주지 않는다.
revoke all on table public.reports from anon, authenticated;
grant select, insert, update on table public.reports to service_role;

-- 4) 사진용 비공개 저장소. JPEG만, 한 장에 3MB(3 × 1024 × 1024 = 3145728바이트) 이하.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-photos', 'report-photos', false, 3145728, array['image/jpeg']);

commit;
