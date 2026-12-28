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
  Chip,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState, type FormEvent } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { isSpecificAddress } from '../../../../shared/address';
import { REPORT_TYPES, type Report, type ReportType } from '../../../../shared/types';
import { createReport } from '../../api/reports';
import { errorMessage } from './apiHelpers';
import { ReportLocationField, type LocationUpdate } from './ReportLocationField';
import { ReportPhotoField } from './ReportPhotoField';
import { saveReport } from './reportArchive';

const QUICK_SITUATION_CHIPS: Record<ReportType, readonly string[]> = {
  무단투기: [
    '골목에 대형 쓰레기가 쌓여 있어요',
    '종량제 봉투 없이 버려졌어요',
    '인도 통행을 방해하고 있어요',
    '악취가 심하고 벌레가 생겼어요',
  ],
  오배출: [
    '음식물 쓰레기가 섞여 있어요',
    '재활용품에 이물질이 묻어 있어요',
    '배출 요일·시간을 지키지 않았어요',
    '전용 수거함이 아닌 곳에 버려졌어요',
  ],
  수거누락: [
    '이틀째 수거되지 않았어요',
    '수거함 주변이 가득 넘쳐요',
    '종량제 봉투만 두고 갔어요',
    '대형폐기물 스티커 부착분 미수거',
  ],
  기타: [
    '수거함이 파손·훼손되었어요',
    '분리배출 안내표지가 떨어졌어요',
    '배출 장소가 불분명해요',
    '반복 민원 발생 구역이에요',
  ],
};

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
    ? '위 버튼으로 주소를 넣어 주세요.'
    : !coords && !isSpecificAddress(address)
      ? '번지까지 있는 주소가 필요해요. 도로명 주소 찾기로 고르거나 지도에 핀을 찍어 주세요.'
      : null;
  // 버튼으로 넣은 주소는 칸을 떠나는 동작(blur)이 없으므로, 주소가 있는데 부족하면 바로 알려 준다
  const showAddressProblem = addressProblem !== null && (touched.address || !addressEmpty);
  const canSubmit = !contentEmpty && !addressProblem && !submitting && !photoUploading;

  const handleSituationChip = (phrase: string) => {
    setContent((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return phrase;
      if (trimmed.includes(phrase)) return prev;
      return `${trimmed}\n${phrase}`;
    });
  };

  // 주소가 바뀌면 옛 좌표와 어긋날 수 있으므로 좌표를 지운다.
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

            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75, fontWeight: 600 }}>
                자주 쓰는 현장 상황 (눌러서 내용에 추가)
              </Typography>
              <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap', mb: 1.5 }}>
                {QUICK_SITUATION_CHIPS[type].map((phrase) => {
                  const selected = content.includes(phrase);
                  return (
                    <Chip
                      key={phrase}
                      label={phrase}
                      size="small"
                      clickable
                      onClick={() => handleSituationChip(phrase)}
                      variant={selected ? 'filled' : 'outlined'}
                      sx={
                        selected
                          ? {
                              bgcolor: 'primary.light',
                              color: 'primary.dark',
                              fontWeight: 600,
                              border: '1px solid',
                              borderColor: 'primary.main',
                            }
                          : { borderColor: 'divider', color: 'text.secondary' }
                      }
                    />
                  );
                })}
              </Stack>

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
            </Box>

            <ReportLocationField
              address={address}
              lat={coords?.lat}
              lng={coords?.lng}
              onAddressChange={handleAddressChange}
              onLocationChange={handleLocationChange}
              onClearLocation={() => setCoords(undefined)}
              onAddressBlur={() => setTouched((t) => ({ ...t, address: true }))}
              error={showAddressProblem}
              helperText={showAddressProblem ? addressProblem : '건물 뒤편, 전봇대 옆처럼 자세한 위치는 내용에 적어 주세요.'}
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
