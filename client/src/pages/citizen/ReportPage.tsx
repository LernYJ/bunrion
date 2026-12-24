// 화면 3 · 제보하기 (/report)
// 배치: 종류 → 원터치 상황 칩 + 내용 → 사진(촬영 로그·스탬프) → 위치(주소 검색·GPS·지도·관할구) → 제출

import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import {
  Alert,
  Box,
  Button,
  Chip,
  Card,
  CardContent,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState, type FormEvent } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import {
  REPORT_TYPES,
  type Report,
  type ReportPhoto,
  type ReportType,
} from '../../../../shared/types';
import { createReport } from '../../api/reports';
import { detectDaejeonDistrict } from '../../utils/locationPlatform';
import { errorMessage } from './apiHelpers';
import { saveMyReportId } from './myReportStorage';
import { ReportLocationField, type LocationUpdate } from './ReportLocationField';
import { ReportPhotoField, type PhotoLocationPayload } from './ReportPhotoField';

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

function isReportType(value: string | null): value is ReportType {
  return value !== null && (REPORT_TYPES as string[]).includes(value);
}

/** 한국어 받침 여부에 따라 자연스러운 조사('이'/'가')를 붙인다 */
function subjectParticle(word: string): '이' | '가' {
  const last = word.trim().charCodeAt(word.trim().length - 1);
  if (last >= 0xac00 && last <= 0xd7a3) {
    return (last - 0xac00) % 28 === 0 ? '가' : '이';
  }
  return '이';
}

function buildInitialContent(itemName: string | null, initialType: ReportType): string {
  const trimmed = itemName?.trim();
  if (!trimmed) return '';
  if (initialType === '오배출') {
    return `${trimmed}${subjectParticle(trimmed)} 잘못 배출되어 있어요.`;
  }
  return `${trimmed} 관련 제보입니다.`;
}

type PhotoLocationNotice =
  | {
      kind: 'auto';
      label: string;
    }
  | {
      kind: 'manual-kept';
      label: string;
      location: { lat: number; lng: number; address?: string };
    };

function formatPhotoLocationLabel(location: { lat: number; lng: number; address?: string }): string {
  const trimmed = location.address?.trim();
  if (trimmed) return trimmed;
  return `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`;
}

