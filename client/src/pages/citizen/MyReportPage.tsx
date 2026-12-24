// 화면 4 · 내 제보 (/my-report)
// 배치: 자동 보관함(localStorage) + 제보 번호 직접 조회 → 결과 카드(종류, 내용, 주소/핀, 첨부 사진, 등록·반영 시각)

import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  IconButton,
  Stack,
  Step,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from '@mui/material';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { REPORT_STATUSES, type Report } from '../../../../shared/types';
import { getReport } from '../../api/reports';
import { buildKakaoMapUrl } from '../../utils/locationPlatform';
import { errorMessage, parseId } from './apiHelpers';
import { StatusChip } from './citizenUi';
import { readMyReportIds, removeMyReportId, removeMyReportIds } from './myReportStorage';
import { PHOTO_SOURCE_BADGE_STYLE, formatCoords, formatPhotoDateKst, hasValidCoords } from './photoMeta';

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

  const [savedReports, setSavedReports] = useState<Report[]>([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const loadSavedReports = useCallback(async () => {
    const ids = readMyReportIds();
    if (ids.length === 0) {
      setSavedReports([]);
      setSavedNotice(null);
      return;
    }

    setSavedLoading(true);
    setSavedNotice(null);
    const results = await Promise.allSettled(ids.map((id) => getReportOptional(id)));

    const found: Report[] = [];
    const missingIds: number[] = [];
    let failedCount = 0;

    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        if (result.value) {
          found.push(result.value);
        } else {
          missingIds.push(ids[index]);
        }
      } else {
        failedCount++;
      }
    });

    if (missingIds.length > 0) {
      removeMyReportIds(missingIds);
    }

    setSavedReports(found);
    if (failedCount > 0) {
      setSavedNotice('일부 제보 상태를 불러오지 못했어요. 잠시 후 다시 새로고침해 주세요.');
    }
    setSavedLoading(false);
  }, []);

  useEffect(() => {
    void loadSavedReports();
  }, [loadSavedReports]);

  const lookup = useCallback((id: string) => {
    let ignore = false;
    setError(null);
    setReport(null);
    const reportId = parseId(id);
    if (reportId === null) {
      setLoading(false);
      setError('유효하지 않은 신고 ID입니다.');
      return;
    }
    setLoading(true);
    getReport(reportId)
      .then((result) => {
        if (ignore) return;
        // 없는 번호면 에러가 아니라 null이 온다
        if (result === null) setError('신고를 찾을 수 없습니다.');
        else setReport(result);
      })
      .catch((err: unknown) => {
        if (!ignore) setError(errorMessage(err));
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, []);

  // URL의 번호가 바뀔 때마다 조회 (폼 제출도 URL을 바꾸는 방식으로 통일)
  useEffect(() => {
    setInput(idFromUrl);
    if (!idFromUrl) {
      setReport(null);
      setError(null);
      return;
    }
    return lookup(idFromUrl);
  }, [idFromUrl, lookup]);

  const handleRefreshAll = () => {
    void loadSavedReports();
    if (idFromUrl && /^\d+$/.test(idFromUrl) && Number(idFromUrl) > 0) {
      lookup(idFromUrl);
    }
  };

  const handleRemoveSaved = (id: number) => {
    removeMyReportId(id);
    setSavedReports((prev) => prev.filter((item) => item.id !== id));
  };

  const trimmed = input.trim();
  const isValidInput = /^\d+$/.test(trimmed) && Number(trimmed) > 0;

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isValidInput) return;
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
          이 브라우저에서 접수한 제보는 자동으로 모여 보여지며, 번호를 직접 입력해 조회할 수도 있어요.
        </Typography>
      </Box>

      {/* 이 브라우저에서 접수한 내 제보 자동 보관함 */}
      <Card component="section">
        <CardContent sx={{ p: { xs: 2.5, sm: 3.5 } }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 2 }}
          >
            <Box>
              <Typography variant="h2" component="h2" sx={{ fontSize: '1.125rem' }}>
                이 브라우저에서 접수한 내 제보
              </Typography>
              <Typography variant="caption" color="text.secondary">
                최근 10건까지 자동 저장되며, 삭제된 번호는 자동으로 정리돼요.
              </Typography>
            </Box>
            <Button
              type="button"
              variant="outlined"
              size="small"
              startIcon={savedLoading ? <CircularProgress size={14} /> : <RefreshRoundedIcon />}
              onClick={handleRefreshAll}
              disabled={savedLoading}
              sx={{ alignSelf: { xs: 'flex-start', sm: 'center' } }}
            >
              상태 새로고침
            </Button>
          </Stack>

          {savedNotice && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              {savedNotice}
            </Alert>
          )}

          {savedLoading && savedReports.length === 0 ? (
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', py: 2 }}>
              <CircularProgress size={18} />
              <Typography variant="body2" color="text.secondary">
                접수한 제보 상태를 확인하고 있어요…
              </Typography>
            </Stack>
          ) : savedReports.length === 0 ? (
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.5}
              sx={{
                p: 2,
                borderRadius: 2,
                bgcolor: 'background.default',
                alignItems: { sm: 'center' },
                justifyContent: 'space-between',
              }}
            >
              <Typography variant="body2" color="text.secondary">
                아직 이 브라우저에서 접수한 제보가 없어요.
              </Typography>
              <Button component={RouterLink} to="/report" size="small" variant="outlined">
                첫 제보 작성하기
              </Button>
            </Stack>
          ) : (
            <Stack spacing={1.25}>
              {savedReports.map((item) => {
                const isSelected = String(item.id) === idFromUrl;
                const photoCount = item.photos?.length ?? 0;
                const hasCoords = hasValidCoords(item.lat, item.lng);
                return (
                  <Box
                    key={item.id}
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      border: '1px solid',
                      borderColor: isSelected ? 'primary.main' : 'divider',
                      bgcolor: isSelected ? 'primary.light' : 'background.default',
                      transition: 'border-color 0.15s',
                    }}
                  >
                    <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <Box
                        onClick={() => setSearchParams({ id: String(item.id) })}
                        sx={{ flex: 1, minWidth: 0, cursor: 'pointer' }}
                      >
                        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', mb: 0.75 }}>
                          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                            제보 #{item.id}
                          </Typography>
                          <StatusChip status={item.status} />
                          <Chip label={item.type} size="small" variant="outlined" sx={{ height: 22 }} />
                          {photoCount > 0 && (
                            <Chip
                              icon={<PhotoCameraOutlinedIcon />}
                              label={`사진 ${photoCount}장`}
                              size="small"
                              variant="outlined"
                              sx={{ height: 22 }}
                            />
                          )}
                          {hasCoords && (
                            <Chip
                              icon={<LocationOnOutlinedIcon />}
                              label="위치 핀"
                              size="small"
                              variant="outlined"
                              sx={{ height: 22 }}
                            />
                          )}
                        </Stack>

                        <Typography
                          variant="body2"
                          noWrap
                          sx={{ fontWeight: 500, mb: 0.5 }}
                        >
                          {item.content}
                        </Typography>

                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                          {item.address}
                        </Typography>

                        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', mt: 0.5 }}>
                          <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                            등록: {formatDate(item.createdAt)}
                          </Typography>
                          {item.updatedAt && (
                            <Typography
                              variant="caption"
                              sx={{ fontVariantNumeric: 'tabular-nums', color: 'primary.dark', fontWeight: 600 }}
                            >
                              처리 반영: {formatDate(item.updatedAt)}
                            </Typography>
                          )}
                        </Stack>
                      </Box>

                      <IconButton
                        size="small"
                        aria-label={`제보 ${item.id}번 보관함에서 제거`}
                        onClick={() => handleRemoveSaved(item.id)}
                        sx={{ color: 'text.secondary', mt: -0.5, mr: -0.5 }}
                      >
                        <CloseRoundedIcon fontSize="small" />
                      </IconButton>
                    </Stack>
                  </Box>
                );
              })}
            </Stack>
          )}
        </CardContent>
      </Card>

      {/* 기존 제보 번호 직접 입력 조회 폼 */}
      <Card>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Typography variant="body2" sx={{ fontWeight: 600, mb: 1.5 }}>
            다른 기기에서 접수한 제보 번호로 조회
          </Typography>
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

      {report && <ReportStatusCard report={report} />}
    </Stack>
  );
}

