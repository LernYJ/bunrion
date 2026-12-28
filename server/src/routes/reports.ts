import { Router } from 'express';
import { z } from 'zod';
import { ADDRESS_NOT_SPECIFIC, isSpecificAddress } from '../../../shared/address';
import {
  MAX_REPORT_PHOTOS,
  REPORT_STATUSES,
  REPORT_TYPES,
  type CreateReportResponse,
  type ErrorResponse,
  type ReportStatus,
  type ReportType,
} from '../../../shared/types';
import { isAdminRequest, requireAdmin } from '../auth/adminAccess';
import { photoStore } from '../store/photos';
import { reportStore } from '../store/reports';
import { parseId } from '../utils/parseId';
import {
  createViewToken,
  hashViewToken,
  isReportOwner,
  toFullReport,
  toPublicReport,
} from '../utils/reportAccess';

// /api/reports 아래의 주소들을 담당하는 라우터
export const reportsRouter = Router();

const INVALID_ID = '유효하지 않은 신고 ID입니다.';
const NOT_FOUND = '신고를 찾을 수 없습니다.';
const CANCELED = '제보한 사람이 접수를 취소한 제보입니다.';
const NOT_OWNER = '제보한 브라우저에서만 취소할 수 있습니다.';
const CANNOT_CANCEL = '이미 처리를 시작했거나 반려된 제보는 취소할 수 없습니다.';
const INVALID_LOCATION = '위치 좌표가 올바르지 않습니다.';
const INVALID_STATUS = "status 값은 '접수', '처리중', '완료' 중 하나여야 합니다.";

// ---- 입력 검사 규칙 (zod) ----
const coordinate = (max: number) =>
  z
    .number({ error: INVALID_LOCATION })
    .min(-max, { error: INVALID_LOCATION })
    .max(max, { error: INVALID_LOCATION })
    .optional();

// z.object는 정의하지 않은 필드(예: urgency)를 자동으로 버린다 → "urgency는 무시" 규칙이 저절로 지켜짐
const createReportSchema = z.object({
  type: z.enum(REPORT_TYPES as [ReportType, ...ReportType[]], {
    error: '신고 종류가 올바르지 않습니다.',
  }),
  content: z
    .string({ error: '신고 내용을 입력해 주세요.' })
    .trim() // 앞뒤 공백 제거 → 공백만 있으면 빈 문자열이 됨
    .min(1, { error: '신고 내용을 입력해 주세요.' }),
  address: z
    .string({ error: '주소를 입력해 주세요.' })
    .trim()
    .min(1, { error: '주소를 입력해 주세요.' }),
  lat: coordinate(90),
  lng: coordinate(180),
  photoIds: z
    .array(z.string({ error: '유효하지 않은 사진 번호입니다.' }).trim().min(1, { error: '유효하지 않은 사진 번호입니다.' }), {
      error: '사진 목록 형식이 올바르지 않습니다.',
    })
    .max(MAX_REPORT_PHOTOS, { error: `사진은 최대 ${MAX_REPORT_PHOTOS}장까지 첨부할 수 있습니다.` })
    .optional(),
});

const updateStatusSchema = z.object({
  status: z.enum(REPORT_STATUSES as [ReportStatus, ...ReportStatus[]], { error: INVALID_STATUS }),
});

const updateInvalidSchema = z.object({ isInvalid: z.boolean() });

function sendError(res: import('express').Response, code: number, message: string) {
  const body: ErrorResponse = { error: message };
  res.status(code).json(body);
}

/** 담당자가 바꾸지 못했을 때: 취소된 제보면 409, 없는 번호면 404 */
async function sendNotChanged(res: import('express').Response, id: number) {
  const report = await reportStore.find(id);
  if (report?.isCanceled) sendError(res, 409, CANCELED);
  else sendError(res, 404, NOT_FOUND);
}

// async 함수에서 오류가 나면 Express 5가 app.ts의 에러 처리 미들웨어로 넘겨 준다 → try/catch가 필요 없다

// POST /api/reports → 201 + 저장된 Report + viewToken(이 응답에서 한 번만)
reportsRouter.post('/', async (req, res) => {
  const parsed = createReportSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    sendError(res, 400, parsed.error.issues[0].message); // 첫 번째 문제만 알려 준다
    return;
  }

  const { lat, lng, photoIds, ...rest } = parsed.data;
  const hasLocation = lat !== undefined && lng !== undefined; // 하나만 오면 둘 다 버린다
  // 사진을 연결하기 전에 확인한다 → 거절해도 사진은 그대로 다시 쓸 수 있다
  if (!hasLocation && !isSpecificAddress(rest.address)) {
    sendError(res, 400, ADDRESS_NOT_SPECIFIC);
    return;
  }
  const normalizedPhotoIds = photoIds?.length ? photoIds : undefined;

  if (normalizedPhotoIds) {
    const claimed = await photoStore.claim(normalizedPhotoIds);
    if (!claimed) {
      sendError(res, 400, '유효하지 않거나 이미 사용된 사진 번호입니다.');
      return;
    }
  }

  const viewToken = createViewToken();
  const report = await reportStore
    .create({
      ...rest,
      ...(hasLocation ? { lat, lng } : {}),
      ...(normalizedPhotoIds ? { photoIds: normalizedPhotoIds } : {}),
      viewTokenHash: hashViewToken(viewToken),
    })
    .catch(async (err: unknown) => {
      if (normalizedPhotoIds) await photoStore.release(normalizedPhotoIds);
      throw err;
    });

  const photoUrls = report.photoIds?.length
    ? await photoStore.createSignedUrls(report.photoIds).catch(() => undefined) // 제보는 이미 저장됐으니 실패로 답하지 않는다
    : undefined;
  const body: CreateReportResponse = { ...toFullReport(report, photoUrls), viewToken };
  res.status(201).json(body);
});

