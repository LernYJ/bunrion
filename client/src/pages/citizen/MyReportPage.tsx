import { Button } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import type { Item, Report } from '../../../../shared/types';
import { PageScaffold } from '../../components/PageScaffold';

type MyReportContract = {
  reports: Report[];
  referenceItem?: Pick<Item, 'id' | 'name'>;
};

const statusFields: Array<keyof MyReportContract['reports'][number]> = [
  'id',
  'type',
  'status',
  'createdAt',
];

export function MyReportPage() {
  return (
    <PageScaffold
      audience="시민"
      title="내 제보 현황"
      routePath="/my-report"
      description="내가 등록한 제보 내역과 담당자 처리 상태(접수 · 처리중 · 완료)를 조회하는 페이지입니다."
      sharedTypeNote={`연동 예정 공통 타입: Report (${statusFields.join(', ')}) / Item`}
      actions={
        <Button component={RouterLink} to="/report" variant="contained" color="primary">
          새 제보 등록하기
        </Button>
      }
    />
  );
}
