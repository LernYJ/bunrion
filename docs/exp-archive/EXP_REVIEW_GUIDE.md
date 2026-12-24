# 분리온 2단계 격리 프로토타입 검토 및 Main 정합성 가이드

> **참고용 브랜치 안내 (`prototype/kyoyoung`)**: 이 브랜치는 팀 검토를 위해 `LernYJ/bunrion`에 **참고용으로만 Push**한 시제품입니다 (`main` 미머지 · PR 미생성). `server/src/index.ts`와 `client/vite.config.ts`는 **기본 포트(`3001`/`5173`)를 그대로 유지**했습니다.

---

## 0. 보안 점검 및 팀 검토용 5항목 요약표 (12/23 기준)

### (1) 보안 · 민감정보 점검 결과

| 점검 항목 | 결과 | 비고 |
| --- | :---: | --- |
| **API 키 · 비밀 토큰 · `.env`** | **0건 (안전)** | 키가 필요한 외부 서비스 미사용 |
| **개인 사진 파일 (`.jpg`/`.png` 등)** | **0건 (안전)** | 시연 샘플은 코드 `<canvas>` 생성 이미지 |
| **개인 위치 좌표** | **0건 (안전)** | 대전시청·5개 구청 공개 중심 좌표만 포함 |
| **비밀번호** | **더미 1건 (기존 `main` 동일)** | `AdminLoginPage.tsx`의 시연용 계정(`admin@bunrion.kr` / `bunrion1234`, PR #5 유래)만 유지 — ④ 담당자 화면 PR에서 제거 후 `POST /api/admin/login`으로 교체 예정 |

### (2) 5항목 요약표 (`교영 ①` 기준)

| 항목 | 내용 (`b5e85be` PR #10 대비) |
| --- | --- |
| **묶음별 변경 파일 · 줄 수**<br>*(포트 격리·`mock.ts` 제외)* | • **공통·서버 (5개)**: `shared/types.ts`, `server/src/{app,routes/reports,store/reports,reports.test}.ts` → **`+153 / -4`**<br>• **시민 (11개)**: `locationPlatform.ts`, `HomePage`, `ItemDetailPage`, `MyReportPage`, `ReportPage`, `ReportLocationField`, `ReportPhotoField`, `disposalGuide`, `myReportStorage`, `photoMeta`, `wasteTypes` → **`+3,384 / -173`** *(촬영 스탬프 `photoMeta.ts` 제외 시 대폭 축소)*<br>• **담당자 (4개)**: `AdminLocationMapCard`, `AdminPhotoEvidenceCard`, `AdminReportDetailPage`, `AdminReportsPage` → **`+849 / -5`**<br>• **품목 43종 (1개)**: `server/data/items.json` → **`+124 / -12`** |
| **`shared/types.ts` 추가 필드** | • `Report`: `updatedAt?`, `lat?`, `lng?`, `photos?: ReportPhoto[]`<br>• `CreateReportBody`: `lat?`, `lng?`, `photos?: ReportPhoto[]`<br>• 신규 타입: `ReportPhotoSource`, `ReportPhoto` *(정식 반영 시 `photoIds?`/`photoUrls?`로 전환 예정)* |
| **사진 저장 위치 · 방식** | • 현재 시제품: `<canvas>` 압축(960px JPEG) `dataUrl`(base64)을 제보 JSON에 실어 서버 메모리(`store/reports.ts`) 임시 보관 (`express.json` 5MB 제한)<br>• 정식 반영 시: Supabase Storage(`POST /api/photos`)로 교체 예정 |
| **지도 · 주소 검색 서비스 및 키** | • **API 키 0개 (전부 무료·무키)**: Leaflet(`unpkg CDN` + OpenStreetMap) · 카카오 우편번호(`t1.kakaocdn.net postcode v2`) · OSM Nominatim(+대전 5개구 폴백) · 카카오맵 URL 링크 |
| **브라우저 저장 값** | • `localStorage`: `bunrion_my_report_ids` (최근 접수 제보 ID 최대 10건 배열)<br>• `sessionStorage`: `bunrion_admin_demo_session` (`'true'`, 기존 `main` 시연 로그인 플래그) |

---

## 1. 스냅샷 브랜치·태그 구조 및 변경분 비교

| 구분 | 이름 | 설명 |
| --- | --- | --- |
| 기준점 브랜치 | `main` | `bunrion` 원본 `b5e85be` (PR #10 시점) 무수정 스냅샷 |
| 기준점 태그 | `base-main-b5e85be` | `main` 기준 커밋 고정 태그 (`e905569`) |
| 실험 브랜치 | `exp/phase2-prototype` | 2단계 위치·사진 촬영로그·내 제보 보관함·담당자 검증 뷰 전체 반영 |
| 실험 코드 태그 (v1) | `exp-phase2-code` | 1차 프로토타입 소스 고정 태그 (`ad33450`, 29종 기준) |
| 실험 코드 태그 (v2) | `exp-phase2-v2-code` | 최신 소스 고정 태그 (`7e03e55`, 43종·홈 UX·상세 직관 가이드 포함) |
| 아카이브 태그 (v2) | `exp-phase2-v2` | v2 4종 분리 패치·출처 증빙표·검토 가이드 확정 보관 태그 |

### VS Code / GitLG / CLI에서 변경분 비교

```powershell
# 전체 변경 통계 확인 (v2 코드 기준, docs/exp-archive 제외)
git -C "C:\Users\USER\MS-Team3\bunrion-exp" diff base-main-b5e85be exp-phase2-v2-code --stat -- shared/ server/ client/

# 특정 패치만 확인
git -C "C:\Users\USER\MS-Team3\bunrion-exp" diff base-main-b5e85be exp-phase2-v2-code -- shared/types.ts server/
```

- **VS Code / GitLG**: `bunrion-exp` 폴더를 별도 창으로 열고 소스 제어(Source Control) 또는 `GitLG`에서 `base-main-b5e85be`와 `exp-phase2-v2-code`(또는 `exp-phase2-v2`) 두 커밋을 선택해 파일별 Side-by-Side Diff를 검토할 수 있습니다.

---

## 2. 기능별 분리 패치 4종 및 근거 자료 (`docs/exp-archive/`)

포트 격리(`server/src/index.ts`, `client/vite.config.ts`)와 임시 목업 래퍼(`client/src/pages/citizen/mock.ts`)는 모든 패치에서 **제외**되어 있습니다.

| 파일 | 포함 범위 | 크기 |
| --- | --- | ---: |
| `01-shared-and-server.patch` | 공통 타입(`shared/types.ts`) + 백엔드 저장·검증·테스트 4개 | 9.3 KB |
| `02-citizen-features.patch` | 공용 지도 유틸 + 시민 위치·사진 로그·보관함·홈 UX·직관 가이드 11개 | 146.9 KB |
| `03-admin-features.patch` | 담당자 핀 지도·사진 증빙 카드 및 상세/목록 4개 | 33.3 KB |
| `04-items-dataset-43.patch` | 공식 출처 기반 43종 품목 데이터셋(`server/data/items.json`) | 11.3 KB |
| `items-candidate.json` | 43종 후보 데이터셋 원본 사본 (`server/data/items.json`과 SHA256 동일) | 참고본 |
| `ITEMS_DATASET_SOURCES.md` | 보완(`#8,#9,#11,#21,#26,#29`)·신규(`#30~#43`) 20건 공식 출처 증빙표 | 근거 문서 |

---

## 3. 영역별 파일 분류표

### ① 충돌 위험 0% — 신규 독립 부품 (7개)

| 파일 | 역할 | 패치 |
| --- | --- | --- |
| `client/src/utils/locationPlatform.ts` | Leaflet·카카오 우편번호(`t1.kakaocdn.net`) 동적 로더, 커스텀 핀 아이콘, 카카오맵 URL 생성, Nominatim 정/역지오코딩 + 대전 5개 자치구 폴백, 자치구 자동 판별 | `02-citizen-features.patch` |
| `client/src/pages/citizen/ReportLocationField.tsx` | 도로명 주소 다이얼로그(`daum.Postcode.embed`), GPS 현재 위치, Leaflet 드래그/클릭 핀 지도, 관할 자치구 배지 | `02-citizen-features.patch` |
| `client/src/pages/citizen/photoMeta.ts` | 순수 TS JPEG EXIF(`DateTimeOriginal`·GPS) 파서, `<canvas>` 압축(960px/0.78) 및 촬영 시각·위치 워터마크 합성, PC 시연용 샘플 생성기 | `02-citizen-features.patch` |
| `client/src/pages/citizen/myReportStorage.ts` | `localStorage`(`bunrion_my_report_ids`, 최근 10건) 보관·삭제·404 정리 유틸 | `02-citizen-features.patch` |
| `client/src/pages/citizen/disposalGuide.ts` | 기존 `Item` 6필드 기반 1초 결론(`getDisposalSummary`)·4원칙 행동 스텝(`getActionSteps`)·단계 분리(`splitSteps`)·주의 분류(`parseCautionInfo`) 순수 유틸 | `02-citizen-features.patch` |
| `client/src/pages/admin/AdminLocationMapCard.tsx` | 담당자 상세용 Leaflet 현장 핀 지도, 소수점 5자리 좌표, 카카오맵 바로가기(좌표 미포함 시 주소 검색) | `03-admin-features.patch` |
| `client/src/pages/admin/AdminPhotoEvidenceCard.tsx` | 담당자 상세용 현장 증빙 사진 그리드, 출처 배지(`현장 직접 촬영`/`EXIF 원본 확인`/`일반 첨부`), 확대 모달 | `03-admin-features.patch` |

### ② 담당자 화면 수정 (2개)

| 파일 | 핵심 변경 | 패치 |
| --- | --- | --- |
| `client/src/pages/admin/AdminReportDetailPage.tsx` | `updatedAt` 최근 상태 반영 시각 표시, `AdminLocationMapCard`·`AdminPhotoEvidenceCard` 배치 | `03-admin-features.patch` |
| `client/src/pages/admin/AdminReportsPage.tsx` | 목록 메타 영역에 `사진 N장`·`위치 핀` 보조 칩 추가 | `03-admin-features.patch` |

### ③ 공통 타입·백엔드 수정 (5개)

| 파일 | 핵심 변경 | 패치 |
| --- | --- | --- |
| `shared/types.ts` | `ReportPhotoSource`, `ReportPhoto` 추가 및 `Report`(`updatedAt?`, `lat?`, `lng?`, `photos?`), `CreateReportBody`(`lat?`, `lng?`, `photos?`) 하위 호환 확장 | `01-shared-and-server.patch` |
| `server/src/app.ts` | `express.json({ limit: '5mb' })` 적용 (깨진 JSON `400` 미들웨어 유지) | `01-shared-and-server.patch` |
| `server/src/routes/reports.ts` | `lat`, `lng`, `photos`(최대 3장, `data:image/` 접두 검증) Zod 선택 필드 추가 (`urgency` 자동 무시 유지) | `01-shared-and-server.patch` |
| `server/src/store/reports.ts` | 유효 `lat`/`lng` 쌍·비어 있지 않은 `photos`만 저장, 상태 변경 시 `updatedAt` 기록, 샘플 #1·#2 좌표 추가 | `01-shared-and-server.patch` |
| `server/src/reports.test.ts` | 기존 테스트 유지 + 좌표/사진 저장, 키 생략, 잘못된 `dataUrl`/4장 초과 `400`, `updatedAt` 기록 테스트 5건 추가 | `01-shared-and-server.patch` |

### ④ 광태님 시민 API 연동 PR과 대조할 시민 연결부 (6개) + 데이터셋 (1개)

| 파일 | 핵심 변경 및 대조 포인트 | 패치 |
| --- | --- | --- |
| `client/src/pages/citizen/wasteTypes.ts` | `CATEGORY_TO_WASTE_TYPE`에 `대형폐기물`·`공사장 생활폐기물`·`생활계 유해폐기물`·`기타` 4종 매핑 추가(7대 분류 완성) | `02-citizen-features.patch` |
| `client/src/pages/citizen/HomePage.tsx` | 홈 히어로 카드·추천 검색어 칩·투트랙 바로가기(`내 보관함 N건`)·7개 분류 타일 건수(`N종`)·목록 1줄 배출처 힌트(`shortHint`) | `02-citizen-features.patch` |
| `client/src/pages/citizen/ReportPhotoField.tsx` | 2-Track 촬영 로그, EXIF/GPS 역지오코딩 연동, 스탬프 스위치, 카드별 `제보 위치로 적용` 버튼 | `02-citizen-features.patch` |
| `client/src/pages/citizen/ReportPage.tsx` | `?type=&item=` 프리필, 원터치 상황 칩, **사진 → 안내 배너 → 위치/지도** 배치 순서, 덮어쓰기 UX, 접수 ID 자동 저장 | `02-citizen-features.patch` |
| `client/src/pages/citizen/ItemDetailPage.tsx` | 1초 결론 배너·4원칙 행동 스텝·번호형 단계 리스트·주의/구청별 기준 차이 강조 분리 + `'이 품목 오배출 제보하기'` 버튼 | `02-citizen-features.patch` |
| `client/src/pages/citizen/MyReportPage.tsx` | 자동 보관함 카드 목록·새로고침·404 정리·`updatedAt`/사진 수/위치 요약 표시 | `02-citizen-features.patch` |
| `server/data/items.json` | 공식 출처 기반 43종(기존 보완 6종 + 신규 14종, `isCommonMistake: true` 14종, `id: 13` 보존) — 근거는 `ITEMS_DATASET_SOURCES.md` 참조 | `04-items-dataset-43.patch` |

> **정식 API 전환 1줄 매핑 포인트**:
> 현재 프로토타입의 `client/src/pages/citizen/MyReportPage.tsx`는 임시로 `client/src/pages/citizen/mock.ts`의 `getReportOptional(id)`를 호출합니다.
> 본 저장소 `client/src/api/reports.ts`(62~78행)의 정식 `getReport(id: number): Promise<Report | null>` 함수가 이미 HTTP `400`/`404` 응답 시 `null`을 반환하도록 구현되어 있으므로, 정식 병합 시 아래와 같이 1줄만 교체하면 됩니다.
>
> ```ts
> // Before (프로토타입)
> import { getReportOptional } from './mock';
> // After (본 저장소 정식 연동)
> import { getReport as getReportOptional } from '../../api/reports';
> ```
>
> *(※ `client/src/pages/citizen/mock.ts`, `server/src/index.ts`(포트 3003), `client/vite.config.ts`(포트 5175·프록시 3003)는 아카이브 패치에서 제외되어 있습니다.)*

---

## 4. 최신 `GitHub main` 대비 Dry-Run 정합성 점검 절차

본 저장소의 작업 트리를 **단 한 줄도 변경하지 않고** 패치 충돌 여부만 사전 점검합니다.

```powershell
# 1) (필요 시) 본 저장소에서 최신 main pull 후 실행
$repo = "C:\Users\USER\MS-Team3\bunrion"
$arch = "C:\Users\USER\MS-Team3\bunrion-exp\docs\exp-archive"

# 2) 읽기 전용 충돌 검사 (--check만 사용, 파일 무변경)
git -C $repo apply --check "$arch\01-shared-and-server.patch"
git -C $repo apply --check "$arch\02-citizen-features.patch"
git -C $repo apply --check "$arch\03-admin-features.patch"
git -C $repo apply --check "$arch\04-items-dataset-43.patch"
```

- 아무 출력 없이 exit code `0`이면 현재 `main` 기준으로 즉시 깔끔하게 적용 가능한 상태입니다.
- 충돌이 보고되면 해당 파일만 골라 광태님 최신 PR 변경분(특히 `client/src/pages/citizen/*`)과 수동 대조 후 새 피처 브랜치에서 반영하세요.

---

## 5. 팀원 라이브 시연 시 실험 서버(`3003` / `5175`) 재기동 명령어

터미널 2개를 열어 각각 실행합니다. (원본 `3001`/`5173` 및 타 세션 `3002`/`5174`와 포트 충돌 없음)

```powershell
# 터미널 1 — 백엔드 (http://localhost:3003)
Set-Location "C:\Users\USER\MS-Team3\bunrion-exp\server"
npm.cmd run dev
```

```powershell
# 터미널 2 — 프론트엔드 (http://localhost:5175)
Set-Location "C:\Users\USER\MS-Team3\bunrion-exp\client"
npm.cmd run dev
```

---

## 추후 2단계 고도화 아이디어 메모

- **품목 상세 비문자 시각화 확장**: 공식 재질 마크(PET·PP·종이팩 등 SVG 픽토그램) 및 대표 혼동 품목 2열 O/X 비교 카드(예: 물 아이스팩 vs 젤 아이스팩 좌우 대비)
