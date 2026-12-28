// 화면 4 · 내 제보의 '내가 제보한 목록' 카드.
// 저장된 번호(reportArchive.ts)마다 최신 상태를 불러와 보여 준다. 지우기 버튼은 두지 않는다 (팀 결정).

import { Alert, Box, ButtonBase, Card, CardContent, CircularProgress, Stack, Typography } from '@mui/material';
import { useEffect, useState, type ReactNode } from 'react';
import type { Report } from '../../../../shared/types';
import { getReport } from '../../api/reports';
import { errorMessage } from './apiHelpers';
import { ReportChip } from './citizenUi';
import { readSavedReports } from './reportArchive';

/** 불러온 결과 한 건. report가 null이면 서버에 없는 번호, error가 있으면 불러오기 실패 */
type LoadedReport = { id: number; report: Report | null; error?: string };

type MyReportListProps = {
  selectedId: number | null;
  /** 아래에 열려 있는 제보. 목록보다 나중에 불러왔으므로 같은 번호는 이 내용으로 보여 준다 */
  openReport: Report | null;
  onSelect: (id: number) => void;
};

export function MyReportList({ selectedId, openReport, onSelect }: MyReportListProps) {
  const [savedReports] = useState(readSavedReports);
  const [loaded, setLoaded] = useState<LoadedReport[] | null>(null);

  useEffect(() => {
    let ignore = false;
    Promise.all(
      savedReports.map(({ id, viewToken }) =>
        getReport(id, viewToken).then(
          (report): LoadedReport => ({ id, report }),
          (err: unknown): LoadedReport => ({ id, report: null, error: errorMessage(err) }),
        ),
      ),
    ).then((results) => {
      if (!ignore) setLoaded(results);
    });
    return () => {
      ignore = true;
    };
  }, [savedReports]);

  // 열어 본 제보의 새 내용을 목록에도 남긴다 → 다른 제보를 눌러도 '취소됨'이 옛 상태로 돌아가지 않는다
  useEffect(() => {
    if (!openReport) return;
    setLoaded(
      (prev) =>
        prev?.map((item) => (item.id === openReport.id ? { id: item.id, report: openReport } : item)) ?? prev,
    );
  }, [openReport]);

  // 여러 건이 같은 이유로 실패해도 문장은 한 번만 보여 준다
  const errors = [...new Set(loaded?.flatMap(({ error }) => error ?? []))];

  return (
    <Card component="section">
      <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
        <Typography variant="h2" component="h2" gutterBottom>
          내가 제보한 목록
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          이 브라우저에서만 보여요. 다른 기기에서는 제보 번호로 조회해 주세요.
        </Typography>

        {errors.map((error) => (
          <Alert key={error} severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        ))}

        {savedReports.length === 0 ? (
          <Typography color="text.secondary">아직 저장된 제보가 없어요.</Typography>
        ) : loaded === null ? (
          <Stack direction="row" spacing={1} role="status" sx={{ alignItems: 'center' }}>
            <CircularProgress size={18} aria-hidden />
            <Typography color="text.secondary">제보를 불러오는 중이에요…</Typography>
          </Stack>
        ) : (
          <Stack component="ul" role="list" spacing={1} sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {loaded.map((item) => {
              const report = openReport?.id === item.id ? openReport : item.report;
              return (
                <li key={item.id}>
                  {report || item.error ? (
                    <ButtonBase
                      onClick={() => onSelect(item.id)}
                      aria-current={item.id === selectedId || undefined}
                      sx={{
                        ...ROW_STYLE,
                        '&:hover': { borderColor: 'primary.main' },
                        '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.dark' },
                        ...(item.id === selectedId && { borderColor: 'primary.main', bgcolor: 'primary.light' }),
                      }}
                    >
                      <RowTitle id={item.id}>
                        {report && <ReportChip report={report} />}
                      </RowTitle>
                      <Typography variant="body2" color="text.secondary" noWrap>
                        {report ? report.content : '눌러서 다시 불러오기'}
                      </Typography>
                    </ButtonBase>
                  ) : (
                    <Box sx={ROW_STYLE}>
                      <RowTitle id={item.id} />
                      <Typography variant="body2" color="text.secondary">
                        지금은 조회할 수 없는 제보예요
                      </Typography>
                    </Box>
                  )}
                </li>
              );
            })}
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}

const ROW_STYLE = {
  display: 'block',
  width: '100%',
  p: 2,
  textAlign: 'left',
  border: '1px solid',
  borderColor: 'divider',
  borderRadius: 1, // theme 기준 12px (카드와 같은 모서리)
} as const;

function RowTitle({ id, children }: { id: number; children?: ReactNode }) {
  return (
    <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
      <Typography component="span" sx={{ fontWeight: 700 }}>
        제보 {id}번
      </Typography>
      {children}
    </Stack>
  );
}
