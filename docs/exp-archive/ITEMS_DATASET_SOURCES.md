# 분리온 품목 후보 데이터셋 공식 출처 증빙표

> 조사일: 2026-12-23 · 후보 파일: [items-candidate.json](items-candidate.json) (총 43개 품목, `isCommonMistake: true` 14개) · 미리보기 동기화: `server/data/items.json`

## 1. 3단계 출처 선정 기준

| 순위 | 기준 기관·출처 | 적용 원칙 |
| --- | --- | --- |
| **1순위** | 대전광역시청(`daejeon.go.kr`) 및 대전 5개 자치구(`seogu.go.kr`, `yuseong.go.kr`, `daedeok.go.kr`, `djjunggu.go.kr`, `donggu.go.kr`) | 대전시·자치구 생활폐기물 공식 배출 기준 최우선 반영 |
| **2순위** | 환경부 생활폐기물 분리배출 누리집(`wasteguide.or.kr` / `분리의정석` `xn--oy2b29bd3a601b.kr`) 및 대통령직속 2050탄소중립녹색성장위원회(`pcccr.go.kr`) | 복합재질·일상 혼란 품목 등 국가 공통 기준 보강. 구청별 차이가 있을 수 있는 항목은 `caution`에 `"세부 기준은 거주 구청 확인"` 명시 |
| **3순위** | 검증 불가 품목 제외 | 공식 근거를 직접 확인하지 못한 품목·수치·추측성 문구는 일절 포함하지 않음 |

---

## 2. 데이터 분포 및 테스트 가드 준수 요약

- **총 품목 수**: 43개 (기존 `#1~#29` 보존·보완 + 신규 `#30~#43` 14종)
- **7개 폐기물 분류(`WASTE_TYPES`) 배정 현황** (`0종` 빈 탭 완전 해소):
  - `재활용품`: 23종 (`종이` 5, `유리` 1, `금속` 3, `플라스틱` 3, `비닐` 2, `스티로폼` 1, `기타 자원` 3, `전지·조명` 3, `가전` 2)
  - `음식물`: 3종 (`#25`, `#30`, `#31`)
  - `일반쓰레기`: 11종 (`#6`, `#8`, `#9`, `#26`, `#27`, `#29`, `#32~#36`)
  - `생활계 유해폐기물`: 2종 (`#38`, `#39`)
  - `대형폐기물`: 2종 (`#40`, `#41`)
  - `공사장 생활폐기물`: 1종 (`#42`)
  - `기타`: 1종 (`#43`)
- **`isCommonMistake: true` 엄선 (총 14개)**: `#2, #5, #6, #7, #8, #9, #11, #13, #14, #15, #29, #32, #34, #35`
- **필수 테스트 가드 (`server/src/items.test.ts`)**:
  - `id: 13` `"name": "투명 페트병"` 원문 100% 보존
  - `category !== "일반쓰레기"` 품목 중 `name`에 `"일반쓰레기"` 포함 0건
  - 전 품목 6개 고정 필드(`id`, `name`, `category`, `howTo`, `caution`, `isCommonMistake`) 엄수

---

## 3. 보완(`#8, #9, #11, #21, #26, #29`) 및 신규(`#30~#43`) 전수 출처 증빙표

