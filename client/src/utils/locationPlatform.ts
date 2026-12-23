export type DaejeonDistrict = '서구' | '유성구' | '중구' | '대덕구' | '동구';

export const DAEJEON_CENTER = { lat: 36.3504, lng: 127.3845 };

const LEAFLET_CSS_URL = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
const LEAFLET_JS_URL = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
const DAUM_POSTCODE_JS_URL =
  'https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
const NOMINATIM_BASE_URL = 'https://nominatim.openstreetmap.org';

const DAEJEON_FALLBACK_COORDS: ReadonlyArray<{
  keywords: readonly string[];
  coords: { lat: number; lng: number };
}> = [
  { keywords: ['서구', '둔산'], coords: { lat: 36.3504, lng: 127.3845 } },
  { keywords: ['유성구', '궁동', '봉명'], coords: { lat: 36.3622, lng: 127.3561 } },
  { keywords: ['중구', '은행', '선화'], coords: { lat: 36.3256, lng: 127.4214 } },
  { keywords: ['대덕구', '법동', '송촌'], coords: { lat: 36.3467, lng: 127.4357 } },
  { keywords: ['동구', '가양', '용전'], coords: { lat: 36.3323, lng: 127.4342 } },
];

type WindowWithLocationLibs = Window & {
  L?: any;
  daum?: { Postcode?: any };
};

let leafletPromise: Promise<any> | null = null;
let daumPostcodePromise: Promise<any> | null = null;

function ensureStylesheet(href: string, id: string): void {
  if (document.getElementById(id) || document.querySelector(`link[href="${href}"]`)) {
    return;
  }
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}

function loadScriptOnce(src: string, id: string): Promise<void> {
  const existing = document.getElementById(id) as HTMLScriptElement | null;
  if (existing) {
    if (existing.dataset.loaded === 'true') {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error(`스크립트 로드 실패: ${src}`)), {
        once: true,
      });
    });
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.id = id;
    script.src = src;
    script.async = true;
    script.onload = () => {
      script.dataset.loaded = 'true';
      resolve();
    };
    script.onerror = () => {
      script.remove();
      reject(new Error(`스크립트 로드 실패: ${src}`));
    };
    document.head.appendChild(script);
  });
}

/** Leaflet 1.9.4 CSS/JS를 1회 동적 로드하고 window.L 반환 */
export function ensureLeafletLoaded(): Promise<any> {
  const win = window as WindowWithLocationLibs;
  if (win.L) return Promise.resolve(win.L);
  if (leafletPromise) return leafletPromise;

  ensureStylesheet(LEAFLET_CSS_URL, 'bunrion-leaflet-css');
  leafletPromise = loadScriptOnce(LEAFLET_JS_URL, 'bunrion-leaflet-js')
    .then(() => {
      if (!win.L) {
        throw new Error('Leaflet(window.L) 초기화에 실패했습니다.');
      }
      return win.L;
    })
    .catch((err) => {
      leafletPromise = null;
      throw err;
    });

  return leafletPromise;
}

/** 기본 마커 이미지 깨짐을 방지하는 커스텀 SVG L.divIcon 핀 헬퍼 */
export function createPinIcon(L: any, color = '#1F7A5A'): any {
  const safeColor = /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : '#1F7A5A';
  const html = `<svg width="28" height="36" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M14 1C6.82 1 1 6.82 1 14c0 9.75 13 21 13 21s13-11.25 13-21C27 6.82 21.18 1 14 1Z" fill="${safeColor}" stroke="#ffffff" stroke-width="2"/>
    <circle cx="14" cy="14" r="5" fill="#ffffff"/>
  </svg>`;

  return L.divIcon({
    className: 'bunrion-map-pin',
    html,
    iconSize: [28, 36],
    iconAnchor: [14, 35],
    popupAnchor: [0, -32],
  });
}

/** Daum 우편번호 스크립트를 1회 동적 로드하고 window.daum.Postcode 반환 */
export function ensureDaumPostcodeLoaded(): Promise<any> {
  const win = window as WindowWithLocationLibs;
  if (win.daum?.Postcode) return Promise.resolve(win.daum.Postcode);
  if (daumPostcodePromise) return daumPostcodePromise;

  daumPostcodePromise = loadScriptOnce(DAUM_POSTCODE_JS_URL, 'bunrion-daum-postcode-js')
    .then(() => {
      if (!win.daum?.Postcode) {
        throw new Error('Daum 우편번호(window.daum.Postcode) 초기화에 실패했습니다.');
      }
      return win.daum.Postcode;
    })
    .catch((err) => {
      daumPostcodePromise = null;
      throw err;
    });

  return daumPostcodePromise;
}

