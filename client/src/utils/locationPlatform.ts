export type DaejeonDistrict = '서구' | '유성구' | '중구' | '대덕구' | '동구';

// 지도를 처음 열 때의 화면 중심(대전시청)일 뿐, 제보 좌표로는 절대 보내지 않는다.
export const DAEJEON_CENTER = { lat: 36.3504, lng: 127.3845 };

const LEAFLET_CSS_URL = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
const LEAFLET_JS_URL = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
const DAUM_POSTCODE_JS_URL =
  'https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
const NOMINATIM_BASE_URL = 'https://nominatim.openstreetmap.org';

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

// Nominatim place_rank 30 이상 = 건물 수준. 그보다 낮거나 숫자가 아니면 도로·구·동 대표 지점이라 쓰지 않는다.
const MIN_PLACE_RANK = 30;

// 동 수준(16)보다 넓은 결과(구·시)는 지도를 옮겨도 도움이 되지 않아 쓰지 않는다.
const MIN_AREA_RANK = 16;

export type AddressLocation = {
  lat: number;
  lng: number;
  exact: boolean; // true면 건물 위치. false면 도로·동 근처라 지도를 옮기는 데만 쓰고 저장하지 않는다
};

async function searchNominatim(query: string): Promise<AddressLocation | null> {
  const url = `${NOMINATIM_BASE_URL}/search?format=jsonv2&accept-language=ko&limit=1&q=${encodeURIComponent(query)}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const results = (await res.json()) as Array<{ lat?: string; lon?: string; place_rank?: number }>;
  const first = results[0];
  if (!first?.lat || !first?.lon) return null;
  if (typeof first.place_rank !== 'number' || first.place_rank < MIN_AREA_RANK) return null;
  const lat = Number(first.lat);
  const lng = Number(first.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng, exact: first.place_rank >= MIN_PLACE_RANK };
}

/** 주소 → 건물 위치. 없으면 도로 근처 위치(exact: false), 그것도 없으면 null */
export async function locateAddressKo(address: string): Promise<AddressLocation | null> {
  const query = address.replace(/\([^)]*\)/g, '').trim(); // "(둔산아파트)" 같은 덧붙은 이름은 뺀다
  if (!query) return null;

  try {
    const found = await searchNominatim(query);
    if (found) return found;

    // 번지까지 넣으면 아무것도 안 나오는 주소가 있다 → 번지를 떼고 도로만 다시 찾는다
    const road = query.replace(/\s+\d+(?:-\d+)?$/, '');
    if (road === query) return null;
    await new Promise((resolve) => setTimeout(resolve, 1100)); // Nominatim은 1초에 한 번만 불러야 한다
    const area = await searchNominatim(road);
    return area && { ...area, exact: false };
  } catch {
    return null; // 네트워크 실패 → 좌표 없이 진행
  }
}

/** 주소 → 건물 위치만 (담당자 화면의 '대략 위치 보기'에서 쓴다) */
export async function geocodeAddressKo(
  address: string,
): Promise<{ lat: number; lng: number } | null> {
  const trimmed = address.trim();
  if (!trimmed) return null;

  try {
    const found = await searchNominatim(trimmed);
    return found?.exact ? { lat: found.lat, lng: found.lng } : null;
  } catch {
    return null;
  }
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
