import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type { PhotoStore } from './photos';

type StoredPhoto = {
  buffer: Buffer;
  claimed: boolean;
};

// 서버 메모리에 JPEG 사진을 보관한다. 서버를 끄면 사라진다. 개발과 테스트에 쓴다.
const photos = new Map<string, StoredPhoto>();
const SIGNING_SECRET = randomBytes(32);
const SIGNED_URL_TTL_MS = 10 * 60 * 1000; // 10분

function signPhotoToken(photoId: string, expiresAt: number): string {
  const sig = createHmac('sha256', SIGNING_SECRET)
    .update(`${photoId}:${expiresAt}`)
    .digest('base64url');
  return `${expiresAt}.${sig}`;
}

/** 메모리 저장소용 임시 URL 토큰 검증. 만료됐거나 위조됐으면 null */
export function readMemoryPhoto(photoId: string, token: string | undefined): Buffer | null {
  if (!token) return null;
  const dotIndex = token.indexOf('.');
  if (dotIndex <= 0) return null;

  const expiresAt = Number(token.slice(0, dotIndex));
  if (!Number.isSafeInteger(expiresAt) || Date.now() > expiresAt) return null;

  const expected = Buffer.from(signPhotoToken(photoId, expiresAt));
  const actual = Buffer.from(token);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;

  return photos.get(photoId)?.buffer ?? null;
}

export const memoryPhotos: PhotoStore = {
  async save(buffer) {
    const photoId = randomUUID();
    photos.set(photoId, { buffer: Buffer.from(buffer), claimed: false });
    return photoId;
  },

  async claim(photoIds) {
    const unique = new Set(photoIds);
    if (unique.size !== photoIds.length) return false;

    for (const id of photoIds) {
      const entry = photos.get(id);
      if (!entry || entry.claimed) return false;
    }

    for (const id of photoIds) {
      const entry = photos.get(id);
      if (entry) entry.claimed = true;
    }
    return true;
  },

  async release(photoIds) {
    for (const id of photoIds) {
      const entry = photos.get(id);
      if (entry) entry.claimed = false;
    }
  },

  async createSignedUrls(photoIds) {
    const expiresAt = Date.now() + SIGNED_URL_TTL_MS;
    return photoIds
      .filter((id) => photos.has(id))
      .map((id) => `/api/photos/${encodeURIComponent(id)}?token=${encodeURIComponent(signPhotoToken(id, expiresAt))}`);
  },
};

export function resetPhotos(): void {
  photos.clear();
}
