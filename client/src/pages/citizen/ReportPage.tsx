import { Button } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import type { Item, Report } from '../../../../shared/types';
import { PageScaffold } from '../../components/PageScaffold';

type ReportFormContract = {
  type: Report['type'];
  content: Report['content'];
  address: Report['address'];
  relatedCategory?: Item['category'];
};

const reportFields: Array<keyof ReportFormContract> = ['type', 'content', 'address'];

export function ReportPage() {
  return (
    <PageScaffold
      audience="시민"
      title="불편 사항 제보하기"
      routePath="/report"
      description="무단투기, 오배출, 수거누락 등 동네 분리배출 불편 사항을 텍스트와 주소 정보로 간편하게 접수하는 화면입니다."
      sharedTypeNote={`연동 예정 공통 타입: Report (${reportFields.join(', ')}) / Item`}
      actions={
        <Button component={RouterLink} to="/my-report" variant="outlined" color="primary">
          내 제보 현황 확인
        </Button>
      }
    />
  );
}
