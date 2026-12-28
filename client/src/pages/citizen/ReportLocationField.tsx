// 제보 위치 입력 필드: 도로명 주소 검색(Daum Postcode embed Dialog) + GPS + Leaflet 핀 지도 + 관할 자치구 자동 인식
// 배치: 버튼 2개(도로명 주소 찾기, 현재 위치로 입력) → 주소 칸(읽기 전용) → 지도
// 주소는 버튼으로만 넣는다. 주소 검색 창을 불러오지 못했을 때만 직접 입력을 열어 준다(제보를 아예 못 하는 일을 막는다).

import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import MyLocationRoundedIcon from '@mui/icons-material/MyLocationRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DAEJEON_CENTER,
  buildKakaoMapUrl,
  createPinIcon,
  detectDaejeonDistrict,
  ensureDaumPostcodeLoaded,
  ensureLeafletLoaded,
  locateAddressKo,
  reverseGeocodeKo,
} from '../../utils/locationPlatform';

export type LocationUpdate = {
  lat: number;
  lng: number;
  address?: string;
};

type ReportLocationFieldProps = {
  address: string;
  lat?: number;
  lng?: number;
  onAddressChange: (address: string) => void;
  onLocationChange: (location: LocationUpdate) => void;
  onClearLocation?: () => void;
  onAddressBlur?: () => void;
  error?: boolean;
  helperText?: string;
};

type DaumPostcodeData = {
  roadAddress?: string;
  jibunAddress?: string;
  buildingName?: string;
  apartment?: string;
};

const ADDRESS_NEAR_TEXT =
  '주소를 입력했어요. 이대로 제보해도 돼요. 지도를 근처로 옮겼으니, 정확한 곳을 누르면 핀도 함께 전달돼요.';
const ADDRESS_ONLY_TEXT =
  '주소를 입력했어요. 이대로 제보해도 돼요. 지도에서 정확한 곳을 누르면 핀도 함께 전달돼요.';
const REVERSE_GEOCODE_FAIL_TEXT =
  '이 위치의 주소를 찾지 못해 핀을 넣지 않았어요. 도로명 주소 찾기를 이용해 주세요.';
const PIN_LOCKED_TEXT = '위 버튼으로 주소를 먼저 넣어 주세요. 그다음 지도를 눌러 핀을 옮길 수 있어요.';

function hasCoords(lat?: number, lng?: number): boolean {
  return (
    typeof lat === 'number' &&
    Number.isFinite(lat) &&
    typeof lng === 'number' &&
    Number.isFinite(lng)
  );
}

