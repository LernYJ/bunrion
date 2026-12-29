import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import FilterListOutlinedIcon from '@mui/icons-material/FilterListOutlined';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import PhotoLibraryOutlinedIcon from '@mui/icons-material/PhotoLibraryOutlined';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import RestartAltOutlinedIcon from '@mui/icons-material/RestartAltOutlined';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import ViewListOutlinedIcon from '@mui/icons-material/ViewListOutlined';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Collapse,
  Divider,
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  MenuItem,
  Select,
  Skeleton,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { Link as RouterLink, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { getReports } from '../../api/reports';
import { AdminReportsMapView } from './AdminReportsMapView';
import {
  DAEJEON_DISTRICTS,
  INVALID_REPORT_STYLE,
  REPORT_STATUSES,
  REPORT_STATUS_STYLE,
  REPORT_TYPES,
  REPORT_TYPE_STYLE,
  extractReportDistrict,
  formatReportDateKst,
  getAdminDemoSession,
  isSuppressAdminReturnPath,
  type Report,
  type ReportDistrict,
  type ReportStatus,
  type ReportType,
} from '../../mock/reports';

function matchesSearchKeyword(report: Report, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  const idLabel = `#${report.id}`;
  return (
    idLabel.includes(normalizedQuery) ||
    String(report.id).includes(normalizedQuery) ||
    report.address.toLowerCase().includes(normalizedQuery) ||
    report.content.toLowerCase().includes(normalizedQuery)
  );
}

type SortMode = 'newest' | 'oldest' | 'pending_first';

const STATUS_SORT_PRIORITY: Record<ReportStatus, number> = {
  접수: 0,
  처리중: 1,
  완료: 2,
};

const SORT_OPTIONS: Array<{ value: SortMode; label: string }> = [
  { value: 'newest', label: '최신순' },
  { value: 'pending_first', label: '미처리 우선' },
  { value: 'oldest', label: '오래된순' },
];

function getTimestamp(iso: string): number {
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

function sortReports(reports: Report[], sortMode: SortMode): Report[] {
  return [...reports].sort((a, b) => {
    if (sortMode === 'oldest') {
      const timeDiff = getTimestamp(a.createdAt) - getTimestamp(b.createdAt);
      return timeDiff !== 0 ? timeDiff : a.id - b.id;
    }

    if (sortMode === 'pending_first') {
      const statusDiff = STATUS_SORT_PRIORITY[a.status] - STATUS_SORT_PRIORITY[b.status];
      if (statusDiff !== 0) return statusDiff;
    }

    const timeDiff = getTimestamp(b.createdAt) - getTimestamp(a.createdAt);
    return timeDiff !== 0 ? timeDiff : b.id - a.id;
  });
}

const VALID_DISTRICTS: readonly ReportDistrict[] = [...DAEJEON_DISTRICTS, '기타'];

function parseStatusParam(raw: string | null): ReportStatus | '' {
  if (!raw) return '';
  return REPORT_STATUSES.find((status) => status === raw) ?? '';
}

function parseTypeParam(raw: string | null): ReportType | '' {
  if (!raw) return '';
  return REPORT_TYPES.find((type) => type === raw) ?? '';
}

function parseDistrictParam(raw: string | null): ReportDistrict | '' {
  if (!raw) return '';
  return VALID_DISTRICTS.find((district) => district === raw) ?? '';
}

function parseSortParam(raw: string | null): SortMode {
  if (raw === 'oldest' || raw === 'pending_first' || raw === 'newest') {
    return raw;
  }
  return 'newest';
}

function formatFetchedTimeKst(date: Date): string {
  const parts = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '00';
  return `${get('hour')}:${get('minute')}:${get('second')}`;
}

export function AdminReportsPage() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [normalReports, setNormalReports] = useState<Report[]>([]);
  const [invalidReports, setInvalidReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [lastFetchedAt, setLastFetchedAt] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const statusFilter = parseStatusParam(searchParams.get('status'));
  const typeFilter = parseTypeParam(searchParams.get('type'));
  const districtFilter = parseDistrictParam(searchParams.get('district'));
  const sortMode = parseSortParam(searchParams.get('sort'));
  const showInvalid = searchParams.get('invalid') === '1'; // '반려 내역' 탭
  const reports = showInvalid ? invalidReports : normalReports;
  const urlQuery = searchParams.get('q') ?? '';
  const [searchQuery, setSearchQuery] = useState(urlQuery);
  const [showDetailFilters, setShowDetailFilters] = useState(false);
  const mountedRef = useRef(true);
  const isLoggedIn = getAdminDemoSession();

  const updateParam = useCallback(
    (key: 'status' | 'type' | 'district' | 'sort' | 'q', value: string) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          const shouldDelete = !value || (key === 'sort' && value === 'newest');
          if (shouldDelete) {
            next.delete(key);
          } else {
            next.set(key, value);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const handleSearchChange = useCallback(
    (nextValue: string) => {
      setSearchQuery(nextValue);
      updateParam('q', nextValue);
    },
    [updateParam],
  );

  const loadReports = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      // 탭에 두 건수를 모두 보여 주므로 함께 불러온다
      const [normal, invalid] = await Promise.all([getReports(), getReports({ invalid: true })]);
      if (!mountedRef.current) return;
      setNormalReports(normal);
      setInvalidReports(invalid);
      setLastFetchedAt(formatFetchedTimeKst(new Date()));
    } catch (error) {
      if (!mountedRef.current) return;
      setErrorMessage(
        error instanceof Error ? error.message : '제보 목록을 불러오는 중 오류가 발생했습니다.',
      );
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!isLoggedIn) return;
    mountedRef.current = true;
    void loadReports();
    return () => {
      mountedRef.current = false;
    };
  }, [isLoggedIn, loadReports]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const overallSummary = useMemo(() => {
    const total = reports.length;
    let pending = 0;
    let inProgress = 0;
    let completed = 0;

    for (const report of reports) {
      if (report.status === '접수') pending += 1;
      else if (report.status === '처리중') inProgress += 1;
      else if (report.status === '완료') completed += 1;
    }

    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    const inProgressRate = total > 0 ? Math.round((inProgress / total) * 100) : 0;
    const pendingRate = total > 0 ? Math.max(0, 100 - completionRate - inProgressRate) : 0;
    return {
      total,
      pending,
      inProgress,
      completed,
      completionRate,
      inProgressRate,
      pendingRate,
    };
  }, [reports]);

  const districtBaseReports = useMemo(
    () =>
      reports.filter((report) => {
        if (statusFilter && report.status !== statusFilter) return false;
        if (typeFilter && report.type !== typeFilter) return false;
        if (!matchesSearchKeyword(report, normalizedQuery)) return false;
        return true;
      }),
    [reports, statusFilter, typeFilter, normalizedQuery],
  );

  const districtCounts = useMemo(() => {
    const counts: Record<ReportDistrict, number> = {
      서구: 0,
      유성구: 0,
      중구: 0,
      대덕구: 0,
      동구: 0,
      기타: 0,
    };
    for (const report of districtBaseReports) {
      counts[extractReportDistrict(report.address)] += 1;
    }
    return counts;
  }, [districtBaseReports]);

  const visibleDistricts = useMemo<ReportDistrict[]>(() => {
    const hasEtc =
      districtFilter === '기타' ||
      reports.some((report) => extractReportDistrict(report.address) === '기타');
    return hasEtc ? [...DAEJEON_DISTRICTS, '기타'] : [...DAEJEON_DISTRICTS];
  }, [reports, districtFilter]);

  const filteredReports = useMemo(() => {
    const matched = reports.filter((report) => {
      if (statusFilter && report.status !== statusFilter) return false;
      if (typeFilter && report.type !== typeFilter) return false;
      if (districtFilter && extractReportDistrict(report.address) !== districtFilter) return false;
      if (!matchesSearchKeyword(report, normalizedQuery)) return false;
      return true;
    });
    return sortReports(matched, sortMode);
  }, [reports, statusFilter, typeFilter, districtFilter, normalizedQuery, sortMode]);

  const orderedIds = useMemo(() => filteredReports.map((report) => report.id), [filteredReports]);
  const mappedFilteredCount = useMemo(
    () =>
      filteredReports.filter(
        (report) =>
          typeof report.lat === 'number' &&
          Number.isFinite(report.lat) &&
          typeof report.lng === 'number' &&
          Number.isFinite(report.lng),
      ).length,
    [filteredReports],
  );
  const activeDetailFilterCount = (typeFilter ? 1 : 0) + (districtFilter ? 1 : 0);
  const hasAnyActiveFilter =
    Boolean(statusFilter) || Boolean(typeFilter) || Boolean(districtFilter) || Boolean(searchQuery);

  const handleToggleStatusCard = (target: ReportStatus | '') => {
    if (target === '') {
      updateParam('status', '');
      return;
    }
    updateParam('status', statusFilter === target ? '' : target);
  };

  const handleTabChange = (invalid: boolean) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('status'); // 반려 내역에는 상태 카드가 없어서, 남겨 두면 풀 방법이 없다
        if (invalid) next.set('invalid', '1');
        else next.delete('invalid');
        return next;
      },
      { replace: true },
    );
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('status');
        next.delete('type');
        next.delete('district');
        next.delete('q');
        return next;
      },
      { replace: true },
    );
  };

  if (!isLoggedIn) {
    const redirectState = isSuppressAdminReturnPath()
      ? undefined
      : { from: `${location.pathname}${location.search}` };
    return <Navigate to="/admin/login" replace state={redirectState} />;
  }

  const showInitialCardSkeleton = loading && reports.length === 0;

  return (
    <Stack spacing={2}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        useFlexGap
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'flex-end' } }}
      >
        <Box>
          <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', mb: 0.5 }}>
            <InboxOutlinedIcon sx={{ color: 'primary.main', fontSize: 26 }} />
            <Typography variant="h1" component="h1">
              제보 처리함
            </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            접수된 제보를 확인하고 처리 상태를 관리합니다.
          </Typography>
        </Box>

        <Stack
          direction="row"
          spacing={1.25}
          useFlexGap
          sx={{ alignItems: 'center', flexShrink: 0, alignSelf: { xs: 'flex-end', sm: 'flex-end' } }}
        >
          {lastFetchedAt && (
            <Typography variant="caption" color="text.secondary" className="tabular-nums">
              마지막 조회 {lastFetchedAt}
            </Typography>
          )}
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            disabled={loading}
            startIcon={<RefreshOutlinedIcon fontSize="small" />}
            onClick={() => void loadReports()}
            sx={{
              color: 'text.primary',
              borderColor: 'divider',
              bgcolor: 'background.paper',
              px: 1.5,
            }}
          >
            {loading ? '불러오는 중...' : '새로고침'}
          </Button>
        </Stack>
      </Stack>

      <ToggleButtonGroup
        size="small"
        exclusive
        value={showInvalid ? 'invalid' : 'normal'}
        onChange={(_e, next) => {
          if (next) handleTabChange(next === 'invalid');
        }}
        aria-label="일반 제보와 반려 내역 전환"
        sx={{
          alignSelf: 'flex-start',
          bgcolor: 'background.paper',
          '& .MuiToggleButton-root': {
            px: 2,
            minHeight: 40,
            fontWeight: 600,
            textTransform: 'none',
            color: 'text.primary',
            border: '1.5px solid #94A3B8',
            '&:hover': {
              bgcolor: '#F1F5F9',
              borderColor: '#64748B',
            },
            '&.Mui-selected': {
              bgcolor: '#ECFDF5',
              color: 'primary.dark',
              borderColor: 'primary.main',
              fontWeight: 700,
              zIndex: 1,
              '&:hover': { bgcolor: '#D1FAE5' },
            },
          },
          '& .MuiToggleButtonGroup-grouped:not(:first-of-type)': {
            ml: '-1.5px',
            borderLeft: '1.5px solid #94A3B8',
            '&.Mui-selected': {
              borderLeftColor: 'primary.main',
            },
          },
          '& .MuiToggleButton-root[value="invalid"].Mui-selected': {
            bgcolor: INVALID_REPORT_STYLE.bg,
            color: INVALID_REPORT_STYLE.color,
            borderColor: INVALID_REPORT_STYLE.border,
            borderLeftColor: INVALID_REPORT_STYLE.border,
            '&:hover': { bgcolor: '#FFEDD5' },
          },
        }}
      >
        <ToggleButton value="normal">일반 제보{lastFetchedAt && ` (${normalReports.length})`}</ToggleButton>
        <ToggleButton value="invalid">반려 내역{lastFetchedAt && ` (${invalidReports.length})`}</ToggleButton>
      </ToggleButtonGroup>

      {showInvalid ? (
        <Alert severity="warning">
          반려한 제보입니다. 일반 제보의 건수와 처리 비중에는 들어가지 않습니다.
        </Alert>
      ) : (
      /* 통합 요약 카드: 위=상태별 건수 탭 / 아래=전체 100% 비율 3색 누적 막대 */
      <Card
        sx={{
          borderWidth: '1.5px',
          borderColor: '#94A3B8',
          bgcolor: '#FFFFFF',
          boxShadow: '0 2px 6px rgba(15, 23, 42, 0.06)',
          overflow: 'hidden',
        }}
      >
        <Box
          sx={{
            p: { xs: 1.25, sm: 1.5 },
            display: 'grid',
            gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))' },
            gap: 1,
          }}
        >
          {[
            {
              key: '' as const,
              label: '전체 제보',
              count: overallSummary.total,
              activeBorder: 'primary.main',
              activeBg: 'primary.light',
              activeLabel: 'primary.dark',
              valueColor: 'text.primary',
            },
            {
              key: '접수' as const,
              label: '미처리(접수)',
              count: overallSummary.pending,
              activeBorder: REPORT_STATUS_STYLE['접수'].color,
              activeBg: REPORT_STATUS_STYLE['접수'].bg,
              activeLabel: REPORT_STATUS_STYLE['접수'].color,
              valueColor: '#B91C1C',
            },
            {
              key: '처리중' as const,
              label: '처리중',
              count: overallSummary.inProgress,
              activeBorder: REPORT_STATUS_STYLE['처리중'].color,
              activeBg: REPORT_STATUS_STYLE['처리중'].bg,
              activeLabel: REPORT_STATUS_STYLE['처리중'].color,
              valueColor: '#1D4ED8',
            },
            {
              key: '완료' as const,
              label: '완료',
              count: overallSummary.completed,
              activeBorder: 'primary.main',
              activeBg: 'primary.light',
              activeLabel: 'primary.dark',
              valueColor: 'primary.dark',
            },
          ].map((item) => {
            const active = statusFilter === item.key;
            return (
              <Box
                key={item.key || 'all'}
                sx={{
                  borderRadius: 2,
                  border: active ? '2px solid' : '1px solid',
                  borderColor: active ? item.activeBorder : '#E2E8F0',
                  bgcolor: active ? item.activeBg : '#F8FAFC',
                  overflow: 'hidden',
                  transition: 'border-color 0.15s ease, background-color 0.15s ease',
                }}
              >
                <CardActionArea
                  aria-pressed={active}
                  onClick={() => handleToggleStatusCard(item.key)}
                  sx={{ px: 1.75, py: 1.25, height: '100%', textAlign: 'left' }}
                >
                  <Typography
                    variant="caption"
                    sx={{
                      display: 'block',
                      fontWeight: 600,
                      color: active ? item.activeLabel : 'text.secondary',
                    }}
                  >
                    {item.label}
                  </Typography>
                  <Typography
                    variant="h2"
                    className="tabular-nums"
                    sx={{ mt: 0.25, fontSize: '1.3rem', color: item.valueColor }}
                  >
                    {showInitialCardSkeleton ? <Skeleton width={44} /> : `${item.count}건`}
                  </Typography>
                </CardActionArea>
              </Box>
            );
          })}
        </Box>

        <Divider />

        <Box sx={{ px: { xs: 1.5, sm: 2 }, py: 1.25, bgcolor: '#F8FAFC' }}>
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              mb: 0.75,
            }}
          >
            <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.primary' }}>
              처리 비중
              <Box
                component="span"
                sx={{
                  ml: 0.5,
                  fontSize: '0.68rem',
                  fontWeight: 500,
                  color: 'text.secondary',
                }}
              >
                (100% 비율)
              </Box>
            </Typography>
            <Stack
              direction="row"
              spacing={1.25}
              useFlexGap
              sx={{ flexWrap: 'wrap', alignItems: 'center' }}
              className="tabular-nums"
            >
              {[
                { key: '완료' as const, label: '완료', rate: overallSummary.completionRate, color: '#059669', text: '#047857' },
                { key: '처리중' as const, label: '처리중', rate: overallSummary.inProgressRate, color: '#2563EB', text: '#1D4ED8' },
                { key: '접수' as const, label: '미처리', rate: overallSummary.pendingRate, color: '#DC2626', text: '#B91C1C' },
              ].map((seg) => (
                <Stack
                  key={seg.key}
                  direction="row"
                  spacing={0.5}
                  sx={{
                    alignItems: 'center',
                    opacity: statusFilter && statusFilter !== seg.key ? 0.45 : 1,
                    transition: 'opacity 0.2s ease',
                  }}
                >
                  <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: seg.color }} />
                  <Typography variant="caption" sx={{ fontWeight: 700, color: seg.text, fontSize: '0.73rem' }}>
                    {seg.label} {seg.rate}%
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </Stack>

          {showInitialCardSkeleton ? (
            <Skeleton variant="rounded" height={10} />
          ) : (
            <Box
              role="group"
              aria-label={`전체 제보 비율: 완료 ${overallSummary.completionRate}%, 처리중 ${overallSummary.inProgressRate}%, 미처리 ${overallSummary.pendingRate}%`}
              sx={{
                display: 'flex',
                width: '100%',
                height: 10,
                borderRadius: 999,
                overflow: 'hidden',
                bgcolor: '#E2E8F0',
              }}
            >
              {overallSummary.completed > 0 && (
                <Box
                  component="button"
                  type="button"
                  title={`완료 ${overallSummary.completionRate}% (${overallSummary.completed}건) — 클릭해 필터`}
                  onClick={() => handleToggleStatusCard('완료')}
                  sx={{
                    width: `${(overallSummary.completed / overallSummary.total) * 100}%`,
                    border: 0,
                    p: 0,
                    cursor: 'pointer',
                    bgcolor: '#059669',
                    opacity: statusFilter && statusFilter !== '완료' ? 0.32 : 1,
                    transition: 'width 0.25s ease, opacity 0.2s ease',
                  }}
                />
              )}
              {overallSummary.inProgress > 0 && (
                <Box
                  component="button"
                  type="button"
                  title={`처리중 ${overallSummary.inProgressRate}% (${overallSummary.inProgress}건) — 클릭해 필터`}
                  onClick={() => handleToggleStatusCard('처리중')}
                  sx={{
                    width: `${(overallSummary.inProgress / overallSummary.total) * 100}%`,
                    border: 0,
                    p: 0,
                    cursor: 'pointer',
                    bgcolor: '#2563EB',
                    opacity: statusFilter && statusFilter !== '처리중' ? 0.32 : 1,
                    transition: 'width 0.25s ease, opacity 0.2s ease',
                  }}
                />
              )}
              {overallSummary.pending > 0 && (
                <Box
                  component="button"
                  type="button"
                  title={`미처리(접수) ${overallSummary.pendingRate}% (${overallSummary.pending}건) — 클릭해 필터`}
                  onClick={() => handleToggleStatusCard('접수')}
                  sx={{
                    width: `${(overallSummary.pending / overallSummary.total) * 100}%`,
                    border: 0,
                    p: 0,
                    cursor: 'pointer',
                    bgcolor: '#DC2626',
                    opacity: statusFilter && statusFilter !== '접수' ? 0.32 : 1,
                    transition: 'width 0.25s ease, opacity 0.2s ease',
                  }}
                />
              )}
            </Box>
          )}
        </Box>
      </Card>
      )}

      <Card
        sx={{
          borderWidth: '1.5px',
          borderColor: showDetailFilters ? 'primary.main' : '#94A3B8',
          bgcolor: '#FFFFFF',
          boxShadow: '0 2px 6px rgba(15, 23, 42, 0.06)',
        }}
      >
        <CardContent sx={{ p: { xs: 1.5, sm: 2 }, '&:last-child': { pb: { xs: 1.5, sm: 2 } } }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.25}
            useFlexGap
            sx={{ alignItems: { xs: 'stretch', sm: 'center' } }}
          >
            <TextField
              size="small"
              fullWidth
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="주소·내용·#번호 검색"
              aria-label="제보 검색"
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchOutlinedIcon sx={{ fontSize: 20, color: 'text.secondary' }} />
                    </InputAdornment>
                  ),
                  endAdornment: searchQuery ? (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        aria-label="검색어 지우기"
                        onClick={() => handleSearchChange('')}
                      >
                        <CloseOutlinedIcon sx={{ fontSize: 18 }} />
                      </IconButton>
                    </InputAdornment>
                  ) : undefined,
                },
              }}
              sx={{
                flex: 1,
                '& .MuiOutlinedInput-root': {
                  bgcolor: '#F8FAFC',
                  borderRadius: 2,
                },
              }}
            />

            <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexShrink: 0, flexWrap: 'wrap' }}>
              {!showInvalid && <ToggleButtonGroup
                size="small"
                exclusive
                value={viewMode}
                onChange={(_e, next) => {
                  if (next) setViewMode(next);
                }}
                aria-label="보기 모드 전환"
                sx={{
                  bgcolor: 'background.paper',
                  '& .MuiToggleButton-root': {
                    px: 1.25,
                    py: 0.75,
                    minHeight: 40,
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    textTransform: 'none',
                    color: 'text.primary',
                    border: '1.5px solid #94A3B8',
                    '&:hover': {
                      bgcolor: '#F1F5F9',
                      borderColor: '#64748B',
                    },
                    '&.Mui-selected': {
                      bgcolor: '#ECFDF5',
                      color: 'primary.dark',
                      borderColor: 'primary.main',
                      fontWeight: 700,
                      zIndex: 1,
                      '&:hover': { bgcolor: '#D1FAE5' },
                    },
                  },
                  '& .MuiToggleButtonGroup-grouped:not(:first-of-type)': {
                    ml: '-1.5px',
                    borderLeft: '1.5px solid #94A3B8',
                    '&.Mui-selected': {
                      borderLeftColor: 'primary.main',
                    },
                  },
                }}
              >
                <ToggleButton value="list">
                  <ViewListOutlinedIcon sx={{ fontSize: 18, mr: 0.5 }} />
                  목록
                </ToggleButton>
                <ToggleButton value="map">
                  <MapOutlinedIcon sx={{ fontSize: 18, mr: 0.5 }} />
                  지도 ({mappedFilteredCount})
                </ToggleButton>
              </ToggleButtonGroup>}

              <Select
                size="small"
                value={sortMode}
                onChange={(e) => updateParam('sort', e.target.value as SortMode)}
                inputProps={{ 'aria-label': '제보 정렬 기준' }}
                sx={{
                  minWidth: 132,
                  flex: { xs: 1, sm: 'initial' },
                  bgcolor: '#F8FAFC',
                  borderRadius: 2,
                  fontSize: '0.875rem',
                  fontWeight: 600,
                }}
              >
                {SORT_OPTIONS.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </Select>

              <Button
                size="small"
                variant={showDetailFilters || activeDetailFilterCount > 0 ? 'contained' : 'outlined'}
                color={showDetailFilters || activeDetailFilterCount > 0 ? 'primary' : 'inherit'}
                startIcon={<FilterListOutlinedIcon />}
                endIcon={showDetailFilters ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                aria-expanded={showDetailFilters}
                onClick={() => setShowDetailFilters((prev) => !prev)}
                sx={{
                  px: 1.5,
                  minHeight: 40,
                  flexShrink: 0,
                  fontWeight: 600,
                  color:
                    showDetailFilters || activeDetailFilterCount > 0
                      ? 'primary.contrastText'
                      : 'text.primary',
                  borderColor:
                    showDetailFilters || activeDetailFilterCount > 0 ? 'primary.main' : 'divider',
                  bgcolor:
                    showDetailFilters || activeDetailFilterCount > 0 ? 'primary.main' : '#F8FAFC',
                  '&:hover': {
                    bgcolor:
                      showDetailFilters || activeDetailFilterCount > 0 ? 'primary.dark' : '#F1F5F9',
                  },
                }}
              >
                상세 필터
                {activeDetailFilterCount > 0 ? (
                  <Box component="span" className="tabular-nums" sx={{ ml: 0.5 }}>
                    ({activeDetailFilterCount})
                  </Box>
                ) : null}
              </Button>
            </Stack>
          </Stack>

          <Collapse in={showDetailFilters}>
            <Divider sx={{ my: 2 }} />
            <Stack spacing={2}>
              <Stack spacing={1}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                  제보 유형 필터
                </Typography>
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  <Chip
                    clickable
                    size="small"
                    label="전체"
                    onClick={() => updateParam('type', '')}
                    sx={{
                      fontWeight: 600,
                      bgcolor: typeFilter === '' ? '#0F172A' : '#F8FAFC',
                      color: typeFilter === '' ? '#FFFFFF' : 'text.secondary',
                      border: '1px solid',
                      borderColor: typeFilter === '' ? '#0F172A' : 'divider',
                      '&:hover': {
                        bgcolor: typeFilter === '' ? '#1E293B' : '#F1F5F9',
                      },
                    }}
                  />
                  {REPORT_TYPES.map((type) => {
                    const selected = typeFilter === type;
                    return (
                      <Chip
                        key={type}
                        clickable
                        size="small"
                        label={type}
                        onClick={() => updateParam('type', selected ? '' : type)}
                        sx={{
                          fontWeight: 600,
                          bgcolor: selected ? 'secondary.main' : '#F8FAFC',
                          color: selected ? '#FFFFFF' : 'text.secondary',
                          border: '1px solid',
                          borderColor: selected ? 'secondary.main' : 'divider',
                          '&:hover': {
                            bgcolor: selected ? 'secondary.dark' : '#F1F5F9',
                          },
                        }}
                      />
                    );
                  })}
                </Stack>
              </Stack>

              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.5}
                useFlexGap
                sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'flex-end' } }}
              >
                <Stack spacing={1} sx={{ flex: 1 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                    자치구 빠른 필터
                  </Typography>
                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    <Chip
                      clickable
                      size="small"
                      label={
                        <Box component="span" className="tabular-nums">
                          전체 {districtBaseReports.length}
                        </Box>
                      }
                      onClick={() => updateParam('district', '')}
                      sx={{
                        fontWeight: 600,
                        bgcolor: districtFilter === '' ? 'primary.main' : '#F8FAFC',
                        color: districtFilter === '' ? 'primary.contrastText' : 'text.secondary',
                        border: '1px solid',
                        borderColor: districtFilter === '' ? 'primary.main' : 'divider',
                        '&:hover': {
                          bgcolor: districtFilter === '' ? 'primary.dark' : '#F1F5F9',
                        },
                      }}
                    />
                    {visibleDistricts.map((district) => {
                      const selected = districtFilter === district;
                      return (
                        <Chip
                          key={district}
                          clickable
                          size="small"
                          label={
                            <Box component="span" className="tabular-nums">
                              {district} {districtCounts[district]}
                            </Box>
                          }
                          onClick={() => updateParam('district', selected ? '' : district)}
                          sx={{
                            fontWeight: 600,
                            bgcolor: selected ? 'primary.light' : '#F8FAFC',
                            color: selected ? 'primary.dark' : 'text.secondary',
                            border: '1px solid',
                            borderColor: selected ? 'primary.main' : 'divider',
                            '&:hover': {
                              bgcolor: selected ? 'primary.light' : '#F1F5F9',
                            },
                          }}
                        />
                      );
                    })}
                  </Stack>
                </Stack>

                <Button
                  size="small"
                  variant="text"
                  color="inherit"
                  disabled={!hasAnyActiveFilter}
                  startIcon={<RestartAltOutlinedIcon />}
                  onClick={handleResetFilters}
                  sx={{ color: 'text.secondary', flexShrink: 0 }}
                >
                  필터 초기화
                </Button>
              </Stack>
            </Stack>
          </Collapse>

          {(statusFilter || typeFilter || districtFilter) && (
            <Stack
              direction="row"
              spacing={0.75}
              useFlexGap
              sx={{
                mt: 1.25,
                pt: 1.25,
                borderTop: '1px dashed',
                borderTopColor: 'divider',
                alignItems: 'center',
                flexWrap: 'wrap',
              }}
            >
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                적용 중인 필터:
              </Typography>
              {statusFilter && (
                <Chip
                  size="small"
                  label={`상태: ${statusFilter}`}
                  onDelete={() => updateParam('status', '')}
                  sx={{
                    height: 24,
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    bgcolor: REPORT_STATUS_STYLE[statusFilter].bg,
                    color: REPORT_STATUS_STYLE[statusFilter].color,
                    border: '1px solid',
                    borderColor: REPORT_STATUS_STYLE[statusFilter].border,
                    '& .MuiChip-deleteIcon': {
                      color: REPORT_STATUS_STYLE[statusFilter].color,
                      fontSize: 15,
                    },
                  }}
                />
              )}
              {typeFilter && (
                <Chip
                  size="small"
                  label={`유형: ${typeFilter}`}
                  onDelete={() => updateParam('type', '')}
                  sx={{
                    height: 24,
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    bgcolor: '#EFF6FF',
                    color: 'secondary.main',
                    border: '1px solid #BFDBFE',
                  }}
                />
              )}
              {districtFilter && (
                <Chip
                  size="small"
                  label={`자치구: ${districtFilter}`}
                  onDelete={() => updateParam('district', '')}
                  sx={{
                    height: 24,
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    bgcolor: 'primary.light',
                    color: 'primary.dark',
                    border: '1px solid',
                    borderColor: 'primary.main',
                  }}
                />
              )}
            </Stack>
          )}
        </CardContent>
      </Card>

      {errorMessage && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void loadReports()}>
              다시 시도
            </Button>
          }
        >
          {errorMessage}
        </Alert>
      )}

      <Card
        sx={{
          borderWidth: '1.5px',
          borderColor: '#94A3B8',
          bgcolor: '#FFFFFF',
          boxShadow: '0 2px 6px rgba(15, 23, 42, 0.06)',
          overflow: 'hidden',
        }}
      >
        {loading ? (
          <List disablePadding aria-label="제보 목록 불러오는 중">
            {[0, 1, 2, 3].map((rowIdx) => (
              <Box key={rowIdx}>
                {rowIdx > 0 && <Divider />}
                <Box
                  sx={{
                    px: { xs: 2, sm: 3 },
                    py: 2,
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    alignItems: { xs: 'stretch', sm: 'center' },
                    justifyContent: 'space-between',
                    gap: 1.5,
                  }}
                >
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', mb: 1 }}>
                      <Skeleton variant="text" width={28} height={20} />
                      <Skeleton variant="rounded" width={54} height={22} />
                      <Skeleton variant="text" width="42%" height={20} />
                    </Stack>
                    <Skeleton variant="text" width="76%" height={20} />
                  </Box>
                  <Stack
                    direction="row"
                    spacing={1.25}
                    useFlexGap
                    sx={{
                      alignItems: 'center',
                      justifyContent: { xs: 'space-between', sm: 'flex-end' },
                      flexShrink: 0,
                    }}
                  >
                    <Skeleton variant="text" width={104} height={18} />
                    <Skeleton variant="rounded" width={48} height={24} />
                  </Stack>
                </Box>
              </Box>
            ))}
          </List>
        ) : errorMessage && reports.length === 0 ? (
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <Stack spacing={2} sx={{ alignItems: 'center' }}>
              <Typography variant="body1" sx={{ fontWeight: 600 }}>
                제보 목록을 불러오지 못했습니다.
              </Typography>
              <Typography variant="body2" color="text.secondary">
                서버 연결 상태를 확인한 뒤 다시 시도해 주세요.
              </Typography>
              <Button variant="outlined" color="primary" onClick={() => void loadReports()}>
                다시 시도
              </Button>
            </Stack>
          </CardContent>
        ) : showInvalid && reports.length === 0 ? (
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <Typography variant="body1" sx={{ fontWeight: 600 }}>
              반려한 제보가 없습니다.
            </Typography>
          </CardContent>
        ) : filteredReports.length === 0 ? (
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <Stack spacing={2} sx={{ alignItems: 'center' }}>
              <Typography variant="body1" sx={{ fontWeight: 600 }}>
                선택한 조건에 해당하는 제보가 없습니다.
              </Typography>
              <Typography variant="body2" color="text.secondary">
                상태·유형·자치구 필터나 검색어를 초기화하면 전체 제보 목록을 확인할 수 있습니다.
              </Typography>
              <Button
                variant="outlined"
                color="primary"
                startIcon={<RestartAltOutlinedIcon />}
                onClick={handleResetFilters}
              >
                필터 초기화
              </Button>
            </Stack>
          </CardContent>
        ) : viewMode === 'map' && !showInvalid ? (
          <AdminReportsMapView
            reports={filteredReports}
            orderedIds={orderedIds}
            listSearch={location.search}
          />
        ) : (
          <List disablePadding>
            {filteredReports.map((report, index) => {
              const statusStyle = report.isInvalid ? INVALID_REPORT_STYLE : REPORT_STATUS_STYLE[report.status];
              const typeStyle = REPORT_TYPE_STYLE[report.type];
              const photoCount = report.photoCount ?? 0;
              const hasCoords =
                typeof report.lat === 'number' &&
                Number.isFinite(report.lat) &&
                typeof report.lng === 'number' &&
                Number.isFinite(report.lng);
              return (
                <Box key={report.id}>
                  {index > 0 && <Divider />}
                  <ListItemButton
                    component={RouterLink}
                    to={`/admin/reports/${report.id}`}
                    state={{ orderedIds, listSearch: location.search }}
                    sx={{
                      px: { xs: 2, sm: 3 },
                      py: 2,
                      display: 'flex',
                      flexDirection: { xs: 'column', sm: 'row' },
                      alignItems: { xs: 'stretch', sm: 'center' },
                      justifyContent: 'space-between',
                      gap: 1.5,
                      '&:hover': { bgcolor: '#F8FAFC' },
                    }}
                  >
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Stack
                        direction="row"
                        spacing={1}
                        useFlexGap
                        sx={{ alignItems: 'center', flexWrap: 'wrap', mb: 0.75 }}
                      >
                        <Typography
                          variant="body2"
                          className="tabular-nums"
                          sx={{ fontWeight: 700, color: 'text.secondary' }}
                        >
                          #{report.id}
                        </Typography>
                        <Chip
                          label={report.type}
                          size="small"
                          sx={{
                            height: 22,
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            bgcolor: typeStyle.bg,
                            color: typeStyle.color,
                          }}
                        />
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: 600,
                            color: 'text.primary',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {report.address}
                        </Typography>
                        {photoCount > 0 && (
                          <Chip
                            icon={<PhotoLibraryOutlinedIcon sx={{ fontSize: 13 }} />}
                            label={`사진 ${photoCount}장`}
                            size="small"
                            className="tabular-nums"
                            sx={{
                              height: 22,
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              bgcolor: '#F8FAFC',
                              color: '#334155',
                              border: '1px solid #CBD5E1',
                              '& .MuiChip-icon': { color: '#475569', ml: 0.6 },
                            }}
                          />
                        )}
                        {hasCoords && (
                          <Chip
                            icon={<PlaceOutlinedIcon sx={{ fontSize: 13 }} />}
                            label="위치 핀"
                            size="small"
                            sx={{
                              height: 22,
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              bgcolor: '#ECFDF5',
                              color: '#047857',
                              border: '1px solid #A7F3D0',
                              '& .MuiChip-icon': { color: '#059669', ml: 0.6 },
                            }}
                          />
                        )}
                      </Stack>

                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {report.content}
                      </Typography>
                    </Box>

                    <Stack
                      direction="row"
                      spacing={1.25}
                      useFlexGap
                      sx={{
                        alignItems: 'center',
                        justifyContent: { xs: 'space-between', sm: 'flex-end' },
                        flexShrink: 0,
                      }}
                    >
                      <Typography variant="caption" color="text.secondary" className="tabular-nums">
                        {formatReportDateKst(report.createdAt)}
                      </Typography>
                      <Chip
                        label={report.isInvalid ? '반려됨' : report.status}
                        size="small"
                        sx={{
                          height: 24,
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          bgcolor: statusStyle.bg,
                          color: statusStyle.color,
                          border: '1px solid',
                          borderColor: statusStyle.border,
                        }}
                      />
                      <ChevronRightIcon
                        sx={{ color: 'text.secondary', fontSize: 20, display: { xs: 'none', sm: 'block' } }}
                      />
                    </Stack>
                  </ListItemButton>
                </Box>
              );
            })}
          </List>
        )}
      </Card>
    </Stack>
  );
}