// GET /api/reports?type=&status=&invalid= → Report[]
// '잘못된 신고'는 빼고 준다. invalid=true면 반대로 잘못된 신고만 준다
// 미전달이나 빈 문자열("")은 필터 제외, 목록에 없는 값이면 400
// 담당자로 확인됐을 때만 좌표를 넣는다
reportsRouter.get('/', requireAdmin, async (req, res) => {
  const { type, status, invalid } = req.query;

  const isValid = (value: unknown, allowed: readonly string[]) =>
    value === undefined || value === '' || (typeof value === 'string' && allowed.includes(value));

  if (!isValid(type, REPORT_TYPES) || !isValid(status, REPORT_STATUSES) || !isValid(invalid, ['true', 'false'])) {
    sendError(res, 400, '유효하지 않은 필터 값입니다.');
    return;
  }

  const reports = await reportStore.list({
    type: type ? (type as ReportType) : undefined,
    status: status ? (status as ReportStatus) : undefined,
    invalid: invalid === 'true',
  });
  res.json(reports.map((report) => (res.locals.isAdmin ? toFullReport(report) : toPublicReport(report))));
});

// GET /api/reports/:id → Report (형식 오류 400, 없으면 404)
// 제보한 사람(X-Report-Token)이거나 담당자(Authorization)일 때만 좌표를 넣는다. 틀려도 오류가 아니라 좌표만 빼고 200
reportsRouter.get('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return sendError(res, 400, INVALID_ID);

  const report = await reportStore.find(id);
  if (!report) return sendError(res, 404, NOT_FOUND);

  const canSeeAll = isReportOwner(report, req.get('X-Report-Token')) || (await isAdminRequest(req));
  if (!canSeeAll) {
    res.json(toPublicReport(report));
    return;
  }

  const photoUrls = report.photoIds?.length
    ? await photoStore.createSignedUrls(report.photoIds)
    : undefined;
  res.json(toFullReport(report, photoUrls));
});

// POST /api/reports/:id/cancel → 바뀐 Report
// 제보한 사람(X-Report-Token)만, '접수' 상태일 때만. 지우지 않고 표시만 한다
reportsRouter.post('/:id/cancel', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return sendError(res, 400, INVALID_ID);

  const report = await reportStore.find(id);
  if (!report) return sendError(res, 404, NOT_FOUND);
  if (!isReportOwner(report, req.get('X-Report-Token'))) return sendError(res, 403, NOT_OWNER);

  // 버튼을 두 번 눌러도 오류가 아니다
  const canceled = report.isCanceled ? report : await reportStore.cancel(id);
  if (!canceled) return sendError(res, 409, CANNOT_CANCEL);

  res.json(toFullReport(canceled));
});

// PATCH /api/reports/:id (body: { status }) → 바뀐 Report
// 역방향 변경(완료 → 접수)과 같은 상태 재요청도 허용 (API.md 확정 정책)
reportsRouter.patch('/:id', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return sendError(res, 400, INVALID_ID);

  const parsed = updateStatusSchema.safeParse(req.body ?? {});
  if (!parsed.success) return sendError(res, 400, INVALID_STATUS);

  const report = await reportStore.updateStatus(id, parsed.data.status);
  if (!report) return sendNotChanged(res, id);

  res.json(res.locals.isAdmin ? toFullReport(report) : toPublicReport(report));
});

// PATCH /api/reports/:id/invalid (body: { isInvalid }) → 바뀐 Report
// 지우지 않고 표시만 한다. false를 보내면 되돌린다
reportsRouter.patch('/:id/invalid', requireAdmin, async (req, res) => {
  const id = parseId(String(req.params.id));
  if (id === null) return sendError(res, 400, INVALID_ID);

  const parsed = updateInvalidSchema.safeParse(req.body ?? {});
  if (!parsed.success) return sendError(res, 400, 'isInvalid 값은 true 또는 false여야 합니다.');

  const report = await reportStore.setInvalid(id, parsed.data.isInvalid);
  if (!report) return sendNotChanged(res, id);

  res.json(toFullReport(report));
});
