// 화면 2 · 품목 상세 (/items/:id)
// 배치: 이름 → 분류 칩 → 버리는 방법(가장 크게) → 주의사항 → '목록으로' (docs/design-guide.md 5장)

import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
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
          <Skeleton variant="rounded" height={120} sx={{ mt: 3 }} />
        </CardContent>
      </Card>
    );
  }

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

      {/* 버리는 방법: 가장 크게, 연한 초록 바탕 + 왼쪽 에메랄드 강조선 */}
      <Card
        component="section"
        sx={{
          bgcolor: 'primary.light',
          borderLeft: '4px solid',
          borderLeftColor: 'primary.main',
        }}
      >
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Typography variant="h2" component="h2" gutterBottom sx={{ color: 'primary.dark' }}>
            버리는 방법
          </Typography>
          <Typography sx={{ fontSize: '1.0625rem', lineHeight: 1.7 }}>{item.howTo}</Typography>
        </CardContent>
      </Card>

      <Card component="section">
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Typography variant="h2" component="h2" gutterBottom>
            주의할 점
          </Typography>
          <Typography color="text.secondary">{item.caution}</Typography>
        </CardContent>
      </Card>

      <Box>{backButton}</Box>
    </Stack>
  );
}
