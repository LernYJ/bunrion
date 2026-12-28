import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import type { PhotoStore } from './photos';
import { StorageError } from './types';

// Supabase Storage의 비공개 버킷(기본값 report-photos, 01_schema.sql)에 JPEG 사진을 저장한다.
// 올린 직후에는 staging/에 두고, 제보에 연결(claim)될 때 attached/로 옮겨 중복 사용을 막는다.
const DEFAULT_BUCKET = 'report-photos';
const SIGNED_URL_TTL_SEC = 10 * 60; // 10분

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const stagingPath = (id: string) => `staging/${id}.jpg`;
const attachedPath = (id: string) => `attached/${id}.jpg`;

export function createSupabasePhotos(
  url: string,
  secretKey: string,
  bucket = process.env.SUPABASE_PHOTO_BUCKET?.trim() || DEFAULT_BUCKET,
): PhotoStore {
  const supabase = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return {
    async save(buffer) {
      const photoId = randomUUID();
      const { error } = await supabase.storage.from(bucket).upload(stagingPath(photoId), buffer, {
        contentType: 'image/jpeg',
        upsert: false,
      });
      if (error) throw new StorageError(error.message);
      return photoId;
    },

    async claim(photoIds) {
      const unique = new Set(photoIds);
      if (unique.size !== photoIds.length) return false;
      if (photoIds.some((id) => !UUID_RE.test(id))) return false;

      const moved: string[] = [];
      for (const id of photoIds) {
        const { error } = await supabase.storage.from(bucket).move(stagingPath(id), attachedPath(id));
        if (error) {
          // 중간에 실패하면 먼저 옮긴 파일은 되돌린다
          for (const prev of moved) {
            await supabase.storage.from(bucket).move(attachedPath(prev), stagingPath(prev));
          }
          // 4xx는 없는 번호이거나 이미 쓴 번호, 그 밖은 저장소 연결 문제(503)
          const status = 'status' in error ? Number(error.status) : 0;
          if (status >= 400 && status < 500) return false;
          throw new StorageError(error.message);
        }
        moved.push(id);
      }
      return true;
    },

    async release(photoIds) {
      for (const id of photoIds) {
        await supabase.storage.from(bucket).move(attachedPath(id), stagingPath(id));
      }
    },

    async createSignedUrls(photoIds) {
      if (photoIds.length === 0) return [];
      const paths = photoIds.map(attachedPath);
      const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUrls(paths, SIGNED_URL_TTL_SEC);
      if (error || !data) throw new StorageError(error?.message ?? '사진 주소를 만들지 못했습니다.');
      return data
        .map((item) => item.signedUrl)
        .filter((signedUrl): signedUrl is string => Boolean(signedUrl));
    },
  };
}
