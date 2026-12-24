// 화면 1 · 홈·검색 (/)
// 배치: 홈 히어로(검색 + 추천 검색어) → 서비스 투트랙 바로가기(기본 홈) → 폐기물 분류 7타일(건수) → 품목 목록

import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import CampaignOutlinedIcon from '@mui/icons-material/CampaignOutlined';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import SearchIcon from '@mui/icons-material/Search';
import {
  Alert,
  Box,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  ListItemText,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import type { Item } from '../../../../shared/types';
import { getItems } from '../../api/items';
import { errorMessage } from './apiHelpers';
import { CategoryChip, CommonMistakeChip } from './citizenUi';
import { getDisposalSummary } from './disposalGuide';
import { readMyReportIds } from './myReportStorage';
import { WasteTypeIcon, wasteTypeColors } from './WasteTypeIcon';
import { WASTE_TYPES, parseWasteType, wasteTypeOf, type WasteType } from './wasteTypes';

const RECOMMENDED_KEYWORDS = [
  '아이스팩',
  '폐의약품',
  '달걀껍데기',
  '투명 페트병',
  '그릇',
  '이불',
] as const;

export function HomePage() {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [allItems, setAllItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedCount, setSavedCount] = useState(() => readMyReportIds().length);
  const [searchParams, setSearchParams] = useSearchParams();
  const wasteType = parseWasteType(searchParams.get('type'));

  // 앞뒤 공백만 바뀐 입력은 같은 검색으로 보고 다시 요청하지 않는다.
  const q = query.trim();

  // 보관함 건수 동기화 (탭 복귀 시 갱신)
  useEffect(() => {
    const syncCount = () => setSavedCount(readMyReportIds().length);
    syncCount();
    window.addEventListener('focus', syncCount);
    return () => window.removeEventListener('focus', syncCount);
  }, []);

  // 입력이 멈추고 250ms 뒤에 검색(검색어가 비면 기다리지 않고 바로). 늦게 도착한 이전 응답은 버린다.
  useEffect(() => {
    let ignore = false;
    setLoading(true);
    const timer = setTimeout(() => {
      getItems(q)
        .then((result) => {
          if (ignore) return;
          setItems(result);
          if (q === '') {
            setAllItems(result);
          }
          setError(null);
        })
        .catch((err: unknown) => {
          if (!ignore) setError(errorMessage(err));
        })
        .finally(() => {
          if (!ignore) setLoading(false);
        });
    }, q ? 250 : 0);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [q]);

  const typeCounts = useMemo(() => {
    const counts = Object.fromEntries(WASTE_TYPES.map((type) => [type, 0])) as Record<WasteType, number>;
    for (const item of allItems) {
      const type = wasteTypeOf(item.category);
      counts[type] = (counts[type] ?? 0) + 1;
    }
    return counts;
  }, [allItems]);

  const shown = wasteType ? items.filter((item) => wasteTypeOf(item.category) === wasteType) : items;
  // '자주 틀려요' 품목을 위에, 나머지 품목을 그 아래에 둔다.
  const mistakes = shown.filter((item) => item.isCommonMistake);
  const others = shown.filter((item) => !item.isCommonMistake);
  const countLabel = q ? `'${q}' 검색 결과` : wasteType ?? '전체 품목';
  const showQuickLinks = !q && !wasteType;

  return (
    <Stack spacing={3}>
      {/* ① 상단 컴팩트 홈 히어로 카드 */}
      <Card
        component="section"
        sx={{
          bgcolor: 'background.paper',
          border: '1px solid',
          borderColor: 'divider',
        }}
      >
        <CardContent sx={{ p: { xs: 2.5, sm: 3.5 } }}>
          <Stack spacing={2}>
            <Box>
              <Chip
                label="대전광역시 기준 · 분리배출 & 생활민원 길잡이"
                size="small"
                sx={{
                  mb: 1.25,
                  bgcolor: 'primary.light',
                  color: 'primary.dark',
                  fontWeight: 700,
                  height: 'auto',
                  py: 0.35,
                  '& .MuiChip-label': {
                    whiteSpace: 'normal',
                  },
                }}
              />
              <Typography variant="h1" gutterBottom sx={{ mb: 0.75 }}>
                어떻게 버려야 할까요?
              </Typography>
              <Typography color="text.secondary" variant="body2" sx={{ lineHeight: 1.6 }}>
                헷갈리는 품목은 검색해서 버리는 방법을 확인하고, 동네 쓰레기 불편은 사진과 위치로 바로 제보해 보세요.
              </Typography>
            </Box>

            <TextField
              label="품목 검색"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="예: 페트병, 아이스팩, 폐의약품"
              fullWidth
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon sx={{ color: 'primary.main' }} />
                    </InputAdornment>
                  ),
                  endAdornment: query ? (
                    <InputAdornment position="end">
                      <IconButton
                        aria-label="검색어 지우기"
                        size="small"
                        onClick={() => setQuery('')}
                        edge="end"
                      >
                        <CloseRoundedIcon fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ) : undefined,
                },
              }}
              sx={{ '& .MuiInputBase-root': { bgcolor: 'background.paper' } }}
            />

            <Stack
              direction="row"
              spacing={0.75}
              useFlexGap
              sx={{ flexWrap: 'wrap', alignItems: 'center' }}
            >
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontWeight: 600, mr: 0.25 }}
              >
                많이 찾는 검색어
              </Typography>
              {RECOMMENDED_KEYWORDS.map((keyword) => {
                const active = q === keyword;
                return (
                  <Chip
                    key={keyword}
                    label={keyword}
                    size="small"
                    clickable
                    onClick={() => setQuery(active ? '' : keyword)}
                    variant={active ? 'filled' : 'outlined'}
                    sx={
                      active
                        ? {
                            bgcolor: 'primary.light',
                            color: 'primary.dark',
                            fontWeight: 700,
                            border: '1px solid',
                            borderColor: 'primary.main',
                          }
                        : {
                            bgcolor: 'background.paper',
                            borderColor: 'divider',
                            color: 'text.secondary',
                            '&:hover': {
                              borderColor: 'primary.main',
                              color: 'primary.dark',
                              bgcolor: 'primary.light',
                            },
                          }
                    }
                  />
                );
              })}
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {/* ② 서비스 투트랙 바로가기 2열 카드 (기본 홈 상태에서만 노출) */}
      {showQuickLinks && (
        <Box
          component="section"
          aria-label="빠른 서비스 이동"
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
            gap: 1.5,
          }}
        >
          <QuickActionCard
            to="/report"
            icon={<CampaignOutlinedIcon sx={{ fontSize: 22 }} />}
            title="동네 쓰레기 불편 제보하기"
            description="무단투기·오배출·수거누락 현장을 사진과 위치 핀으로 구청에 바로 알려요."
            cta="제보하기"
          />
          <QuickActionCard
            to="/my-report"
            icon={<FactCheckOutlinedIcon sx={{ fontSize: 22 }} />}
            title="내 제보 처리 현황"
            badge={savedCount > 0 ? `내 보관함 ${savedCount}건` : undefined}
            description="접수한 제보가 지금 어디까지 처리됐는지 번호 입력 없이 바로 확인해요."
            cta="현황 확인하기"
          />
        </Box>
      )}

      {/* ③ 폐기물 분류 7개 타일 (건수 배지 포함) */}
      <WasteTypeTiles
        selected={wasteType}
        counts={allItems.length > 0 ? typeCounts : undefined}
        onSelect={(type) => setSearchParams(type === wasteType ? {} : { type })}
      />

      {error && <Alert severity="error">{error}</Alert>}

      {loading && items.length === 0 ? (
        <Stack spacing={1}>
          {[0, 1, 2].map((n) => (
            <Skeleton key={n} variant="rounded" height={64} />
          ))}
        </Stack>
      ) : !error && shown.length === 0 ? (
        <Card>
          <CardContent sx={{ p: { xs: 3, sm: 4 }, textAlign: 'center' }}>
            <Typography color="text.secondary">
              {/* 검색어 없이 분류만 골랐는데 0개면 그 분류에 품목이 정말 없는 것 */}
              {wasteType && !q
                ? `'${wasteType}'에 해당하는 품목은 아직 준비 중이에요.`
                : '검색 결과가 없어요. 다른 이름으로 찾아보세요.'}
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Box sx={{ opacity: loading ? 0.6 : 1, transition: 'opacity 0.15s' }}>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            {countLabel}{' '}
            <Typography component="span" sx={{ fontWeight: 700, color: 'text.primary' }}>
              {shown.length}개
            </Typography>
          </Typography>
          <Stack spacing={4}>
            {mistakes.length > 0 && (
              <ItemSection
                title="자주 틀려요"
                description="많은 분들이 헷갈리는 품목이에요. 먼저 확인해 보세요."
                items={mistakes}
                highlight
              />
            )}
            {others.length > 0 && <ItemSection title="다른 품목" items={others} />}
          </Stack>
        </Box>
      )}
    </Stack>
  );
}

