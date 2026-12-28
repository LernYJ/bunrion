// 화면 3 · 제보하기 (/report)
// 배치: 종류 → 내용 → 주소 → 제출. 제출 후 제보 번호를 크게 표시 (docs/design-guide.md 5장)
// 품목 상세에서 /report?type=오배출&item=품목이름 으로 들어오면 종류와 내용을 미리 채운다.

import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState, type FormEvent } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { ADDRESS_NOT_SPECIFIC, isSpecificAddress } from '../../../../shared/address';
import { REPORT_TYPES, type Report, type ReportType } from '../../../../shared/types';
import { createReport } from '../../api/reports';
import { errorMessage } from './apiHelpers';
import { ReportLocationField, type LocationUpdate } from './ReportLocationField';
import { ReportPhotoField } from './ReportPhotoField';
import { saveReport } from './reportArchive';

export function ReportPage() {
  const [searchParams] = useSearchParams();
  // 주소의 값은 처음 열 때 한 번만 쓴다. 그 뒤에는 사용자가 고친 내용을 덮어쓰지 않는다.
  const [type, setType] = useState<ReportType>(
    () => REPORT_TYPES.find((option) => option === searchParams.get('type')) ?? '무단투기',
  );
  const [content, setContent] = useState(() => {
    const itemName = searchParams.get('item')?.trim();
    return itemName ? `'${itemName}' 품목이 잘못 배출되어 있어요.` : '';
  });
  const [address, setAddress] = useState('');
  // GPS·지도 핀으로 실제로 얻은 좌표만 담는다. 못 얻었으면 undefined → lat, lng를 보내지 않는다 (shared/API.md 3번).
  const [coords, setCoords] = useState<{ lat: number; lng: number } | undefined>(undefined);
  const [photoIds, setPhotoIds] = useState<string[]>([]);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [touched, setTouched] = useState({ content: false, address: false });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Report | null>(null);

  // 서버가 공백만 있는 값도 거부하므로 화면에서도 trim 기준으로 막는다 (shared/API.md 3번).
  const contentEmpty = content.trim().length === 0;
  const addressEmpty = address.trim().length === 0;
  // 핀이 있으면 주소가 짧아도 찾아갈 수 있다. 핀이 없으면 번지까지 필요하다 (shared/address.ts, 서버와 같은 규칙)
  const addressProblem = addressEmpty
    ? '주소를 입력해 주세요.'
    : !coords && !isSpecificAddress(address)
      ? ADDRESS_NOT_SPECIFIC
      : null;
  const canSubmit = !contentEmpty && !addressProblem && !submitting && !photoUploading;

  // 주소를 직접 고치면 좌표와 주소가 어긋날 수 있으므로 좌표를 지운다.
  const handleAddressChange = (nextAddress: string) => {
    setAddress(nextAddress);
    setCoords(undefined);
  };

  // GPS·핀·도로명 검색으로 좌표를 얻었을 때. 주소도 함께 오면 주소 칸을 채운다.
  const handleLocationChange = (next: LocationUpdate) => {
    setCoords({ lat: next.lat, lng: next.lng });
    if (next.address?.trim()) setAddress(next.address.trim());
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setTouched({ content: true, address: true });
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const response = await createReport({
        type,
        content: content.trim(),
        address: address.trim(),
        ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
        ...(photoIds.length > 0 ? { photoIds } : {}),
      });
      saveReport(response); // 내 제보 목록에 보이도록 번호와 viewToken을 이 브라우저에 저장한다
      setCreated(response);
    } catch (err) {
      setError(errorMessage(err)); // 서버 오류 문구를 그대로 보여 준다
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setType('무단투기');
    setContent('');
    setAddress('');
    setCoords(undefined);
    setPhotoIds([]);
    setTouched({ content: false, address: false });
    setError(null);
    setCreated(null);
  };

  if (created) {
    return (
      <Card>
        <CardContent sx={{ p: { xs: 3, sm: 5 }, textAlign: 'center' }}>
          <CheckCircleRoundedIcon sx={{ color: 'primary.main', fontSize: 56, mb: 1 }} />
          <Typography variant="h1" gutterBottom>
            제보가 접수됐어요
          </Typography>
          <Typography color="text.secondary">
            처리 상태를 확인할 때 아래 번호가 필요해요. 꼭 기억해 두세요.
          </Typography>

          <Box
            sx={{
              my: 3,
              mx: 'auto',
              maxWidth: 240,
              py: 2,
              borderRadius: 2,
              bgcolor: 'primary.light',
            }}
          >
            <Typography variant="body2" sx={{ color: 'primary.dark' }}>
              제보 번호
            </Typography>
            <Typography sx={{ fontSize: '2.5rem', fontWeight: 700, color: 'primary.dark', lineHeight: 1.2 }}>
              {created.id}
            </Typography>
          </Box>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ justifyContent: 'center' }}>
            <Button component={RouterLink} to={`/my-report?id=${created.id}`} variant="contained">
              처리 상태 보기
            </Button>
            <Button variant="outlined" onClick={reset}>
              새 제보 작성
            </Button>
          </Stack>
        </CardContent>
      </Card>
    );
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h1" gutterBottom>
          제보하기
        </Typography>
        <Typography color="text.secondary">
          무단투기, 오배출, 수거누락처럼 동네에서 본 쓰레기 문제를 알려 주세요. 구청 담당자에게 바로 전달돼요.
        </Typography>
      </Box>

      <Card>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Stack component="form" spacing={2.5} onSubmit={handleSubmit} noValidate>
            <TextField
              select
              label="종류"
              value={type}
              onChange={(e) => setType(e.target.value as ReportType)}
              fullWidth
            >
              {REPORT_TYPES.map((option) => (
                <MenuItem key={option} value={option}>
                  {option}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              label="내용"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, content: true }))}
              placeholder="어떤 상황인지 적어 주세요."
              multiline
              minRows={4}
              required
              fullWidth
              error={touched.content && contentEmpty}
              helperText={touched.content && contentEmpty ? '신고 내용을 입력해 주세요.' : ' '}
            />

            <ReportLocationField
              address={address}
              lat={coords?.lat}
              lng={coords?.lng}
              onAddressChange={handleAddressChange}
              onLocationChange={handleLocationChange}
              onClearLocation={() => setCoords(undefined)}
              onAddressBlur={() => setTouched((t) => ({ ...t, address: true }))}
              error={touched.address && addressProblem !== null}
              helperText={(touched.address && addressProblem) || ' '}
            />

            <ReportPhotoField
              onUploadedPhotoIdsChange={setPhotoIds}
              onUploadingChange={setPhotoUploading}
              disabled={submitting}
            />

            {error && <Alert severity="error">{error}</Alert>}

            <Button type="submit" variant="contained" size="large" disabled={!canSubmit}>
              {submitting ? '제출 중…' : photoUploading ? '사진 올리는 중…' : '제보 제출'}
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
}
