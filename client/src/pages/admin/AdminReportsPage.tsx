import { useEffect, useMemo, useState } from 'react';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import RestartAltOutlinedIcon from '@mui/icons-material/RestartAltOutlined';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  IconButton,
  InputAdornment,
  LinearProgress,
  List,
  ListItemButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  DAEJEON_DISTRICTS,
  REPORT_STATUSES,
  REPORT_STATUS_STYLE,
  REPORT_TYPES,
  REPORT_TYPE_STYLE,
  extractReportDistrict,
  fetchAdminReports,
  formatReportDateKst,
  getAdminDemoSession,
  setAdminDemoSession,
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

export function AdminReportsPage() {
  const navigate = useNavigate();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<ReportStatus | ''>('');
  const [typeFilter, setTypeFilter] = useState<ReportType | ''>('');
  const [districtFilter, setDistrictFilter] = useState<ReportDistrict | ''>('');
  const [searchQuery, setSearchQuery] = useState('');
  const isLoggedIn = getAdminDemoSession();

  useEffect(() => {
    let active = true;
    fetchAdminReports().then((data) => {
      if (!active) return;
      setReports(data);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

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
    return { total, pending, inProgress, completionRate };
  }, [reports]);

  const statusBaseReports = useMemo(
    () =>
      reports.filter((report) => {
        if (typeFilter && report.type !== typeFilter) return false;
        if (districtFilter && extractReportDistrict(report.address) !== districtFilter) return false;
        if (!matchesSearchKeyword(report, normalizedQuery)) return false;
        return true;
      }),
    [reports, typeFilter, districtFilter, normalizedQuery],
  );

  const statusCounts = useMemo(() => {
    const counts: Record<'all' | ReportStatus, number> = {
      all: statusBaseReports.length,
      접수: 0,
      처리중: 0,
      완료: 0,
    };
    for (const report of statusBaseReports) {
      counts[report.status] += 1;
    }
    return counts;
  }, [statusBaseReports]);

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

  const filteredReports = useMemo(
    () =>
      statusBaseReports.filter((report) => {
        if (statusFilter && report.status !== statusFilter) return false;
        return true;
      }),
    [statusBaseReports, statusFilter],
  );

  const handleResetFilters = () => {
    setStatusFilter('');
    setTypeFilter('');
    setDistrictFilter('');
    setSearchQuery('');
  };

  const handleLogout = () => {
    setAdminDemoSession(false);
    navigate('/admin/login');
  };

  return (
    <Stack spacing={2.5}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        useFlexGap
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
      >
        <Box>
          <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', mb: 0.5 }}>
            <InboxOutlinedIcon sx={{ color: 'primary.main', fontSize: 26 }} />
            <Typography variant="h1" component="h1">
              제보 처리함
            </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            최신 접수순으로 정렬된 대전 지역 제보 목록입니다. 행을 클릭해 처리 상태를 변경하세요.
          </Typography>
        </Box>

        <Button
          variant="outlined"
          color="inherit"
          size="small"
          startIcon={<LogoutOutlinedIcon />}
          onClick={handleLogout}
          sx={{ color: 'text.secondary', borderColor: 'divider', bgcolor: 'background.paper' }}
        >
          {isLoggedIn ? '로그아웃' : '로그인 화면'}
        </Button>
      </Stack>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))' },
          gap: 1.5,
        }}
      >
        <Card>
          <CardContent sx={{ px: 2, py: 1.75, '&:last-child': { pb: 1.75 } }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
              전체 제보
            </Typography>
            <Typography variant="h2" className="tabular-nums" sx={{ mt: 0.5, fontSize: '1.35rem' }}>
              {overallSummary.total}건
            </Typography>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ px: 2, py: 1.75, '&:last-child': { pb: 1.75 } }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
              미처리(접수)
            </Typography>
            <Typography
              variant="h2"
              className="tabular-nums"
              sx={{ mt: 0.5, fontSize: '1.35rem', color: '#B91C1C' }}
            >
              {overallSummary.pending}건
            </Typography>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ px: 2, py: 1.75, '&:last-child': { pb: 1.75 } }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
              처리중
            </Typography>
            <Typography
              variant="h2"
              className="tabular-nums"
              sx={{ mt: 0.5, fontSize: '1.35rem', color: '#1D4ED8' }}
            >
              {overallSummary.inProgress}건
            </Typography>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ px: 2, py: 1.75, '&:last-child': { pb: 1.75 } }}>
            <Stack
              direction="row"
              useFlexGap
              sx={{ justifyContent: 'space-between', alignItems: 'baseline' }}
            >
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                처리 완료율
              </Typography>
              <Typography
                variant="body1"
                className="tabular-nums"
                sx={{ fontWeight: 700, color: 'primary.dark' }}
              >
                {overallSummary.completionRate}%
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={overallSummary.completionRate}
              aria-label="전체 제보 처리 완료율"
              sx={{
                mt: 1.25,
                height: 6,
                borderRadius: 999,
                bgcolor: '#E2E8F0',
                '& .MuiLinearProgress-bar': {
                  borderRadius: 999,
                  bgcolor: 'primary.main',
                },
              }}
            />
          </CardContent>
        </Card>
      </Box>

      <Card>
        <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
          <Stack spacing={2}>
            <TextField
              size="small"
              fullWidth
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="주소, 신고 내용 또는 번호(#id)로 검색하세요"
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
                        onClick={() => setSearchQuery('')}
                      >
                        <CloseOutlinedIcon sx={{ fontSize: 18 }} />
                      </IconButton>
                    </InputAdornment>
                  ) : undefined,
                },
              }}
              sx={{
                '& .MuiOutlinedInput-root': {
                  bgcolor: '#F8FAFC',
                  borderRadius: 2,
                },
              }}
            />

            <Stack spacing={1}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                처리 상태 요약
              </Typography>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                <Chip
                  clickable
                  label={
                    <Box component="span" className="tabular-nums">
                      전체 {statusCounts.all}
                    </Box>
                  }
                  onClick={() => setStatusFilter('')}
                  sx={{
                    fontWeight: 600,
                    bgcolor: statusFilter === '' ? 'primary.main' : '#F8FAFC',
                    color: statusFilter === '' ? 'primary.contrastText' : 'text.primary',
                    border: '1px solid',
                    borderColor: statusFilter === '' ? 'primary.main' : 'divider',
                    '&:hover': {
                      bgcolor: statusFilter === '' ? 'primary.dark' : '#F1F5F9',
                    },
                  }}
                />
                {REPORT_STATUSES.map((status) => {
                  const selected = statusFilter === status;
                  const style = REPORT_STATUS_STYLE[status];
                  return (
                    <Chip
                      key={status}
                      clickable
                      label={
                        <Box component="span" className="tabular-nums">
                          {status} {statusCounts[status]}
                        </Box>
                      }
                      onClick={() => setStatusFilter(selected ? '' : status)}
                      sx={{
                        fontWeight: 600,
                        bgcolor: selected ? style.color : style.bg,
                        color: selected ? '#FFFFFF' : style.color,
                        border: '1px solid',
                        borderColor: selected ? style.color : style.border,
                        '&:hover': {
                          bgcolor: selected ? style.color : style.bg,
                          opacity: 0.92,
                        },
                      }}
                    />
                  );
                })}
              </Stack>
            </Stack>

            <Divider />

            <Stack spacing={1}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                제보 유형 필터
              </Typography>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                <Chip
                  clickable
                  size="small"
                  label="전체"
                  onClick={() => setTypeFilter('')}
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
                      onClick={() => setTypeFilter(selected ? '' : type)}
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

            <Divider />

            <Stack spacing={1}>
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
                  onClick={() => setDistrictFilter('')}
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
                      onClick={() => setDistrictFilter(selected ? '' : district)}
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
          </Stack>
        </CardContent>
      </Card>

      <Card>
        {loading ? (
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              제보 목록을 불러오는 중입니다...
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
        ) : (
          <List disablePadding>
            {filteredReports.map((report, index) => {
              const statusStyle = REPORT_STATUS_STYLE[report.status];
              const typeStyle = REPORT_TYPE_STYLE[report.type];
              return (
                <Box key={report.id}>
                  {index > 0 && <Divider />}
                  <ListItemButton
                    component={RouterLink}
                    to={`/admin/reports/${report.id}`}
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
                        label={report.status}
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
