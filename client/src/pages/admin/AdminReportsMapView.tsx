import { useEffect, useMemo, useRef, useState } from 'react';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import OpenInNewOutlinedIcon from '@mui/icons-material/OpenInNewOutlined';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import {
  Alert,
  Box,
  Button,
  CardContent,
  Chip,
  ClickAwayListener,
  Divider,
  IconButton,
  Skeleton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import {
  REPORT_STATUS_STYLE,
  REPORT_TYPE_STYLE,
  formatReportDateKst,
  type Report,
  type ReportStatus,
} from '../../mock/reports';
import {
  DAEJEON_CENTER,
  buildKakaoMapUrl,
  createPinIcon,
  ensureLeafletLoaded,
} from '../../utils/locationPlatform';

export type AdminReportsMapViewProps = {
  reports: Report[];
  orderedIds: number[];
  listSearch: string;
};

const STATUS_PIN_COLOR: Record<ReportStatus, string> = {
  접수: '#DC2626',
  처리중: '#2563EB',
  완료: '#059669',
};

function hasValidCoords(report: Report): report is Report & { lat: number; lng: number } {
  return (
    typeof report.lat === 'number' &&
    Number.isFinite(report.lat) &&
    report.lat >= -90 &&
    report.lat <= 90 &&
    typeof report.lng === 'number' &&
    Number.isFinite(report.lng) &&
    report.lng >= -180 &&
    report.lng <= 180
  );
}

export function AdminReportsMapView({
  reports,
  orderedIds,
  listSearch,
}: AdminReportsMapViewProps) {
  const mappedReports = useMemo(() => reports.filter(hasValidCoords), [reports]);
  const unmappedCount = reports.length - mappedReports.length;

  const [showDensity, setShowDensity] = useState(true);
  const [unmappedInfoOpen, setUnmappedInfoOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState('');

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const layerGroupRef = useRef<any>(null);
  const prevReportKeyRef = useRef<string | null>(null);

  const selectedReport = useMemo(() => {
    if (mappedReports.length === 0) return null;
    if (selectedId !== null) {
      const found = mappedReports.find((r) => r.id === selectedId);
      if (found) return found;
    }
    return mappedReports[0];
  }, [mappedReports, selectedId]);

  useEffect(() => {
    let cancelled = false;
    let resizeTimer: number | undefined;
    setMapLoading(true);
    setMapError('');

    ensureLeafletLoaded()
      .then((L) => {
        if (cancelled || !mapContainerRef.current) return;
        if (mapRef.current) return;

        const map = L.map(mapContainerRef.current, {
          center: [DAEJEON_CENTER.lat, DAEJEON_CENTER.lng],
          zoom: 12,
          scrollWheelZoom: false,
          zoomAnimation: false,
          attributionControl: true,
        });

        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap contributors',
        }).addTo(map);

        layerGroupRef.current = L.layerGroup().addTo(map);
        mapRef.current = map;

        resizeTimer = window.setTimeout(() => {
          if (!cancelled) {
            map.invalidateSize();
          }
        }, 120);
        setMapLoading(false);
      })
      .catch((err) => {
        if (!cancelled) {
          setMapError(err instanceof Error ? err.message : '지도를 불러오지 못했습니다.');
          setMapLoading(false);
        }
      });

    return () => {
      cancelled = true;
      if (resizeTimer !== undefined) window.clearTimeout(resizeTimer);
      prevReportKeyRef.current = null;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    const L = (window as Window & { L?: any }).L;
    if (!map || !layerGroup || !L) return;

    layerGroup.clearLayers();

    const reportKey = mappedReports.map((r) => `${r.id}:${r.status}`).join('|');
    const coordKey = mappedReports.map((r) => `${r.id}:${r.lat.toFixed(5)},${r.lng.toFixed(5)}`).join('|');
    void reportKey;

    if (mappedReports.length === 0) {
      if (prevReportKeyRef.current !== '') {
        map.setView([DAEJEON_CENTER.lat, DAEJEON_CENTER.lng], 12);
        prevReportKeyRef.current = '';
      }
      return;
    }

    // 같은 위치에 겹치는 제보는 작은 원형으로 살짝 벌려 모든 핀을 누를 수 있게 한다
    const grouped = new Map<string, Array<Report & { lat: number; lng: number }>>();
    for (const report of mappedReports) {
      const key = `${report.lat.toFixed(5)},${report.lng.toFixed(5)}`;
      const bucket = grouped.get(key);
      if (bucket) bucket.push(report);
      else grouped.set(key, [report]);
    }

    const bounds: Array<[number, number]> = [];
    const activeId = selectedReport?.id ?? null;

    for (const group of grouped.values()) {
      group.forEach((report, idx) => {
        const angle = group.length > 1 ? (idx * 2 * Math.PI) / group.length : 0;
        const offset = group.length > 1 ? 0.00018 : 0;
        const displayLat = report.lat + offset * Math.sin(angle);
        const displayLng = report.lng + offset * Math.cos(angle);

        const color = STATUS_PIN_COLOR[report.status];
        const isSelected = activeId === report.id;
        bounds.push([report.lat, report.lng]);

        if (showDensity) {
          L.circle([report.lat, report.lng], {
            radius: 280,
            color,
            fillColor: color,
            fillOpacity: 0.16,
            stroke: false,
            interactive: false,
          }).addTo(layerGroup);
        }

        const icon = isSelected
          ? L.divIcon({
              className: 'bunrion-map-pin-selected',
              html: `<svg width="34" height="44" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M14 1C6.82 1 1 6.82 1 14c0 9.75 13 21 13 21s13-11.25 13-21C27 6.82 21.18 1 14 1Z" fill="${color}" stroke="#0F172A" stroke-width="2.5"/>
                <circle cx="14" cy="14" r="5" fill="#ffffff"/>
              </svg>`,
              iconSize: [34, 44],
              iconAnchor: [17, 42],
              popupAnchor: [0, -38],
            })
          : createPinIcon(L, color);

        const marker = L.marker([displayLat, displayLng], {
          icon,
          zIndexOffset: isSelected ? 1000 : 0,
        }).addTo(layerGroup);

        marker.bindTooltip(`#${report.id} · ${report.type} (${report.status})`, {
          direction: 'top',
          offset: [0, isSelected ? -40 : -34],
        });

        marker.on('click', () => {
          setSelectedId(report.id);
        });
      });
    }

    // 밀집도 토글이나 핀 선택만 바뀐 경우에는 현재 확대·위치를 그대로 유지한다
    if (prevReportKeyRef.current !== coordKey) {
      prevReportKeyRef.current = coordKey;
      if (bounds.length === 1) {
        map.setView(bounds[0], 15, { animate: false });
      } else {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15, animate: false });
      }
    }
  }, [mappedReports, showDensity, mapLoading, selectedReport?.id]);

  return (
    <Box>
      <Stack
        direction="row"
        spacing={1}
        useFlexGap
        sx={{
          px: { xs: 1.5, sm: 2.5 },
          py: 1.15,
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '1px solid',
          borderBottomColor: '#CBD5E1',
          bgcolor: '#F8FAFC',
          gap: 1,
        }}
      >
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Stack
            direction="row"
            spacing={0.5}
            useFlexGap
            sx={{ alignItems: 'center', flexWrap: 'wrap' }}
          >
            <PlaceOutlinedIcon sx={{ fontSize: 17, color: 'primary.main', flexShrink: 0 }} />
            <Typography variant="body2" sx={{ fontWeight: 700, fontSize: { xs: '0.8rem', sm: '0.875rem' } }} className="tabular-nums">
              전체 {reports.length}건 중, 좌표 {mappedReports.length}개 표시
            </Typography>
            {unmappedCount > 0 && mappedReports.length > 0 && (
              <ClickAwayListener onClickAway={() => setUnmappedInfoOpen(false)}>
                <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center' }}>
                  <Tooltip
                    title={`좌표 미포함 ${unmappedCount}건은 지도에 표시되지 않으며 '목록' 보기에서 확인할 수 있습니다.`}
                    open={unmappedInfoOpen || undefined}
                    onClose={() => setUnmappedInfoOpen(false)}
                    onOpen={() => setUnmappedInfoOpen(true)}
                    arrow
                    placement="top"
                    enterTouchDelay={0}
                    leaveTouchDelay={4000}
                  >
                    <IconButton
                      size="small"
                      aria-label={`좌표 미포함 ${unmappedCount}건 안내`}
                      onClick={() => setUnmappedInfoOpen((prev) => !prev)}
                      sx={{ p: 0.25, color: 'text.secondary' }}
                    >
                      <InfoOutlinedIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </Tooltip>
                </Box>
              </ClickAwayListener>
            )}
          </Stack>
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ alignItems: 'center', flexWrap: 'wrap', mt: 0.25, pl: 0.25 }}
          >
            {(['접수', '처리중', '완료'] as ReportStatus[]).map((st) => (
              <Stack key={st} direction="row" spacing={0.4} sx={{ alignItems: 'center' }}>
                <Box
                  sx={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    bgcolor: STATUS_PIN_COLOR[st],
                  }}
                />
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                  {st}
                </Typography>
              </Stack>
            ))}
          </Stack>
        </Box>

        <Button
          size="small"
          variant={showDensity ? 'contained' : 'outlined'}
          color={showDensity ? 'primary' : 'inherit'}
          startIcon={<LayersOutlinedIcon sx={{ fontSize: 16 }} />}
          onClick={() => setShowDensity((prev) => !prev)}
          sx={{
            fontWeight: 600,
            flexShrink: 0,
            whiteSpace: 'nowrap',
            px: { xs: 1.1, sm: 1.5 },
            py: 0.5,
            fontSize: '0.75rem',
            ...(showDensity
              ? {}
              : { color: 'text.primary', borderColor: 'divider', bgcolor: 'background.paper' }),
          }}
        >
          밀집도 {showDensity ? 'ON' : 'OFF'}
        </Button>
      </Stack>

      {mapError ? (
        <Box sx={{ p: 2.5 }}>
          <Alert severity="warning">{mapError}</Alert>
        </Box>
      ) : (
        <Box sx={{ position: 'relative' }}>
          <Box
            ref={mapContainerRef}
            sx={{
              width: '100%',
              height: { xs: 300, sm: 380 },
              zIndex: 0,
              bgcolor: '#F1F5F9',
            }}
          />
          {mapLoading && (
            <Skeleton
              variant="rectangular"
              sx={{ position: 'absolute', inset: 0, height: '100%', width: '100%' }}
            />
          )}
        </Box>
      )}

      {mappedReports.length === 0 ? (
        <CardContent sx={{ py: 3, textAlign: 'center' }}>
          <Typography variant="body2" color="text.secondary">
            현재 필터 조건에서 좌표가 포함된 제보가 없습니다. 목록 보기에서 주소 기반 제보를 확인해 주세요.
          </Typography>
        </CardContent>
      ) : (
        selectedReport && (
          <>
            <Divider />
            <CardContent sx={{ px: { xs: 2, sm: 2.5 }, py: 2, '&:last-child': { pb: 2 } }}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.5}
                useFlexGap
                sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' } }}
              >
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Stack
                    direction="row"
                    spacing={0.75}
                    useFlexGap
                    sx={{ alignItems: 'center', flexWrap: 'wrap', mb: 0.75 }}
                  >
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      className="tabular-nums"
                      sx={{ fontWeight: 700 }}
                    >
                      #{selectedReport.id}
                    </Typography>
                    <Chip
                      label={selectedReport.status}
                      size="small"
                      sx={{
                        height: 22,
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        bgcolor: REPORT_STATUS_STYLE[selectedReport.status].bg,
                        color: REPORT_STATUS_STYLE[selectedReport.status].color,
                        border: '1px solid',
                        borderColor: REPORT_STATUS_STYLE[selectedReport.status].border,
                      }}
                    />
                    <Chip
                      label={selectedReport.type}
                      size="small"
                      sx={{
                        height: 22,
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        bgcolor: REPORT_TYPE_STYLE[selectedReport.type].bg,
                        color: REPORT_TYPE_STYLE[selectedReport.type].color,
                      }}
                    />
                    <Typography variant="caption" color="text.secondary" className="tabular-nums">
                      {formatReportDateKst(selectedReport.createdAt)}
                    </Typography>
                  </Stack>

                  <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.25 }}>
                    {selectedReport.address}
                  </Typography>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {selectedReport.content}
                  </Typography>
                </Box>

                <Stack direction="row" spacing={1} useFlexGap sx={{ flexShrink: 0, alignItems: 'center' }}>
                  <Button
                    component="a"
                    href={buildKakaoMapUrl(
                      selectedReport.address,
                      selectedReport.lat,
                      selectedReport.lng,
                      selectedReport.address,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    size="small"
                    variant="outlined"
                    color="inherit"
                    endIcon={<OpenInNewOutlinedIcon fontSize="small" />}
                    sx={{ color: 'text.primary', borderColor: 'divider' }}
                  >
                    카카오맵
                  </Button>
                  <Button
                    component={RouterLink}
                    to={`/admin/reports/${selectedReport.id}`}
                    state={{ orderedIds, listSearch }}
                    size="small"
                    variant="contained"
                    color="primary"
                    endIcon={<ChevronRightIcon fontSize="small" />}
                  >
                    상세 보기
                  </Button>
                </Stack>
              </Stack>
            </CardContent>
          </>
        )
      )}

    </Box>
  );
}
