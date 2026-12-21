// 분리온(On) 로고 마크: 재활용 화살표 + 오른쪽 아래 전원(On) 버튼
// 발표자료 로고 모양을 MUI 기본 아이콘 두 개로 조합했다 (새 이미지 파일·라이브러리 없음).

import PowerSettingsNewRoundedIcon from '@mui/icons-material/PowerSettingsNewRounded';
import RecyclingRoundedIcon from '@mui/icons-material/RecyclingRounded';
import { Box } from '@mui/material';

export function BrandMark({ size = 30 }: { size?: number }) {
  const badge = Math.round(size * 0.55);

  return (
    <Box
      aria-hidden
      sx={{ position: 'relative', width: size, height: size, flexShrink: 0, display: 'inline-flex' }}
    >
      <RecyclingRoundedIcon sx={{ fontSize: size, color: 'primary.main' }} />
      <Box
        sx={{
          position: 'absolute',
          right: -Math.round(size * 0.12),
          bottom: -Math.round(size * 0.08),
          width: badge,
          height: badge,
          borderRadius: '50%',
          bgcolor: 'background.paper',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <PowerSettingsNewRoundedIcon sx={{ fontSize: badge * 0.9, color: 'primary.dark' }} />
      </Box>
    </Box>
  );
}
