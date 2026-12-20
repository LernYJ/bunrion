import { Button } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import type { Item, Report } from '../../../../shared/types';
import { PageScaffold } from '../../components/PageScaffold';

type AdminLoginContract = {
  pendingStatus?: Report['status'];
  managedItem?: Item['id'];
};

const authPreview: AdminLoginContract = {
  pendingStatus: '접수',
};

export function AdminLoginPage() {
  return (
    <PageScaffold
      audience="담당자"
      title="담당자 로그인"
      routePath="/admin/login"
      description="지자체·운영 담당자가 제보 관리 화면에 접근하기 위해 인증하는 로그인 페이지입니다."
      sharedTypeNote={`연동 예정 공통 타입: Report (초기 상태 '${authPreview.pendingStatus ?? '접수'}') / Item`}
      actions={
        <Button component={RouterLink} to="/admin/reports" variant="contained" color="secondary">
          제보 목록 페이지로 이동
        </Button>
      }
    />
  );
}
