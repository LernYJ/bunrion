# 분리온 API 명세

타입 정의는 `shared/types.ts`를 기준으로 한다.

## 공통 규칙

- 요청과 응답 본문은 모두 JSON (`Content-Type: application/json`). 단, 사진 올리기(7번)의 요청 본문만 JPEG 파일
- 실패 응답은 항상 `{ "error": "메시지" }` 모양 (`ErrorResponse`)
- 제보(3~6번)는 저장소(DB)에, 담당자 로그인(8번)과 담당자 토큰 확인은 로그인 서비스에 연결하지 못하면 503. 화면은 `error` 문장을 그대로 보여 주면 된다
- `createdAt`은 ISO 8601 문자열 (예: `"2026-12-19T12:00:00.000Z"`)

| 메서드 | 주소 | 성공 응답 | 실패 응답 | 🔜 아직 서버에 없는 부분 |
|---|---|---|---|---|
| GET | `/api/items?q=검색어` | 200 `Item[]` | — | — |
| GET | `/api/items/:id` | 200 `Item` | 400, 404 | — |
| POST | `/api/reports` | 201 `CreateReportResponse` | 400 | — |
| GET | `/api/reports?type=&status=` | 200 `Report[]` | 400, 401 | — |
| GET | `/api/reports/:id` | 200 `Report` | 400, 404 | — |
| PATCH | `/api/reports/:id` | 200 `Report` | 400, 401, 404 | — |
| PATCH | `/api/reports/:id/invalid` | 200 `Report` | 400, 401, 404 | — |
| POST | `/api/photos` | 201 `UploadPhotoResponse` | 400, 413 | — |
| POST | `/api/admin/login` | 200 `AdminLoginResponse` | 400, 401, 429 | — |

**🔜는 약속만 정했고 아직 동작하지 않는다는 뜻이다.** 지금 서버는 모르는 칸을 오류 없이 버린다. 예를 들어 `photoIds`를 보내도 201이 오지만 저장되지 않는다. 기능을 만드는 PR에서 그 줄의 🔜를 함께 지운다.

## 사진·좌표 공개 규칙

제보 번호는 1, 2, 3처럼 이어져서 남의 번호를 쉽게 맞힐 수 있다. 그래서 사진과 좌표는 아래 두 사람에게만 준다.

| 누가 | 요청 헤더 | 어떻게 얻나 |
|---|---|---|
| 제보한 사람 | `X-Report-Token: <viewToken>` | 신고 등록 응답에서 한 번만 받는다 |
| 담당자 | `Authorization: Bearer <accessToken>` | 담당자 로그인(8번) |

- 목록과 상태 변경은 담당자만 할 수 있고, 응답에 좌표도 들어 있다.
- 열쇠나 담당자 토큰이 없거나 틀리면 신고 상세는 (401이 아니라) 오류 없이 `lat`, `lng`, `photoUrls`만 빼고 준다. `photoCount`는 누구에게나 준다.
- `photoUrls`는 잠깐만 쓸 수 있는 주소다. 저장해 두지 말고, 만료되면 신고 상세를 다시 조회한다.
- 신고 목록에는 `photoUrls`를 넣지 않는다. 사진이 있는지는 `photoCount`로 표시한다.
- `viewToken`은 신고 등록 응답에만 있다. 목록, 상세, 상태 변경 응답에는 절대 넣지 않는다.

---

## 1. 품목 검색 — `GET /api/items?q=검색어`

품목 이름(`name`) 또는 분류(`category`)에 검색어가 포함된 품목 목록을 돌려준다.

- `q`는 앞뒤 공백을 `trim`하고, 대소문자를 구분하지 않고 검색한다.
- `q`가 없거나 `trim` 후 비어 있으면 → 전체 목록
- 결과가 없으면 → 빈 배열 `[]` (404 아님)

**요청**
```
GET /api/items?q=페트
```

**응답 200**
```json
[
  {
    "id": 1,
    "name": "페트병",
    "category": "플라스틱",
    "howTo": "내용물을 비우고 라벨을 떼어 찌그러뜨려 배출",
    "caution": "뚜껑은 따로 분리",
    "isCommonMistake": true
  }
]
```

---

## 2. 품목 상세 — `GET /api/items/:id`

`where`, `steps`, `sourceName`, `sourceUrl`은 선택 칸이다. 아직 채우지 않은 품목에는 칸 자체가 없으므로, 화면은 없을 때 `howTo`와 `caution`만 보여 준다. `steps[].icon`은 `STEP_ICONS` 12개 중 하나다. 검색(1번) 결과에도 같은 칸이 들어 있다.

**요청**
```
GET /api/items/1
```

