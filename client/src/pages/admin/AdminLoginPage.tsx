import { useEffect, useState, type FormEvent } from 'react';
import AutoFixHighOutlinedIcon from '@mui/icons-material/AutoFixHighOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { loginAdmin } from '../../api/admin';
import {
  getAdminDemoSession,
  resetSuppressAdminReturnPath,
} from '../../mock/reports';

const DEMO = import.meta.env.DEV ? { id: 'admin@bunrion.kr', pw: 'bunrion1234' } : null;

function parseRedirectTarget(state: unknown): string {
  if (!state || typeof state !== 'object') return '/admin/reports';
  const raw = (state as { from?: unknown }).from;
  if (typeof raw === 'string' && raw.startsWith('/admin/reports')) {
    return raw;
  }
  return '/admin/reports';
}

export function AdminLoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const redirectTarget = parseRedirectTarget(location.state);
  const [adminId, setAdminId] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isAlreadyLoggedIn = getAdminDemoSession();

  useEffect(() => {
    resetSuppressAdminReturnPath();
  }, []);

  if (isAlreadyLoggedIn) {
    return <Navigate to={redirectTarget} replace />;
  }

  const handleDemoFill = () => {
    if (!DEMO) return;
    setAdminId(DEMO.id);
    setPassword(DEMO.pw);
    setErrorMessage('');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedId = adminId.trim();
    if (!trimmedId || !password) {
      setErrorMessage('아이디와 비밀번호를 모두 입력해 주세요.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');
    try {
      await loginAdmin(trimmedId, password);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '로그인하지 못했습니다.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        pt: { xs: 1, sm: 3 },
      }}
    >
      <Card sx={{ width: '100%', maxWidth: 440 }}>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Stack spacing={3}>
            <Stack spacing={1.25} sx={{ alignItems: 'flex-start' }}>
              <Chip
                icon={<LockOutlinedIcon sx={{ fontSize: 16 }} />}
                label="구청 담당자 전용"
                size="small"
                sx={{
                  bgcolor: '#EFF6FF',
                  color: 'secondary.main',
                  fontWeight: 600,
                  '& .MuiChip-icon': { color: 'secondary.main' },
                }}
              />
              <Typography variant="h1" component="h1">
                담당자 로그인
              </Typography>
              <Typography variant="body2" color="text.secondary">
                접수된 동네 분리배출 불편 제보를 확인하고 처리 상태를 관리하는 실무 인박스입니다.
              </Typography>
            </Stack>

            {errorMessage && <Alert severity="error">{errorMessage}</Alert>}

            <Box component="form" onSubmit={handleSubmit} noValidate>
              <Stack spacing={2}>
                <TextField
                  label="담당자 아이디 (이메일)"
                  type="email"
                  value={adminId}
                  onChange={(e) => {
                    setAdminId(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  placeholder={DEMO ? DEMO.id : '이메일 입력'}
                  fullWidth
                  autoComplete="username"
                />
                <TextField
                  label="비밀번호"
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  placeholder="비밀번호 입력"
                  fullWidth
                  autoComplete="current-password"
                />
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  size="large"
                  disabled={isSubmitting}
                  fullWidth
                  sx={{ py: 1.25 }}
                >
                  {isSubmitting ? '로그인 중...' : '제보 관리 시작하기'}
                </Button>
              </Stack>
            </Box>

            {DEMO && (
              <>
                <Divider />

                <Stack spacing={1}>
                  <Button
                    type="button"
                    variant="outlined"
                    color="secondary"
                    size="medium"
                    startIcon={<AutoFixHighOutlinedIcon />}
                    onClick={handleDemoFill}
                    disabled={isSubmitting}
                    fullWidth
                  >
                    발표·시연용 데모 계정 자동 입력
                  </Button>
                  <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>
                    시연 계정: {DEMO.id} / {DEMO.pw}
                  </Typography>
                </Stack>
              </>
            )}
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