type QuickActionCardProps = {
  to: string;
  icon: React.ReactNode;
  title: string;
  badge?: string;
  description: string;
  cta: string;
};

function QuickActionCard({ to, icon, title, badge, description, cta }: QuickActionCardProps) {
  return (
    <Card
      sx={{
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: 'divider',
        transition: 'border-color 0.15s',
        '&:hover': {
          borderColor: 'primary.main',
        },
      }}
    >
      <CardActionArea
        component={RouterLink}
        to={to}
        sx={{ height: '100%', display: 'flex', alignItems: 'stretch' }}
      >
        <CardContent
          sx={{
            p: { xs: 2, sm: 2.5 },
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            gap: 1.25,
          }}
        >
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'flex-start' }}>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: 2,
                bgcolor: 'primary.light',
                color: 'primary.dark',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {icon}
            </Box>
            <Stack
              direction="row"
              spacing={0.75}
              useFlexGap
              sx={{ flexWrap: 'wrap', alignItems: 'center', flex: 1, minWidth: 0, pt: 0.25 }}
            >
              <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.35 }}>
                {title}
              </Typography>
              {badge && (
                <Chip
                  label={badge}
                  size="small"
                  sx={{
                    height: 22,
                    bgcolor: 'primary.light',
                    color: 'primary.dark',
                    fontWeight: 700,
                    fontSize: '0.72rem',
                  }}
                />
              )}
            </Stack>
          </Stack>

          <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
            {description}
          </Typography>

          <Stack
            direction="row"
            spacing={0.5}
            sx={{ alignItems: 'center', color: 'primary.dark', fontWeight: 700, fontSize: '0.875rem' }}
          >
            <span>{cta}</span>
            <ArrowForwardRoundedIcon sx={{ fontSize: 16 }} />
          </Stack>
        </CardContent>
      </CardActionArea>
    </Card>
  );
}

