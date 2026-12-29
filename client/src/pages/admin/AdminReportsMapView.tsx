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

// 확대 레벨이 이 값 미만이면 화면상 가까운 핀들을 원형 건수 배지로 묶고, 이상이면 개별 핀으로 펼친다.
const CLUSTER_DISABLE_ZOOM = 16;
const CLUSTER_RADIUS_PX = 52;
const STATUS_PRIORITY: ReportStatus[] = ['접수', '처리중', '완료'];

/** 현재 축척(줌)에 맞춘 밀집도 원의 화면 픽셀 반지름 (핀 크기보다 살짝 크게 유지) */
function getDensityRadiusPx(zoom: number): number {
  if (zoom <= 12) return 22;
  if (zoom <= 14) return 26;
  if (zoom === 15) return 28;
  return 24;
}

type MappedReport = Report & { lat: number; lng: number };

type ReportCluster = {
  lat: number;
  lng: number;
  items: MappedReport[];
};

function hasValidCoords(report: Report): report is MappedReport {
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

/** 현재 지도 확대 레벨의 화면 픽셀 거리를 기준으로 인접 핀을 묶는다. */
function clusterByPixelDistance(
  map: any,
  reports: MappedReport[],
  radiusPx: number,
): ReportCluster[] {
  const clusters: Array<{
    latSum: number;
    lngSum: number;
    pointX: number;
    pointY: number;
    items: MappedReport[];
  }> = [];

  for (const report of reports) {
    const pt = map.latLngToContainerPoint([report.lat, report.lng]);
    let matched: (typeof clusters)[number] | null = null;
    for (const c of clusters) {
      const dx = pt.x - c.pointX;
      const dy = pt.y - c.pointY;
      if (dx * dx + dy * dy <= radiusPx * radiusPx) {
        matched = c;
        break;
      }
    }
    if (matched) {
      const n = matched.items.length;
      matched.items.push(report);
      matched.latSum += report.lat;
      matched.lngSum += report.lng;
      matched.pointX = (matched.pointX * n + pt.x) / (n + 1);
      matched.pointY = (matched.pointY * n + pt.y) / (n + 1);
    } else {
      clusters.push({
        latSum: report.lat,
        lngSum: report.lng,
        pointX: pt.x,
        pointY: pt.y,
        items: [report],
      });
    }
  }

  return clusters.map((c) => ({
    lat: c.latSum / c.items.length,
    lng: c.lngSum / c.items.length,
    items: c.items,
  }));
}

function getClusterStatus(items: MappedReport[]): ReportStatus {
  for (const st of STATUS_PRIORITY) {
    if (items.some((r) => r.status === st)) return st;
  }
  return '접수';
}

function formatClusterTooltip(items: MappedReport[]): string {
  const parts = STATUS_PRIORITY.map((st) => {
    const count = items.filter((r) => r.status === st).length;
    return count > 0 ? `${st} ${count}` : '';
  }).filter(Boolean);
  return `이 구역 ${items.length}건 (${parts.join(' · ')}) · 클릭해서 확대`;
}

function createClusterIcon(L: any, count: number, color: string, hasSelected: boolean): any {
  const size = count >= 10 ? 48 : count >= 5 ? 42 : 36;
  const ringBorder = hasSelected ? '#0F172A' : '#FFFFFF';
  const html = `<div style="
    width:${size}px;
    height:${size}px;
    border-radius:9999px;
    background:${color};
    color:#FFFFFF;
    border:3px solid ${ringBorder};
    box-shadow:0 2px 6px rgba(15,23,42,0.28);
    display:flex;
    align-items:center;
    justify-content:center;
    font-weight:800;
    font-size:${count >= 10 ? 14 : 13}px;
    font-variant-numeric:tabular-nums;
    line-height:1;
    cursor:pointer;
  " aria-label="제보 ${count}건 묶음">${count}</div>`;

  return L.divIcon({
    className: 'bunrion-map-cluster',
    html,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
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
  const [zoomLevel, setZoomLevel] = useState(12);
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
          touchZoom: true,
          doubleClickZoom: true,
          bounceAtZoomLimits: false,
          zoomAnimation: false,
          attributionControl: true,
        });

        // 페이지 스크롤 중 지도가 의도치 않게 축소되지 않도록, 지도를 클릭한 뒤에만 휠 확대·축소를 켠다.
        map.on('click', () => {
          map.scrollWheelZoom.enable();
        });
        map.on('mouseout', () => {
          map.scrollWheelZoom.disable();
        });

        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap contributors',
        }).addTo(map);

        layerGroupRef.current = L.layerGroup().addTo(map);
        mapRef.current = map;
        setZoomLevel(map.getZoom());

        map.on('zoomend', () => {
          if (!cancelled) {
            setZoomLevel(map.getZoom());
          }
        });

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

    const bounds: Array<[number, number]> = mappedReports.map((r) => [r.lat, r.lng]);

    // 좌표 목록이 바뀐 경우에만 먼저 화면 범위를 맞춘 뒤 현재 줌 기준으로 클러스터링한다.
    // 밀집도 토글·핀 선택·줌 변경만 일어난 경우에는 사용자가 보던 확대·위치를 그대로 유지한다.
    if (prevReportKeyRef.current !== coordKey) {
      prevReportKeyRef.current = coordKey;
      if (bounds.length === 1) {
        map.setView(bounds[0], 15, { animate: false });
      } else {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15, animate: false });
      }
    }

    const currentZoom = map.getZoom();
    const activeId = selectedReport?.id ?? null;
    const densityRadius = getDensityRadiusPx(currentZoom);

    const addDensityHalo = (lat: number, lng: number, color: string) => {
      if (!showDensity) return;
      L.circleMarker([lat, lng], {
        radius: densityRadius,
        color,
        weight: 1,
        opacity: 0.3,
        fillColor: color,
        fillOpacity: 0.22,
        interactive: false,
      }).addTo(layerGroup);
    };

    const addSinglePin = (report: MappedReport, displayLat: number, displayLng: number) => {
      const color = STATUS_PIN_COLOR[report.status];
      const isSelected = activeId === report.id;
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
    };

    if (currentZoom >= CLUSTER_DISABLE_ZOOM) {
      // 충분히 확대한 상태: 같은 위치에 겹치는 제보는 작은 원형으로 살짝 벌려 모든 핀을 누를 수 있게 한다.
      const grouped = new Map<string, MappedReport[]>();
      for (const report of mappedReports) {
        const key = `${report.lat.toFixed(5)},${report.lng.toFixed(5)}`;
        const bucket = grouped.get(key);
        if (bucket) bucket.push(report);
        else grouped.set(key, [report]);
      }

      for (const group of grouped.values()) {
        group.forEach((report, idx) => {
          const angle = group.length > 1 ? (idx * 2 * Math.PI) / group.length : 0;
          const offset = group.length > 1 ? 0.00018 : 0;
          const displayLat = report.lat + offset * Math.sin(angle);
          const displayLng = report.lng + offset * Math.cos(angle);
          addDensityHalo(displayLat, displayLng, STATUS_PIN_COLOR[report.status]);
          addSinglePin(report, displayLat, displayLng);
        });
      }
    } else {
      for (const report of mappedReports) {
        addDensityHalo(report.lat, report.lng, STATUS_PIN_COLOR[report.status]);
      }
      const clusters = clusterByPixelDistance(map, mappedReports, CLUSTER_RADIUS_PX);
      for (const cluster of clusters) {
        if (cluster.items.length === 1) {
          const only = cluster.items[0];
          addSinglePin(only, only.lat, only.lng);
          continue;
        }

        const color = STATUS_PIN_COLOR[getClusterStatus(cluster.items)];
        const hasSelected = activeId !== null && cluster.items.some((r) => r.id === activeId);
        const clusterMarker = L.marker([cluster.lat, cluster.lng], {
          icon: createClusterIcon(L, cluster.items.length, color, hasSelected),
          zIndexOffset: hasSelected ? 900 : 500,
        }).addTo(layerGroup);

        clusterMarker.bindTooltip(formatClusterTooltip(cluster.items), {
          direction: 'top',
          offset: [0, -22],
        });

        clusterMarker.on('click', () => {
          const clusterBounds = cluster.items.map((r) => [r.lat, r.lng] as [number, number]);
          const lats = cluster.items.map((r) => r.lat);
          const lngs = cluster.items.map((r) => r.lng);
          const span = Math.max(
            Math.max(...lats) - Math.min(...lats),
            Math.max(...lngs) - Math.min(...lngs),
          );
          if (span < 0.0001) {
            map.setView([cluster.lat, cluster.lng], Math.max(currentZoom + 2, CLUSTER_DISABLE_ZOOM), {
              animate: false,
            });
          } else {
            map.fitBounds(clusterBounds, {
              padding: [56, 56],
              maxZoom: CLUSTER_DISABLE_ZOOM,
              animate: false,
            });
          }
        });
      }
    }
  }, [mappedReports, showDensity, mapLoading, selectedReport?.id, zoomLevel]);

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
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', ml: 0.5 }}>
              · 축소 시 건수 배지로 묶임
            </Typography>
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
              touchAction: 'none',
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
