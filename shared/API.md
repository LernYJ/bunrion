# 분리온 API 명세

타입 정의는 `shared/types.ts`를 기준으로 한다.

## 공통 규칙

- 요청과 응답 본문은 모두 JSON (`Content-Type: application/json`)
- 실패 응답은 항상 `{ "error": "메시지" }` 모양 (`ErrorResponse`)
- `createdAt`은 ISO 8601 문자열 (예: `"2026-12-19T12:00:00.000Z"`)

| 메서드 | 주소 | 성공 응답 | 실패 응답 |
|---|---|---|---|
| GET | `/api/items?q=검색어` | 200 `Item[]` | — |
| GET | `/api/items/:id` | 200 `Item` | 400, 404 |
| POST | `/api/reports` | 201 `Report` | 400 |
| GET | `/api/reports?type=&status=` | 200 `Report[]` | 400 |
| GET | `/api/reports/:id` | 200 `Report` | 400, 404 |
| PATCH | `/api/reports/:id` | 200 `Report` | 400, 404 |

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
  "isCommonMistake": true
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

**요청**
```
POST /api/reports
Content-Type: application/json

{
  "type": "무단투기",
  "content": "골목 입구에 대형 쓰레기봉투가 쌓여 있어요.",
  "address": "대전 서구 둔산동 123"
}
```

**응답 201** — 저장된 Report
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

**응답 400** — `content`가 비었을 때 (공백만 있는 경우도 빈 것으로 본다)
```json
{ "error": "신고 내용을 입력해 주세요." }
```

---

## 4. 신고 목록 — `GET /api/reports?type=&status=`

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
  "createdAt": "2026-12-19T12:00:00.000Z"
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

---

## 확정된 세부 정책

- **`POST /api/reports`**: `type`(`REPORT_TYPES` 4종) 오류 및 `content`·`address` 빈 문자열/공백(`.trim().length === 0`) 시 모두 `400 ErrorResponse`로 차단한다. 클라이언트가 전달한 `urgency`는 무시하며, 미지정 시 응답에서 `urgency` 키를 생략한다.
- **`GET /api/reports?type=&status=`**: 쿼리 미전달 또는 빈 문자열(`""`)은 해당 필터를 제외하고 `200`을 반환하며, 유효하지 않은 값이 전달되면 `400 ErrorResponse`를 반환한다.
- **`PATCH /api/reports/:id`**: `접수 ↔ 처리중 ↔ 완료` 역방향 변경 및 동일 상태 재요청을 모두 `200`으로 허용한다. 빈 바디(`{}`) 및 잘못된 JSON 요청은 `400 ErrorResponse`를 반환한다.
- **검색 및 `:id` 경로 파라미터 기준**: `GET /api/items?q=` 검색은 `name`과 `category`를 모두 포함한다(앞뒤 공백 `trim`, 대소문자 무시). `:id` 경로 파라미터(`/items/:id`, `/reports/:id`)가 `/^\d+$/` 및 양의 정수(`> 0`) 조건을 충족하지 않으면 `400 ErrorResponse`를 반환하고, 유효한 ID가 존재하지 않으면 `404 ErrorResponse`를 반환한다.
