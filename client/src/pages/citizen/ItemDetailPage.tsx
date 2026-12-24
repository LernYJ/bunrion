// 화면 2 · 품목 상세 (/items/:id)
// 배치: 이름·칩 → 1초 결론 배너 → 버리는 방법(4원칙 행동 스텝 + 번호 단계) → 주의할 점(금지 강조 + 구청 차이 바) → 액션 버튼

import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CallSplitOutlinedIcon from '@mui/icons-material/CallSplitOutlined';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import CleaningServicesOutlinedIcon from '@mui/icons-material/CleaningServicesOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import WaterDropOutlinedIcon from '@mui/icons-material/WaterDropOutlined';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import { useEffect, useState, type ReactNode } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import type { Item } from '../../../../shared/types';
import { getItem } from '../../api/items';
import { errorMessage, parseId } from './apiHelpers';
import { CategoryChip, CommonMistakeChip } from './citizenUi';
import {
  DISPOSAL_TONE_STYLE,
  getActionSteps,
  getDisposalSummary,
  parseCautionInfo,
  splitSteps,
  type ActionStepKey,
} from './disposalGuide';
import { WasteTypeIcon } from './WasteTypeIcon';
import { wasteTypeOf } from './wasteTypes';

const STEP_ICON: Record<ActionStepKey, ReactNode> = {
  empty: <CleaningServicesOutlinedIcon sx={{ fontSize: 18 }} />,
  rinse: <WaterDropOutlinedIcon sx={{ fontSize: 18 }} />,
  separate: <CallSplitOutlinedIcon sx={{ fontSize: 18 }} />,
  dispose: <Inventory2OutlinedIcon sx={{ fontSize: 18 }} />,
};

