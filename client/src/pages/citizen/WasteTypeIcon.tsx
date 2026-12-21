// 폐기물 분류별 아이콘. 홈 화면 분류 칸과 헤더 '품목 검색' 메뉴가 함께 쓴다.
// 모양: 연한 색 둥근 사각형 바탕 + 진한 색 아이콘 (MUI 기본 아이콘, MIT 라이선스).
// 분류별 색은 디자인 가이드에 없는 색이므로 팀 확인이 필요하다. 재활용폐기물만 분리온 초록을 쓴다.

import ConstructionRoundedIcon from '@mui/icons-material/ConstructionRounded';
import CategoryRoundedIcon from '@mui/icons-material/CategoryRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import LunchDiningRoundedIcon from '@mui/icons-material/LunchDiningRounded';
import RecyclingRoundedIcon from '@mui/icons-material/RecyclingRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import WeekendRoundedIcon from '@mui/icons-material/WeekendRounded';
import { Box, type SvgIcon } from '@mui/material';
import type { WasteType } from './wasteTypes';

type WasteTypeStyle = {
  Icon: typeof SvgIcon;
  bg: string; // 연한 바탕색
  color: string; // 아이콘·강조 색
};

const WASTE_TYPE_STYLE: Record<WasteType, WasteTypeStyle> = {
  재활용폐기물: { Icon: RecyclingRoundedIcon, bg: '#ECFDF5', color: '#059669' },
  일반폐기물: { Icon: DeleteOutlineRoundedIcon, bg: '#F1F5F9', color: '#475569' },
  음식물류폐기물: { Icon: LunchDiningRoundedIcon, bg: '#FFF7ED', color: '#EA580C' },
  대형폐기물: { Icon: WeekendRoundedIcon, bg: '#EEF2FF', color: '#4F46E5' },
  '공사장 생활폐기물': { Icon: ConstructionRoundedIcon, bg: '#FEF3C7', color: '#B45309' },
  '생활계 유해폐기물': { Icon: WarningAmberRoundedIcon, bg: '#FEF2F2', color: '#DC2626' },
  기타: { Icon: CategoryRoundedIcon, bg: '#F5F3FF', color: '#7C3AED' },
};

/** 분류 칸의 선택 표시(테두리·바탕·글자색)에 쓰는 색 */
export function wasteTypeColors(type: WasteType): { bg: string; color: string } {
  const { bg, color } = WASTE_TYPE_STYLE[type];
  return { bg, color };
}

export function WasteTypeIcon({ type, size = 48 }: { type: WasteType; size?: number }) {
  const { Icon, bg, color } = WASTE_TYPE_STYLE[type];
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        borderRadius: `${Math.round(size * 0.29)}px`,
        bgcolor: bg,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <Icon sx={{ fontSize: Math.round(size * 0.54), color }} />
    </Box>
  );
}
