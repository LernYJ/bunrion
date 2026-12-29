// 내 제보 화면의 위치 지도 (보기 전용). 좌표는 서버가 제보한 사람과 담당자에게만 주므로, 받은 좌표가 있을 때만 핀을 그린다.
// 좌표가 없다고 주소로 위치를 추정하지 않는다. 엉뚱한 건물에 핀이 찍히면 제보자가 잘못 접수된 줄 알 수 있다.

import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import { Alert, Box, Button, Skeleton, Stack, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import type { Report } from '../../../../shared/types';
import { buildKakaoMapUrl, createPinIcon, ensureLeafletLoaded } from '../../utils/locationPlatform';

type ReportLocationMapProps = {
  report: Report;
  isMine: boolean; // 이 브라우저에서 한 제보(열쇠가 있음)인지
};

export function ReportLocationMap({ report, isMine }: ReportLocationMapProps) {
  const { id, address, lat, lng } = report;

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return (
      <Box>
        <Typography variant="body2" color="text.secondary">
          {isMine
            ? '지도에 핀이 저장되지 않은 제보라 주소만 보여 드려요.'
            : '위치 지도는 제보할 때 쓴 브라우저에서만 볼 수 있어요.'}
        </Typography>
        {isMine && <KakaoMapLink url={buildKakaoMapUrl(address)} label="카카오맵에서 주소 찾기" />}
      </Box>
    );
  }

  return <PinMap id={id} address={address} lat={lat!} lng={lng!} />;
}

type PinMapProps = { id: number; address: string; lat: number; lng: number };

function PinMap({ id, address, lat, lng }: PinMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;
    let map: any = null;
    setState('loading');

    ensureLeafletLoaded()
      .then((L) => {
        if (cancelled || !containerRef.current) return;
        map = L.map(containerRef.current, {
          center: [lat, lng],
          zoom: 16,
          scrollWheelZoom: false,
          // 휴대폰에서는 한 손가락으로 화면을 내릴 때 지도가 대신 움직이지 않게 한다 (두 손가락 확대는 된다)
          dragging: !L.Browser.mobile,
        });
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19,
        }).addTo(map);
        L.marker([lat, lng], {
          icon: createPinIcon(L, '#059669'),
          interactive: false,
          keyboard: false,
        }).addTo(map);
        setState('ready');
      })
      .catch(() => {
        if (!cancelled) setState('error');
      });

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [lat, lng]);

  return (
    <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
      {state === 'error' ? (
        <Alert severity="warning" sx={{ borderRadius: 0 }}>
          지도를 불러오지 못했어요. 아래 버튼을 누르면 카카오맵에서 위치를 볼 수 있어요.
        </Alert>
      ) : (
        // isolation: 지도 안쪽의 높은 z-index가 위에 고정된 메뉴를 덮지 않게 한다
        <Box sx={{ position: 'relative', isolation: 'isolate', height: 240 }}>
          <Box
            ref={containerRef}
            role="region"
            aria-label={`제보 ${id}번 위치 지도, ${address}`}
            sx={{ width: '100%', height: '100%' }}
          />
          {state === 'loading' && (
            <Skeleton
              variant="rectangular"
              sx={{ position: 'absolute', inset: 0, height: '100%', bgcolor: 'background.default' }}
            />
          )}
        </Box>
      )}
      <Stack
        direction="row"
        sx={{
          px: 1.5,
          py: 1,
          gap: 1,
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderTop: '1px solid',
          borderTopColor: 'divider',
        }}
      >
        <Typography variant="caption" color="primary.dark" sx={{ fontWeight: 600 }}>
          제보할 때 표시한 위치예요
        </Typography>
        <KakaoMapLink url={buildKakaoMapUrl(`제보 ${id}번 위치`, lat, lng)} label="카카오맵으로 열기" />
      </Stack>
    </Box>
  );
}

function KakaoMapLink({ url, label }: { url: string; label: string }) {
  return (
    <Button
      component="a"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      size="small"
      endIcon={<OpenInNewRoundedIcon fontSize="small" />}
    >
      {label}
    </Button>
  );
}
