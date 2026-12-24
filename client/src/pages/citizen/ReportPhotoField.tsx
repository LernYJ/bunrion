// 제보 사진 첨부 및 2-Track 촬영 로그(직접 촬영 / EXIF 원본 / 일반 첨부) + 경량 압축·스탬프 합성 컴포넌트

import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import MyLocationRoundedIcon from '@mui/icons-material/MyLocationRounded';
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import PhotoLibraryOutlinedIcon from '@mui/icons-material/PhotoLibraryOutlined';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Stack,
  Switch,
  Typography,
} from '@mui/material';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { ReportPhoto, ReportPhotoSource } from '../../../../shared/types';
import { reverseGeocodeKo } from '../../utils/locationPlatform';
import {
  MAX_PHOTOS,
  MAX_PHOTO_SIZE_MB,
  PHOTO_SOURCE_BADGE_STYLE,
  extractJpegExif,
  formatCoords,
  formatPhotoDateKst,
  generateDemoFieldSample,
  getCurrentPositionOptional,
  hasValidCoords,
  readFileAsDataUrl,
  renderPhotoDataUrl,
} from './photoMeta';

type InternalPhotoEntry = {
  id: number;
  rawDataUrl: string;
  photo: ReportPhoto;
};

export type PhotoLocationPayload = {
  lat: number;
  lng: number;
  address?: string;
  forceOverwrite?: boolean;
};

type ReportPhotoFieldProps = {
  photos: ReportPhoto[];
  onChange: (photos: ReportPhoto[]) => void;
  currentCoords?: { lat: number; lng: number };
  currentAddress?: string;
  onLocationFromPhoto?: (location: PhotoLocationPayload) => void;
};

