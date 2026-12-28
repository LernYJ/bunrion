import { memoryPhotos } from './memoryPhotos';
import { createSupabasePhotos } from './supabasePhotos';

export type PhotoStore = {
  save(buffer: Buffer): Promise<string>;
  claim(photoIds: string[]): Promise<boolean>;
  /** 제보 저장이 실패했을 때 연결을 되돌린다 → 같은 사진으로 다시 제출할 수 있다 */
  release(photoIds: string[]): Promise<void>;
  createSignedUrls(photoIds: string[]): Promise<string[]>;
};

// 제보 저장소(store/reports.ts)와 같은 기준: Supabase 키가 있으면 Storage, 아니면 메모리.
const url = process.env.SUPABASE_URL?.trim();
const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();

export const photoStore: PhotoStore =
  url && secretKey ? createSupabasePhotos(url, secretKey) : memoryPhotos;