**응답 200**
```json
{
  "id": 1,
  "name": "페트병",
  "category": "플라스틱",
  "howTo": "내용물을 비우고 라벨을 떼어 찌그러뜨려 배출",
  "caution": "뚜껑은 따로 분리",
  "isCommonMistake": true,
  "where": "투명 페트병 전용 수거함",
  "steps": [
    { "icon": "empty", "text": "내용물을 비워요" },
    { "icon": "remove", "text": "라벨을 떼요" },
    { "icon": "flatten", "text": "납작하게 눌러요" },
    { "icon": "bin", "text": "전용 수거함에 넣어요" }
  ],
  "sourceName": "대전광역시청",
  "sourceUrl": "https://www.daejeon.go.kr/"
}
```

**응답 400** — `:id`가 양의 정수(`/^\d+$/` 및 `> 0`)가 아닐 때
```json
{ "error": "유효하지 않은 품목 ID입니다." }
```

**응답 404** — 해당 id가 없을 때
```json
{ "error": "품목을 찾을 수 없습니다." }
```

---

## 3. 신고 등록 — `POST /api/reports`

서버가 `id`, `status`(`"접수"`), `createdAt`을 채워서 저장한다. 클라이언트가 `urgency`를 전달하더라도 무시하며, 미지정 시 응답 객체에서 `urgency` 키를 생략한다.
- `type`은 `REPORT_TYPES`(`'무단투기' | '오배출' | '수거누락' | '기타'`) 중 하나여야 하며, 그 외 값이면 `400 ErrorResponse`를 반환한다.
- `content`와 `address`는 빈 문자열 또는 공백만 있는 경우(`.trim().length === 0`) 모두 `400 ErrorResponse`로 차단한다.
- 좌표(`lat`, `lng`)가 없으면 `address`에 동·로·길 이름과 번지가 있어야 한다 (예: `둔산동 123`, `둔산로 100`). 없으면 400. 규칙은 `shared/address.ts` 한 곳에 있고 화면과 서버가 함께 쓴다.

**좌표와 사진 (모두 선택)**
- `lat`은 -90~90, `lng`는 -180~180 사이의 숫자. 벗어나거나 숫자가 아니면 400
- `lat`과 `lng` 중 하나만 오면 둘 다 저장하지 않는다 (제보 자체는 접수한다).
- **실제로 얻은 좌표만 보낸다.** 위치를 못 얻었을 때 시청이나 구청 좌표를 대신 넣지 않는다. 주소를 직접 고치면 `lat`, `lng`를 지운다. 담당자가 엉뚱한 곳으로 가게 되기 때문이다.
- `photoIds`는 사진 올리기(7번)에서 받은 번호로 최대 3개. 4개 이상이거나, 없는 번호이거나, 다른 제보에 이미 쓴 번호이면 400
- 응답에는 `viewToken`이 한 번만 들어 있다. 화면은 이 값을 브라우저에 저장해 두고, 없을 때도 멈추지 않아야 한다.

**요청**
```
POST /api/reports
Content-Type: application/json

{
  "type": "무단투기",
  "content": "골목 입구에 대형 쓰레기봉투가 쌓여 있어요.",
  "address": "대전 서구 둔산동 123",
  "lat": 36.3504,
  "lng": 127.3845
}
```

**응답 201** — 저장된 Report와 `viewToken`
```json
{
  "id": 7,
  "type": "무단투기",
  "content": "골목 입구에 대형 쓰레기봉투가 쌓여 있어요.",
  "address": "대전 서구 둔산동 123",
  "status": "접수",
  "createdAt": "2026-12-19T12:00:00.000Z",
  "lat": 36.3504,
  "lng": 127.3845,
  "viewToken": "k3J9…(43자 무작위 글자)"
}
```

**응답 400** — `content`가 비었을 때 (공백만 있는 경우도 빈 것으로 본다)
```json
{ "error": "신고 내용을 입력해 주세요." }
```

---

## 4. 신고 목록 — `GET /api/reports?type=&status=`

- 담당자만 볼 수 있다. `Authorization: Bearer <accessToken>`이 없거나 틀리면 401
- 좌표가 있으면 `lat`, `lng`, 사진이 있으면 `photoCount`가 들어 있다. `photoUrls`는 없다.

- `type`, `status`는 둘 다 선택. 미전달이거나 빈 문자열(`""`)이면 해당 조건은 필터에서 제외하고 `200`을 반환한다.
- 둘 다 유효한 값으로 넣으면 두 조건을 모두 만족하는 것만 돌려준다.
- 유효하지 않은 `type` 또는 `status` 값이 들어오면 `400 ErrorResponse`를 반환한다.
- 아무 조건이 없으면 → 전체 목록
- 결과가 없으면 → 빈 배열 `[]`
- 정렬: 최신순 (`createdAt` 내림차순)
- 한글 값은 URL 인코딩된다 (브라우저나 `fetch`가 자동 처리)