export function ReportPhotoField({
  photos,
  onChange,
  currentCoords,
  currentAddress,
  onLocationFromPhoto,
}: ReportPhotoFieldProps) {
  const [entries, setEntries] = useState<InternalPhotoEntry[]>([]);
  const [watermarkEnabled, setWatermarkEnabled] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<ReportPhoto | null>(null);

  const cameraInput = useRef<HTMLInputElement>(null);
  const albumInput = useRef<HTMLInputElement>(null);
  const nextId = useRef(1);
  const entriesRef = useRef(entries);
  entriesRef.current = entries;

  // 부모 폼이 초기화되면 내부 원본 캐시도 비운다
  useEffect(() => {
    if (photos.length === 0 && entriesRef.current.length > 0) {
      setEntries([]);
    }
  }, [photos.length]);

  const commitEntries = (next: InternalPhotoEntry[]) => {
    setEntries(next);
    onChange(next.map((item) => item.photo));
  };

  const handleToggleWatermark = async (checked: boolean) => {
    setWatermarkEnabled(checked);
    const current = entriesRef.current;
    if (current.length === 0) return;

    setBusy(true);
    try {
      const rerendered = await Promise.all(
        current.map(async (entry) => {
          const nextDataUrl = await renderPhotoDataUrl(entry.rawDataUrl, {
            watermark: checked,
            takenAt: entry.photo.takenAt,
            lat: entry.photo.lat,
            lng: entry.photo.lng,
            address: entry.photo.address,
            source: entry.photo.source,
          });
          return {
            ...entry,
            photo: {
              ...entry.photo,
              dataUrl: nextDataUrl,
              watermarked: checked,
            },
          };
        }),
      );
      commitEntries(rerendered);
    } finally {
      setBusy(false);
    }
  };

  const notifyLocation = (
    lat: number,
    lng: number,
    explicitAddress?: string,
    forceOverwrite = false,
  ) => {
    if (!onLocationFromPhoto) return;
    onLocationFromPhoto({
      lat,
      lng,
      ...(explicitAddress?.trim() ? { address: explicitAddress.trim() } : {}),
      ...(forceOverwrite ? { forceOverwrite: true } : {}),
    });
  };

  const processFiles = async (files: File[], mode: 'camera' | 'album') => {
    if (files.length === 0) return;

    const room = MAX_PHOTOS - entriesRef.current.length;
    const images = files.filter((f) => f.type.startsWith('image/'));
    const small = images.filter((f) => f.size <= MAX_PHOTO_SIZE_MB * 1024 * 1024);
    const accepted = small.slice(0, Math.max(0, room));

    if (images.length < files.length) setError('사진 파일만 올릴 수 있어요.');
    else if (small.length < images.length) setError(`사진 한 장은 ${MAX_PHOTO_SIZE_MB}MB 이하만 올릴 수 있어요.`);
    else if (accepted.length < small.length) setError(`사진은 최대 ${MAX_PHOTOS}장까지 올릴 수 있어요.`);
    else setError(null);

    if (accepted.length === 0) return;

    setBusy(true);
    try {
      const liveGps =
        mode === 'camera'
          ? (await getCurrentPositionOptional()) ??
            (hasValidCoords(currentCoords?.lat, currentCoords?.lng) ? currentCoords! : null)
          : null;

      // 카메라 실시간 GPS 좌표가 확보됐고 주소가 비어 있으면 스탬프·콜백 전에 역지오코딩을 먼저 수행
      let cameraResolvedAddress = currentAddress?.trim() || undefined;
      if (mode === 'camera' && liveGps && hasValidCoords(liveGps.lat, liveGps.lng) && !cameraResolvedAddress) {
        const resolved = await reverseGeocodeKo(liveGps.lat, liveGps.lng);
        if (resolved?.trim()) {
          cameraResolvedAddress = resolved.trim();
        }
      }

      const added: InternalPhotoEntry[] = [];
      let detectedLocation: PhotoLocationPayload | null = null;

      for (const file of accepted) {
        const rawDataUrl = await readFileAsDataUrl(file);
        let takenAt: string;
        let lat: number | undefined;
        let lng: number | undefined;
        let address: string | undefined;
        let source: ReportPhotoSource;

        if (mode === 'camera') {
          source = 'camera';
          takenAt = new Date().toISOString();
          if (liveGps && hasValidCoords(liveGps.lat, liveGps.lng)) {
            lat = liveGps.lat;
            lng = liveGps.lng;
            address = cameraResolvedAddress;
          }
        } else {
          const exif = await extractJpegExif(file);
          const hasExifGps = hasValidCoords(exif.lat, exif.lng);
          if (exif.takenAt || hasExifGps) {
            source = 'exif';
            takenAt = exif.takenAt ?? new Date(file.lastModified || Date.now()).toISOString();
            if (hasExifGps) {
              lat = exif.lat;
              lng = exif.lng;
              const resolved = await reverseGeocodeKo(lat!, lng!);
              if (resolved?.trim()) {
                address = resolved.trim();
              }
            }
          } else {
            // 위치 정보 없는 일반 앨범 사진은 억지 좌표를 넣지 않고 투명하게 구분한다
            source = 'manual';
            takenAt = new Date(file.lastModified || Date.now()).toISOString();
          }
        }

        const dataUrl = await renderPhotoDataUrl(rawDataUrl, {
          watermark: watermarkEnabled,
          takenAt,
          lat,
          lng,
          address,
          source,
        });

        const photo: ReportPhoto = {
          dataUrl,
          fileName: file.name,
          takenAt,
          ...(hasValidCoords(lat, lng) ? { lat, lng } : {}),
          ...(address ? { address } : {}),
          source,
          watermarked: watermarkEnabled,
        };

        added.push({ id: nextId.current++, rawDataUrl, photo });

        if (!detectedLocation && hasValidCoords(lat, lng)) {
          detectedLocation = { lat: lat!, lng: lng!, address };
        }
      }

      commitEntries([...entriesRef.current, ...added]);

      if (detectedLocation) {
        notifyLocation(detectedLocation.lat, detectedLocation.lng, detectedLocation.address);
      }
    } catch {
      setError('사진을 처리하는 중 문제가 생겼어요. 다른 사진으로 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = (mode: 'camera' | 'album') => (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ''; // 같은 사진을 다시 골라도 onChange가 동작하도록 비운다
    void processFiles(files, mode);
  };

  const handleAddDemoSample = async () => {
    if (entriesRef.current.length >= MAX_PHOTOS) {
      setError(`사진은 최대 ${MAX_PHOTOS}장까지 올릴 수 있어요.`);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const sample = await generateDemoFieldSample({
        watermark: watermarkEnabled,
      });
      commitEntries([
        ...entriesRef.current,
        { id: nextId.current++, rawDataUrl: sample.rawDataUrl, photo: sample.photo },
      ]);
      if (hasValidCoords(sample.photo.lat, sample.photo.lng)) {
        notifyLocation(sample.photo.lat!, sample.photo.lng!, sample.photo.address);
      }
    } catch {
      setError('시연용 샘플 사진을 생성하지 못했어요.');
    } finally {
      setBusy(false);
    }
  };

  const remove = (id: number) => {
    commitEntries(entriesRef.current.filter((item) => item.id !== id));
    setError(null);
  };

  const full = entries.length >= MAX_PHOTOS;

  return (
    <Box>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 1 }}
      >
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          사진 (선택, 최대 {MAX_PHOTOS}장)
        </Typography>
        <FormControlLabel
          control={
            <Switch
              size="small"
              checked={watermarkEnabled}
              onChange={(e) => void handleToggleWatermark(e.target.checked)}
              disabled={busy}
            />
          }
          label={
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
              사진 하단에 촬영 시각·위치 스탬프 합성
            </Typography>
          }
          sx={{ m: 0 }}
        />
      </Stack>

      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <Button
          type="button"
          variant="outlined"
          startIcon={<PhotoCameraOutlinedIcon />}
          onClick={() => cameraInput.current?.click()}
          disabled={full || busy}
        >
          사진 찍기
        </Button>
        <Button
          type="button"
          variant="outlined"
          startIcon={<PhotoLibraryOutlinedIcon />}
          onClick={() => albumInput.current?.click()}
          disabled={full || busy}
        >
          앨범에서 고르기
        </Button>
        <Button
          type="button"
          variant="outlined"
          color="secondary"
          startIcon={busy ? <CircularProgress size={16} /> : <ScienceOutlinedIcon />}
          onClick={() => void handleAddDemoSample()}
          disabled={full || busy}
        >
          PC 시연용 현장촬영 샘플 추가
        </Button>
      </Stack>

      {/* capture: 휴대폰에서는 카메라가 바로 열린다. PC에서는 파일 선택 창이 열린다. */}
      <input
        ref={cameraInput}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={handleFileChange('camera')}
      />
      <input
        ref={albumInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={handleFileChange('album')}
      />

      {entries.length > 0 && (
        <Box
          sx={{
            mt: 1.5,
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(3, minmax(0, 1fr))',
            },
            gap: 1.5,
          }}
        >
          {entries.map((entry, index) => {
            const badge = PHOTO_SOURCE_BADGE_STYLE[entry.photo.source];
            const hasCoords = hasValidCoords(entry.photo.lat, entry.photo.lng);
            const isApplied =
              hasCoords &&
              hasValidCoords(currentCoords?.lat, currentCoords?.lng) &&
              Math.abs(entry.photo.lat! - currentCoords!.lat) < 0.0001 &&
              Math.abs(entry.photo.lng! - currentCoords!.lng) < 0.0001;
            return (
              <Box
                key={entry.id}
                sx={{
                  borderRadius: 2,
                  overflow: 'hidden',
                  border: '1px solid',
                  borderColor: 'divider',
                  bgcolor: 'background.paper',
                }}
              >
                <Box sx={{ position: 'relative', aspectRatio: '4 / 3', bgcolor: 'background.default' }}>
                  <Box
                    component="img"
                    src={entry.photo.dataUrl}
                    alt={`첨부 사진 ${index + 1}`}
                    onClick={() => setPreviewPhoto(entry.photo)}
                    sx={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: 'block',
                      cursor: 'pointer',
                    }}
                  />
                  <IconButton
                    size="small"
                    aria-label={`첨부 사진 ${index + 1} 삭제`}
                    onClick={() => remove(entry.id)}
                    sx={{
                      position: 'absolute',
                      top: 6,
                      right: 6,
                      p: 0.35,
                      bgcolor: 'rgba(15, 23, 42, 0.65)',
                      color: '#FFFFFF',
                      '&:hover': { bgcolor: 'rgba(15, 23, 42, 0.85)' },
                    }}
                  >
                    <CloseRoundedIcon fontSize="small" />
                  </IconButton>
                </Box>

                <Stack spacing={0.5} sx={{ p: 1.25 }}>
                  <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                    <Chip
                      label={badge.shortLabel}
                      size="small"
                      sx={{
                        height: 22,
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        bgcolor: badge.bg,
                        color: badge.color,
                      }}
                    />
                    {entry.photo.watermarked && (
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                        스탬프됨
                      </Typography>
                    )}
                  </Stack>

                  <Typography
                    variant="caption"
                    color="text.primary"
                    sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 500 }}
                  >
                    {formatPhotoDateKst(entry.photo.takenAt)} KST
                  </Typography>

                  <Stack direction="row" spacing={0.4} sx={{ alignItems: 'center', minWidth: 0 }}>
                    <LocationOnOutlinedIcon
                      sx={{
                        fontSize: 13,
                        color: hasCoords ? 'primary.main' : 'text.disabled',
                        flexShrink: 0,
                      }}
                    />
                    <Typography
                      variant="caption"
                      color={hasCoords ? 'text.secondary' : 'text.disabled'}
                      noWrap
                      sx={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {hasCoords ? formatCoords(entry.photo.lat!, entry.photo.lng!) : '위치 미포함'}
                    </Typography>
                  </Stack>

                  {hasCoords && onLocationFromPhoto && (
                    <Button
                      type="button"
                      size="small"
                      variant={isApplied ? 'text' : 'outlined'}
                      disabled={isApplied}
                      startIcon={
                        isApplied ? (
                          <CheckRoundedIcon sx={{ fontSize: 14 }} />
                        ) : (
                          <MyLocationRoundedIcon sx={{ fontSize: 14 }} />
                        )
                      }
                      onClick={() =>
                        notifyLocation(entry.photo.lat!, entry.photo.lng!, entry.photo.address, true)
                      }
                      sx={{
                        mt: 0.5,
                        py: 0.25,
                        px: 1,
                        fontSize: '0.72rem',
                        justifyContent: 'center',
                        ...(isApplied
                          ? {
                              bgcolor: 'primary.light',
                              '&.Mui-disabled': {
                                color: 'primary.dark',
                                bgcolor: 'primary.light',
                              },
                            }
                          : {}),
                      }}
                    >
                      {isApplied ? '제보 위치 적용됨' : '제보 위치로 적용'}
                    </Button>
                  )}
                </Stack>
              </Box>
            );
          })}
        </Box>
      )}

      {error && (
        <Alert severity="warning" sx={{ mt: 1.5 }}>
          {error}
        </Alert>
      )}

      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
        직접 촬영 시 현재 시각·GPS를, 앨범 사진은 EXIF 원본 메타를 자동 확인하며 긴 변 960px 이하로 압축해 담당자에게 함께 전달해요.
      </Typography>

      {/* 첨부 사진 미리보기 확대 모달 */}
      <Dialog open={previewPhoto !== null} onClose={() => setPreviewPhoto(null)} maxWidth="md" fullWidth>
        {previewPhoto && (
          <>
            <DialogTitle
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                py: 1.5,
              }}
            >
              {previewPhoto.fileName || '첨부 사진 미리보기'}
              <IconButton aria-label="미리보기 닫기" size="small" onClick={() => setPreviewPhoto(null)}>
                <CloseRoundedIcon />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers sx={{ textAlign: 'center', bgcolor: 'background.default' }}>
              <Box
                component="img"
                src={previewPhoto.dataUrl}
                alt="첨부 사진 확대"
                sx={{ maxWidth: '100%', maxHeight: '70vh', borderRadius: 1 }}
              />
            </DialogContent>
          </>
        )}
      </Dialog>
    </Box>
  );
}
