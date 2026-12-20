import { useEffect, useState } from 'react';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlineOutlined';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Snackbar,
  Stack,
  Typography,
} from '@mui/material';
import { Link as RouterLink, useParams } from 'react-router-dom';
import {
  REPORT_STATUSES,
  REPORT_STATUS_STYLE,
  REPORT_TYPE_STYLE,
  fetchAdminReportById,
  formatReportDateKst,
  patchAdminReportStatus,
  type Report,
  type ReportStatus,
} from '../../mock/reports';

const URGENCY_LABELS: Record<1 | 2 | 3, { label: string; bg: string; color: string }> = {
  1: { label: '긴급도 1 · 낮음', bg: '#F1F5F9', color: '#475569' },
  2: { label: '긴급도 2 · 보통', bg: '#FEFCE8', color: '#A16207' },
  3: { label: '긴급도 3 · 높음', bg: '#FEF2F2', color: '#B91C1C' },
};

export function AdminReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const parsedId = id && /^\d+$/.test(id) ? Number(id) : NaN;

  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [snackbarOpen, setSnackbarOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFeedbackMessage('');

    fetchAdminReportById(parsedId).then((data) => {
      if (!active) return;
      setReport(data);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [parsedId]);

  const handleStatusChange = async (nextStatus: ReportStatus) => {
    if (!report || updating) return;
    setUpdating(true);
    const updated = await patchAdminReportStatus(report.id, { status: nextStatus });
    setUpdating(false);

    if (updated) {
      setReport(updated);
      setFeedbackMessage(`신고 #${updated.id}의 처리 상태를 '${updated.status}'(으)로 반영했습니다.`);
      setSnackbarOpen(true);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent sx={{ py: 6, textAlign: 'center' }}>
          <Typography variant="body2" color="text.secondary">
            제보 상세 정보를 불러오는 중입니다...
          </Typography>
        </CardContent>
      </Card>
    );
  }

  if (!report) {
    return (
      <Card>
        <CardContent sx={{ p: { xs: 3, sm: 4 }, textAlign: 'center' }}>
          <Stack spacing={2} sx={{ alignItems: 'center', py: 2 }}>
            <Chip
              label="404 NOT FOUND"
              size="small"
              className="tabular-nums"
              sx={{ bgcolor: '#FEF2F2', color: '#B91C1C', fontWeight: 700 }}
            />
            <Typography variant="h2" component="h1">
              요청하신 제보를 찾을 수 없습니다
            </Typography>
            <Typography variant="body2" color="text.secondary">
              잘못된 신고 번호({id ?? '-'})이거나 삭제된 제보입니다. 제보 처리함으로 돌아가 다시 확인해 주세요.
            </Typography>
            <Button
              component={RouterLink}
              to="/admin/reports"
              variant="contained"
              color="primary"
              startIcon={<ArrowBackIcon />}
            >
              제보 목록으로 돌아가기
            </Button>
          </Stack>
        </CardContent>
      </Card>
    );
  }

  const statusStyle = REPORT_STATUS_STYLE[report.status];
  const typeStyle = REPORT_TYPE_STYLE[report.type];

  return (
    <Stack spacing={2.5}>
      <Stack
        direction="row"
        spacing={2}
        useFlexGap
        sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}
      >
        <Button
          component={RouterLink}
          to="/admin/reports"
          variant="text"
          color="inherit"
          sx={{ color: 'text.secondary', px: 1 }}
        >
          ← 목록으로 돌아가기
        </Button>

        <Typography
          variant="body1"
          className="tabular-nums"
          sx={{ fontWeight: 700, color: 'text.primary' }}
        >
          신고 번호 #{report.id}
        </Typography>
      </Stack>

      {feedbackMessage && (
        <Alert severity="success" onClose={() => setFeedbackMessage('')}>
          {feedbackMessage}
        </Alert>
      )}

      <Card>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Stack spacing={3}>
            <Stack
              direction="row"
              spacing={1.25}
              useFlexGap
              sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
            >
              <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <Chip
                  label={report.type}
                  size="small"
                  sx={{ fontWeight: 700, bgcolor: typeStyle.bg, color: typeStyle.color }}
                />
                <Chip
                  label={`현재 상태: ${report.status}`}
                  size="small"
                  sx={{
                    fontWeight: 700,
                    bgcolor: statusStyle.bg,
                    color: statusStyle.color,
                    border: '1px solid',
                    borderColor: statusStyle.border,
                  }}
                />
              </Stack>

              <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center' }}>
                <ScheduleOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
                <Typography variant="body2" color="text.secondary" className="tabular-nums">
                  {formatReportDateKst(report.createdAt)}
                </Typography>
              </Stack>
            </Stack>

            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 1 }}>
                처리 상태 변경 (클릭 1회로 즉시 반영 · 역방향 전환 가능)
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} useFlexGap>
                {REPORT_STATUSES.map((status, idx) => {
                  const isCurrent = report.status === status;
                  const stepStyle = REPORT_STATUS_STYLE[status];
                  return (
                    <Button
                      key={status}
                      variant={isCurrent ? 'contained' : 'outlined'}
                      disabled={updating}
                      onClick={() => handleStatusChange(status)}
                      startIcon={isCurrent ? <CheckCircleOutlineIcon /> : undefined}
                      sx={{
                        flex: 1,
                        py: 1.25,
                        fontWeight: 700,
                        bgcolor: isCurrent ? stepStyle.color : '#FFFFFF',
                        color: isCurrent ? '#FFFFFF' : 'text.primary',
                        borderColor: isCurrent ? stepStyle.color : 'divider',
                        '&:hover': {
                          bgcolor: isCurrent ? stepStyle.color : stepStyle.bg,
                          borderColor: stepStyle.color,
                        },
                      }}
                    >
                      {idx + 1}. {status}
                    </Button>
                  );
                })}
              </Stack>
            </Box>

            <Divider />

            <Stack spacing={2}>
              <Box>
                <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center', mb: 0.75 }}>
                  <PlaceOutlinedIcon sx={{ fontSize: 18, color: 'primary.main' }} />
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                    위치 주소
                  </Typography>
                </Stack>
                <Typography variant="body1" sx={{ fontWeight: 600 }}>
                  {report.address}
                </Typography>
              </Box>

              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.75 }}>
                  신고 내용
                </Typography>
                <Box
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    bgcolor: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                  }}
                >
                  <Typography variant="body1">{report.content}</Typography>
                </Box>
              </Box>

              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.75 }}>
                  긴급도 분류
                </Typography>
                {report.urgency ? (
                  <Chip
                    label={URGENCY_LABELS[report.urgency].label}
                    size="small"
                    sx={{
                      fontWeight: 700,
                      bgcolor: URGENCY_LABELS[report.urgency].bg,
                      color: URGENCY_LABELS[report.urgency].color,
                    }}
                  />
                ) : (
                  <Box
                    sx={{
                      px: 2,
                      py: 1.5,
                      borderRadius: 2,
                      border: '1px dashed #CBD5E1',
                      bgcolor: '#F8FAFC',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                    }}
                  >
                    <AutoAwesomeOutlinedIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                    <Typography variant="body2" color="text.secondary">
                      긴급도(urgency) · 추후 Azure AI 자동 분류 연동 예정
                    </Typography>
                  </Box>
                )}
              </Box>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      <Snackbar
        open={snackbarOpen}
        autoHideDuration={3000}
        onClose={() => setSnackbarOpen(false)}
        message={feedbackMessage}
      />
    </Stack>
  );
}