export function ItemDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const [item, setItem] = useState<Item | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    setItem(null);
    setError(null);
    const itemId = parseId(id);
    if (itemId === null) {
      setError('유효하지 않은 품목 ID입니다.');
      return;
    }
    getItem(itemId)
      .then((result) => {
        if (ignore) return;
        // 없는 품목이면 에러가 아니라 null이 온다
        if (result === null) setError('품목을 찾을 수 없습니다.');
        else setItem(result);
      })
      .catch((err: unknown) => {
        if (!ignore) setError(errorMessage(err));
      });
    return () => {
      ignore = true;
    };
  }, [id]);

  const backButton = (
    <Button component={RouterLink} to="/" variant="outlined" startIcon={<ArrowBackIcon />}>
      목록으로
    </Button>
  );

  if (error) {
    return (
      <Stack spacing={3} sx={{ alignItems: 'flex-start' }}>
        <Alert severity="error" sx={{ width: '100%' }}>
          {error}
        </Alert>
        {backButton}
      </Stack>
    );
  }

  if (!item) {
    return (
      <Card>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Skeleton width="40%" height={44} />
          <Skeleton width="20%" />
          <Skeleton variant="rounded" height={100} sx={{ mt: 2.5 }} />
          <Skeleton variant="rounded" height={120} sx={{ mt: 2 }} />
        </CardContent>
      </Card>
    );
  }

  const wasteType = wasteTypeOf(item.category);
  const summary = getDisposalSummary(item);
  const toneStyle = DISPOSAL_TONE_STYLE[summary.tone];
  const actionSteps = getActionSteps(item);
  const howToSteps = splitSteps(item.howTo);
  const cautionInfo = parseCautionInfo(item.caution);

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h1" gutterBottom>
          {item.name}
        </Typography>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <CategoryChip label={item.category} />
          {item.isCommonMistake && <CommonMistakeChip />}
        </Stack>
      </Box>

      {/* ① 1초 결론 배너 */}
      <Card
        component="section"
        aria-label="배출 방법 1초 결론"
        sx={{
          bgcolor: toneStyle.bg,
          border: '1px solid',
          borderColor: toneStyle.border,
          borderLeft: '5px solid',
          borderLeftColor: toneStyle.border,
        }}
      >
        <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{ alignItems: { xs: 'flex-start', sm: 'center' } }}
          >
            <Box
              sx={{
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <WasteTypeIcon type={wasteType} size={56} />
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap', mb: 0.75 }}>
                <Chip
                  label={wasteType}
                  size="small"
                  sx={{
                    height: 22,
                    bgcolor: 'background.paper',
                    color: toneStyle.color,
                    border: '1px solid',
                    borderColor: toneStyle.border,
                    fontWeight: 700,
                    fontSize: '0.72rem',
                  }}
                />
                <Chip
                  label={summary.subBadge}
                  size="small"
                  sx={{
                    height: 22,
                    bgcolor: toneStyle.badgeBg,
                    color: toneStyle.color,
                    fontWeight: 700,
                    fontSize: '0.72rem',
                  }}
                />
              </Stack>
              <Typography
                sx={{
                  fontSize: { xs: '1.125rem', sm: '1.25rem' },
                  fontWeight: 800,
                  lineHeight: 1.4,
                  color: toneStyle.color,
                  wordBreak: 'keep-all',
                }}
              >
                {summary.headline}
              </Typography>
            </Box>
          </Stack>
        </CardContent>
      </Card>

      {/* ② 버리는 방법: 4원칙 행동 아이콘 스텝 바 + 번호형 단계 리스트 */}
      <Card
        component="section"
        sx={{
          bgcolor: 'background.paper',
          borderLeft: '4px solid',
          borderLeftColor: 'primary.main',
        }}
      >
        <CardContent sx={{ p: { xs: 2.5, sm: 3.5 } }}>
          <Typography variant="h2" component="h2" gutterBottom sx={{ color: 'primary.dark' }}>
            버리는 방법
          </Typography>

          <Box
            aria-label="배출 전처리 4원칙"
            sx={{
              mt: 1.5,
              mb: 2.5,
              display: 'grid',
              gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))' },
              gap: 1,
            }}
          >
            {actionSteps.map((step) => (
              <Stack
                key={step.key}
                direction="row"
                spacing={0.75}
                sx={{
                  px: 1.25,
                  py: 1,
                  borderRadius: 2,
                  border: '1px solid',
                  borderColor: step.active ? 'primary.main' : 'divider',
                  bgcolor: step.active ? 'primary.light' : '#F8FAFC',
                  color: step.active ? 'primary.dark' : 'text.disabled',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {STEP_ICON[step.key]}
                <Typography
                  variant="body2"
                  sx={{
                    fontWeight: step.active ? 700 : 500,
                    color: 'inherit',
                    fontSize: '0.8125rem',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {step.label}
                </Typography>
                {step.active && (
                  <CheckCircleOutlineRoundedIcon sx={{ fontSize: 15, color: 'primary.main' }} />
                )}
              </Stack>
            ))}
          </Box>

          {item.steps?.length ? (
            <Stack component="ol" spacing={1.5} sx={{ listStyle: 'none', m: 0, p: 0 }}>
              {item.steps.map((step, idx) => (
                <Stack
                  key={`${item.id}-icon-step-${idx}`}
                  component="li"
                  direction="row"
                  spacing={1.5}
                  sx={{ alignItems: 'center' }}
                >
                  <Box
                    component="img"
                    src={`/steps/${step.icon}.png`}
                    alt=""
                    loading="lazy"
                    sx={{
                      width: { xs: 64, sm: 80 },
                      height: { xs: 64, sm: 80 },
                      objectFit: 'contain',
                      borderRadius: 2,
                      bgcolor: 'background.default',
                      flexShrink: 0,
                    }}
                  />
                  <Typography sx={{ fontSize: '1rem', lineHeight: 1.65, flex: 1, wordBreak: 'keep-all' }}>
                    {step.text}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          ) : (
            <Stack component="ol" spacing={1.5} sx={{ listStyle: 'none', m: 0, p: 0 }}>
              {howToSteps.map((stepText, idx) => (
                <Stack
                  key={`${item.id}-step-${idx}`}
                  component="li"
                  direction="row"
                  spacing={1.5}
                  sx={{ alignItems: 'flex-start' }}
                >
                  <Box
                    aria-hidden="true"
                    sx={{
                      width: 26,
                      height: 26,
                      borderRadius: '50%',
                      bgcolor: 'primary.main',
                      color: 'primary.contrastText',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 700,
                      fontSize: '0.8125rem',
                      flexShrink: 0,
                      mt: 0.15,
                    }}
                  >
                    {idx + 1}
                  </Box>
                  <Typography sx={{ fontSize: '1rem', lineHeight: 1.65, flex: 1, wordBreak: 'keep-all' }}>
                    {stepText}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>

      {/* ③ 주의할 점: 혼입·금지 강조 + 구청별 차이 안내 바 분리 */}
      <Card
        component="section"
        sx={
          cautionInfo.hasProhibition
            ? {
                bgcolor: '#FFFBEB',
                borderColor: '#F59E0B',
              }
            : undefined
        }
      >
        <CardContent sx={{ p: { xs: 2.5, sm: 3.5 } }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
            {cautionInfo.hasProhibition ? (
              <WarningAmberOutlinedIcon sx={{ color: '#B45309' }} />
            ) : (
              <InfoOutlinedIcon sx={{ color: 'text.secondary' }} />
            )}
            <Typography
              variant="h2"
              component="h2"
              sx={{ color: cautionInfo.hasProhibition ? '#92400E' : 'text.primary' }}
            >
              주의할 점
            </Typography>
          </Stack>

          <Stack component="ul" spacing={0.75} sx={{ m: 0, pl: 2.5 }}>
            {cautionInfo.bullets.map((bullet, idx) => (
              <Typography
                key={`${item.id}-caution-${idx}`}
                component="li"
                variant="body2"
                sx={{
                  color: cautionInfo.hasProhibition ? '#78350F' : 'text.secondary',
                  lineHeight: 1.65,
                  wordBreak: 'keep-all',
                }}
              >
                {bullet}
              </Typography>
            ))}
          </Stack>

          {cautionInfo.hasDistrictDiff && (
            <Stack
              direction="row"
              spacing={1}
              sx={{
                mt: 2,
                p: 1.5,
                borderRadius: 2,
                bgcolor: '#EFF6FF',
                border: '1px solid',
                borderColor: '#BFDBFE',
                color: '#1D4ED8',
                alignItems: 'flex-start',
              }}
            >
              <LocationOnOutlinedIcon sx={{ fontSize: 18, mt: 0.15, flexShrink: 0 }} />
              <Typography variant="body2" sx={{ color: '#1E40AF', fontWeight: 600, lineHeight: 1.5 }}>
                구청별 기준 차이 안내 — 세부 수거 요일·마대 규격·전용 수거함 위치는 거주하시는 구청 안내를 확인하세요.
              </Typography>
            </Stack>
          )}
        </CardContent>
      </Card>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
        {backButton}
        <Button
          component={RouterLink}
          to={`/report?type=오배출&item=${encodeURIComponent(item.name)}`}
          variant="contained"
          startIcon={<ReportProblemOutlinedIcon />}
        >
          이 품목 오배출 제보하기
        </Button>
      </Stack>
    </Stack>
  );
}
