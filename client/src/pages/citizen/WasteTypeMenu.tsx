// 헤더의 '품목 검색' 버튼: 누르면 폐기물 분류 목록이 펼쳐진다.
// 분류를 고르면 홈(/?type=분류)으로 이동해 그 분류의 품목만 보여 준다.

import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import { Button, Divider, Menu, MenuItem } from '@mui/material';
import { useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { WasteTypeIcon } from './WasteTypeIcon';
import { WASTE_TYPES, parseWasteType } from './wasteTypes';

export function WasteTypeMenu() {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const open = anchorEl !== null;
  const active = pathname === '/' || pathname.startsWith('/items');
  const selected = pathname === '/' ? parseWasteType(searchParams.get('type')) : null;

  const go = (to: string) => {
    setAnchorEl(null);
    navigate(to);
  };

  return (
    <>
      <Button
        id="waste-type-button"
        size="small"
        aria-controls={open ? 'waste-type-menu' : undefined}
        aria-haspopup="true"
        aria-expanded={open ? 'true' : undefined}
        onClick={(e) => setAnchorEl(e.currentTarget)}
        endIcon={<KeyboardArrowDownIcon sx={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />}
        sx={{
          px: { xs: 1.25, sm: 1.75 },
          py: 0.75,
          color: active ? 'primary.dark' : 'text.secondary',
          bgcolor: active ? 'primary.light' : 'transparent',
          '&:hover': {
            bgcolor: active ? 'primary.light' : '#F1F5F9',
            color: active ? 'primary.dark' : 'text.primary',
          },
        }}
      >
        품목 검색
      </Button>

      <Menu
        id="waste-type-menu"
        anchorEl={anchorEl}
        open={open}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          list: { 'aria-labelledby': 'waste-type-button', dense: true },
          paper: { sx: { mt: 1, minWidth: 200, border: '1px solid', borderColor: 'divider' } },
        }}
      >
        <MenuItem selected={pathname === '/' && selected === null} onClick={() => go('/')}>
          전체 품목
        </MenuItem>
        <Divider />
        {WASTE_TYPES.map((type) => (
          <MenuItem
            key={type}
            selected={selected === type}
            onClick={() => go(`/?type=${encodeURIComponent(type)}`)}
            sx={{ gap: 1.25 }}
          >
            <WasteTypeIcon type={type} size={28} />
            {type}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
