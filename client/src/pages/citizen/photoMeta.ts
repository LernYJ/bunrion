// 시민 제보 사진 메타데이터(EXIF) 추출 · 경량 압축 · 시각/위치 스탬프 합성 유틸

import type { ReportPhoto, ReportPhotoSource } from '../../../../shared/types';

export const MAX_PHOTOS = 3;
export const MAX_PHOTO_SIZE_MB = 10;
export const MAX_LONG_EDGE = 960;
export const JPEG_QUALITY = 0.78;

export const DEMO_FIELD_COORDS = { lat: 36.3518, lng: 127.3862 };
export const DEMO_FIELD_ADDRESS = '대전 서구 둔산로 100 (시청역 인근)';

export const PHOTO_SOURCE_LABEL: Record<ReportPhotoSource, string> = {
  camera: '현장 직접 촬영',
  exif: 'EXIF 원본 확인',
  manual: '파일 시각 · 위치 미포함',
};

export const PHOTO_SOURCE_BADGE_STYLE: Record<
  ReportPhotoSource,
  { bg: string; color: string; shortLabel: string }
> = {
  camera: { bg: '#ECFDF5', color: '#047857', shortLabel: '현장 직접 촬영' },
  exif: { bg: '#EFF6FF', color: '#1D4ED8', shortLabel: 'EXIF 원본 확인' },
  manual: { bg: '#F1F5F9', color: '#475569', shortLabel: '일반 첨부' },
};

export type ExifMetadata = {
  takenAt?: string;
  lat?: number;
  lng?: number;
};

export type RenderPhotoOptions = {
  watermark: boolean;
  takenAt: string;
  lat?: number;
  lng?: number;
  address?: string;
  source: ReportPhotoSource;
};

