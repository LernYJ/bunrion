import { Button } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import type { Item, Report } from '../../../../shared/types';
import { PageScaffold } from '../../components/PageScaffold';

type AdminReportListContract = {
  reports: Report[];
  linkedItemCategory?: Item['category'];
};

const listColumns: Array<keyof AdminReportListContract['reports'][number]> = [
  'id',
  'type',
  'address',
  'status',
  'createdAt',
];

export function AdminReportsPage() {
  return (
    <PageScaffold
      audience="담당자"
      title="제보 목록 관리"
      routePath="/admin/reports"
      description="접수된 시민 제보를 유형 및 처리 상태별로 필터링해 확인하고 상세 처리 화면으로 이동하는 관리자 목록 페이지입니다."
      sharedTypeNote={`연동 예정 공통 타입: Report (${listColumns.join(', ')}) / Item`}
      actions={
        <Button component={RouterLink} to="/admin/reports/1" variant="outlined" color="secondary">
          제보 상세 예시 (/admin/reports/1)
        </Button>
      }
    />
  );
}
