import { MAX_PHOTO_BYTES } from '../../../shared/types';

const MAX_LONG_EDGE = 1280;
const QUALITY_STEPS = [0.85, 0.72, 0.55] as const;

type DecodedImage = {
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void;
  cleanup: () => void;
};

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      cleanup: () => bitmap.close(),
    };
  }

  const objectUrl = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('사진을 불러오지 못했어요.'));
    el.src = objectUrl;
  });

  return {
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
    draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
    cleanup: () => URL.revokeObjectURL(objectUrl),
  };
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('사진을 JPEG로 변환하지 못했어요.'));
          return;
        }
        resolve(blob);
      },
      'image/jpeg',
      quality,
    );
  });
}

/**
 * 선택한 이미지를 긴 쪽 최대 1280px JPEG로 줄여 반환한다.
 * Canvas에 픽셀만 다시 그려 JPEG로 새로 인코딩하므로 원본 EXIF(GPS 위치·기기 정보)가 제거된다.
 */
export async function resizePhotoToJpeg(file: File): Promise<Blob> {
  const decoded = await decodeImage(file);
  try {
    const { width, height } = decoded;
    if (width <= 0 || height <= 0) {
      throw new Error('올바른 이미지 파일이 아니에요.');
    }

    const scale = Math.min(1, MAX_LONG_EDGE / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('사진을 처리할 수 없는 브라우저 환경이에요.');
    }

    // PNG 등 투명 배경이 검은색으로 보이지 않게 흰 배경을 먼저 깔아 둔다
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    decoded.draw(ctx, targetWidth, targetHeight);

    for (const quality of QUALITY_STEPS) {
      const blob = await canvasToJpegBlob(canvas, quality);
      if (blob.size <= MAX_PHOTO_BYTES) {
        return blob;
      }
    }

    throw new Error('사진 용량이 3MB를 넘어 올릴 수 없어요.');
  } finally {
    decoded.cleanup();
  }
}