const kstFormatter = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/** ISO 시각을 한국 표준시(YYYY-MM-DD HH:mm) 문자열로 변환 */
export function formatPhotoDateKst(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const parts = kstFormatter.formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${pick('year')}-${pick('month')}-${pick('day')} ${pick('hour')}:${pick('minute')}`;
}

export function formatCoords(lat: number, lng: number): string {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

export function hasValidCoords(lat?: number, lng?: number): boolean {
  return (
    typeof lat === 'number' &&
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90 &&
    typeof lng === 'number' &&
    Number.isFinite(lng) &&
    lng >= -180 &&
    lng <= 180
  );
}

/** 현재 위치 GPS 1회 조회 (실패·거부·타임아웃 시 null 반환) */
export function getCurrentPositionOptional(
  timeoutMs = 6000,
): Promise<{ lat: number; lng: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        resolve(hasValidCoords(lat, lng) ? { lat, lng } : null);
      },
      () => resolve(null),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30_000 },
    );
  });
}

// ---- 순수 TypeScript JPEG EXIF 파서 (ArrayBuffer / DataView) ----

function readAscii(view: DataView, offset: number, length: number): string {
  if (offset < 0 || length <= 0 || offset + length > view.byteLength) return '';
  let out = '';
  for (let i = 0; i < length; i++) {
    const code = view.getUint8(offset + i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out;
}

function readExifStringValue(
  view: DataView,
  tiffStart: number,
  entryOffset: number,
  count: number,
  littleEndian: boolean,
): string {
  if (count <= 0) return '';
  const valueOffset =
    count <= 4 ? entryOffset + 8 : tiffStart + view.getUint32(entryOffset + 8, littleEndian);
  return readAscii(view, valueOffset, count).trim();
}

function readRational(
  view: DataView,
  offset: number,
  littleEndian: boolean,
): number | null {
  if (offset < 0 || offset + 8 > view.byteLength) return null;
  const num = view.getUint32(offset, littleEndian);
  const den = view.getUint32(offset + 4, littleEndian);
  if (den === 0) return null;
  return num / den;
}

function readGpsCoordinate(
  view: DataView,
  tiffStart: number,
  entryOffset: number,
  count: number,
  littleEndian: boolean,
  ref: string,
): number | undefined {
  if (count < 3) return undefined;
  const valueOffset = tiffStart + view.getUint32(entryOffset + 8, littleEndian);
  const deg = readRational(view, valueOffset, littleEndian);
  const min = readRational(view, valueOffset + 8, littleEndian);
  const sec = readRational(view, valueOffset + 16, littleEndian);
  if (deg === null || min === null || sec === null) return undefined;
  let decimal = deg + min / 60 + sec / 3600;
  if (!Number.isFinite(decimal)) return undefined;
  if (ref === 'S' || ref === 'W') decimal = -decimal;
  return decimal;
}

function parseExifDateString(raw: string): string | undefined {
  const match = raw.match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/);
  if (!match) return undefined;
  const [, y, m, d, hh, mm, ss] = match;
  if (y === '0000') return undefined;
  // 국내 현장 사진 EXIF는 타임존 없는 KST(+09:00) 벽시계 시각으로 기록되는 것이 일반적
  const parsed = new Date(`${y}-${m}-${d}T${hh}:${mm}:${ss}+09:00`);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

function parseTiffExif(view: DataView, tiffStart: number): ExifMetadata {
  if (tiffStart + 8 > view.byteLength) return {};
  const byteOrder = view.getUint16(tiffStart, false);
  const littleEndian = byteOrder === 0x4949;
  if (!littleEndian && byteOrder !== 0x4d4d) return {};

  const magic = view.getUint16(tiffStart + 2, littleEndian);
  if (magic !== 0x002a) return {};

  const ifd0Offset = view.getUint32(tiffStart + 4, littleEndian);
  const ifd0Start = tiffStart + ifd0Offset;
  if (ifd0Start + 2 > view.byteLength) return {};

  let dateTimeFallback: string | undefined;
  let dateTimeOriginal: string | undefined;
  let dateTimeDigitized: string | undefined;
  let exifIfdOffset: number | undefined;
  let gpsIfdOffset: number | undefined;

  const ifd0Count = view.getUint16(ifd0Start, littleEndian);
  for (let i = 0; i < ifd0Count; i++) {
    const entry = ifd0Start + 2 + i * 12;
    if (entry + 12 > view.byteLength) break;
    const tag = view.getUint16(entry, littleEndian);
    const type = view.getUint16(entry + 2, littleEndian);
    const count = view.getUint32(entry + 4, littleEndian);

    if (tag === 0x0132 && type === 2) {
      dateTimeFallback = parseExifDateString(
        readExifStringValue(view, tiffStart, entry, count, littleEndian),
      );
    } else if (tag === 0x8769) {
      exifIfdOffset = view.getUint32(entry + 8, littleEndian);
    } else if (tag === 0x8825) {
      gpsIfdOffset = view.getUint32(entry + 8, littleEndian);
    }
  }

  if (exifIfdOffset !== undefined) {
    const exifStart = tiffStart + exifIfdOffset;
    if (exifStart + 2 <= view.byteLength) {
      const count = view.getUint16(exifStart, littleEndian);
      for (let i = 0; i < count; i++) {
        const entry = exifStart + 2 + i * 12;
        if (entry + 12 > view.byteLength) break;
        const tag = view.getUint16(entry, littleEndian);
        const type = view.getUint16(entry + 2, littleEndian);
        const valCount = view.getUint32(entry + 4, littleEndian);
        if (tag === 0x9003 && type === 2) {
          dateTimeOriginal = parseExifDateString(
            readExifStringValue(view, tiffStart, entry, valCount, littleEndian),
          );
        } else if (tag === 0x9004 && type === 2) {
          dateTimeDigitized = parseExifDateString(
            readExifStringValue(view, tiffStart, entry, valCount, littleEndian),
          );
        }
      }
    }
  }

  let lat: number | undefined;
  let lng: number | undefined;

  if (gpsIfdOffset !== undefined) {
    const gpsStart = tiffStart + gpsIfdOffset;
    if (gpsStart + 2 <= view.byteLength) {
      let latRef = 'N';
      let lngRef = 'E';
      let latEntry: { offset: number; count: number } | undefined;
      let lngEntry: { offset: number; count: number } | undefined;

      const count = view.getUint16(gpsStart, littleEndian);
      for (let i = 0; i < count; i++) {
        const entry = gpsStart + 2 + i * 12;
        if (entry + 12 > view.byteLength) break;
        const tag = view.getUint16(entry, littleEndian);
        const type = view.getUint16(entry + 2, littleEndian);
        const valCount = view.getUint32(entry + 4, littleEndian);

        if (tag === 0x0001 && type === 2) {
          latRef = readExifStringValue(view, tiffStart, entry, valCount, littleEndian).toUpperCase() || 'N';
        } else if (tag === 0x0003 && type === 2) {
          lngRef = readExifStringValue(view, tiffStart, entry, valCount, littleEndian).toUpperCase() || 'E';
        } else if (tag === 0x0002 && type === 5) {
          latEntry = { offset: entry, count: valCount };
        } else if (tag === 0x0004 && type === 5) {
          lngEntry = { offset: entry, count: valCount };
        }
      }

      if (latEntry) {
        lat = readGpsCoordinate(view, tiffStart, latEntry.offset, latEntry.count, littleEndian, latRef);
      }
      if (lngEntry) {
        lng = readGpsCoordinate(view, tiffStart, lngEntry.offset, lngEntry.count, littleEndian, lngRef);
      }
      if (!hasValidCoords(lat, lng) || (lat === 0 && lng === 0)) {
        lat = undefined;
        lng = undefined;
      }
    }
  }

  return {
    takenAt: dateTimeOriginal ?? dateTimeDigitized ?? dateTimeFallback,
    lat,
    lng,
  };
}

/** JPEG 파일에서 EXIF 촬영 시각·GPS 좌표 추출 (비JPEG·손상 파일은 빈 객체 반환) */
export async function extractJpegExif(file: File): Promise<ExifMetadata> {
  const isJpeg = file.type === 'image/jpeg' || /\.(jpe?g)$/i.test(file.name);
  if (!isJpeg) return {};

  try {
    const buffer = await file.arrayBuffer();
    const view = new DataView(buffer);
    if (view.byteLength < 4 || view.getUint16(0, false) !== 0xffd8) {
      return {};
    }

    let offset = 2;
    while (offset + 4 <= view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;
      if (marker === 0xffda || marker === 0xffd9) break; // SOS / EOI
      if (offset + 2 > view.byteLength) break;
      const segmentLength = view.getUint16(offset, false);
      if (segmentLength < 2 || offset + segmentLength > view.byteLength) break;

      if (marker === 0xffe1 && segmentLength >= 8) {
        const header = readAscii(view, offset + 2, 6);
        if (header === 'Exif') {
          return parseTiffExif(view, offset + 8);
        }
      }
      offset += segmentLength;
    }
  } catch {
    return {};
  }

  return {};
}

// ---- 이미지 읽기 · 경량 압축 · 스탬프 합성 ----

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('이미지 파일을 읽지 못했습니다.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('이미지를 불러오지 못했습니다.'));
    img.src = src;
  });
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 0 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

/** 원본 DataURL을 긴 변 최대 960px JPEG(0.78)로 압축하고 선택적으로 하단 스탬프를 합성 */
export async function renderPhotoDataUrl(
  sourceDataUrl: string,
  options: RenderPhotoOptions,
): Promise<string> {
  const img = await loadImage(sourceDataUrl);
  const srcW = img.naturalWidth || img.width || 960;
  const srcH = img.naturalHeight || img.height || 640;

  const scale = Math.min(1, MAX_LONG_EDGE / Math.max(srcW, srcH));
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return sourceDataUrl;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  if (options.watermark) {
    const fontSize = Math.max(13, Math.round(Math.min(width, height) * 0.032));
    const padX = Math.max(12, Math.round(width * 0.025));
    const padY = Math.max(8, Math.round(fontSize * 0.55));
    const lineGap = Math.max(4, Math.round(fontSize * 0.35));
    const barHeight = padY * 2 + fontSize * 2 + lineGap;
    const barY = Math.max(0, height - barHeight);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.76)';
    ctx.fillRect(0, barY, width, barHeight);

    ctx.fillStyle = '#34D399';
    ctx.fillRect(0, barY, 4, barHeight);

    const maxTextWidth = Math.max(60, width - padX * 2);
    const line1 = `[${PHOTO_SOURCE_LABEL[options.source]}] ${formatPhotoDateKst(options.takenAt)} KST`;
    const coordText = hasValidCoords(options.lat, options.lng)
      ? formatCoords(options.lat!, options.lng!)
      : '';
    const line2Parts = [options.address?.trim(), coordText].filter(Boolean);
    const line2 = line2Parts.length > 0 ? line2Parts.join(' · ') : '위치 정보 미포함';

    ctx.textBaseline = 'top';
    ctx.font = `700 ${fontSize}px Pretendard, "Noto Sans KR", "Malgun Gothic", sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(truncateText(ctx, line1, maxTextWidth), padX + 4, barY + padY);

    ctx.font = `500 ${Math.max(12, fontSize - 1)}px Pretendard, "Noto Sans KR", "Malgun Gothic", sans-serif`;
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText(
      truncateText(ctx, line2, maxTextWidth),
      padX + 4,
      barY + padY + fontSize + lineGap,
    );
  }

  return canvas.toDataURL('image/jpeg', JPEG_QUALITY);
}

