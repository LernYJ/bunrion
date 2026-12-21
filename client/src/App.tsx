import {
  AppBar,
  Box,
  Button,
  Container,
  Divider,
  Stack,
  Toolbar,
  Typography,
} from '@mui/material';
import { Link as RouterLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { BrandMark } from './components/BrandMark';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminReportDetailPage } from './pages/admin/AdminReportDetailPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { HomePage } from './pages/citizen/HomePage';
import { ItemDetailPage } from './pages/citizen/ItemDetailPage';
import { MyReportPage } from './pages/citizen/MyReportPage';
import { ReportPage } from './pages/citizen/ReportPage';
import { WasteTypeMenu } from './pages/citizen/WasteTypeMenu';

// '품목 검색'은 폐기물 분류 메뉴가 펼쳐지는 버튼이라 WasteTypeMenu로 따로 둔다.
const CITIZEN_NAV_ITEMS = [
  { label: '제보하기', to: '/report', isActive: (path: string) => path === '/report' },
  { label: '내 제보 현황', to: '/my-report', isActive: (path: string) => path === '/my-report' },
] as const;

export function App() {
  const { pathname } = useLocation();
  const isAdminActive = pathname.startsWith('/admin');

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <AppBar position="sticky">
        <Container maxWidth="lg">
          <Toolbar disableGutters sx={{ minHeight: { xs: 56, sm: 64 }, justifyContent: 'space-between', gap: 2 }}>
            <Box
              component={RouterLink}
              to="/"
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1,
                textDecoration: 'none',
                color: 'text.primary',
                flexShrink: 0,
              }}
            >
              <BrandMark size={28} />
              <Typography variant="h6" component="span" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
                분리온(On)
              </Typography>
            </Box>

            <Stack
              direction="row"
              spacing={{ xs: 0.5, sm: 1 }}
              useFlexGap
              sx={{ alignItems: 'center', flexWrap: 'wrap' }}
            >
              <WasteTypeMenu />

              {CITIZEN_NAV_ITEMS.map((item) => {
                const active = item.isActive(pathname);
                return (
                  <Button
                    key={item.to}
                    component={RouterLink}
                    to={item.to}
                    size="small"
                    sx={{
                      px: { xs: 1.25, sm: 1.75 },
                      py: 0.75,
                      color: active ? 'primary.dark' : 'text.secondary',
                      bgcolor: active ? 'primary.light' : 'transparent',
                      '&:hover': {
                        bgcolor: active ? 'primary.light' : '#F1F5F9',
                        color: active ? 'primary.dark' : 'text.primary',
                      },
                    }}
                  >
                    {item.label}
                  </Button>
                );
              })}

              <Divider orientation="vertical" flexItem sx={{ mx: 0.5, my: 1 }} />

              <Button
                component={RouterLink}
                to="/admin/login"
                size="small"
                variant={isAdminActive ? 'contained' : 'outlined'}
                color="secondary"
                sx={{ px: { xs: 1.25, sm: 1.75 }, py: 0.625 }}
              >
                담당자
              </Button>
            </Stack>
          </Toolbar>
        </Container>
      </AppBar>

      <Container component="main" maxWidth="md" sx={{ flex: 1, py: { xs: 3, sm: 5 } }}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/items/:id" element={<ItemDetailPage />} />
          <Route path="/report" element={<ReportPage />} />
          <Route path="/my-report" element={<MyReportPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin/reports" element={<AdminReportsPage />} />
          <Route path="/admin/reports/:id" element={<AdminReportDetailPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Container>
    </Box>
  );
}

export default App;