export function ReportPage() {
  const [searchParams] = useSearchParams();
  const queryType = searchParams.get('type');
  const queryItem = searchParams.get('item');
  const initialType: ReportType = isReportType(queryType) ? queryType : '무단투기';

  const [type, setType] = useState<ReportType>(initialType);
  const [content, setContent] = useState(() => buildInitialContent(queryItem, initialType));
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | undefined>(undefined);
  const [addressSource, setAddressSource] = useState<'empty' | 'photo' | 'manual'>('empty');
  const [photoLocationNotice, setPhotoLocationNotice] = useState<PhotoLocationNotice | null>(null);
  const [photos, setPhotos] = useState<ReportPhoto[]>([]);
  const [touched, setTouched] = useState({ content: false, address: false });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Report | null>(null);

  // 서버가 공백만 있는 값도 거부하므로 화면에서도 trim 기준으로 막는다 (shared/API.md 3번).
  const contentEmpty = content.trim().length === 0;
  const addressEmpty = address.trim().length === 0;
  const canSubmit = !contentEmpty && !addressEmpty && !submitting;

  const handleSituationChip = (phrase: string) => {
    setContent((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return phrase;
      if (trimmed.includes(phrase)) return prev;
      return `${trimmed}\n${phrase}`;
    });
  };

  const handleAddressChange = (nextAddress: string) => {
    setAddress(nextAddress);
    if (nextAddress.trim().length === 0) {
      setAddressSource('empty');
      setPhotoLocationNotice(null);
    } else {
      setAddressSource('manual');
      setPhotoLocationNotice((prev) => (prev?.kind === 'auto' ? null : prev));
    }
  };

  const handleLocationChange = (next: LocationUpdate) => {
    setCoords({ lat: next.lat, lng: next.lng });
    if (next.address && next.address.trim()) {
      setAddress(next.address.trim());
      setAddressSource('manual');
    }
    setPhotoLocationNotice((prev) => (prev?.kind === 'auto' ? null : prev));
  };

  const handleLocationFromPhoto = (next: PhotoLocationPayload) => {
    const label = formatPhotoLocationLabel(next);
    const hasManualAddress = address.trim().length > 0 && addressSource === 'manual';

    if (!next.forceOverwrite && hasManualAddress) {
      setPhotoLocationNotice({
        kind: 'manual-kept',
        label,
        location: { lat: next.lat, lng: next.lng, address: next.address },
      });
      return;
    }

    setCoords({ lat: next.lat, lng: next.lng });
    if (next.address && next.address.trim()) {
      setAddress(next.address.trim());
      setAddressSource('photo');
    } else if (address.trim().length === 0) {
      setAddressSource('empty');
    } else {
      setAddressSource('photo');
    }
    setPhotoLocationNotice({ kind: 'auto', label });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setTouched({ content: true, address: true });
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const report = await createReport({
        type,
        content: content.trim(),
        address: address.trim(),
        ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
        ...(photos.length > 0 ? { photos } : {}),
      });
      saveMyReportId(report.id);
      setCreated(report);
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
    setAddressSource('empty');
    setPhotoLocationNotice(null);
    setPhotos([]);
    setTouched({ content: false, address: false });
    setError(null);
    setCreated(null);
  };

  if (created) {
    const createdDistrict = detectDaejeonDistrict(created.address).district;
    return (
      <Card>
        <CardContent sx={{ p: { xs: 3, sm: 5 }, textAlign: 'center' }}>
          <CheckCircleRoundedIcon sx={{ color: 'primary.main', fontSize: 56, mb: 1 }} />
          <Typography variant="h1" gutterBottom>
            제보가 접수됐어요
          </Typography>
          <Typography color="text.secondary">
            이 브라우저의 &lsquo;내 제보&rsquo; 보관함에 자동으로 저장됐어요. 아래 번호로도 언제든 조회할 수 있어요.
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

          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ justifyContent: 'center', flexWrap: 'wrap', mb: 3 }}
          >
            <Chip label={created.type} size="small" variant="outlined" />
            {createdDistrict && (
              <Chip
                label={`관할: 대전 ${createdDistrict}`}
                size="small"
                sx={{ bgcolor: 'primary.light', color: 'primary.dark', fontWeight: 600 }}
              />
            )}
            {typeof created.lat === 'number' && typeof created.lng === 'number' && (
              <Chip label="위치 핀 포함" size="small" variant="outlined" />
            )}
            {created.photos && created.photos.length > 0 && (
              <Chip label={`사진 ${created.photos.length}장 첨부`} size="small" variant="outlined" />
            )}
          </Stack>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ justifyContent: 'center' }}>
            <Button component={RouterLink} to={`/my-report?id=${created.id}`} variant="contained">
              처리 상태 보기
            </Button>
            <Button component={RouterLink} to="/my-report" variant="outlined">
              내 제보 보관함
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

      {queryItem?.trim() && (
        <Alert severity="info">
          <strong>{queryItem.trim()}</strong> 품목 상세에서 연결된 제보예요. 내용을 확인하고 위치만 지정해 주세요.
        </Alert>
      )}

      <Card>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Stack component="form" spacing={3} onSubmit={handleSubmit} noValidate>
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
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1, fontWeight: 600 }}>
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

            <ReportPhotoField
              photos={photos}
              onChange={setPhotos}
              currentCoords={coords}
              currentAddress={address}
              onLocationFromPhoto={handleLocationFromPhoto}
            />

            {photoLocationNotice?.kind === 'auto' && (
              <Alert severity="success">
                사진 촬영 위치({photoLocationNotice.label})로 아래 주소와 지도 핀을 자동 입력했어요. 지도 핀을 움직여 미세 조정할 수 있어요.
              </Alert>
            )}

            {photoLocationNotice?.kind === 'manual-kept' && (
              <Alert
                severity="info"
                action={
                  <Button
                    type="button"
                    color="inherit"
                    size="small"
                    onClick={() =>
                      handleLocationFromPhoto({
                        ...photoLocationNotice.location,
                        forceOverwrite: true,
                      })
                    }
                    sx={{ whiteSpace: 'nowrap', fontWeight: 700 }}
                  >
                    이 사진 위치로 변경
                  </Button>
                }
              >
                사진에서 촬영 위치({photoLocationNotice.label})가 확인됐어요. 현재 입력된 주소를 유지 중입니다.
              </Alert>
            )}

            <ReportLocationField
              address={address}
              lat={coords?.lat}
              lng={coords?.lng}
              onAddressChange={handleAddressChange}
              onLocationChange={handleLocationChange}
              onAddressBlur={() => setTouched((t) => ({ ...t, address: true }))}
              error={touched.address && addressEmpty}
              helperText={touched.address && addressEmpty ? '주소를 입력해 주세요.' : undefined}
            />

            {error && <Alert severity="error">{error}</Alert>}

            <Button type="submit" variant="contained" size="large" disabled={!canSubmit}>
              {submitting ? '제출 중…' : '제보 제출'}
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
}
