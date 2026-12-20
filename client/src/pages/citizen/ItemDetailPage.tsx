import { Button } from '@mui/material';
import { Link as RouterLink, useParams } from 'react-router-dom';
import type { Item, Report } from '../../../../shared/types';
import { PageScaffold } from '../../components/PageScaffold';

type ItemDetailContract = {
  item: Item | null;
  relatedReportType?: Report['type'];
};

const detailFields: Array<keyof NonNullable<ItemDetailContract['item']>> = [
  'id',
  'name',
  'category',
  'howTo',
  'caution',
  'isCommonMistake',
];

export function ItemDetailPage() {
  const { id } = useParams<{ id: string }>();

  return (
    <PageScaffold
      audience="시민"
      title={`품목 상세 안내 (ID: ${id ?? '-'})`}
      routePath="/items/:id"
      description="선택한 품목의 분류, 올바른 배출 방법, 배출 시 주의사항을 한눈에 확인하는 상세 페이지입니다."
      sharedTypeNote={`연동 예정 공통 타입: Item (${detailFields.join(', ')}) / Report`}
      actions={
        <Button component={RouterLink} to="/" variant="outlined" color="primary">
          품목 검색으로 돌아가기
        </Button>
      }
    />
  );
}
