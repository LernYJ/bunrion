// 분리온 공통 타입 — client(화면)와 server(서버)가 함께 import 해서 쓴다.
// 이 파일을 바꾸면 양쪽에 모두 영향이 가므로, 수정은 PR로 팀과 공유한 뒤 반영한다.

/** 네컷 배출 방법에 쓰는 그림 이름 12개 (그림 파일: client/public/steps/이름.png) */
export type StepIcon =
  | 'empty' // 내용물 비우기
  | 'rinse' // 물로 헹구기
  | 'remove' // 라벨·다른 재질 떼기
  | 'flatten' // 납작하게 누르기
  | 'dry' // 말리기
  | 'wrap' // 신문지로 싸기
  | 'tape' // 테이프로 감싸기
  | 'tie' // 끈으로 묶기
  | 'bag' // 종량제봉투에 넣기
  | 'bin' // 전용 수거함에 넣기
  | 'call' // 구청에 신청하기
  | 'sticker'; // 신고 스티커 붙이기

/** 네컷 배출 방법의 한 칸 */
export type DisposalStep = {
  icon: StepIcon; // 그림 이름
  text: string; // 짧은 설명, 20자 안팎 (예: "내용물을 비워요")
};

/** 분리배출 품목 하나 */
export type Item = {
  id: number; // 품목 고유 번호
  name: string; // 품목 이름 (예: "페트병")
  category: string; // 분류 (예: "플라스틱", "종이", "일반쓰레기")
  howTo: string; // 올바른 배출 방법
  caution: string; // 배출 시 주의사항
  isCommonMistake: boolean; // 사람들이 자주 잘못 버리는 품목인지 여부
  where?: string; // 어디에 버리는지 (예: "투명 페트병 전용 수거함")
  steps?: DisposalStep[]; // 네컷 배출 방법, 3~4칸. 없으면 howTo만 보여 준다
  sourceName?: string; // 출처 기관 이름 (예: "대전광역시청")
  sourceUrl?: string; // 출처 주소, https로 시작
};

/** 신고 종류 */
export type ReportType = '무단투기' | '오배출' | '수거누락' | '기타';

/** 신고 처리 상태 */
export type ReportStatus = '접수' | '처리중' | '완료';

/** 제보 사진 메타 출처 */
export type ReportPhotoSource = 'camera' | 'exif' | 'manual';

/** 제보 첨부 사진 (최대 3장) */
export type ReportPhoto = {
  dataUrl: string;
  fileName?: string;
  takenAt: string;
  lat?: number;
  lng?: number;
  address?: string;
  source: ReportPhotoSource;
  watermarked?: boolean;
};

/** 신고 한 건 */
export type Report = {
  id: number; // 신고 고유 번호 (서버가 자동 부여)
  type: ReportType; // 신고 종류
  content: string; // 신고 내용 (빈 문자열 불가)
  address: string; // 신고 위치 주소
  status: ReportStatus; // 처리 상태 (새 신고는 '접수'로 시작)
  createdAt: string; // 신고 시각, ISO 8601 형식 (예: "2026-12-19T12:00:00.000Z")
  updatedAt?: string; // 상태를 마지막으로 바꾼 시각 (ISO 8601)
  lat?: number; // 위도. lat과 lng는 항상 둘 다 있거나 둘 다 없다
  lng?: number; // 경도
  photos?: ReportPhoto[]; // 첨부 사진 목록 (선택, 최대 3장)
  photoCount?: number; // 사진 장수 (1~3). 사진이 없으면 없음
  photoUrls?: string[]; // 잠깐만 쓸 수 있는 사진 주소. 신고 상세에만 있고 목록에는 없다
  urgency?: 1 | 2 | 3; // 긴급도 (1 낮음 ~ 3 높음) — 지금은 비워 두고, 나중에 Azure AI가 채울 자리
};

// ---- 아래는 편의용 추가 항목 (위 타입 이름은 그대로 두고 덧붙인 것) ----

/** 서버에서 type/status 값이 올바른지 검사할 때 쓰는 목록 */
export const REPORT_TYPES: ReportType[] = ['무단투기', '오배출', '수거누락', '기타'];
export const REPORT_STATUSES: ReportStatus[] = ['접수', '처리중', '완료'];

/** 품목 데이터의 steps[].icon 값이 올바른지 검사할 때 쓰는 목록 */
export const STEP_ICONS: StepIcon[] = [
  'empty',
  'rinse',
  'remove',
  'flatten',
  'dry',
  'wrap',
  'tape',
  'tie',
  'bag',
  'bin',
  'call',
  'sticker',
];

/** 사진 제한 — 화면과 서버가 같은 값을 쓴다 */
export const MAX_REPORT_PHOTOS = 3; // 제보 하나에 붙일 수 있는 사진 수
export const MAX_PHOTO_BYTES = 3 * 1024 * 1024; // 서버가 받는 사진 한 장의 최대 크기 (3MB, 화면에서 줄인 뒤 기준)

/** POST /api/reports 요청 body */
export type CreateReportBody = {
  type: ReportType; // 신고 종류
  content: string; // 신고 내용
  address: string; // 신고 위치 주소
  lat?: number; // 위도. 실제 GPS나 지도에서 얻은 값만 넣는다 (못 얻었으면 lat, lng 둘 다 뺀다)
  lng?: number; // 경도
  photos?: ReportPhoto[]; // 시제품은 제보 JSON에 사진 메타데이터를 포함한다
  photoIds?: string[]; // 정식 사진 저장소 도입 시 업로드한 사진 번호를 전달한다
};

/** POST /api/reports 응답 */
export type CreateReportResponse = Report & {
  viewToken?: string; // 이 제보의 사진·좌표를 볼 수 있는 열쇠. 등록 응답에서 한 번만 준다 (DB 연결 전에는 없음)
};

/** POST /api/photos 응답 (요청 본문은 JSON이 아니라 JPEG 파일 그대로) */
export type UploadPhotoResponse = {
  photoId: string; // 제보를 등록할 때 photoIds에 넣는 값
};

/** POST /api/admin/login 요청 body */
export type AdminLoginBody = {
  email: string;
  password: string;
};

/** POST /api/admin/login 응답 */
export type AdminLoginResponse = {
  accessToken: string; // 담당자 요청의 Authorization: Bearer 뒤에 붙이는 값
};

/** PATCH /api/reports/:id 요청 body */
export type UpdateReportStatusBody = {
  status: ReportStatus; // 바꿀 처리 상태
};

/** 실패 응답(400, 404 등)의 공통 모양 */
export type ErrorResponse = {
  error: string; // 사람이 읽을 수 있는 에러 메시지
};
