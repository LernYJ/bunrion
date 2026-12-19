# 분리온 API 명세

타입 정의는 `shared/types.ts`를 기준으로 한다.

## 공통 규칙

- 요청과 응답 본문은 모두 JSON (`Content-Type: application/json`)
- 실패 응답은 항상 `{ "error": "메시지" }` 모양 (`ErrorResponse`)
- `createdAt`은 ISO 8601 문자열 (예: `"2026-12-19T12:00:00.000Z"`)

| 메서드 | 주소 | 성공 응답 | 실패 응답 |
|---|---|---|---|
| GET | `/api/items?q=검색어` | 200 `Item[]` | — |
| GET | `/api/items/:id` | 200 `Item` | 404 |
| POST | `/api/reports` | 201 `Report` | 400 |
| GET | `/api/reports?type=&status=` | 200 `Report[]` | — |
| GET | `/api/reports/:id` | 200 `Report` | 404 |
| PATCH | `/api/reports/:id` | 200 `Report` | 400, 404 |

---

## 1. 품목 검색 — `GET /api/items?q=검색어`

품목 이름에 검색어가 들어간 품목 목록을 돌려준다.

- `q`가 없거나 비어 있으면 → 전체 목록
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

**응답 404** — 해당 id가 없을 때
```json
{ "error": "품목을 찾을 수 없습니다." }
```

---

## 3. 신고 등록 — `POST /api/reports`

서버가 `id`, `status`(`"접수"`), `createdAt`을 채워서 저장한다. `urgency`는 지금은 넣지 않는다.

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

- `type`, `status`는 둘 다 선택. 넣은 조건만 적용하고, 둘 다 넣으면 두 조건을 모두 만족하는 것만 돌려준다.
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

**응답 404**
```json
{ "error": "신고를 찾을 수 없습니다." }
```

---

## 6. 신고 상태 변경 — `PATCH /api/reports/:id`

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

**응답 400** — `status`가 `접수`/`처리중`/`완료` 중 하나가 아닐 때
```json
{ "error": "status 값은 '접수', '처리중', '완료' 중 하나여야 합니다." }
```

**응답 404** — 해당 id가 없을 때
```json
{ "error": "신고를 찾을 수 없습니다." }
```

---

## 팀에서 정할 것 (미정)

- [ ] POST에서 `type`이 4가지 값이 아니거나 `address`가 비었을 때도 400으로 막을지 → 막는 쪽 추천
- [ ] GET 목록에 잘못된 `type`/`status`가 들어오면 400을 줄지, 빈 배열을 줄지
- [ ] 상태를 거꾸로 바꾸는 것(`완료` → `접수`)을 허용할지
