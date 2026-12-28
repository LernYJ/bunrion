// 화면 2 · 품목 상세 (/items/:id)
// 배치: 이름 → 분류 칩 → 한 줄 결론 → 간단 배출 방법(steps가 있을 때만) → 버리는 방법 → 주의할 점 → 구청별 주의사항 → '목록으로'·제보 버튼
// 오른쪽 여백(좁은 화면은 떠 있는 버튼)에는 다른 품목 목록(ItemSideList)을 둔다

import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CampaignOutlinedIcon from '@mui/icons-material/CampaignOutlined';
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
import { useEffect, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import type { Item } from '../../../../shared/types';
import { getItem } from '../../api/items';
import { errorMessage, parseId } from './apiHelpers';
import { CategoryChip, CommonMistakeChip } from './citizenUi';
import { getCautionGuide, getHeadline } from './disposalGuide';
import { DisposalSteps } from './DisposalSteps';
import { EmphasisText } from './EmphasisText';
import { ItemSideList } from './ItemSideList';

export function ItemDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  // 목록은 본문 밖에 둔다. 품목을 바꿔도 목록이 새로 그려지지 않아 스크롤 위치가 유지된다
  return (
    <Box sx={{ position: 'relative' }}>
      <ItemDetail id={id} />
      <ItemSideList currentId={parseId(id)} />
    </Box>
  );
}

function ItemDetail({ id }: { id: string }) {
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
          <Skeleton variant="rounded" height={120} sx={{ mt: 3 }} />
        </CardContent>
      </Card>
    );
  }

  const headline = getHeadline(item);
  const caution = getCautionGuide(item);
  const reportLink = `/report?${new URLSearchParams({ type: '오배출', item: item.name })}`;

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

      {/* 한 줄 결론: 가장 먼저 읽히도록 연한 초록 바탕 + 왼쪽 에메랄드 강조선 */}
      {headline && (
        <Card
          component="section"
          aria-label="한 줄 결론"
          sx={{
            bgcolor: 'primary.light',
            borderLeft: '4px solid',
            borderLeftColor: 'primary.main',
          }}
        >
          <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
            <Typography sx={{ fontSize: '1.25rem', fontWeight: 700, lineHeight: 1.5, color: 'primary.dark' }}>
              {headline}
            </Typography>
          </CardContent>
        </Card>
      )}

      <DisposalSteps item={item} />

      <Card component="section">
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Typography variant="h2" component="h2" gutterBottom>
            버리는 방법
          </Typography>
          <Typography sx={{ fontSize: '1.0625rem', lineHeight: 1.7 }}>
            <EmphasisText text={item.howTo} />
          </Typography>
        </CardContent>
      </Card>

      {caution.general.length > 0 && (
        <Card component="section">
          <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
            <Typography variant="h2" component="h2" gutterBottom>
              주의할 점
            </Typography>
            <Stack spacing={1}>
              {caution.general.map((text) => (
                <Typography key={text} color="text.secondary">
                  <EmphasisText text={text} />
                </Typography>
              ))}
            </Stack>
          </CardContent>
        </Card>
      )}

      {caution.district.length > 0 && (
        <Card component="section">
          <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
            <Typography variant="h2" component="h2" gutterBottom>
              구청별 주의사항
            </Typography>
            <Stack spacing={2}>
              {caution.district.map(({ label, text }) => (
                <Box key={text}>
                  <Chip
                    label={label}
                    size="small"
                    sx={{ mb: 0.5, bgcolor: 'primary.light', color: 'primary.dark', fontWeight: 600 }}
                  />
                  <Typography color="text.secondary">
                    <EmphasisText text={text} />
                  </Typography>
                </Box>
              ))}
            </Stack>
          </CardContent>
        </Card>
      )}

      <Stack direction={{ xs: 'column-reverse', sm: 'row' }} spacing={1.5}>
        {backButton}
        <Button component={RouterLink} to={reportLink} variant="contained" startIcon={<CampaignOutlinedIcon />}>
          이 품목 오배출 제보하기
        </Button>
      </Stack>
    </Stack>
  );
}
