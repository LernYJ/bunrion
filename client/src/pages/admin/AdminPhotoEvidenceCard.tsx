import { useState } from 'react';
import AttachFileOutlinedIcon from '@mui/icons-material/AttachFileOutlined';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import OpenInNewOutlinedIcon from '@mui/icons-material/OpenInNewOutlined';
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import PhotoLibraryOutlinedIcon from '@mui/icons-material/PhotoLibraryOutlined';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined';
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined';
import ZoomInOutlinedIcon from '@mui/icons-material/ZoomInOutlined';
import {
  Box,
  Button,
  ButtonBase,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import type { ReportPhoto, ReportPhotoSource } from '../../../../shared/types';
import { formatReportDateKst } from '../../mock/reports';
import { buildKakaoMapUrl } from '../../utils/locationPlatform';

export type AdminPhotoEvidenceCardProps = {
  photos: ReportPhoto[];
  reportId: number;
};

const PHOTO_SOURCE_META: Record<
  ReportPhotoSource,
  {
    label: string;
    bg: string;
    color: string;
    border: string;
  }
> = {
  camera: {
    label: '현장 직접 촬영',
    bg: '#ECFDF5',
    color: '#047857',
    border: '#A7F3D0',
  },
  exif: {
    label: 'EXIF 원본 확인',
    bg: '#EFF6FF',
    color: '#1D4ED8',
    border: '#BFDBFE',
  },
  manual: {
    label: '일반 첨부 · 위치 미포함',
    bg: '#F1F5F9',
    color: '#475569',
    border: '#CBD5E1',
  },
};

function renderSourceIcon(source: ReportPhotoSource) {
  if (source === 'camera') {
    return <PhotoCameraOutlinedIcon sx={{ fontSize: 14 }} />;
  }
  if (source === 'exif') {
    return <VerifiedOutlinedIcon sx={{ fontSize: 14 }} />;
  }
  return <AttachFileOutlinedIcon sx={{ fontSize: 14 }} />;
}

function hasPhotoCoords(photo: ReportPhoto): boolean {
  return (
    typeof photo.lat === 'number' &&
    Number.isFinite(photo.lat) &&
    typeof photo.lng === 'number' &&
    Number.isFinite(photo.lng)
  );
}

export function AdminPhotoEvidenceCard({ photos, reportId }: AdminPhotoEvidenceCardProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  if (!photos || photos.length === 0) {
    return null;
  }

  const selectedPhoto =
    selectedIndex !== null && photos[selectedIndex] ? photos[selectedIndex] : null;
  const selectedMeta = selectedPhoto ? PHOTO_SOURCE_META[selectedPhoto.source] : null;
  const selectedHasCoords = selectedPhoto ? hasPhotoCoords(selectedPhoto) : false;

  return (
    <Box>
      <Stack
        direction="row"
        spacing={0.75}
        useFlexGap
        sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1, flexWrap: 'wrap' }}
      >
        <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center' }}>
          <PhotoLibraryOutlinedIcon sx={{ fontSize: 18, color: 'primary.main' }} />
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
            현장 증빙 사진
          </Typography>
          <Chip
            label={`${photos.length}장`}
            size="small"
            className="tabular-nums"
            sx={{
              height: 20,
              fontSize: '0.72rem',
              fontWeight: 700,
              bgcolor: '#F1F5F9',
              color: '#334155',
            }}
          />
        </Stack>
        <Typography variant="caption" color="text.secondary">
          사진을 눌러 크게 확인할 수 있습니다.
        </Typography>
      </Stack>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            sm: 'repeat(2, minmax(0, 1fr))',
            md: 'repeat(3, minmax(0, 1fr))',
          },
          gap: 1.5,
        }}
      >
        {photos.map((photo, index) => {
          const sourceMeta = PHOTO_SOURCE_META[photo.source];
          const photoHasCoords = hasPhotoCoords(photo);
          const photoLabel = photo.fileName || `증빙 사진 ${index + 1}`;

          return (
            <Box
              key={`${photo.takenAt}-${index}`}
              sx={{
                borderRadius: 2,
                border: '1px solid #E2E8F0',
                bgcolor: '#FFFFFF',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <ButtonBase
                onClick={() => setSelectedIndex(index)}
                aria-label={`${photoLabel} 확대 보기`}
                sx={{
                  position: 'relative',
                  width: '100%',
                  aspectRatio: '4 / 3',
                  bgcolor: '#F1F5F9',
                  overflow: 'hidden',
                  display: 'block',
                  '&:hover .photo-zoom-hint': {
                    opacity: 1,
                  },
                }}
              >
                <Box
                  component="img"
                  src={photo.dataUrl}
                  alt={`신고 #${reportId} ${photoLabel}`}
                  sx={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: 'block',
                  }}
                />
                <Box
                  className="photo-zoom-hint"
                  sx={{
                    position: 'absolute',
                    right: 8,
                    bottom: 8,
                    px: 1,
                    py: 0.4,
                    borderRadius: 999,
                    bgcolor: 'rgba(15, 23, 42, 0.72)',
                    color: '#FFFFFF',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 0.4,
                    opacity: 0.9,
                    transition: 'opacity 150ms ease',
                  }}
                >
                  <ZoomInOutlinedIcon sx={{ fontSize: 15 }} />
                  <Typography variant="caption" sx={{ fontSize: '0.7rem', fontWeight: 600, color: '#FFFFFF' }}>
                    확대
                  </Typography>
                </Box>
              </ButtonBase>

              <Stack spacing={1} sx={{ p: 1.5, flex: 1 }}>
                <Stack
                  direction="row"
                  spacing={0.75}
                  useFlexGap
                  sx={{ alignItems: 'center', flexWrap: 'wrap' }}
                >
                  <Chip
                    icon={renderSourceIcon(photo.source)}
                    label={sourceMeta.label}
                    size="small"
                    sx={{
                      height: 22,
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      bgcolor: sourceMeta.bg,
                      color: sourceMeta.color,
                      border: '1px solid',
                      borderColor: sourceMeta.border,
                      '& .MuiChip-icon': {
                        color: sourceMeta.color,
                        ml: 0.75,
                      },
                    }}
                  />
                  <Chip
                    label={photo.watermarked ? '워터마크 적용' : '워터마크 미적용'}
                    size="small"
                    sx={{
                      height: 22,
                      fontSize: '0.7rem',
                      fontWeight: 600,
                      bgcolor: photo.watermarked ? '#F0FDF4' : '#F8FAFC',
                      color: photo.watermarked ? '#166534' : '#64748B',
                      border: '1px solid',
                      borderColor: photo.watermarked ? '#BBF7D0' : '#E2E8F0',
                    }}
                  />
                </Stack>

                <Stack spacing={0.5}>
                  <Stack direction="row" spacing={0.5} useFlexGap sx={{ alignItems: 'center' }}>
                    <ScheduleOutlinedIcon sx={{ fontSize: 14, color: 'text.secondary', flexShrink: 0 }} />
                    <Typography variant="caption" color="text.secondary" className="tabular-nums">
                      촬영 {formatReportDateKst(photo.takenAt)}
                    </Typography>
                  </Stack>

                  <Stack direction="row" spacing={0.5} useFlexGap sx={{ alignItems: 'flex-start' }}>
                    <PlaceOutlinedIcon
                      sx={{
                        fontSize: 14,
                        color: photoHasCoords || photo.address ? 'primary.main' : 'text.secondary',
                        mt: '2px',
                        flexShrink: 0,
                      }}
                    />
                    <Box sx={{ minWidth: 0 }}>
                      {photoHasCoords && typeof photo.lat === 'number' && typeof photo.lng === 'number' ? (
                        <Typography
                          variant="caption"
                          className="tabular-nums"
                          sx={{ display: 'block', color: 'text.primary', fontWeight: 600 }}
                        >
                          {photo.lat.toFixed(5)}, {photo.lng.toFixed(5)}
                        </Typography>
                      ) : null}
                      {photo.address ? (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {photo.address}
                        </Typography>
                      ) : !photoHasCoords ? (
                        <Typography variant="caption" color="text.secondary">
                          촬영 위치 정보 없음
                        </Typography>
                      ) : null}
                    </Box>
                  </Stack>
                </Stack>
              </Stack>
            </Box>
          );
        })}
      </Box>

      <Dialog
        open={selectedPhoto !== null}
        onClose={() => setSelectedIndex(null)}
        maxWidth="md"
        fullWidth
        aria-labelledby="admin-photo-zoom-dialog-title"
      >
        <DialogTitle
          id="admin-photo-zoom-dialog-title"
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
            py: 1.5,
            px: 2.5,
          }}
        >
          <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', minWidth: 0, flexWrap: 'wrap' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }} className="tabular-nums">
              신고 #{reportId} 증빙 사진 {selectedIndex !== null ? selectedIndex + 1 : ''}
            </Typography>
            {selectedMeta && selectedPhoto && (
              <Chip
                icon={renderSourceIcon(selectedPhoto.source)}
                label={selectedMeta.label}
                size="small"
                sx={{
                  height: 22,
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  bgcolor: selectedMeta.bg,
                  color: selectedMeta.color,
                  border: '1px solid',
                  borderColor: selectedMeta.border,
                  '& .MuiChip-icon': {
                    color: selectedMeta.color,
                    ml: 0.75,
                  },
                }}
              />
            )}
          </Stack>
          <IconButton
            size="small"
            aria-label="사진 확대 창 닫기"
            onClick={() => setSelectedIndex(null)}
          >
            <CloseOutlinedIcon fontSize="small" />
          </IconButton>
        </DialogTitle>

        <Divider />

        <DialogContent sx={{ p: { xs: 1.5, sm: 2.5 }, bgcolor: '#F8FAFC' }}>
          {selectedPhoto && (
            <Stack spacing={2}>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  bgcolor: '#0F172A',
                  borderRadius: 2,
                  overflow: 'hidden',
                  minHeight: 240,
                }}
              >
                <Box
                  component="img"
                  src={selectedPhoto.dataUrl}
                  alt={`신고 #${reportId} 확대 증빙 사진`}
                  sx={{
                    maxWidth: '100%',
                    maxHeight: '68vh',
                    objectFit: 'contain',
                    display: 'block',
                  }}
                />
              </Box>

              <Box
                sx={{
                  p: 1.75,
                  borderRadius: 2,
                  bgcolor: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                }}
              >
                <Stack spacing={1}>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1}
                    useFlexGap
                    sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
                  >
                    <Typography variant="body2" sx={{ fontWeight: 600 }} className="tabular-nums">
                      촬영 시각(KST): {formatReportDateKst(selectedPhoto.takenAt)}
                    </Typography>
                    <Chip
                      label={selectedPhoto.watermarked ? '워터마크 스탬프 적용' : '워터마크 스탬프 미적용'}
                      size="small"
                      sx={{
                        height: 22,
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        bgcolor: selectedPhoto.watermarked ? '#F0FDF4' : '#F8FAFC',
                        color: selectedPhoto.watermarked ? '#166534' : '#64748B',
                        border: '1px solid',
                        borderColor: selectedPhoto.watermarked ? '#BBF7D0' : '#E2E8F0',
                      }}
                    />
                  </Stack>

                  {selectedPhoto.fileName && (
                    <Typography variant="caption" color="text.secondary">
                      파일명: {selectedPhoto.fileName}
                    </Typography>
                  )}

                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1}
                    useFlexGap
                    sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
                  >
                    <Typography variant="body2" color="text.secondary" className="tabular-nums">
                      {selectedHasCoords &&
                      typeof selectedPhoto.lat === 'number' &&
                      typeof selectedPhoto.lng === 'number'
                        ? `촬영 위치: ${selectedPhoto.lat.toFixed(5)}, ${selectedPhoto.lng.toFixed(5)}${selectedPhoto.address ? ` (${selectedPhoto.address})` : ''}`
                        : selectedPhoto.address
                          ? `촬영 위치: ${selectedPhoto.address}`
                          : '촬영 위치: 정보 없음'}
                    </Typography>

                    {selectedHasCoords &&
                      typeof selectedPhoto.lat === 'number' &&
                      typeof selectedPhoto.lng === 'number' && (
                        <Button
                          component="a"
                          href={buildKakaoMapUrl(
                            `신고 #${reportId} 사진 위치`,
                            selectedPhoto.lat,
                            selectedPhoto.lng,
                            selectedPhoto.address,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          size="small"
                          variant="outlined"
                          color="primary"
                          endIcon={<OpenInNewOutlinedIcon fontSize="small" />}
                          sx={{
                            flexShrink: 0,
                            bgcolor: '#FFFFFF',
                            borderColor: '#A7F3D0',
                            color: '#047857',
                          }}
                        >
                          카카오맵으로 열기
                        </Button>
                      )}
                  </Stack>
                </Stack>
              </Box>
            </Stack>
          )}
        </DialogContent>

        <DialogActions sx={{ px: 2.5, py: 1.5 }}>
          <Button variant="outlined" color="inherit" onClick={() => setSelectedIndex(null)}>
            닫기
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
