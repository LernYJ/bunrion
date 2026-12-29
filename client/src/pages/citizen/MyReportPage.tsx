// 화면 4 · 내 제보 (/my-report)
// 배치: 내가 제보한 목록 → 제보 번호 입력 + 조회 → 결과 카드(종류, 내용, 주소, 상태 칩, 등록 시각, 위치 지도) (docs/design-guide.md 5장)

import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  Stack,
  Step,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from '@mui/material';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { REPORT_STATUSES, type Report } from '../../../../shared/types';
import { cancelReport, getReport } from '../../api/reports';
import { errorMessage, parseId } from './apiHelpers';
import { ReportChip } from './citizenUi';
import { MyReportList } from './MyReportList';
import { readSavedReports } from './reportArchive';
import { ReportLocationMap } from './ReportLocationMap';

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' });
}

export function MyReportPage() {
  // 제보하기 화면에서 넘어오면 /my-report?id=7 처럼 번호가 붙어 있다.
  const [searchParams, setSearchParams] = useSearchParams();
  const idFromUrl = searchParams.get('id') ?? '';

  const [input, setInput] = useState(idFromUrl);
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 마지막으로 시작한 조회의 번호. 늦게 도착한 이전 조회의 결과는 버린다.
  const latestLookup = useRef(0);
  // 목록에서 눌러 연 제보의 번호. 불러오기가 끝나면 그 내용으로 스크롤한다.
  const scrollToId = useRef<number | null>(null);
  const [scrollCount, setScrollCount] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);

  const lookup = useCallback((id: string) => {
    const current = ++latestLookup.current;
    const isLatest = () => current === latestLookup.current;
    setError(null);
    setReport(null);
    const reportId = parseId(id);
    if (reportId === null) {
      setLoading(false);
      setError('유효하지 않은 신고 ID입니다.');
      return;
    }
    setLoading(true);
    // 이 브라우저에서 한 제보면 저장해 둔 viewToken을 함께 보낸다
    const viewToken = readSavedReports().find((saved) => saved.id === reportId)?.viewToken;
    getReport(reportId, viewToken)
      .then((result) => {
        if (!isLatest()) return;
        // 없는 번호면 에러가 아니라 null이 온다
        if (result === null) setError('신고를 찾을 수 없습니다.');
        else setReport(result);
      })
      .catch((err: unknown) => {
        if (isLatest()) setError(errorMessage(err));
      })
      .finally(() => {
        if (!isLatest()) return;
        setLoading(false);
        if (scrollToId.current === reportId) setScrollCount((count) => count + 1);
        scrollToId.current = null;
      });
  }, []);

  // URL의 번호가 바뀔 때마다 조회 (폼 제출과 목록 선택도 URL을 바꾸는 방식으로 통일)
  useEffect(() => {
    setInput(idFromUrl);
    if (idFromUrl) {
      lookup(idFromUrl);
    } else {
      setReport(null);
      setError(null);
      setLoading(false);
    }
    return () => {
      latestLookup.current++; // 번호가 바뀌거나 화면을 떠나면 진행 중이던 조회를 버린다
    };
  }, [idFromUrl, lookup]);

  const selectedId = parseId(idFromUrl);

  // 목록에서 누른 제보를 다 불러와 화면에 그린 뒤 그 위치로 이동한다
  useEffect(() => {
    if (scrollCount === 0) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    resultRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }, [scrollCount]);

  const handleSelect = (id: number) => {
    scrollToId.current = id;
    if (id === selectedId) lookup(String(id));
    else setSearchParams({ id: String(id) });
  };

  const trimmed = input.trim();
  const isValidInput = /^\d+$/.test(trimmed) && Number(trimmed) > 0;

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isValidInput) return;
    scrollToId.current = null;
    if (trimmed === idFromUrl) {
      lookup(trimmed); // 같은 번호를 다시 조회하면 최신 상태로 새로고침
    } else {
      setSearchParams({ id: trimmed });
    }
  };

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h1" gutterBottom>
          내 제보 현황
        </Typography>
        <Typography color="text.secondary">
          목록에서 제보를 누르거나 제보할 때 받은 번호를 입력하면, 지금 어디까지 처리됐는지 알려 드려요.
        </Typography>
      </Box>

      <MyReportList selectedId={selectedId} openReport={report} onSelect={handleSelect} />

      <Card>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Stack
            component="form"
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            onSubmit={handleSubmit}
            noValidate
          >
            <TextField
              label="제보 번호"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="예: 1"
              error={trimmed !== '' && !isValidInput}
              helperText={trimmed !== '' && !isValidInput ? '숫자만 입력해 주세요.' : ' '}
              slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              sx={{ flex: 1 }}
            />
            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={!isValidInput || loading}
              sx={{ alignSelf: { sm: 'flex-start' }, height: 56, px: 4 }}
            >
              {loading ? '조회 중…' : '조회'}
            </Button>
          </Stack>
        </CardContent>
      </Card>

      {(error || report) && (
        // 위에 고정된 메뉴(높이 64px)에 제목이 가려지지 않게 여백을 둔다
        <Box ref={resultRef} sx={{ scrollMarginTop: '88px' }}>
          {error && (
            <Alert
              severity="error"
              action={
                <Button component={RouterLink} to="/report" color="inherit" size="small">
                  제보하기
                </Button>
              }
            >
              {error}
            </Alert>
          )}
          {report && <ReportStatusCard key={report.id} report={report} onUpdated={setReport} />}
        </Box>
      )}
    </Stack>
  );
}

