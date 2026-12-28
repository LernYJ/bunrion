import type { UploadPhotoResponse } from '../../../shared/types';
import { extractApiErrorMessage } from './http';

/**
 * 리사이즈된 JPEG 사진 1장을 POST /api/photos로 업로드하고 photoId를 받는다.
 * 실패(400·413·503 등)하면 서버의 한국어 문장으로 throw한다.
 */
export async function uploadPhoto(jpegBlob: Blob): Promise<UploadPhotoResponse> {
  const res = await fetch('/api/photos', {
    method: 'POST',
    headers: { 'Content-Type': 'image/jpeg' },
    body: jpegBlob,
    signal: AbortSignal.timeout(30_000), // 30초 안에 답이 없으면 실패로 본다 → 제출 버튼이 계속 잠겨 있지 않게
  });

  if (!res.ok) {
    throw new Error(
      await extractApiErrorMessage(res, `사진을 올리지 못했습니다. (HTTP ${res.status})`),
    );
  }

  return (await res.json()) as UploadPhotoResponse;
}
