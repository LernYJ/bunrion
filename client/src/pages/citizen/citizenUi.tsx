// 주민 화면 4개가 함께 쓰는 작은 부품.
// 색 값은 docs/design-guide.md 3장·7장을 따른다.

import { Chip } from '@mui/material';
import type { Report, ReportStatus } from '../../../../shared/types';

/** 제보 상태 색 (design-guide 3장 '제보 상태 색') */
const STATUS_STYLE: Record<ReportStatus, { bg: string; color: string }> = {
  접수: { bg: '#EFF6FF', color: '#1976D2' },
  처리중: { bg: '#FEF3C7', color: '#B45309' },
  완료: { bg: '#ECFDF5', color: '#047857' },
};

/** 제보 상태 칩: 색만으로 구분하지 않도록 글자를 항상 함께 보여 준다. */
export function StatusChip({ status, size = 'small' }: { status: ReportStatus; size?: 'small' | 'medium' }) {
  const style = STATUS_STYLE[status];
  return (
    <Chip
      label={status}
      size={size}
      sx={{ bgcolor: style.bg, color: style.color, fontWeight: 600 }}
    />
  );
}

/** 담당자가 반려한 제보. 상태 칩 대신 보여 준다 */
export function InvalidChip({ size = 'small' }: { size?: 'small' | 'medium' }) {
  return (
    <Chip
      label="반려됨"
      size={size}
      // '처리중'(노란색)과 헷갈리지 않게 테두리가 있는 주황색으로 둔다
      sx={{ bgcolor: '#FFF7ED', color: '#C2410C', border: '1px solid #FDBA74', fontWeight: 600 }}
    />
  );
}

/** 제보한 사람이 접수를 취소한 제보 */
export function CanceledChip({ size = 'small' }: { size?: 'small' | 'medium' }) {
  return (
    <Chip
      label="취소됨"
      size={size}
      sx={{ bgcolor: '#F1F5F9', color: '#475569', border: '1px solid #CBD5E1', fontWeight: 600 }}
    />
  );
}

/** 제보 한 건에 맞는 칩: 취소됨 → 반려됨 → 처리 상태 순으로 고른다 */
export function ReportChip({ report, size }: { report: Report; size?: 'small' | 'medium' }) {
  if (report.isCanceled) return <CanceledChip size={size} />;
  if (report.isInvalid) return <InvalidChip size={size} />;
  return <StatusChip status={report.status} size={size} />;
}

/** '자주 틀려요' 칩: 연한 초록 바탕 + 진한 초록 글자 */
export function CommonMistakeChip() {
  return (
    <Chip
      label="자주 틀려요"
      size="small"
      sx={{ bgcolor: 'primary.light', color: 'primary.dark', fontWeight: 600 }}
    />
  );
}

/** 품목 분류 칩: 흰 바탕 + 테두리 + 보조 글자색 */
export function CategoryChip({ label }: { label: string }) {
  return (
    <Chip
      label={label}
      size="small"
      variant="outlined"
      sx={{ bgcolor: 'background.paper', borderColor: 'divider', color: 'text.secondary' }}
    />
  );
}