type ReportStatusCardProps = {
  report: Report;
  onUpdated: (report: Report) => void;
};

function ReportStatusCard({ report, onUpdated }: ReportStatusCardProps) {
  const activeStep = REPORT_STATUSES.indexOf(report.status);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);

  // 이 브라우저에서 한 제보(열쇠가 있음)이고, 담당자가 처리를 시작하기 전일 때만 취소할 수 있다
  const viewToken = readSavedReports().find((saved) => saved.id === report.id)?.viewToken;
  const canCancel = Boolean(viewToken) && report.status === '접수' && !report.isInvalid && !report.isCanceled;
  const photoUrls = report.photoUrls ?? [];

  const handleCancel = async () => {
    if (!viewToken || canceling) return;
    setCanceling(true);
    setCancelError(null);
    try {
      const canceled = await cancelReport(report.id, viewToken);
      onUpdated({ ...canceled, photoUrls: canceled.photoUrls ?? report.photoUrls });
    } catch (err) {
      setCancelError(errorMessage(err));
      // 그 사이 담당자가 처리를 시작했을 수 있다 → 최신 상태로 다시 보여 준다
      const latest = await getReport(report.id, viewToken).catch(() => null);
      if (latest) onUpdated(latest);
    } finally {
      setCanceling(false);
      setConfirmOpen(false);
    }
  };

  return (
    <Card component="section">
      <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
        <Stack spacing={3}>
          <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="h2" component="h2">
              제보 {report.id}번
            </Typography>
            <ReportChip report={report} size="medium" />
          </Stack>

          {report.isCanceled ? (
            <Alert severity="info">접수를 취소한 제보예요. 문제가 남아 있다면 다시 제보해 주세요.</Alert>
          ) : report.isInvalid ? (
            <Alert severity="warning">
              위치나 내용을 확인하기 어려워 반려됐어요. 실제 문제가 있다면 조금 더 자세히 적어 다시 제보해 주세요.
            </Alert>
          ) : (
            <Stepper
              activeStep={report.status === '완료' ? REPORT_STATUSES.length : activeStep}
              alternativeLabel
            >
              {REPORT_STATUSES.map((step) => (
                <Step key={step}>
                  <StepLabel>{step}</StepLabel>
                </Step>
              ))}
            </Stepper>
          )}

          <Divider />

          <Stack component="dl" spacing={1.5} sx={{ m: 0 }}>
            <InfoRow label="종류" value={report.type} />
            <InfoRow label="내용" value={report.content} />
            <InfoRow label="주소" value={report.address} />
            <InfoRow label="등록 시각" value={formatDate(report.createdAt)} />
            {photoUrls.length > 0 ? (
              <Stack direction="row" spacing={2} sx={{ alignItems: 'flex-start' }}>
                <Typography component="dt" variant="body2" color="text.secondary" sx={{ width: 72, flexShrink: 0, pt: 0.5 }}>
                  첨부 사진
                </Typography>
                <Box component="dd" sx={{ m: 0 }}>
                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {photoUrls.map((url, index) => (
                      <Box
                        key={`${url}-${index}`}
                        component="button"
                        type="button"
                        aria-label={`첨부 사진 ${index + 1}번 크게 보기`}
                        onClick={() => setPreviewPhotoUrl(url)}
                        sx={{
                          p: 0,
                          border: '1px solid',
                          borderColor: 'divider',
                          borderRadius: 1.5,
                          overflow: 'hidden',
                          width: 84,
                          height: 84,
                          cursor: 'pointer',
                          bgcolor: '#F8FAFC',
                          display: 'block',
                          '&:hover': { borderColor: 'primary.main' },
                          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
                        }}
                      >
                        <Box
                          component="img"
                          src={url}
                          alt={`제보 ${report.id}번 첨부 사진 ${index + 1}`}
                          sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />
                      </Box>
                    ))}
                  </Stack>
                </Box>
              </Stack>
            ) : report.photoCount ? (
              <InfoRow label="첨부 사진" value={`${report.photoCount}장 (제보한 브라우저에서만 볼 수 있어요)`} />
            ) : null}
          </Stack>

          <ReportLocationMap report={report} isMine={Boolean(viewToken)} />

          {cancelError && <Alert severity="error">{cancelError}</Alert>}

          {canCancel && (
            <Box>
              <Button variant="outlined" color="error" onClick={() => setConfirmOpen(true)}>
                접수 취소
              </Button>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                담당자가 처리를 시작하기 전까지만 취소할 수 있어요.
              </Typography>
            </Box>
          )}
        </Stack>
      </CardContent>

      <Dialog
        open={Boolean(previewPhotoUrl)}
        onClose={() => setPreviewPhotoUrl(null)}
        maxWidth="sm"
        fullWidth
        aria-label="첨부 사진 크게 보기"
      >
        <DialogContent sx={{ p: 1.5, textAlign: 'center', bgcolor: '#0F172A' }}>
          {previewPhotoUrl && (
            <Box
              component="img"
              src={previewPhotoUrl}
              alt={`제보 ${report.id}번 첨부 사진 확대`}
              sx={{ maxWidth: '100%', maxHeight: '75vh', objectFit: 'contain', display: 'block', mx: 'auto' }}
            />
          )}
        </DialogContent>
        <DialogActions sx={{ px: 2, py: 1.5 }}>
          <Button onClick={() => setPreviewPhotoUrl(null)}>닫기</Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={confirmOpen}
        onClose={() => {
          if (!canceling) setConfirmOpen(false);
        }}
        aria-labelledby="cancel-dialog-title"
        aria-describedby="cancel-dialog-description"
      >
        <DialogTitle id="cancel-dialog-title" sx={{ fontWeight: 700 }}>
          제보 {report.id}번의 접수를 취소할까요?
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="cancel-dialog-description">
            담당자 목록에서 사라지고, 되돌릴 수 없어요. 필요하면 다시 제보해 주세요.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button color="inherit" disabled={canceling} onClick={() => setConfirmOpen(false)}>
            그대로 두기
          </Button>
          <Button variant="contained" color="error" disabled={canceling} onClick={() => void handleCancel()}>
            {canceling ? '취소하는 중…' : '접수 취소'}
          </Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <Stack direction="row" spacing={2}>
      <Typography component="dt" variant="body2" color="text.secondary" sx={{ width: 72, flexShrink: 0 }}>
        {label}
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
        {value}
      </Typography>
    </Stack>
  );
}