/** 좌표가 있으면 카카오맵 핀 링크, 없으면 주소 검색 링크 생성 */
export function buildKakaoMapUrl(
  label: string,
  lat?: number,
  lng?: number,
  fallbackAddress?: string,
): string {
  if (
    typeof lat === 'number' &&
    Number.isFinite(lat) &&
    typeof lng === 'number' &&
    Number.isFinite(lng)
  ) {
    return `https://map.kakao.com/link/map/${encodeURIComponent(label)},${lat},${lng}`;
  }
  const query = fallbackAddress?.trim() || label.trim();
  return `https://map.kakao.com/?q=${encodeURIComponent(query)}`;
}

function findDaejeonFallbackCoords(address: string): { lat: number; lng: number } | null {
  for (const entry of DAEJEON_FALLBACK_COORDS) {
    if (entry.keywords.some((kw) => address.includes(kw))) {
      return { ...entry.coords };
    }
  }
  if (address.includes('대전')) {
    return { ...DAEJEON_CENTER };
  }
  return null;
}

/** 한국어 주소 → 좌표 (Nominatim 호출 + 대전 주요 구/동 키워드 보조 폴백) */
export async function geocodeAddressKo(
  address: string,
): Promise<{ lat: number; lng: number } | null> {
  const trimmed = address.trim();
  if (!trimmed) return null;

  try {
    const url = `${NOMINATIM_BASE_URL}/search?format=jsonv2&accept-language=ko&limit=1&q=${encodeURIComponent(trimmed)}`;
    const res = await fetch(url);
    if (res.ok) {
      const results = (await res.json()) as Array<{ lat?: string; lon?: string }>;
      const first = results[0];
      if (first?.lat && first?.lon) {
        const lat = Number(first.lat);
        const lng = Number(first.lon);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          return { lat, lng };
        }
      }
    }
  } catch {
    // 네트워크 실패 시 대전 보조 폴백으로 이어진다
  }

  return findDaejeonFallbackCoords(trimmed);
}

/** 좌표 → 한국어 주소 (Nominatim reverse geocode) */
export async function reverseGeocodeKo(lat: number, lng: number): Promise<string | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  try {
    const url = `${NOMINATIM_BASE_URL}/reverse?format=jsonv2&accept-language=ko&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      display_name?: string;
      address?: Record<string, string | undefined>;
    };
    const addr = data.address;
    if (addr) {
      const parts = [
        addr.city ?? addr.province ?? addr.state,
        addr.borough ?? addr.city_district ?? addr.county,
        addr.quarter ?? addr.suburb ?? addr.neighbourhood ?? addr.village,
        addr.road,
        addr.house_number,
      ].filter((part): part is string => Boolean(part && part.trim()));
      if (parts.length > 0) {
        return parts.join(' ');
      }
    }
    return data.display_name?.trim() || null;
  } catch {
    return null;
  }
}

/** 주소에서 타 시도 여부 및 대전 5개 자치구 판별 */
export function detectDaejeonDistrict(address: string): {
  district: DaejeonDistrict | null;
  isOutsideDaejeon: boolean;
} {
  const trimmed = address.trim();
  if (!trimmed) return { district: null, isOutsideDaejeon: false };

  const otherProvinceIdx = trimmed.search(/서울|부산|대구|인천|광주|울산|세종|경기/);
  const daejeonIdx = trimmed.indexOf('대전');
  if (otherProvinceIdx !== -1 && (daejeonIdx === -1 || otherProvinceIdx < daejeonIdx)) {
    return { district: null, isOutsideDaejeon: true };
  }

  const districtMatch = trimmed.match(/(?:^|[\s,]|대전(?:광역시|시)?)(유성구|대덕구|서구|중구|동구)/);
  if (districtMatch) {
    return { district: districtMatch[1] as DaejeonDistrict, isOutsideDaejeon: false };
  }

  return { district: null, isOutsideDaejeon: false };
}