type ItemSectionProps = {
  title?: string;
  description?: string;
  items: Item[];
  highlight?: boolean;
};

function ItemSection({ title, description, items, highlight = false }: ItemSectionProps) {
  return (
    <Box component="section">
      {title && (
        <Box sx={{ mb: 1.5 }}>
          <Typography variant="h2" component="h2">
            {title}{' '}
            <Typography component="span" variant="body2" color="text.secondary">
              {items.length}개
            </Typography>
          </Typography>
          {description && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {description}
            </Typography>
          )}
        </Box>
      )}

      {/* 강조 목록은 왼쪽 4px 에메랄드 강조선 (design-guide 7장 카드) */}
      <Card sx={highlight ? { borderLeft: '4px solid', borderLeftColor: 'primary.main' } : undefined}>
        <List disablePadding>
          {items.map((item, index) => (
            <ListItemButton
              key={item.id}
              component={RouterLink}
              to={`/items/${item.id}`}
              divider={index < items.length - 1}
              sx={{ py: 1.5, px: { xs: 2, sm: 3 }, gap: 1 }}
            >
              <ListItemText
                primary={item.name}
                secondary={getDisposalSummary(item).shortHint}
                slotProps={{
                  primary: { sx: { fontWeight: 600 } },
                  secondary: { sx: { color: 'text.secondary', fontSize: '0.8125rem', mt: 0.25 } },
                }}
              />
              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{ alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}
              >
                {item.isCommonMistake && <CommonMistakeChip />}
                <CategoryChip label={item.category} />
              </Stack>
              <ChevronRightIcon sx={{ color: 'text.secondary', flexShrink: 0 }} />
            </ListItemButton>
          ))}
        </List>
      </Card>
    </Box>
  );
}

type WasteTypeTilesProps = {
  selected: WasteType | null;
  counts?: Record<WasteType, number>;
  onSelect: (type: WasteType) => void;
};

/** 폐기물 분류 칸 7개. 같은 칸을 다시 누르면 선택이 풀린다. */
function WasteTypeTiles({ selected, counts, onSelect }: WasteTypeTilesProps) {
  return (
    <Box component="section">
      <Typography variant="h2" component="h2" sx={{ mb: 1.5 }}>
        폐기물 분류
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'repeat(3, minmax(0, 1fr))',
            sm: 'repeat(4, minmax(0, 1fr))',
            md: 'repeat(7, minmax(0, 1fr))',
          },
          gap: 1,
        }}
      >
        {WASTE_TYPES.map((type) => {
          const active = selected === type;
          const { bg, color } = wasteTypeColors(type);
          const count = counts?.[type];
          return (
            <Box
              key={type}
              component="button"
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(type)}
              sx={{
                font: 'inherit',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 0.75,
                minWidth: 0,
                px: 0.5,
                py: 1.5,
                borderRadius: '16px',
                border: '2px solid',
                borderColor: active ? color : 'divider',
                bgcolor: active ? bg : 'background.paper',
                color: active ? color : 'text.primary',
                transition: 'background-color 0.15s, border-color 0.15s',
                '&:hover': { borderColor: color },
                '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
              }}
            >
              <WasteTypeIcon type={type} size={52} />
              <Typography
                variant="body2"
                sx={{
                  color: 'inherit',
                  fontWeight: active ? 700 : 600,
                  textAlign: 'center',
                  wordBreak: 'keep-all',
                  lineHeight: 1.3,
                }}
              >
                {type}
              </Typography>
              {typeof count === 'number' && (
                <Typography
                  variant="caption"
                  sx={{
                    color: active ? 'inherit' : 'text.secondary',
                    fontWeight: active ? 700 : 500,
                    fontVariantNumeric: 'tabular-nums',
                    lineHeight: 1,
                  }}
                >
                  {count}종
                </Typography>
              )}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