| ID | 구분 | 품목명 | `category` | 공식 출처 기관 및 실제 확인 URL | 원문 핵심 근거 요약 | 대전 5개 구청 차이·검수 비고 |
| ---: | :---: | --- | --- | --- | --- | --- |
| 8 | 보완 | 깨진 유리·칼 등 날카로운 것 | 일반쓰레기 | 유성구청 [불연성 폐기물 안내](https://www.yuseong.go.kr/clean/html/sub02/02.html) · 서구청 [생활폐기물 안내](https://www.seogu.go.kr/kor/sub06_11_01_02.do) | 깨진 유리 등 불연성 폐기물은 안전사고 방지를 위해 유성구는 특수규격마대(PP마대) 배출, 소량 가정 배출 시 신문지 등으로 여러 번 싸서 종량제봉투 배출 | 서구는 봉투 겉면 `'위험물'` 크게 표시. 구청별 마대 규격(유성구 30L 등)·세부 기준 상이 (`PR #8` 용준님 제안 반영) |
| 9 | 보완 | 판유리·거울·내열/크리스탈 유리·조명용 유리·도자기(그릇·머그컵·뚝배기) | 일반쓰레기 | 유성구청 [불연성 폐기물 안내](https://www.yuseong.go.kr/clean/html/sub02/02.html) · 서구청 [생활폐기물 안내](https://www.seogu.go.kr/kor/sub06_11_01_02.do) | 도자기·사기그릇·거울·판유리는 유리병으로 재활용되지 않으며 유성구 특수규격마대(PP마대), 서구 도자기류 종량제봉투 배출 | `docs/design-guide.md` 5장 정합(`isCommonMistake: true` 전환), 생활 검색어 `(그릇·머그컵·뚝배기)` 병기 |
| 11 | 보완 | 부탄가스·살충제·스프레이 용기 | 금속 | 대전광역시청 [재활용 가능 품목 배출방법](https://www.daejeon.go.kr/drh/DrhContentsHtmlView.do?menuSeq=1976) | 통풍되는 곳에서 노즐을 눌러 내용물을 완전히 제거한 뒤 배출, 잔여물이 남은 락카·페인트통은 특수규격마대 등 조례에 따름 | 화재·폭발 사고 빈발 품목으로 `isCommonMistake: true` 전환 |
| 21 | 보완 | 소형가전·보조배터리(휴대폰·충전기·이어폰·믹서기·드라이어 등) | 가전 | 환경부 [분리배출 누리집](https://www.wasteguide.or.kr/front/region/nrDischargeMethodListHtml.do?searchOp1=A000026&searchOp2=B000318) · 대덕구청 [생활폐기물 안내](https://www.daedeok.go.kr/dpt/goContents.do?link=/dpt/dpt06/DPT06050202&menuId=DPT06050202) · 유성구청 [대형폐기물·소형가전 안내](https://www.yuseong.go.kr/clean/html/sub02/0201.html) | 휴대폰·충전기·이어폰·드라이어 등 소형 전자제품은 전용 소형가전 수거함에 배출(5개 이상 시 무상방문수거 `1599-0903` 연계 가능) | 검색 편의성 강화를 위해 `충전기·이어폰` 병기 |
| 26 | 보완 | 뼈·조개껍데기(닭뼈·돼지뼈·생선뼈 등) | 일반쓰레기 | 서구청 [생활폐기물·음식물 제외 품목](https://www.seogu.go.kr/kor/sub06_11_01_02.do) · 대덕구청 [생활폐기물 안내](https://www.daedeok.go.kr/dpt/goContents.do?link=/dpt/dpt06/DPT06050202&menuId=DPT06050202) | 소·돼지·닭 뼈다귀 및 생선 뼈·조개껍데기는 사료·퇴비화 부적합으로 음식물쓰레기에 섞지 않고 종량제봉투 배출 | `(닭뼈·돼지뼈·생선뼈 등)` 및 `종량제봉투에 배출` 명시 (`PR #8` 용준님 제안 반영) |
| 29 | 보완 | 아이스팩 | 일반쓰레기 | 동구청 [아이스팩 전용 수거함 안내](https://www.donggu.go.kr/dg/kor/contents/1071) · 환경부 분리의정석 [아이스팩 배출](https://xn--oy2b29bd3a601b.kr/front/dischargeMethod/dictionaryView.do?niIdx=1071) | 젤 형태(SAP) 아이스팩은 자르지 않고 종량제봉투에 배출하되, 세척·건조된 온전한 젤 아이스팩은 동 행정복지센터 전용 수거함 재사용 가능 | 구별·동별 수거함 운영 및 교환 행사 여부가 다르므로 방문 전 거주 구청/행정복지센터 확인 (`PR #8` 용준님 제안 반영) |
| 30 | 신규 | 과일·채소 껍질 및 자투리(귤껍질·수박껍질·배추잎 등) | 음식물 | 대전광역시청 [가정 배출·음식물 문의처](https://www.daejeon.go.kr/drh/DrhContentsHtmlView.do?menuSeq=2209) · 서구청 [음식물 배출 안내](https://www.seogu.go.kr/kor/sub06_11_01_02.do) | 물기를 빼고 동물이 먹을 수 있는 부드러운 과일·채소 껍질·자투리는 음식물쓰레기로 배출 (단, 질긴 껍질·흙 묻은 뿌리는 제외) | 단독주택 납부스티커 용기(3·5·10·20L)·공동주택 RFID 방식 구별 상이 |
| 31 | 신규 | 일반 남은 음식물·건더기(밥·반찬·빵·면류 등) | 음식물 | 대전광역시청 [가정 배출·음식물 문의처](https://www.daejeon.go.kr/drh/DrhContentsHtmlView.do?menuSeq=2209) · 중구청 [생활폐기물 안내](https://www.djjunggu.go.kr/kr/sub06_05_09_05.do) | 이물질(비닐·이쑤시개 등)과 국물(물기)을 최대한 제거해 전용 수거용기(스티커 부착) 또는 지정 방식으로 배출 | 구별 수거 요일(금·토 미수거 등)·스티커 색상/가격 상이 |
| 32 | 신규 | 달걀껍데기·양파껍질·마늘껍질·옥수수껍질 | 일반쓰레기 | 서구청 [음식물 제외 품목](https://www.seogu.go.kr/kor/sub06_11_01_02.do) · 대덕구청 [생활폐기물 안내](https://www.daedeok.go.kr/dpt/goContents.do?link=/dpt/dpt06/DPT06050202&menuId=DPT06050202) | 알껍질, 양파·마늘·대파·옥수수 껍질 및 뿌리는 사료·퇴비화 부적합 및 설비 고장 유발 품목으로 종량제봉투 배출 | 대표 오분류 품목으로 `isCommonMistake: true` 부여 |
| 33 | 신규 | 과일 씨·핵(복숭아·감·자두·살구 씨 등) | 일반쓰레기 | 서구청 [음식물 제외 품목](https://www.seogu.go.kr/kor/sub06_11_01_02.do) · 대덕구청 [생활폐기물 안내](https://www.daedeok.go.kr/dpt/goContents.do?link=/dpt/dpt06/DPT06050202&menuId=DPT06050202) | 복숭아·살구·감 등 단단한 핵과류 씨앗과 호두·밤·땅콩 껍데기는 음식물쓰레기 제외 품목으로 종량제봉투 배출 | 전 구청 공통 일반쓰레기 기준, 세부 기준 확인 안내 병기 |
| 34 | 신규 | 커피찌꺼기·티백·한약재 찌꺼기 | 일반쓰레기 | 대덕구청 [생활폐기물 안내](https://www.daedeok.go.kr/dpt/goContents.do?link=/dpt/dpt06/DPT06050202&menuId=DPT06050202) · 서구청 [음식물 제외 품목](https://www.seogu.go.kr/kor/sub06_11_01_02.do) | 각종 차류 찌꺼기(녹차 티백 등), 커피찌꺼기, 한약재 찌꺼기는 물기를 뺀 뒤 종량제봉투 배출 | 대표 오분류 품목으로 `isCommonMistake: true` 부여 |
| 35 | 신규 | 오염된 배달 용기·컵라면 용기 | 일반쓰레기 | 대통령직속 2050탄소중립녹색성장위원회 [분리배출 안내](https://www.pcccr.go.kr/base/board/read?boardManagementNo=67&boardNo=7139&menuLevel=3&menuNo=19) | 붉은 국물·양념·기름기가 스며들어 세척으로 지워지지 않는 컵라면 용기·오염 용기는 재활용 불가로 종량제봉투 배출 | 깨끗이 세척 가능한 단일 플라스틱·백색 스티로폼 용기와 구분 (`isCommonMistake: true`) |
| 36 | 신규 | 칫솔·고무장갑·우산 등 복합재질 생활용품 | 일반쓰레기 | 환경부 분리의정석 [칫솔](https://xn--oy2b29bd3a601b.kr/front/dischargeMethod/dictionaryView.do?niIdx=334) · [고무장갑](https://xn--oy2b29bd3a601b.kr/front/dischargeMethod/dictionaryView.do?niIdx=303) · [분리배출 사전](https://wasteguide.or.kr/front/dischargeMethod/dictionaryView.do?niIdx=766) | 여러 재질이 혼합된 칫솔, 합성고무 장갑, 분해가 어려운 우산은 종량제봉투 배출(분해 가능 우산살은 고철, 대형 장우산은 대형폐기물) | 대형 장우산의 대형폐기물 수수료는 거주 구청 확인 |
| 37 | 신규 | 치약·화장품 튜브 및 샴푸 펌프 용기 | 플라스틱 | 환경부 분리의정석 [복합재질/펌프 안내](https://xn--oy2b29bd3a601b.kr/front/dischargeMethod/dictionaryView.do?niIdx=590) · 2050탄소중립녹색성장위원회 [분리배출 안내](https://www.pcccr.go.kr/base/board/read?boardManagementNo=67&boardNo=7139&menuLevel=3&menuNo=19) | 본체 용기·플라스틱 뚜껑은 세척 후 플라스틱 분리배출, 금속 스프링이 든 펌프와 알루미늄 복합 튜브 본체는 종량제봉투 배출 | 단일 플라스틱 튜브는 절단·세척 후 플라스틱 배출 가능(재질 마크 확인) |
| 38 | 신규 | 폐의약품(알약·가루약·시럽·물약·연고) | 생활계 유해폐기물 | 대전광역시청 [폐의약품 배출 안내](https://www.daejeon.go.kr/drh/board/boardNormalView.do?boardId=normal_0096&menuSeq=1631&pageIndex=1&ntatcSeq=1438964404) · 대덕구청 [폐의약품 안내 PDF](https://www.daedeok.go.kr/board/binary/DPT_000004/2058869.pdf) | 일반 쓰레기·하수구 배출 금지. 가까운 약국·동 행정복지센터·보건소 전용 수거함에 배출 | 수거함 위치 및 포장 분리 기준은 구청·동 행정복지센터별 확인 |
| 39 | 신규 | 페인트·락카·접착제 등 유해 생활화학용기 | 생활계 유해폐기물 | 대전광역시청 [재활용 안내(락카·페인트통)](https://www.daejeon.go.kr/drh/DrhContentsHtmlView.do?menuSeq=1976) · 서구청 [생활폐기물 안내](https://www.seogu.go.kr/kor/sub06_11_01_02.do) | 토양·수질 오염 방지를 위해 밀봉 상태로 생활계 유해폐기물 전용 수거함 이용, 잔여물이 남은 락카·페인트통은 특수규격마대 등 조례에 따라 배출 | 전용 수거함 운영 현황은 구청 청소행정과·자원순환과 확인 |
| 40 | 신규 | 가구류(침대·매트리스·책상·의자·소파·장롱) | 대형폐기물 | 동구청 [대형폐기물 안내](https://www.donggu.go.kr/dg/kor/contents/397) · 중구청 [대형폐기물 신고 안내](https://www.djjunggu.go.kr/kr/sub02_02_07.do) | 구청 대형폐기물 배출신고 시스템·모바일 앱 또는 동 행정복지센터에서 수수료 결제 후 납부필증 부착 배출(대형가전은 `1599-0903` 무상수거) | 구청별 온라인 신고 사이트, 수수료, 수거 요일 상이 |
| 41 | 신규 | 이불·베개·방석·카펫·여행용 가방(캐리어) | 대형폐기물 | 동구청 [대형폐기물 안내](https://www.donggu.go.kr/dg/kor/contents/397) · 중구청 [대형폐기물 신고 안내](https://www.djjunggu.go.kr/kr/sub02_02_07.do) | 솜이불·요·매트리스 등 종량제봉투에 넣기 어려운 대형 품목은 대형폐기물 신고 후 필증 부착 배출 | 규격별 수수료 및 소형 품목 봉투 배출 허용 여부는 거주 구청 확인 |
| 42 | 신규 | 타일·벽돌·콘크리트·변기 등 소량 집수리 폐기물(5톤 미만) | 공사장 생활폐기물 | 대덕구청 [공사장 생활폐기물 안내](https://www.daedeok.go.kr/dpt/goContents.do?link=/dpt/dpt06/DPT06050202&menuId=DPT06050202) · 유성구청 [불연성 폐기물 안내](https://www.yuseong.go.kr/clean/html/sub02/02.html) | 가정 집수리·인테리어 소량(5톤 미만) 불연성 건축폐재류는 특수규격마대(PP마대) 배출, 변기·세면대 등 대형 품목은 대형폐기물·지정 절차 신고 | 구별 마대 규격(30L 등) 및 신고 창구 상이 |
| 43 | 신규 | 연탄재 | 기타 | 대덕구청 [생활폐기물(연탄재) 안내](https://www.daedeok.go.kr/dpt/goContents.do?link=/dpt/dpt06/DPT06050202&menuId=DPT06050202) | 완전히 식힌 연탄재를 투명 비닐봉투에 담아 지정 수거 일정(일요일 미수거)에 맞춰 내 집 앞에 배출 | 구별 배출 요일·시간(전일 저녁~당일 새벽) 확인 필요 |

---

## 4. 확인 제한 및 후속 검수 메모

- `daejeon.go.kr`의 일부 HTML 페이지(`menuSeq=1976`, `2209`)는 자동화 `HEAD` 요청을 `403 Forbidden`으로 차단하지만, 웹 검색 색인 및 본문 요약에서 공식 안내 내용을 직접 확인했습니다.
- `#1~#29` 기존 항목 중 보완하지 않은 항목은 기존 `server/data/items.json`(대전시·구청 공통 기준) 원문을 그대로 보존했습니다.
- 최종 본 저장소 반영 시에는 `docs/exp-archive/items-candidate.json`의 내용만 팀 PR 리뷰를 거쳐 `server/data/items.json`에 반영하고, `ITEMS_DATASET_SOURCES.md`를 근거 문서로 첨부하는 것을 권장합니다.
