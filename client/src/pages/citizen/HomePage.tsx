// 화면 1 · 홈·검색 (/)
// 배치: 검색창 → 추천 검색어 칩 → 폐기물 분류 칸(품목 수) → 품목 수 → '자주 틀려요' 품목 → 나머지 품목
// 첫 화면(검색도 분류 선택도 안 했을 때)에서는 나머지 품목이 너무 길어지지 않게 무작위로 10개만 보여 준다.
// 폐기물 분류 칸(또는 헤더 '품목 검색' 메뉴)에서 분류를 고르면 /?type=분류 로 바뀌고 그 분류의 품목만 보여 준다.
// 이때 품목 목록이 바로 보이게 목록 위치로 스크롤한다.

import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import SearchIcon from '@mui/icons-material/Search';
import {
  Alert,
  Box,
  Card,
  CardContent,
  Chip,
  InputAdornment,
  List,
  ListItemButton,
  ListItemText,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigationType, useSearchParams } from 'react-router-dom';
import type { Item } from '../../../../shared/types';
import { getItems } from '../../api/items';
import { errorMessage } from './apiHelpers';
import { CategoryChip, CommonMistakeChip } from './citizenUi';
import { WasteTypeIcon, wasteTypeColors } from './WasteTypeIcon';
import { WASTE_TYPES, parseWasteType, wasteTypeOf, type WasteType } from './wasteTypes';

/** 추천 검색어. 눌렀을 때 결과가 나오도록 server/data/items.json 에 있는 품목 이름으로만 고른다. */
const RECOMMENDED_KEYWORDS = ['아이스팩', '투명 페트병', '종이컵', '영수증', '건전지', '형광등'];

/** 첫 화면에서 '다른 품목'에 보여 줄 개수 */
const HOME_OTHERS_COUNT = 10;

/**
 * 품목 id마다 뽑아 둔 무작위 순번. 화면 밖에 두어, 품목을 보고 뒤로 돌아왔을 때 같은 10개가 그대로 있게 한다.
 * 메뉴로 홈에 새로 들어오거나 새로고침하면 다시 뽑는다.
 */
let savedRandomOrder = new Map<number, number>();

