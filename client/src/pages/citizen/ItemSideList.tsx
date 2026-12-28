// 품목 상세 옆의 '다른 품목' 목록. 검색으로 돌아가지 않고 바로 다른 품목으로 넘어간다.
// 넓은 화면: 본문 오른쪽 여백에 붙어서 따라온다. 좁은 화면(휴대폰): 여백이 없으므로 '다른 품목' 버튼을 띄우고, 누르면 아래에서 목록이 올라온다.

import CloseIcon from '@mui/icons-material/Close';
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted';
import {
  Box,
  Card,
  Drawer,
  Fab,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  ListSubheader,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import type { Item } from '../../../../shared/types';
import { getItems } from '../../api/items';
import { WASTE_TYPES, wasteTypeOf } from './wasteTypes';

// 본문 폭은 852px. 양옆 여백에 목록이 들어가는 화면 폭부터 옆에 둔다
const WIDE = '(min-width: 1340px)';

/** '유리병(맥주병·소주병…)'처럼 긴 이름은 괄호 앞까지만 보여 준다 */
function shortName(name: string): string {
  return name.replace(/\s*\(.*$/, '');
}

export function ItemSideList({ currentId }: { currentId: number | null }) {
  const [items, setItems] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);
  const wide = useMediaQuery(WIDE);

  useEffect(() => {
    let ignore = false;
    getItems()
      .then((result) => {
        if (!ignore) setItems(result);
      })
      .catch(() => {
        // 도움용 목록이라 못 받아도 상세 화면은 그대로 쓴다
      });
    return () => {
      ignore = true;
    };
  }, []);

  if (items.length === 0) return null;

  if (wide) {
    return (
      <Box
        component="nav"
        aria-label="다른 품목"
        sx={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: 'calc(100% + 24px)',
          width: 'min(260px, calc((100vw - 852px) / 2 - 48px))',
        }}
      >
        <Card sx={{ position: 'sticky', top: 88 }}>
          <Typography variant="h2" component="h2" sx={{ px: 2, py: 1.5, fontSize: '1.0625rem' }}>
            다른 품목
          </Typography>
          <ItemLinks items={items} currentId={currentId} maxHeight="calc(100vh - 168px)" />
        </Card>
      </Box>
    );
  }

  return (
    <>
      {/* 떠 있는 버튼이 본문 맨 아래의 버튼을 가리지 않게 자리를 비운다 */}
      <Box sx={{ height: 72 }} />
      <Fab
        variant="extended"
        color="primary"
        onClick={() => setOpen(true)}
        sx={{ position: 'fixed', right: 16, bottom: 'calc(16px + env(safe-area-inset-bottom))', gap: 1, fontWeight: 700 }}
      >
        <FormatListBulletedIcon />
        다른 품목
      </Fab>
      <Drawer
        anchor="bottom"
        open={open}
        onClose={() => setOpen(false)}
        slotProps={{ paper: { component: 'nav', 'aria-label': '다른 품목', sx: { borderRadius: '16px 16px 0 0' } } }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pl: 2, pr: 1, py: 1 }}>
          <Typography variant="h2" component="h2" sx={{ fontSize: '1.0625rem' }}>
            다른 품목
          </Typography>
          <IconButton aria-label="닫기" onClick={() => setOpen(false)}>
            <CloseIcon />
          </IconButton>
        </Box>
        <ItemLinks items={items} currentId={currentId} maxHeight="65vh" onSelect={() => setOpen(false)} />
      </Drawer>
    </>
  );
}

type ItemLinksProps = {
  items: Item[];
  currentId: number | null;
  maxHeight: string;
  onSelect?: () => void;
};

/** 분류별로 묶은 품목 링크. 이 상자 안에서만 스크롤된다 */
function ItemLinks({ items, currentId, maxHeight, onSelect }: ItemLinksProps) {
  const boxRef = useRef<HTMLDivElement>(null);

  // 보고 있는 품목이 목록 안에서 보이게 한다. scrollIntoView는 화면 전체도 움직여서 쓰지 않는다
  useEffect(() => {
    const box = boxRef.current;
    const current = box?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!box || !current) return;
    const gap = current.getBoundingClientRect().top - box.getBoundingClientRect().top;
    const hidden = gap < 40 || gap + current.offsetHeight > box.clientHeight;
    if (hidden) box.scrollTop += gap - box.clientHeight / 2;
  }, [items, currentId]);

  const groups = WASTE_TYPES.map((type) => ({
    type,
    items: items.filter((item) => wasteTypeOf(item.category) === type),
  })).filter((group) => group.items.length > 0);

  return (
    <Box ref={boxRef} sx={{ maxHeight, overflowY: 'auto', overscrollBehavior: 'contain' }}>
      {groups.map((group) => (
        <List
          key={group.type}
          disablePadding
          subheader={
            <ListSubheader
              sx={{ lineHeight: '32px', fontSize: '0.8125rem', fontWeight: 700, bgcolor: 'background.default' }}
            >
              {group.type}
            </ListSubheader>
          }
        >
          {group.items.map((item) => {
            const active = item.id === currentId;
            return (
              <ListItemButton
                key={item.id}
                component={RouterLink}
                to={`/items/${item.id}`}
                selected={active}
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  window.scrollTo(0, 0);
                  onSelect?.();
                }}
                sx={{ px: 2, py: 0.75, gap: 1.25, '&.Mui-selected': { bgcolor: 'primary.light', color: 'primary.dark' } }}
              >
                <Box
                  component="img"
                  src={`/objects/${item.id}.png`}
                  alt=""
                  loading="lazy"
                  // 그림이 없는 품목은 자리만 비워 둔다
                  onError={(e) => {
                    e.currentTarget.style.visibility = 'hidden';
                  }}
                  sx={{ width: 36, height: 36, flexShrink: 0, borderRadius: 1, bgcolor: 'background.paper' }}
                />
                <ListItemText
                  primary={shortName(item.name)}
                  slotProps={{
                    primary: {
                      title: item.name,
                      sx: {
                        fontSize: '0.875rem',
                        lineHeight: 1.4,
                        fontWeight: active ? 700 : 500,
                        wordBreak: 'keep-all',
                        // 아주 긴 이름은 두 줄까지만
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      },
                    },
                  }}
                />
              </ListItemButton>
            );
          })}
        </List>
      ))}
    </Box>
  );
}
