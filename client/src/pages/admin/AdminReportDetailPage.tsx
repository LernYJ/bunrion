import { Button } from '@mui/material';
import { Link as RouterLink, useParams } from 'react-router-dom';
import type { Item, Report } from '../../../../shared/types';
import { PageScaffold } from '../../components/PageScaffold';

type AdminReportDetailContract = {
  report: Report | null;
  relatedItem?: Item;
};

const detailFields: Array<keyof NonNullable<AdminReportDetailContract['report']>> = [
  'id',
  'type',
  'content',
  'address',
  'status',
  'createdAt',
];

export function AdminReportDetailPage() {
  const { id } = useParams<{ id: string }>();

  return (
    <PageScaffold
      audience="담당자"
      title={`제보 상세 · 상태 처리 (ID: ${id ?? '-'})`}
      routePath="/admin/reports/:id"
      description="개별 제보의 상세 내용과 위치를 확인하고 처리 상태(접수 · 처리중 · 완료)를 변경하는 담당자 화면입니다."
      sharedTypeNote={`연동 예정 공통 타입: Report (${detailFields.join(', ')}) / Item`}
      actions={
        <Button component={RouterLink} to="/admin/reports" variant="outlined" color="secondary">
          제보 목록으로 돌아가기
        </Button>
      }
    />
  );
}
