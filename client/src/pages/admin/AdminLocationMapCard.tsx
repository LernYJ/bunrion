import { useEffect, useRef, useState } from 'react';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import OpenInNewOutlinedIcon from '@mui/icons-material/OpenInNewOutlined';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import {
  buildKakaoMapUrl,
  createPinIcon,
  ensureLeafletLoaded,
  locateAddressKo,
} from '../../utils/locationPlatform';

export type AdminLocationMapCardProps = {
  reportId: number;
  address: string;
  lat?: number;
  lng?: number;
};

function hasValidCoords(lat?: number, lng?: number): lat is number {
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

export function AdminLocationMapCard({
  reportId,
  address,
  lat,
  lng,
}: AdminLocationMapCardProps) {
  const safeAddress = typeof address === 'string' ? address.trim() : '';
  const hasSavedCoords = hasValidCoords(lat, lng) && typeof lat === 'number' && typeof lng === 'number';

  const [lookupResult, setLookupResult] = useState<{ lat: number; lng: number; exact: boolean } | null>(null);
  const [approxLoading, setApproxLoading] = useState(false);
  const [approxError, setApproxError] = useState('');

  useEffect(() => {
    setLookupResult(null);
    setApproxLoading(false);
    setApproxError('');
  }, [reportId, safeAddress, hasSavedCoords]);

  const displayCoords = hasSavedCoords ? { lat: lat as number, lng: lng as number } : lookupResult;
  const isApproxBuilding = !hasSavedCoords && lookupResult?.exact === true;
  const isApproxArea = !hasSavedCoords && lookupResult?.exact === false;

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<{ remove: () => void; invalidateSize: () => void } | null>(null);
  const [mapLoading, setMapLoading] = useState(Boolean(displayCoords));
  const [mapError, setMapError] = useState('');

  const handleLookupApprox = async () => {
    if (!safeAddress || approxLoading) return;
    setApproxLoading(true);
    setApproxError('');
    try {
      const found = await locateAddressKo(safeAddress);
      if (!found) {
        setApproxError("주소로 위치를 찾지 못했습니다. 옆 '지도에서 보기'로 카카오맵에서 확인해 주세요.");
        return;
      }
      setLookupResult(found);
    } finally {
      setApproxLoading(false);
    }
  };

  useEffect(() => {
    if (!displayCoords) {
      setMapLoading(false);
      setMapError('');
      return;
    }

    let cancelled = false;
    let resizeTimer: number | undefined;
    setMapLoading(true);
    setMapError('');

    const initMap = async () => {
      try {
        const L = await ensureLeafletLoaded();
        if (cancelled || !mapContainerRef.current) return;

        if (mapInstanceRef.current) {
          mapInstanceRef.current.remove();
          mapInstanceRef.current = null;
        }

        const map = L.map(mapContainerRef.current, {
          center: [displayCoords.lat, displayCoords.lng],
          zoom: 16,
          scrollWheelZoom: false,
          zoomAnimation: false,
          attributionControl: true,
        });

        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap contributors',
        }).addTo(map);

        if (!isApproxArea) {
          const marker = L.marker([displayCoords.lat, displayCoords.lng], {
            icon: createPinIcon(L, isApproxBuilding ? '#D97706' : '#059669'),
          }).addTo(map);

          marker.bindTooltip(
            isApproxBuilding ? `신고 #${reportId} (추정 위치)` : `신고 #${reportId}`,
            {
              direction: 'top',
              offset: [0, -34],
            },
          );
        }

        mapInstanceRef.current = map;
        resizeTimer = window.setTimeout(() => {
          if (!cancelled) {
            map.invalidateSize();
          }
        }, 120);
        setMapLoading(false);
      } catch (error) {
        if (cancelled) return;
        setMapError(
          error instanceof Error ? error.message : '지도를 불러오지 못했습니다.',
        );
        setMapLoading(false);
      }
    };

    void initMap();

    return () => {
      cancelled = true;
      if (resizeTimer !== undefined) {
        window.clearTimeout(resizeTimer);
      }
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [displayCoords?.lat, displayCoords?.lng, isApproxBuilding, isApproxArea, reportId]);

  const kakaoUrl =
    displayCoords && !isApproxArea
      ? buildKakaoMapUrl(`신고 #${reportId}`, displayCoords.lat, displayCoords.lng, safeAddress)
      : safeAddress
        ? buildKakaoMapUrl(safeAddress, undefined, undefined, safeAddress)
        : '';

  if (!displayCoords) {
    return (
      <Box
        sx={{
          mt: 1.25,
          p: 1.75,
          borderRadius: 2,
          bgcolor: '#F8FAFC',
          border: '1px solid #E2E8F0',
        }}
      >
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.25}
          useFlexGap
          sx={{
            alignItems: { xs: 'flex-start', sm: 'center' },
            justifyContent: 'space-between',
          }}
        >
          <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'flex-start', minWidth: 0 }}>
            <PlaceOutlinedIcon sx={{ fontSize: 18, color: 'text.secondary', mt: '2px', flexShrink: 0 }} />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>
                {safeAddress || '등록된 주소 정보 없음'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {safeAddress
                  ? '제보자가 핀을 찍지 않은 제보입니다. 주소로 위치를 찾거나 외부 지도에서 확인할 수 있습니다.'
                  : '좌표와 주소 정보가 없는 제보입니다.'}
              </Typography>
            </Box>
          </Stack>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexShrink: 0, flexWrap: 'wrap' }}>
            {safeAddress && (
              <Button
                type="button"
                size="small"
                variant="outlined"
                color="primary"
                disabled={approxLoading}
                onClick={() => void handleLookupApprox()}
                startIcon={
                  approxLoading ? (
                    <CircularProgress size={14} color="inherit" />
                  ) : (
                    <MapOutlinedIcon fontSize="small" />
                  )
                }
                sx={{ bgcolor: '#FFFFFF' }}
              >
                {approxLoading ? '위치 찾는 중…' : '주소로 위치 찾기'}
              </Button>
            )}
            {kakaoUrl ? (
              <Button
                component="a"
                href={kakaoUrl}
                target="_blank"
                rel="noopener noreferrer"
                size="small"
                variant="outlined"
                color="inherit"
                aria-label={`카카오맵에서 ${safeAddress} 지도에서 보기`}
                startIcon={<SearchOutlinedIcon fontSize="small" />}
                endIcon={<OpenInNewOutlinedIcon fontSize="small" />}
                sx={{
                  flexShrink: 0,
                  color: 'text.primary',
                  borderColor: 'divider',
                  bgcolor: '#FFFFFF',
                  '&:hover': { bgcolor: '#F1F5F9', borderColor: '#CBD5E1' },
                }}
              >
                지도에서 보기
              </Button>
            ) : null}
          </Stack>
        </Stack>
        {approxError && (
          <Alert severity="info" sx={{ mt: 1.25 }}>
            {approxError}
          </Alert>
        )}
      </Box>
    );
  }

  return (
    <Box
      sx={{
        mt: 1.25,
        borderRadius: 2,
        border: '1px solid #E2E8F0',
        overflow: 'hidden',
        bgcolor: '#FFFFFF',
      }}
    >
      <Box
        sx={{
          position: 'relative',
          height: { xs: 210, sm: 240 },
          bgcolor: '#F1F5F9',
        }}
      >
        {mapLoading && (
          <Skeleton
            variant="rectangular"
            animation="wave"
            sx={{
              position: 'absolute',
              inset: 0,
              zIndex: 2,
              height: '100%',
              width: '100%',
            }}
          />
        )}
        {mapError ? (
          <Stack
            spacing={1}
            sx={{
              height: '100%',
              alignItems: 'center',
              justifyContent: 'center',
              p: 2.5,
              textAlign: 'center',
            }}
          >
            <Alert severity="warning" sx={{ maxWidth: 420 }}>
              현장 지도를 표시하지 못했습니다. 아래 카카오맵 열기 버튼으로 위치를 확인해 주세요.
            </Alert>
            <Typography variant="caption" color="text.secondary">
              {mapError}
            </Typography>
          </Stack>
        ) : (
          <Box
            ref={mapContainerRef}
            aria-label={`신고 #${reportId} 현장 위치 지도`}
            sx={{
              width: '100%',
              height: '100%',
              '& .leaflet-control-attribution': {
                fontSize: '0.6875rem',
              },
            }}
          />
        )}
      </Box>

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.25}
        useFlexGap
        sx={{
          px: 2,
          py: 1.25,
          bgcolor: '#F8FAFC',
          borderTop: '1px solid #E2E8F0',
          alignItems: { xs: 'flex-start', sm: 'center' },
          justifyContent: 'space-between',
        }}
      >
        <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <PlaceOutlinedIcon
            sx={{ fontSize: 17, color: isApproxBuilding || isApproxArea ? '#D97706' : 'primary.main' }}
          />
          <Typography
            variant="body2"
            sx={{ fontWeight: 600, color: isApproxBuilding || isApproxArea ? '#B45309' : 'primary.dark' }}
          >
            {isApproxBuilding
              ? '주소로 찾은 추정 위치 (제보자가 찍은 핀 아님)'
              : isApproxArea
                ? '도로·동 근처 지도 (정확한 건물 좌표 없음 · 카카오맵 확인 권장)'
                : '정확한 현장 위치 핀 포함됨'}
          </Typography>
        </Stack>

        <Button
          component="a"
          href={kakaoUrl}
          target="_blank"
          rel="noopener noreferrer"
          size="small"
          variant="outlined"
          color="primary"
          endIcon={<OpenInNewOutlinedIcon fontSize="small" />}
          sx={{
            flexShrink: 0,
            bgcolor: '#FFFFFF',
            borderColor: '#A7F3D0',
            color: '#047857',
            '&:hover': { bgcolor: '#ECFDF5', borderColor: '#059669' },
          }}
        >
          카카오맵으로 열기
        </Button>
      </Stack>
    </Box>
  );
}
