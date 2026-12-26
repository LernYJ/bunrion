import express, { Router } from 'express';
import {
  MAX_PHOTO_BYTES,
  type ErrorResponse,
  type UploadPhotoResponse,
} from '../../../shared/types';
import { readMemoryPhoto } from '../store/memoryPhotos';
import { photoStore } from '../store/photos';

// /api/photos 아래의 주소들을 담당하는 라우터
export const photosRouter = Router();

const INVALID_JPEG = 'JPEG 사진만 올릴 수 있습니다.';
const TOO_LARGE = '사진은 3MB 이하만 올릴 수 있습니다.';
const NOT_FOUND = '사진을 찾을 수 없습니다.';

/** Content-Type만 믿지 않고 실제 JPEG 시작 바이트(FF D8 FF)를 확인한다 */
function isJpegBuffer(buf: Buffer): boolean {
  return buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

function sendError(res: import('express').Response, code: number, message: string) {
  const body: ErrorResponse = { error: message };
  res.status(code).json(body);
}

// POST /api/photos — 본문은 JPEG 파일 그대로, 3MB 이하 → 201 { photoId }
photosRouter.post(
  '/',
  express.raw({ type: () => true, limit: MAX_PHOTO_BYTES }),
  async (req, res) => {
    const body = req.body;
    if (!Buffer.isBuffer(body) || body.length === 0) {
      sendError(res, 400, INVALID_JPEG);
      return;
    }
    if (body.length > MAX_PHOTO_BYTES) {
      sendError(res, 413, TOO_LARGE);
      return;
    }
    if (!isJpegBuffer(body)) {
      sendError(res, 400, INVALID_JPEG);
      return;
    }

    const photoId = await photoStore.save(body);
    const response: UploadPhotoResponse = { photoId };
    res.status(201).json(response);
  },
);

// GET /api/photos/:id?token=... — 로컬 메모리 저장 모드에서 임시 서명 URL을 제공한다
photosRouter.get('/:id', (req, res) => {
  const token = typeof req.query.token === 'string' ? req.query.token : undefined;
  const buffer = readMemoryPhoto(req.params.id, token);
  if (!buffer) {
    sendError(res, 404, NOT_FOUND);
    return;
  }
  res.setHeader('Content-Type', 'image/jpeg');
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.send(buffer);
});