export function HomePage() {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  // 분류별 품목 수는 검색 결과가 아니라 전체 목록으로 센다. 아직 못 받았으면 null
  const [allItems, setAllItems] = useState<Item[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const wasteType = parseWasteType(searchParams.get('type'));
  const { key: locationKey } = useLocation();
  const navigationType = useNavigationType();
  const [randomOrder] = useState(() => {
    if (navigationType !== 'POP') savedRandomOrder = new Map();
    return savedRandomOrder;
  });
  const listRef = useRef<HTMLDivElement>(null);
  // 마지막으로 스크롤을 끝낸 이동. 검색 결과가 바뀔 때마다 다시 스크롤하지 않게 한다.
  const scrolledKey = useRef<string | null>(null);

  // 앞뒤 공백만 바뀐 입력은 같은 검색으로 보고 다시 요청하지 않는다.
  const q = query.trim();

  // 입력이 멈추고 250ms 뒤에 검색(검색어가 비면 기다리지 않고 바로). 늦게 도착한 이전 응답은 버린다.
  useEffect(() => {
    let ignore = false;
    setLoading(true);
    const timer = setTimeout(() => {
      getItems(q)
        .then((result) => {
          // 전체 목록은 그 사이 검색을 시작했어도 품목 수에 쓸 수 있으므로 버리지 않는다.
          if (!q) setAllItems(result);
          if (ignore) return;
          setItems(result);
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

  // 분류를 새로 골랐을 때만 목록으로 내려간다. 뒤로 가기와 새로고침(POP)에서는 보던 위치를 그대로 둔다.
  // 다른 화면에서 들어오면 목록을 다 불러온 뒤에 움직인다.
  useEffect(() => {
    if (!wasteType || navigationType === 'POP' || loading || scrolledKey.current === locationKey) return;
    scrolledKey.current = locationKey;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    listRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }, [wasteType, navigationType, loading, locationKey]);

  const typeCounts = useMemo(() => (allItems ? countByWasteType(allItems) : null), [allItems]);

  const search = (next: string) => {
    setQuery(next);
    // 검색을 시작하면 분류 선택을 풀고 전체 품목에서 찾는다.
    if (wasteType && next.trim()) setSearchParams({}, { replace: true });
  };

  const shown = wasteType ? items.filter((item) => wasteTypeOf(item.category) === wasteType) : items;
  // '자주 틀려요' 품목을 위에, 나머지 품목을 그 아래에 둔다.
  const mistakes = shown.filter((item) => item.isCommonMistake);
  const others = shown.filter((item) => !item.isCommonMistake);
  const isFirstView = !q && !wasteType;
  const visibleOthers = isFirstView ? pickRandom(others, HOME_OTHERS_COUNT, randomOrder) : others;
  const countLabel = q ? `'${q}' 검색 결과` : wasteType ?? '전체 품목';

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h1" gutterBottom>
          어떻게 버려야 할까요?
        </Typography>
        <Typography color="text.secondary">
          헷갈리는 품목 이름을 검색하면 대전시 기준으로 버리는 방법을 알려 드려요.
        </Typography>
      </Box>

      <TextField
        label="품목 검색"
        value={query}
        onChange={(e) => search(e.target.value)}
        placeholder="예: 페트병, 아이스팩"
        fullWidth
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon />
              </InputAdornment>
            ),
          },
        }}
        sx={{ '& .MuiInputBase-root': { bgcolor: 'background.paper' } }}
      />

      <KeywordChips current={q} onSelect={search} />

      <WasteTypeTiles
        selected={wasteType}
        counts={typeCounts}
        onSelect={(type) => setSearchParams(type === wasteType ? {} : { type })}
      />

      {error && <Alert severity="error">{error}</Alert>}

      {/* 위에 고정된 메뉴(높이 64px)에 품목 수가 가려지지 않게 여백을 둔다 */}
      <Box ref={listRef} sx={{ scrollMarginTop: '88px' }}>
        {loading && items.length === 0 ? (
          <Stack spacing={1}>
            {[0, 1, 2].map((n) => (
              <Skeleton key={n} variant="rounded" height={64} />
            ))}
          </Stack>
        ) : !error && shown.length === 0 ? (
          <Card>
            <CardContent sx={{ p: { xs: 3, sm: 4 }, textAlign: 'center' }}>
              {/* 검색어 없이 분류만 골랐는데 0개면 그 분류에 품목이 정말 없는 것 */}
              {wasteType && !q ? (
                <Typography color="text.secondary">
                  {`'${wasteType}'에 해당하는 품목은 아직 준비 중이에요.`}
                </Typography>
              ) : q ? (
                <Stack spacing={0.75} sx={{ alignItems: 'center' }}>
                  <Typography sx={{ fontWeight: 600 }}>
                    {`'${q}'은(는) 아직 안내를 준비 중이에요.`}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    다른 이름(예: 페트, 유리, 캔)으로 다시 찾아보시거나, 앞으로 추가될 품목을 기대해 주세요.
                  </Typography>
                </Stack>
              ) : (
                <Typography color="text.secondary">
                  등록된 품목이 아직 준비 중이에요.
                </Typography>
              )}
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
              {others.length > 0 && (
                <ItemSection
                  title="다른 품목"
                  description={
                    visibleOthers.length < others.length
                      ? `${others.length}개 중 ${visibleOthers.length}개를 무작위로 보여 드려요. 나머지는 검색하거나 폐기물 분류를 골라 찾아보세요.`
                      : undefined
                  }
                  items={visibleOthers}
                />
              )}
            </Stack>
          </Box>
        )}
      </Box>
    </Stack>
  );
}

/** 품목을 무작위로 count개 고른다. 한 번 뽑은 순번은 order에 남겨, 화면을 다시 그려도 목록이 바뀌지 않는다. */
function pickRandom(items: Item[], count: number, order: Map<number, number>): Item[] {
  for (const { id } of items) {
    if (!order.has(id)) order.set(id, Math.random());
  }
  return [...items].sort((a, b) => order.get(a.id)! - order.get(b.id)!).slice(0, count);
}

/** 분류 7개마다 품목이 몇 개인지 센다. 품목이 없는 분류는 0 */
function countByWasteType(items: Item[]): Record<WasteType, number> {
  const counts = Object.fromEntries(WASTE_TYPES.map((type) => [type, 0])) as Record<WasteType, number>;
  for (const item of items) counts[wasteTypeOf(item.category)] += 1;
  return counts;
}

type KeywordChipsProps = {
  current: string;
  onSelect: (keyword: string) => void;
};

/** 추천 검색어 칩. 같은 칩을 다시 누르면 검색어가 지워진다. */
function KeywordChips({ current, onSelect }: KeywordChipsProps) {
  return (
    <Stack
      direction="row"
      spacing={1}
      useFlexGap
      role="group"
      aria-label="추천 검색어"
      sx={{ flexWrap: 'wrap', alignItems: 'center' }}
    >
      <Typography variant="body2" color="text.secondary" aria-hidden sx={{ fontWeight: 600 }}>
        추천 검색어
      </Typography>
      {RECOMMENDED_KEYWORDS.map((keyword) => {
        const active = current === keyword;
        return (
          <Chip
            key={keyword}
            label={keyword}
            variant="outlined"
            aria-pressed={active}
            onClick={() => onSelect(active ? '' : keyword)}
            sx={{
              bgcolor: active ? 'primary.light' : 'background.paper',
              borderColor: active ? 'primary.main' : 'divider',
              color: active ? 'primary.dark' : 'text.secondary',
              fontWeight: active ? 700 : 500,
            }}
          />
        );
      })}
    </Stack>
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
                slotProps={{ primary: { sx: { fontWeight: 600 } } }}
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
  counts: Record<WasteType, number> | null;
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
          gridTemplateColumns: { xs: 'repeat(3, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))', md: 'repeat(7, minmax(0, 1fr))' },
          gap: 1,
        }}
      >
        {WASTE_TYPES.map((type) => {
          const active = selected === type;
          const { bg, color } = wasteTypeColors(type);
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
                gap: 1,
                px: 0.5,
                py: 1.75,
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
              <Typography variant="body2" sx={{ color: 'inherit', fontWeight: active ? 700 : 600, textAlign: 'center', wordBreak: 'keep-all' }}>
                {type}
              </Typography>
              {/* 분류 이름이 두 줄이어도 품목 수는 칸 아래쪽에 나란히 맞춘다 */}
              <Typography
                component="span"
                variant="body2"
                sx={{ mt: 'auto', color: active ? 'inherit' : 'text.secondary', lineHeight: 1.2 }}
              >
                {counts ? `${counts[type]}개` : '\u00A0'}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
