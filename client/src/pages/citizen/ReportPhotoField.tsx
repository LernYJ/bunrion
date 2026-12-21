// [임시 기능] 제보 사진 올리기 — 팀 상의 전 시험용
//
// - 사업계획/디자인 가이드(docs/design-guide.md 9장)에서는 '사진 올리기'를 이번 범위에서 뺐다.
//   팀 상의 결과에 따라 유지하거나 제거한다.
// - 지금은 화면 안에서만 사진을 고르고 미리 볼 수 있다. shared/types.ts 의 CreateReportBody 와
//   API(JSON)에 사진 칸이 없어서 서버로는 보내지 않는다.
//
// 제거 방법 (이 기능과 관련된 곳은 아래 3곳뿐)
//   1. 이 파일(ReportPhotoField.tsx) 삭제
//   2. ReportPage.tsx 에서 '[사진 올리기]' 주석이 붙은 import 1줄 삭제
//   3. ReportPage.tsx 에서 '[사진 올리기]' 주석이 붙은 <ReportPhotoField /> 1줄 삭제

import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import PhotoLibraryOutlinedIcon from '@mui/icons-material/PhotoLibraryOutlined';
import { Alert, Box, Button, IconButton, Stack, Typography } from '@mui/material';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';

const MAX_PHOTOS = 3;
const MAX_SIZE_MB = 10;

type Photo = { id: number; file: File; url: string };

export function ReportPhotoField() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const albumInput = useRef<HTMLInputElement>(null);
  const nextId = useRef(1);
  const photosRef = useRef(photos);
  photosRef.current = photos;

  // 화면을 떠날 때 미리보기용 주소를 정리한다 (메모리 누수 방지).
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const addFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ''; // 같은 사진을 다시 골라도 onChange가 동작하도록 비운다
    if (files.length === 0) return;

    const room = MAX_PHOTOS - photos.length;
    const images = files.filter((f) => f.type.startsWith('image/'));
    const small = images.filter((f) => f.size <= MAX_SIZE_MB * 1024 * 1024);
    const accepted = small.slice(0, Math.max(0, room));

    if (images.length < files.length) setError('사진 파일만 올릴 수 있어요.');
    else if (small.length < images.length) setError(`사진 한 장은 ${MAX_SIZE_MB}MB 이하만 올릴 수 있어요.`);
    else if (accepted.length < small.length) setError(`사진은 최대 ${MAX_PHOTOS}장까지 올릴 수 있어요.`);
    else setError(null);

    setPhotos((prev) => [
      ...prev,
      ...accepted.map((file) => ({ id: nextId.current++, file, url: URL.createObjectURL(file) })),
    ]);
  };

  const remove = (id: number) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((p) => p.id !== id);
    });
    setError(null);
  };

  const full = photos.length >= MAX_PHOTOS;

  return (
    <Box>
      <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
        사진 (선택, 최대 {MAX_PHOTOS}장)
      </Typography>

      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <Button
          variant="outlined"
          startIcon={<PhotoCameraOutlinedIcon />}
          onClick={() => cameraInput.current?.click()}
          disabled={full}
        >
          사진 찍기
        </Button>
        <Button
          variant="outlined"
          startIcon={<PhotoLibraryOutlinedIcon />}
          onClick={() => albumInput.current?.click()}
          disabled={full}
        >
          앨범에서 고르기
        </Button>
      </Stack>

      {/* capture: 휴대폰에서는 카메라가 바로 열린다. PC에서는 파일 선택 창이 열린다. */}
      <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={addFiles} />
      <input ref={albumInput} type="file" accept="image/*" multiple hidden onChange={addFiles} />

      {photos.length > 0 && (
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', mt: 1.5 }}>
          {photos.map((photo, index) => (
            <Box
              key={photo.id}
              sx={{
                position: 'relative',
                width: 96,
                height: 96,
                borderRadius: 2,
                overflow: 'hidden',
                border: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Box
                component="img"
                src={photo.url}
                alt={`첨부 사진 ${index + 1}`}
                sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
              <IconButton
                size="small"
                aria-label={`첨부 사진 ${index + 1} 삭제`}
                onClick={() => remove(photo.id)}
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
          ))}
        </Stack>
      )}

      {error && (
        <Alert severity="warning" sx={{ mt: 1.5 }}>
          {error}
        </Alert>
      )}

      {/* 완성된 기능처럼 보이지 않도록 아직 전송되지 않는다는 점을 알린다 (design-guide 9장). */}
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        사진 전송은 준비 중이라, 지금은 사진이 담당자에게 전달되지 않아요.
      </Typography>
    </Box>
  );
}