function ReportStatusCard({ report }: { report: Report }) {
  const activeStep = REPORT_STATUSES.indexOf(report.status);
  const hasCoords = hasValidCoords(report.lat, report.lng);
  const photoCount = report.photos?.length ?? 0;
  const kakaoUrl = buildKakaoMapUrl(
    `제보 #${report.id}`,
    hasCoords ? report.lat : undefined,
    hasCoords ? report.lng : undefined,
    report.address,
  );

  return (
    <Card component="section">
      <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
        <Stack spacing={3}>
          <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="h2" component="h2">
              제보 {report.id}번
            </Typography>
            <StatusChip status={report.status} size="medium" />
          </Stack>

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

          <Divider />

          <Stack component="dl" spacing={1.5} sx={{ m: 0 }}>
            <InfoRow label="종류" value={report.type} />
            <InfoRow label="내용" value={report.content} />
            <InfoRow
              label="주소"
              value={report.address}
              extra={
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', mt: 0.5 }}>
                  {hasCoords && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      좌표: {formatCoords(report.lat!, report.lng!)}
                    </Typography>
                  )}
                  <Button
                    component="a"
                    href={kakaoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    size="small"
                    endIcon={<OpenInNewRoundedIcon fontSize="small" />}
                    sx={{ py: 0, px: 0.75, fontSize: '0.75rem' }}
                  >
                    {hasCoords ? '카카오맵으로 열기' : '카카오맵 주소 검색'}
                  </Button>
                </Stack>
              }
            />
            <InfoRow label="등록 시각" value={formatDate(report.createdAt)} />
            {report.updatedAt && (
              <InfoRow label="처리 반영" value={formatDate(report.updatedAt)} highlight />
            )}
            <InfoRow label="첨부 사진" value={photoCount > 0 ? `${photoCount}장 첨부됨` : '없음'} />
          </Stack>

          {photoCount > 0 && report.photos && (
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
                gap: 1.25,
              }}
            >
              {report.photos.map((photo, index) => {
                const badge = PHOTO_SOURCE_BADGE_STYLE[photo.source];
                return (
                  <Box
                    key={`${report.id}-photo-${index}`}
                    sx={{
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 2,
                      overflow: 'hidden',
                      bgcolor: 'background.default',
                    }}
                  >
                    <Box
                      component="img"
                      src={photo.dataUrl}
                      alt={`제보 사진 ${index + 1}`}
                      sx={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', display: 'block' }}
                    />
                    <Stack spacing={0.25} sx={{ p: 1 }}>
                      <Chip
                        label={badge.shortLabel}
                        size="small"
                        sx={{
                          alignSelf: 'flex-start',
                          height: 20,
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          bgcolor: badge.bg,
                          color: badge.color,
                        }}
                      />
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {formatPhotoDateKst(photo.takenAt)} KST
                      </Typography>
                    </Stack>
                  </Box>
                );
              })}
            </Box>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}

function InfoRow({
  label,
  value,
  extra,
  highlight = false,
}: {
  label: string;
  value: string;
  extra?: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <Stack direction="row" spacing={2}>
      <Typography component="dt" variant="body2" color="text.secondary" sx={{ width: 76, flexShrink: 0 }}>
        {label}
      </Typography>
      <Box component="dd" sx={{ m: 0, flex: 1, minWidth: 0 }}>
        <Typography
          variant="body2"
          sx={{
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            fontWeight: highlight ? 600 : 400,
            color: highlight ? 'primary.dark' : 'text.primary',
          }}
        >
          {value}
        </Typography>
        {extra}
      </Box>
    </Stack>
  );
}