**요청**
```
GET /api/reports?type=무단투기&status=접수
```

**응답 200**
```json
[
  {
    "id": 7,
    "type": "무단투기",
    "content": "골목 입구에 대형 쓰레기봉투가 쌓여 있어요.",
    "address": "대전 서구 둔산동 123",
    "status": "접수",
    "createdAt": "2026-12-19T12:00:00.000Z"
  }
]
```

**응답 400** — `type` 또는 `status` 값이 유효하지 않을 때
```json
{ "error": "유효하지 않은 필터 값입니다." }
```

---

## 5. 신고 상세 — `GET /api/reports/:id`

`X-Report-Token`이 맞거나 담당자 토큰이 맞을 때만 `lat`, `lng`, `photoUrls`가 들어 있다 (위 '사진·좌표 공개 규칙').

**요청**
```
GET /api/reports/7
```

**응답 200**
```json
{
  "id": 7,
  "type": "무단투기",
  "content": "골목 입구에 대형 쓰레기봉투가 쌓여 있어요.",
  "address": "대전 서구 둔산동 123",
  "status": "접수",
  "createdAt": "2026-12-19T12:00:00.000Z"
}
```

**응답 400** — `:id`가 양의 정수(`/^\d+$/` 및 `> 0`)가 아닐 때
```json
{ "error": "유효하지 않은 신고 ID입니다." }
```

**응답 404**
```json
{ "error": "신고를 찾을 수 없습니다." }
```

---

## 6. 신고 상태 변경 — `PATCH /api/reports/:id`

- 담당자만 할 수 있다. `Authorization: Bearer <accessToken>`이 없거나 틀리면 401
- 성공하면 `updatedAt`에 바꾼 시각이 들어간다. 좌표가 있으면 `lat`, `lng`도 들어 있다.

- `접수 ↔ 처리중 ↔ 완료` 역방향 변경과 동일 상태 재요청을 모두 `200`으로 허용한다.
- 빈 바디(`{}`) 및 잘못된 JSON 요청은 `400 ErrorResponse`를 반환한다.

**요청**
```
PATCH /api/reports/7
Content-Type: application/json

{ "status": "처리중" }
```

**응답 200** — 바뀐 Report
```json
{
  "id": 7,
  "type": "무단투기",
  "content": "골목 입구에 대형 쓰레기봉투가 쌓여 있어요.",
  "address": "대전 서구 둔산동 123",
  "status": "처리중",
  "createdAt": "2026-12-19T12:00:00.000Z",
  "updatedAt": "2026-12-19T15:30:00.000Z"
}
```

**응답 400** — `:id` 형식 오류, 빈 바디(`{}`), 잘못된 JSON, 또는 `status`가 `접수`/`처리중`/`완료` 중 하나가 아닐 때
```json
{ "error": "status 값은 '접수', '처리중', '완료' 중 하나여야 합니다." }
```

**응답 404** — 해당 id가 없을 때
```json
{ "error": "신고를 찾을 수 없습니다." }
```

### 제보 반려 — `PATCH /api/reports/:id/invalid`

- 담당자만 할 수 있다. 본문은 `{ "isInvalid": true }`, 되돌릴 때는 `{ "isInvalid": false }`
- **지우지 않고 표시만 한다.** 처리 상태와 `updatedAt`은 바뀌지 않는다.
- 처리한 제보에는 `"isInvalid": true`가 들어 있다. 아니면 칸 자체가 없다. 번호로 조회하면 누구에게나 보인다.
- 신고 목록(4번)에서는 빠진다. `GET /api/reports?invalid=true`로 부르면 반려한 제보만 온다.

### 접수 취소 — `POST /api/reports/:id/cancel`

- 제보한 사람만 할 수 있다. `X-Report-Token: <viewToken>`이 없거나 틀리면 403. 본문은 없다.
- `접수` 상태일 때만 된다. 처리를 시작했거나 반려된 제보는 409
- **지우지 않고 표시만 한다.** 취소한 제보에는 `"isCanceled": true`가 들어 있다. 아니면 칸 자체가 없다.
- 신고 목록(4번)에서는 항상 빠진다(`invalid=true`일 때도). 되돌릴 수 없으므로 다시 제보해야 한다.
- 취소한 제보의 상태 변경과 반려는 409

---

## 7. 사진 올리기 — `POST /api/photos`

