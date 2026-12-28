import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import PhotoLibraryOutlinedIcon from '@mui/icons-material/PhotoLibraryOutlined';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { MAX_REPORT_PHOTOS } from '../../../../shared/types';
import { uploadPhoto } from '../../api/photos';
import { resizePhotoToJpeg } from '../../utils/photoResize';
import { errorMessage } from './apiHelpers';

type PhotoUploadStatus = 'uploading' | 'done' | 'error';

type PhotoItem = {
  id: number;
  file: File;
  url: string;
  status: PhotoUploadStatus;
  photoId?: string;
  errorMessage?: string;
};

type ReportPhotoFieldProps = {
  onUploadedPhotoIdsChange?: (photoIds: string[]) => void;
  onUploadingChange?: (uploading: boolean) => void;
  disabled?: boolean;
};

export function ReportPhotoField({
  onUploadedPhotoIdsChange,
  onUploadingChange,
  disabled = false,
}: ReportPhotoFieldProps = {}) {
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const albumInput = useRef<HTMLInputElement>(null);
  const nextId = useRef(1);
  const photosRef = useRef(photos);
  photosRef.current = photos;
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      photosRef.current.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, []);

  useEffect(() => {
    if (!onUploadedPhotoIdsChange) return;
    const uploadedIds = photos
      .filter((p): p is PhotoItem & { photoId: string } => p.status === 'done' && Boolean(p.photoId))
      .map((p) => p.photoId);
    onUploadedPhotoIdsChange(uploadedIds);
  }, [photos, onUploadedPhotoIdsChange]);

  useEffect(() => {
    onUploadingChange?.(photos.some((p) => p.status === 'uploading'));
  }, [photos, onUploadingChange]);

  const runUpload = useCallback(async (itemId: number, file: File) => {
    setPhotos((prev) =>
      prev.map((p) =>
        p.id === itemId ? { ...p, status: 'uploading', errorMessage: undefined } : p,
      ),
    );

    try {
      const jpegBlob = await resizePhotoToJpeg(file);
      const { photoId } = await uploadPhoto(jpegBlob);
      if (!mountedRef.current) return;
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === itemId ? { ...p, status: 'done', photoId, errorMessage: undefined } : p,
        ),
      );
    } catch (err) {
      if (!mountedRef.current) return;
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === itemId
            ? { ...p, status: 'error', photoId: undefined, errorMessage: errorMessage(err) }
            : p,
        ),
      );
    }
  }, []);

  const addFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ''; // 같은 사진을 다시 골라도 onChange가 동작하도록 비운다
    if (files.length === 0) return;

    const room = MAX_REPORT_PHOTOS - photos.length;
    const images = files.filter((f) => f.type.startsWith('image/'));
    const accepted = images.slice(0, Math.max(0, room));

    if (images.length < files.length) {
      setSelectionError('사진 파일만 올릴 수 있어요.');
    } else if (accepted.length < images.length) {
      setSelectionError(`사진은 최대 ${MAX_REPORT_PHOTOS}장까지 올릴 수 있어요.`);
    } else {
      setSelectionError(null);
    }

    if (accepted.length === 0) return;

    const created: PhotoItem[] = accepted.map((file) => ({
      id: nextId.current++,
      file,
      url: URL.createObjectURL(file),
      status: 'uploading',
    }));

    setPhotos((prev) => [...prev, ...created]);
    for (const item of created) {
      void runUpload(item.id, item.file);
    }
  };

  const remove = (id: number) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((p) => p.id !== id);
    });
    setSelectionError(null);
  };

  const full = photos.length >= MAX_REPORT_PHOTOS;
  const hasUploadError = photos.some((p) => p.status === 'error');
  const uploadingCount = photos.filter((p) => p.status === 'uploading').length;

  return (
    <Box>
      <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
        사진 (선택, 최대 {MAX_REPORT_PHOTOS}장)
      </Typography>

      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <Button
          variant="outlined"
          startIcon={<PhotoCameraOutlinedIcon />}
          onClick={() => cameraInput.current?.click()}
          disabled={disabled || full}
        >
          사진 찍기
        </Button>
        <Button
          variant="outlined"
          startIcon={<PhotoLibraryOutlinedIcon />}
          onClick={() => albumInput.current?.click()}
          disabled={disabled || full}
        >
          앨범에서 고르기
        </Button>
      </Stack>

      {/* capture: 휴대폰에서는 카메라가 바로 열린다. PC에서는 파일 선택 창이 열린다. */}
      <input
        ref={cameraInput}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={addFiles}
      />
      <input ref={albumInput} type="file" accept="image/*" multiple hidden onChange={addFiles} />

      {photos.length > 0 && (
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', mt: 1.5 }}>
          {photos.map((photo, index) => (
            <Stack key={photo.id} spacing={0.5} sx={{ width: 104 }}>
              <Box
                sx={{
                  position: 'relative',
                  width: 104,
                  height: 104,
                  borderRadius: 2,
                  overflow: 'hidden',
                  border: '1px solid',
                  borderColor: photo.status === 'error' ? 'error.main' : 'divider',
                }}
              >
                <Box
                  component="img"
                  src={photo.url}
                  alt={`첨부 사진 ${index + 1}`}
                  sx={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: 'block',
                    opacity: photo.status === 'uploading' ? 0.55 : 1,
                  }}
                />

                {photo.status === 'uploading' && (
                  <Stack
                    spacing={0.5}
                    role="status"
                    sx={{
                      position: 'absolute',
                      inset: 0,
                      bgcolor: 'rgba(15, 23, 42, 0.45)',
                      color: '#FFFFFF',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <CircularProgress size={20} color="inherit" />
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>
                      올리는 중
                    </Typography>
                  </Stack>
                )}

                {photo.status === 'done' && (
                  <Box
                    aria-label={`첨부 사진 ${index + 1} 업로드 완료`}
                    sx={{
                      position: 'absolute',
                      left: 4,
                      bottom: 4,
                      display: 'inline-flex',
                      borderRadius: '50%',
                      bgcolor: '#FFFFFF',
                      color: 'success.main',
                    }}
                  >
                    <CheckCircleRoundedIcon sx={{ fontSize: 18 }} />
                  </Box>
                )}

                {photo.status === 'error' && (
                  <Stack
                    spacing={0.5}
                    sx={{
                      position: 'absolute',
                      inset: 0,
                      bgcolor: 'rgba(127, 29, 29, 0.72)',
                      color: '#FFFFFF',
                      alignItems: 'center',
                      justifyContent: 'center',
                      p: 0.75,
                      textAlign: 'center',
                    }}
                  >
                    <ErrorOutlineRoundedIcon sx={{ fontSize: 18 }} />
                    <Typography variant="caption" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
                      올리기 실패
                    </Typography>
                  </Stack>
                )}

                <IconButton
                  size="small"
                  aria-label={`첨부 사진 ${index + 1} 삭제`}
                  onClick={() => remove(photo.id)}
                  disabled={disabled}
                  sx={{
                    position: 'absolute',
                    top: 4,
                    right: 4,
                    p: 0.25,
                    bgcolor: 'rgba(15, 23, 42, 0.6)',
                    color: '#FFFFFF',
                    '&:hover': { bgcolor: 'rgba(15, 23, 42, 0.8)' },
                  }}
                >
                  <CloseRoundedIcon fontSize="small" />
                </IconButton>
              </Box>

              {photo.status === 'error' && (
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  startIcon={<RefreshRoundedIcon sx={{ fontSize: 16 }} />}
                  onClick={() => void runUpload(photo.id, photo.file)}
                  disabled={disabled}
                  sx={{ py: 0.25, fontSize: '0.75rem' }}
                >
                  다시 시도
                </Button>
              )}
            </Stack>
          ))}
        </Stack>
      )}

      {uploadingCount > 0 && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          사진 {uploadingCount}장을 올리는 중이에요…
        </Typography>
      )}

      {selectionError && (
        <Alert severity="warning" sx={{ mt: 1.5 }}>
          {selectionError}
        </Alert>
      )}

      {hasUploadError && (
        <Alert severity="warning" sx={{ mt: 1.5 }}>
          일부 사진을 올리지 못했어요. 다시 시도하거나, 사진 없이도 글 제보를 제출할 수 있어요.
        </Alert>
      )}

      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        얼굴이나 차량 번호가 나오지 않게 찍어 주세요. 사진은 올리기 전에 크기를 줄이고 위치 정보(EXIF)를 자동으로 지워요.
      </Typography>
    </Box>
  );
}