export function ReportLocationField({
  address,
  lat,
  lng,
  onAddressChange,
  onLocationChange,
  onClearLocation,
  onAddressBlur,
  error = false,
  helperText,
}: ReportLocationFieldProps) {
  const [postcodeOpen, setPostcodeOpen] = useState(false);
  const [postcodeLoading, setPostcodeLoading] = useState(false);
  const [postcodeError, setPostcodeError] = useState<string | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [notice, setNotice] = useState<{ severity: 'info' | 'warning' | 'success'; text: string } | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  // 주소 검색 창을 불러오지 못했을 때만 true
  const [manualEntry, setManualEntry] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const postcodeContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const onLocationChangeRef = useRef(onLocationChange);
  const onAddressChangeRef = useRef(onAddressChange);
  const onClearLocationRef = useRef(onClearLocation);
  const reverseSeqRef = useRef(0);
  const forwardSeqRef = useRef(0);
  const activeGpsSeqRef = useRef<number | null>(null);

  onLocationChangeRef.current = onLocationChange;
  onAddressChangeRef.current = onAddressChange;
  onClearLocationRef.current = onClearLocation;

  // 지도는 주소를 넣은 뒤 핀을 조금 옮기는 데만 쓴다
  const canMovePin = manualEntry || address.trim().length > 0;
  const canMovePinRef = useRef(canMovePin);
  canMovePinRef.current = canMovePin;

  const pinned = hasCoords(lat, lng);
  const centerLat = pinned ? lat! : DAEJEON_CENTER.lat;
  const centerLng = pinned ? lng! : DAEJEON_CENTER.lng;
  const districtInfo = detectDaejeonDistrict(address);

  const handlePinMoved = useCallback(async (nextLat: number, nextLng: number) => {
    forwardSeqRef.current += 1;
    const seq = ++reverseSeqRef.current;
    onClearLocationRef.current?.();
    setNotice(null);

    try {
      const resolved = await reverseGeocodeKo(nextLat, nextLng);
      if (seq !== reverseSeqRef.current) return;
      if (resolved) {
        onLocationChangeRef.current({ lat: nextLat, lng: nextLng, address: resolved });
      } else {
        setNotice({ severity: 'warning', text: REVERSE_GEOCODE_FAIL_TEXT });
      }
    } catch {
      if (seq !== reverseSeqRef.current) return;
      setNotice({ severity: 'warning', text: REVERSE_GEOCODE_FAIL_TEXT });
    }
  }, []);

  // Leaflet 지도 초기화
  useEffect(() => {
    let cancelled = false;

    ensureLeafletLoaded()
      .then((L) => {
        if (cancelled || !mapContainerRef.current) return;
        if (mapRef.current) return;

        const map = L.map(mapContainerRef.current, {
          center: [centerLat, centerLng],
          zoom: pinned ? 16 : 13,
          scrollWheelZoom: false,
        });

        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19,
        }).addTo(map);

        const marker = L.marker([centerLat, centerLng], {
          draggable: true,
          icon: createPinIcon(L, '#059669'),
        }).addTo(map);

        marker.on('dragend', () => {
          if (!canMovePinRef.current) {
            marker.setLatLng([DAEJEON_CENTER.lat, DAEJEON_CENTER.lng]);
            setNotice({ severity: 'info', text: PIN_LOCKED_TEXT });
            return;
          }
          const pos = marker.getLatLng();
          void handlePinMoved(pos.lat, pos.lng);
        });

        map.on('click', (e: { latlng?: { lat: number; lng: number } }) => {
          if (!e.latlng) return;
          if (!canMovePinRef.current) {
            setNotice({ severity: 'info', text: PIN_LOCKED_TEXT });
            return;
          }
          marker.setLatLng([e.latlng.lat, e.latlng.lng]);
          void handlePinMoved(e.latlng.lat, e.latlng.lng);
        });

        mapRef.current = map;
        markerRef.current = marker;
        setMapReady(true);
        setMapError(null);
      })
      .catch(() => {
        if (!cancelled) {
          setMapError('지도를 불러오지 못했어요. 지도가 없어도 도로명 주소 찾기로 제보할 수 있어요.');
        }
      });

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
    // 초기 1회 마운트 전용 (좌표 변경은 아래 effect에서 부드럽게 이동)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handlePinMoved]);

  // 외부 상태(lat, lng) 변경 시 지도 핀 부드럽게 이동
  useEffect(() => {
    if (!mapReady || !mapRef.current || !markerRef.current) return;
    if (!hasCoords(lat, lng)) return;

    const current = markerRef.current.getLatLng();
    const movedEnough =
      Math.abs(current.lat - lat!) > 0.00001 || Math.abs(current.lng - lng!) > 0.00001;
    if (movedEnough) {
      markerRef.current.setLatLng([lat!, lng!]);
      mapRef.current.setView([lat!, lng!], Math.max(mapRef.current.getZoom(), 16), {
        animate: true,
      });
    }
  }, [lat, lng, mapReady]);

  // Daum 우편번호 모달 임베드 렌더링
  const embedPostcode = useCallback(async () => {
    setPostcodeLoading(true);
    setPostcodeError(null);
    try {
      const Postcode = await ensureDaumPostcodeLoaded();
      const container = postcodeContainerRef.current;
      if (!container) return;
      container.innerHTML = '';

      new Postcode({
        width: '100%',
        height: '100%',
        oncomplete: async (data: DaumPostcodeData) => {
          const base = data.roadAddress || data.jibunAddress || '';
          const extra =
            data.buildingName && data.apartment === 'Y' ? ` (${data.buildingName})` : '';
          const selected = `${base}${extra}`.trim();
          setPostcodeOpen(false);
          if (!selected) return;

          reverseSeqRef.current += 1;
          const seq = ++forwardSeqRef.current;
          onAddressChangeRef.current(selected);
          setNotice({ severity: 'info', text: '선택한 도로명 주소로 지도 핀을 이동하고 있어요.' });

          try {
            const found = await locateAddressKo(selected);
            if (seq !== forwardSeqRef.current) return;
            if (found?.exact) {
              onLocationChangeRef.current({ lat: found.lat, lng: found.lng });
              setNotice({ severity: 'success', text: '선택한 도로명 주소로 지도 핀을 이동했어요.' });
            } else {
              // 도로 근처만 찾았으면 지도만 옮긴다. 좌표로 저장하면 담당자가 엉뚱한 건물로 갈 수 있다
              if (found) mapRef.current?.setView([found.lat, found.lng], 16);
              setNotice({
                severity: 'info',
                text: found ? ADDRESS_NEAR_TEXT : ADDRESS_ONLY_TEXT,
              });
            }
          } catch {
            if (seq !== forwardSeqRef.current) return;
            setNotice({ severity: 'info', text: ADDRESS_ONLY_TEXT });
          }
        },
      }).embed(container, { autoClose: false });
    } catch {
      setManualEntry(true);
      setPostcodeError('주소 검색 창을 불러오지 못했어요. 이 창을 닫고 주소 칸에 직접 입력해 주세요.');
    } finally {
      setPostcodeLoading(false);
    }
  }, []);

  const handleOpenPostcode = () => {
    setPostcodeOpen(true);
    setPostcodeError(null);
  };

  const handleUseGps = () => {
    setNotice(null);
    onClearLocationRef.current?.();
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setNotice({
        severity: 'warning',
        text: '이 브라우저는 현재 위치 기능을 지원하지 않아요. 도로명 주소 찾기를 이용해 주세요.',
      });
      return;
    }

    forwardSeqRef.current += 1;
    const gpsSeq = ++reverseSeqRef.current;
    activeGpsSeqRef.current = gpsSeq;
    setGpsLoading(true);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        if (gpsSeq !== reverseSeqRef.current) {
          if (activeGpsSeqRef.current === gpsSeq) setGpsLoading(false);
          return;
        }
        const nextLat = pos.coords.latitude;
        const nextLng = pos.coords.longitude;
        onClearLocationRef.current?.();

        try {
          const resolved = await reverseGeocodeKo(nextLat, nextLng);
          if (gpsSeq !== reverseSeqRef.current) return;
          if (resolved) {
            onLocationChangeRef.current({ lat: nextLat, lng: nextLng, address: resolved });
            setNotice({ severity: 'success', text: '현재 위치로 주소와 지도 핀을 입력했어요.' });
          } else {
            setNotice({
              severity: 'warning',
              text: REVERSE_GEOCODE_FAIL_TEXT,
            });
          }
        } catch {
          if (gpsSeq !== reverseSeqRef.current) return;
          setNotice({
            severity: 'warning',
            text: REVERSE_GEOCODE_FAIL_TEXT,
          });
        } finally {
          if (activeGpsSeqRef.current === gpsSeq) {
            setGpsLoading(false);
          }
        }
      },
      (geoError) => {
        if (activeGpsSeqRef.current === gpsSeq) {
          setGpsLoading(false);
        }
        if (gpsSeq !== reverseSeqRef.current) return;

        let text = '현재 위치를 가져오지 못했어요. 도로명 주소 찾기를 이용해 주세요.';
        if (geoError.code === geoError.PERMISSION_DENIED) {
          text = '위치 권한이 거부됐어요. 브라우저 설정에서 권한을 허용하거나 도로명 주소 찾기를 이용해 주세요.';
        } else if (geoError.code === geoError.POSITION_UNAVAILABLE) {
          text = '현재 위치를 확인할 수 없어요. 기기 위치 설정을 확인하거나 도로명 주소 찾기를 이용해 주세요.';
        } else if (geoError.code === geoError.TIMEOUT) {
          text = '위치 확인 시간이 초과됐어요. 잠시 후 다시 시도하거나 도로명 주소 찾기를 이용해 주세요.';
        }
        setNotice({ severity: 'warning', text });
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30_000 },
    );
  };

  const kakaoUrl = buildKakaoMapUrl(
    address.trim() || '분리온 제보 위치',
    pinned ? lat : undefined,
    pinned ? lng : undefined,
    address,
  );

  return (
    <Stack spacing={1.5}>
      <Box>
        <Typography sx={{ fontWeight: 600 }}>
          제보할 위치{' '}
          <Typography component="span" color="error" aria-hidden>
            *
          </Typography>
        </Typography>
        <Typography variant="body2" color="text.secondary">
          둘 중 편한 방법을 누르면 주소가 자동으로 들어가요.
        </Typography>
      </Box>

      <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
        <Button
          type="button"
          variant="outlined"
          size="large"
          startIcon={<SearchRoundedIcon />}
          onClick={handleOpenPostcode}
          sx={{ minHeight: 52, bgcolor: 'primary.light' }}
        >
          도로명 주소 찾기
        </Button>
        <Button
          type="button"
          variant="outlined"
          size="large"
          startIcon={gpsLoading ? <CircularProgress size={18} /> : <MyLocationRoundedIcon />}
          onClick={handleUseGps}
          disabled={gpsLoading}
          sx={{ minHeight: 52, bgcolor: 'primary.light' }}
        >
          {gpsLoading ? '위치 확인 중…' : '현재 위치로 입력'}
        </Button>
      </Box>
      <Typography variant="caption" color="text.secondary">
        위치는 제보할 곳을 정하는 데만 써요. 좌표를 주소로 바꾸려고 OpenStreetMap에 보내요.
      </Typography>

      <TextField
        label="주소"
        value={address}
        onChange={(e) => {
          if (!manualEntry) return;
          forwardSeqRef.current += 1;
          reverseSeqRef.current += 1;
          setNotice(null);
          onClearLocation?.();
          onAddressChange(e.target.value);
        }}
        // 읽기 전용일 때 칸을 누르면 주소 찾기 창을 연다
        onClick={manualEntry ? undefined : handleOpenPostcode}
        onBlur={manualEntry ? onAddressBlur : undefined}
        placeholder={manualEntry ? '예: 대전 서구 둔산동 123' : '위 버튼을 누르면 여기에 들어가요'}
        required
        fullWidth
        multiline={!manualEntry} // 긴 주소가 휴대폰에서 잘리지 않고 줄이 바뀌게
        error={error}
        helperText={helperText}
        slotProps={{ htmlInput: { readOnly: !manualEntry }, inputLabel: { shrink: true } }}
        sx={manualEntry ? undefined : { '& .MuiInputBase-root, & .MuiInputBase-input': { cursor: 'pointer' }, '& .MuiInputBase-root': { bgcolor: 'background.default' } }}
      />

      {/* 관할 자치구 자동 인식 배지 */}
      {address.trim().length > 0 && (
        <Box>
          {districtInfo.district ? (
            <Chip
              icon={<CheckCircleRoundedIcon />}
              label={`관할 구청: 대전 ${districtInfo.district} 자동 분류`}
              size="small"
              sx={{
                bgcolor: 'primary.light',
                color: 'primary.dark',
                fontWeight: 600,
                '& .MuiChip-icon': { color: 'primary.main' },
              }}
            />
          ) : districtInfo.isOutsideDaejeon ? (
            <Chip
              icon={<WarningAmberRoundedIcon />}
              label="대전 외 지역 주소예요 — 관할 지자체를 확인해 주세요"
              size="small"
              sx={{
                bgcolor: '#FEF3C7',
                color: '#B45309',
                fontWeight: 600,
                '& .MuiChip-icon': { color: '#B45309' },
              }}
            />
          ) : manualEntry ? (
            <Chip
              icon={<InfoOutlinedIcon />}
              label="주소 앞부분에 구 이름(서구·유성구·중구·대덕구·동구)을 넣으면 자동 분류돼요"
              size="small"
              variant="outlined"
              sx={{ borderColor: 'divider', color: 'text.secondary' }}
            />
          ) : null}
        </Box>
      )}

      {notice && <Alert severity={notice.severity}>{notice.text}</Alert>}

      {/* Leaflet 인터랙티브 핀 지도 */}
      <Box
        sx={{
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 2,
          overflow: 'hidden',
          bgcolor: 'background.default',
        }}
      >
        <Stack
          direction="row"
          spacing={1}
          sx={{
            px: 1.5,
            py: 1,
            bgcolor: 'background.paper',
            borderBottom: '1px solid',
            borderBottomColor: 'divider',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 1,
          }}
        >
          <Typography
            variant="caption"
            color={pinned ? 'primary.dark' : 'text.secondary'}
            sx={{ fontWeight: 600 }}
          >
            {pinned
              ? '위치 핀 지정됨 · 클릭·드래그로 미세 조정 가능'
              : canMovePin
                ? '핀 미지정 · 지도를 눌러 정확한 위치를 표시해 주세요'
                : '주소를 넣으면 지도에서 핀을 옮길 수 있어요'}
          </Typography>
          <Button
            component="a"
            href={kakaoUrl}
            target="_blank"
            rel="noopener noreferrer"
            size="small"
            endIcon={<OpenInNewRoundedIcon fontSize="small" />}
            sx={{ py: 0.25, px: 1, fontSize: '0.75rem' }}
          >
            카카오맵으로 열기
          </Button>
        </Stack>

        {mapError ? (
          <Alert severity="warning" sx={{ borderRadius: 0 }}>
            {mapError}
          </Alert>
        ) : (
          <Box sx={{ position: 'relative' }}>
            <Box
              ref={mapContainerRef}
              sx={{
                width: '100%',
                height: 240,
                zIndex: 0,
              }}
            />
            {!mapReady && (
              <Stack
                spacing={1}
                sx={{
                  position: 'absolute',
                  inset: 0,
                  bgcolor: 'rgba(248, 250, 252, 0.88)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <CircularProgress size={24} />
                <Typography variant="caption" color="text.secondary">
                  지도를 불러오는 중이에요…
                </Typography>
              </Stack>
            )}
          </Box>
        )}

      </Box>

      {/* 도로명 주소 검색 Dialog (팝업 차단 회피용 embed) */}
      <Dialog
        open={postcodeOpen}
        onClose={() => setPostcodeOpen(false)}
        fullWidth
        maxWidth="sm"
        slotProps={{
          transition: {
            onEntered: () => {
              void embedPostcode();
            },
          },
        }}
      >
        <DialogTitle
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            py: 1.5,
          }}
        >
          도로명 주소 찾기
          <IconButton
            aria-label="주소 검색 닫기"
            size="small"
            onClick={() => setPostcodeOpen(false)}
          >
            <CloseRoundedIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ p: 0 }}>
          {postcodeError ? (
            <Box sx={{ p: 3 }}>
              <Alert severity="warning">{postcodeError}</Alert>
            </Box>
          ) : (
            <Box sx={{ position: 'relative', width: '100%', height: 460 }}>
              <Box ref={postcodeContainerRef} sx={{ width: '100%', height: '100%' }} />
              {postcodeLoading && (
                <Stack
                  spacing={1}
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    bgcolor: 'background.paper',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <CircularProgress size={28} />
                  <Typography variant="body2" color="text.secondary">
                    주소 검색 화면을 불러오는 중이에요…
                  </Typography>
                </Stack>
              )}
            </Box>
          )}
        </DialogContent>
      </Dialog>
    </Stack>
  );
}