사진을 먼저 한 장씩 올려 번호(`photoId`)를 받고, 그 번호를 신고 등록(3번)의 `photoIds`에 넣는다.

- 본문은 JPEG 파일 그대로, 3MB(`MAX_PHOTO_BYTES`) 이하
- 화면은 올리기 전에 사진을 줄여서 JPEG로 다시 만든다. 이때 사진 속 위치 정보(EXIF)도 없어진다.
- 서버는 `Content-Type`만 믿지 않고 실제 JPEG인지 다시 확인한다.

**요청**
```
POST /api/photos
Content-Type: image/jpeg

(JPEG 파일)
```

**응답 201**
```json
{ "photoId": "0b8f6c1e-5d0a-4c55-9a0e-2f6f0f1f7a11" }
```

**응답 400** — 비어 있거나 JPEG가 아닐 때
```json
{ "error": "JPEG 사진만 올릴 수 있습니다." }
```

**응답 413** — 3MB를 넘을 때
```json
{ "error": "사진은 3MB 이하만 올릴 수 있습니다." }
```

---

## 8. 담당자 로그인 — `POST /api/admin/login`

- 배포에서는 Supabase에 만든 계정 중 **담당자 표시(`app_metadata.role`이 `admin`)가 있는 계정만** 로그인된다.
- 키가 없는 컴퓨터에서 `npm run dev`로 켜면 시연 계정(`server/src/auth/demoAuth.ts`)으로 로그인된다. 배포에서는 켜지지 않는다.
- `accessToken`은 Supabase 기본 설정으로 1시간 동안 쓸 수 있다. 만료되면 목록과 상태 변경이 401을 주므로 다시 로그인한다.

**요청**
```
POST /api/admin/login
Content-Type: application/json

{ "email": "담당자 이메일", "password": "비밀번호" }
```

**응답 200**
```json
{ "accessToken": "..." }
```

**응답 400** — 이메일이나 비밀번호가 비었을 때
```json
{ "error": "이메일과 비밀번호를 입력해 주세요." }
```

**응답 401** — 이메일이나 비밀번호가 틀렸을 때 (어느 쪽이 틀렸는지는 알려 주지 않는다)
```json
{ "error": "이메일 또는 비밀번호가 올바르지 않습니다." }
```

**응답 429** — 같은 곳(IP)에서 1분 안에 5번 틀린 뒤 또 시도할 때. `Retry-After` 헤더에 기다릴 초가 들어 있다
```json
{ "error": "로그인을 여러 번 시도했습니다. 42초 뒤에 다시 시도해 주세요." }
```

- 길어야 1분이면 풀리고, 성공하면 처음부터 다시 센다. 계정이 아니라 접속한 곳마다 세므로 다른 곳에 있는 담당자는 로그인할 수 있다.
- 이미 로그인한 담당자의 요청은 막지 않는다. 같은 와이파이를 쓰는 사람들은 한 곳으로 센다.

**응답 503** — 로그인 서비스에 연결하지 못했거나 서버에 설정이 빠졌을 때
```json
{ "error": "담당자 확인 서비스에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요." }
```

담당자만 쓰는 주소(4번, 6번)에서 토큰이 없거나 만료됐을 때의 401
```json
{ "error": "담당자 로그인이 필요합니다." }
```

---

## 확정된 세부 정책

- **`POST /api/reports`**: `type`(`REPORT_TYPES` 4종) 오류 및 `content`·`address` 빈 문자열/공백(`.trim().length === 0`) 시 모두 `400 ErrorResponse`로 차단한다. 클라이언트가 전달한 `urgency`는 무시하며, 미지정 시 응답에서 `urgency` 키를 생략한다.
- **`GET /api/reports?type=&status=`**: 쿼리 미전달 또는 빈 문자열(`""`)은 해당 필터를 제외하고 `200`을 반환하며, 유효하지 않은 값이 전달되면 `400 ErrorResponse`를 반환한다.
- **`PATCH /api/reports/:id`**: `접수 ↔ 처리중 ↔ 완료` 역방향 변경 및 동일 상태 재요청을 모두 `200`으로 허용한다. 빈 바디(`{}`) 및 잘못된 JSON 요청은 `400 ErrorResponse`를 반환한다.
- **검색 및 `:id` 경로 파라미터 기준**: `GET /api/items?q=` 검색은 `name`과 `category`를 모두 포함한다(앞뒤 공백 `trim`, 대소문자 무시). `:id` 경로 파라미터(`/items/:id`, `/reports/:id`)가 `/^\d+$/` 및 양의 정수(`> 0`) 조건을 충족하지 않으면 `400 ErrorResponse`를 반환하고, 유효한 ID가 존재하지 않으면 `404 ErrorResponse`를 반환한다.
