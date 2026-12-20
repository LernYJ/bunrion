import { Button } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import type { Item, Report } from '../../../../shared/types';
import { PageScaffold } from '../../components/PageScaffold';

type HomePageDataContract = {
  items: Item[];
  recentReports: Report[];
};

const itemFields: Array<keyof HomePageDataContract['items'][number]> = [
  'id',
  'name',
  'category',
  'isCommonMistake',
];

export function HomePage() {
  return (
    <PageScaffold
      audience="시민"
      title="홈 · 분리배출 품목 검색"
      routePath="/"
      description="품목명이나 분류 키워드로 올바른 분리배출 방법을 검색하고, 자주 헷갈리는 품목 안내를 확인하는 시민 첫 화면입니다."
      sharedTypeNote={`연동 예정 공통 타입: Item (${itemFields.join(', ')}) / Report`}
      actions={
        <>
          <Button component={RouterLink} to="/items/1" variant="outlined" color="primary">
            품목 상세 예시 (/items/1)
          </Button>
          <Button component={RouterLink} to="/report" variant="contained" color="primary">
            불편 제보하기
          </Button>
        </>
      }
    />
  );
}
