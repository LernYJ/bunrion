-- 시연용 샘플 제보 4건. 01_schema.sql 다음에 한 번만 직접 실행한다.
-- 테이블이 비어 있을 때만 들어간다 → 실수로 두 번 실행해도 늘어나지 않는다.
insert into public.reports (type, content, address, status, "createdAt", "updatedAt")
select type, content, address, status, "createdAt", "updatedAt"
from (
  values
    (1, '무단투기', '골목 입구에 대형 쓰레기봉투가 쌓여 있어요.', '대전 서구 둔산동 1001', '접수', now() - interval '4 hours', null),
    (2, '수거누락', '원룸 앞 재활용품이 이틀째 수거되지 않았어요.', '대전 유성구 궁동 220', '처리중', now() - interval '3 hours', now() - interval '1 hour'),
    (3, '오배출', '음식물이 든 채로 플라스틱 수거함에 버려져 있어요.', '대전 중구 은행동 45', '접수', now() - interval '2 hours', null),
    (4, '기타', '수거함 뚜껑이 부서져 쓰레기가 날립니다.', '대전 동구 가양동 78', '완료', now() - interval '1 hour', now() - interval '30 minutes')
) as samples (n, type, content, address, status, "createdAt", "updatedAt")
where not exists (select 1 from public.reports)
order by n;
