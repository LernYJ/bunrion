import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import BrokenImageOutlinedIcon from '@mui/icons-material/BrokenImageOutlined';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import PhotoLibraryOutlinedIcon from '@mui/icons-material/PhotoLibraryOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import ZoomInOutlinedIcon from '@mui/icons-material/ZoomInOutlined';
import {
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';

export type AdminPhotoEvidenceCardProps = {
  photoUrls?: string[];
  photoCount?: number;
  reportId: number;
  onReloadPhotos?: () => Promise<void> | void;
  reloadingPhotos?: boolean;
};

type NormalizedPhoto = {
  key: string;
  src: string;
  label: string;
};

export function AdminPhotoEvidenceCard({
  photoUrls,
  photoCount,
  reportId,
  onReloadPhotos,
  reloadingPhotos = false,
}: AdminPhotoEvidenceCardProps) {
  const items = useMemo<NormalizedPhoto[]>(() => {
    if (!Array.isArray(photoUrls)) return [];
    return photoUrls
      .filter((url): url is string => typeof url === 'string' && url.trim().length > 0)
      .map((url, index) => ({
        key: `url-${index}-${url}`,
        src: url.trim(),
        label: `첨부 사진 ${index + 1}`,
      }));
  }, [photoUrls]);

  const expectedCount = items.length > 0 ? items.length : Math.max(0, photoCount ?? 0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [failedKeys, setFailedKeys] = useState<Record<string, boolean>>({});
  const [internalReloading, setInternalReloading] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const srcSignature = useMemo(() => items.map((item) => item.src).join('|'), [items]);

  useEffect(() => {
    setFailedKeys({});
  }, [srcSignature]);

  useEffect(() => {
    if (selectedIndex !== null && selectedIndex >= items.length) {
      setSelectedIndex(null);
    }
  }, [items.length, selectedIndex]);

  const isReloading = Boolean(reloadingPhotos || internalReloading);

  const markFailed = useCallback((key: string) => {
    setFailedKeys((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }, []);

  const handleReload = useCallback(async () => {
    if (isReloading) return;
    setFailedKeys({});
    if (!onReloadPhotos) return;

    setInternalReloading(true);
    try {
      await onReloadPhotos();
    } catch {
      // 상위 컴포넌트의 오류 안내 흐름을 따르고, 버튼 로딩 상태만 해제한다.
    } finally {
      if (mountedRef.current) {
        setInternalReloading(false);
      }
    }
  }, [isReloading, onReloadPhotos]);

  if (expectedCount === 0) {
    return null;
  }

  const selectedPhoto =
    selectedIndex !== null && items[selectedIndex] ? items[selectedIndex] : null;
  const selectedFailed = selectedPhoto ? !selectedPhoto.src || Boolean(failedKeys[selectedPhoto.key]) : false;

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
          <Typography variant="caption" color="text.secondary" className="tabular-nums" sx={{ fontWeight: 600 }}>
            첨부 사진 ({expectedCount}장)
          </Typography>
        </Stack>
        <Typography variant="caption" color="text.secondary">
          {items.length > 0 ? '사진을 눌러 크게 확인할 수 있습니다.' : '담당자 권한으로 다시 불러올 수 있습니다.'}
        </Typography>
      </Stack>

      {items.length === 0 ? (
        <Stack
          spacing={1.25}
          sx={{
            p: 2.5,
            borderRadius: 2,
            border: '1px solid #E2E8F0',
            bgcolor: '#F8FAFC',
            alignItems: 'center',
            textAlign: 'center',
          }}
        >
          <BrokenImageOutlinedIcon sx={{ fontSize: 28, color: '#94A3B8' }} />
          <Typography variant="body2" color="text.secondary">
            사진 {expectedCount}장이 첨부되어 있으나 임시 주소를 불러오지 못했습니다.
          </Typography>
          <Button
            size="small"
            variant="outlined"
            color="primary"
            disabled={isReloading}
            onClick={() => void handleReload()}
            startIcon={
              isReloading ? (
                <CircularProgress size={13} color="inherit" />
              ) : (
                <RefreshOutlinedIcon sx={{ fontSize: 16 }} />
              )
            }
          >
            {isReloading ? '불러오는 중...' : '사진 다시 불러오기'}
          </Button>
        </Stack>
      ) : (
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
          {items.map((photo, index) => {
            const isFailed = !photo.src || Boolean(failedKeys[photo.key]);

            return (
              <Box
                key={photo.key}
                sx={{
                  borderRadius: 2,
                  border: '1px solid #E2E8F0',
                  bgcolor: '#FFFFFF',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                {isFailed ? (
                  <Stack
                    spacing={1}
                    sx={{
                      aspectRatio: '4 / 3',
                      p: 2,
                      bgcolor: '#F8FAFC',
                      alignItems: 'center',
                      justifyContent: 'center',
                      textAlign: 'center',
                    }}
                  >
                    <BrokenImageOutlinedIcon sx={{ fontSize: 28, color: '#94A3B8' }} />
                    <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.45 }}>
                      사진 주소가 만료되었거나 불러오지 못했습니다.
                    </Typography>
                    <Button
                      size="small"
                      variant="outlined"
                      color="primary"
                      disabled={isReloading}
                      onClick={() => void handleReload()}
                      startIcon={
                        isReloading ? (
                          <CircularProgress size={13} color="inherit" />
                        ) : (
                          <RefreshOutlinedIcon sx={{ fontSize: 16 }} />
                        )
                      }
                      sx={{
                        bgcolor: '#FFFFFF',
                        borderColor: '#CBD5E1',
                        color: 'text.primary',
                        '&:hover': { bgcolor: '#F1F5F9', borderColor: '#94A3B8' },
                      }}
                    >
                      {isReloading ? '불러오는 중...' : '사진 다시 불러오기'}
                    </Button>
                  </Stack>
                ) : (
                  <ButtonBase
                    onClick={() => setSelectedIndex(index)}
                    aria-label={`${photo.label} 확대 보기`}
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
                      src={photo.src}
                      alt={`신고 #${reportId} ${photo.label}`}
                      onError={() => markFailed(photo.key)}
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
                      <Typography
                        variant="caption"
                        sx={{ fontSize: '0.7rem', fontWeight: 600, color: '#FFFFFF' }}
                      >
                        확대
                      </Typography>
                    </Box>
                  </ButtonBase>
                )}
              </Box>
            );
          })}
        </Box>
      )}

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
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }} className="tabular-nums">
            신고 #{reportId} 첨부 사진 {selectedIndex !== null ? selectedIndex + 1 : ''}
          </Typography>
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
          {selectedPhoto &&
            (selectedFailed ? (
              <Stack
                spacing={1.25}
                sx={{
                  minHeight: 240,
                  p: 3,
                  bgcolor: '#FFFFFF',
                  borderRadius: 2,
                  border: '1px solid #E2E8F0',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                }}
              >
                <BrokenImageOutlinedIcon sx={{ fontSize: 36, color: '#94A3B8' }} />
                <Typography variant="body2" color="text.secondary">
                  사진 주소가 만료되었거나 불러오지 못했습니다.
                </Typography>
                <Button
                  size="small"
                  variant="outlined"
                  color="primary"
                  disabled={isReloading}
                  onClick={() => void handleReload()}
                  startIcon={
                    isReloading ? (
                      <CircularProgress size={14} color="inherit" />
                    ) : (
                      <RefreshOutlinedIcon fontSize="small" />
                    )
                  }
                >
                  {isReloading ? '불러오는 중...' : '사진 다시 불러오기'}
                </Button>
              </Stack>
            ) : (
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
                  src={selectedPhoto.src}
                  alt={`신고 #${reportId} 확대 첨부 사진`}
                  onError={() => markFailed(selectedPhoto.key)}
                  sx={{
                    maxWidth: '100%',
                    maxHeight: '68vh',
                    objectFit: 'contain',
                    display: 'block',
                  }}
                />
              </Box>
            ))}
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