/** PC 브라우저/자동 검증용 현장 촬영 샘플 이미지(Canvas) 생성 */
export async function generateDemoFieldSample(options: {
  watermark: boolean;
  address?: string;
}): Promise<{ rawDataUrl: string; photo: ReportPhoto }> {
  const width = 960;
  const height = 640;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // 배경 하늘 + 건물 실루엣 + 보도블록(현장 안내용 그래픽)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 340);
    skyGrad.addColorStop(0, '#CBD5E1');
    skyGrad.addColorStop(1, '#E2E8F0');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, 340);

    // 원경 건물
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(40, 120, 140, 220);
    ctx.fillRect(210, 80, 190, 260);
    ctx.fillRect(580, 100, 170, 240);
    ctx.fillRect(780, 140, 140, 200);

    // 건물 창문 패턴
    ctx.fillStyle = '#CBD5E1';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.fillRect(235 + c * 52, 110 + r * 44, 34, 24);
        ctx.fillRect(605 + c * 46, 130 + r * 40, 30, 22);
      }
    }

    // 도로 & 연석
    ctx.fillStyle = '#64748B';
    ctx.fillRect(0, 340, width, 300);
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 340, width, 24);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(0, 495, width, 16);

    // 가로수 / 표지판 포인트
    ctx.fillStyle = '#059669';
    ctx.beginPath();
    ctx.arc(135, 250, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#78350F';
    ctx.fillRect(126, 290, 18, 65);

    // 무단투기/오배출 현장 묘사 (박스 & 종량제 봉투 & 페트병)
    // 박스
    ctx.fillStyle = '#D97706';
    ctx.fillRect(340, 345, 165, 125);
    ctx.fillStyle = '#B45309';
    ctx.fillRect(340, 345, 165, 26);
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 3;
    ctx.strokeRect(340, 345, 165, 125);

    // 반투명 쓰레기 봉투
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.ellipse(545, 425, 68, 56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 3;
    ctx.stroke();

    // 봉투 매듭
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(525, 372);
    ctx.lineTo(545, 344);
    ctx.lineTo(565, 372);
    ctx.closePath();
    ctx.fill();

    // 페트병 실루엣
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(625, 428, 32, 48);
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(634, 414, 14, 16);

    // 상단 안내 배지
    ctx.fillStyle = 'rgba(5, 150, 105, 0.92)';
    ctx.fillRect(32, 28, 348, 48);
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'middle';
    ctx.font = '700 22px Pretendard, "Noto Sans KR", "Malgun Gothic", sans-serif';
    ctx.fillText('분리온 · PC 시연용 현장 샘플', 52, 52);
  }

  const rawDataUrl = canvas.toDataURL('image/jpeg', 0.9);
  const takenAt = new Date().toISOString();
  const address = options.address?.trim() || DEMO_FIELD_ADDRESS;
  const source: ReportPhotoSource = 'camera';

  const dataUrl = await renderPhotoDataUrl(rawDataUrl, {
    watermark: options.watermark,
    takenAt,
    lat: DEMO_FIELD_COORDS.lat,
    lng: DEMO_FIELD_COORDS.lng,
    address,
    source,
  });

  return {
    rawDataUrl,
    photo: {
      dataUrl,
      fileName: 'demo-field-sample.jpg',
      takenAt,
      lat: DEMO_FIELD_COORDS.lat,
      lng: DEMO_FIELD_COORDS.lng,
      address,
      source,
      watermarked: options.watermark,
    },
  };
}
