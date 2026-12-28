// 화면 2 · 품목 상세의 '간단 배출 방법' 카드.
// 배치: 컷(번호 → 그림 → 짧은 문장) 3~4개 → 어디에 버리나요? → 출처
// steps가 없는 품목에서는 아무것도 그리지 않아 기존 화면이 그대로 나온다.

import AirOutlinedIcon from '@mui/icons-material/AirOutlined';
import CompressOutlinedIcon from '@mui/icons-material/CompressOutlined';
import RemoveCircleOutlineOutlinedIcon from '@mui/icons-material/RemoveCircleOutlineOutlined';
import OutputOutlinedIcon from '@mui/icons-material/OutputOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import LinkOutlinedIcon from '@mui/icons-material/LinkOutlined';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import NewspaperOutlinedIcon from '@mui/icons-material/NewspaperOutlined';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import MoveToInboxOutlinedIcon from '@mui/icons-material/MoveToInboxOutlined';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import WaterDropOutlinedIcon from '@mui/icons-material/WaterDropOutlined';
import { Box, Card, CardContent, Link, Typography } from '@mui/material';
import type { SvgIconComponent } from '@mui/icons-material';
import { useState } from 'react';
import { EmphasisText } from './EmphasisText';
import { stepPictures } from './stepObject';
import type { DisposalStep, Item, StepIcon } from '../../../../shared/types';

/** 그림 이름마다 대체 글(alt)과 동작 아이콘. 아이콘은 물건 그림 옆에 붙이거나, 그림 파일이 없을 때 대신 보여 준다 */
const STEP_PICTURE: Record<StepIcon, { alt: string; Fallback: SvgIconComponent }> = {
  empty: { alt: '내용물을 비우는 모습', Fallback: OutputOutlinedIcon },
  rinse: { alt: '물로 헹구는 모습', Fallback: WaterDropOutlinedIcon },
  remove: { alt: '라벨이나 다른 재질을 떼는 모습', Fallback: RemoveCircleOutlineOutlinedIcon },
  flatten: { alt: '납작하게 누르는 모습', Fallback: CompressOutlinedIcon },
  dry: { alt: '말리는 모습', Fallback: AirOutlinedIcon },
  wrap: { alt: '신문지로 싸는 모습', Fallback: NewspaperOutlinedIcon },
  tape: { alt: '테이프로 감싸는 모습', Fallback: Inventory2OutlinedIcon },
  tie: { alt: '끈으로 묶는 모습', Fallback: LinkOutlinedIcon },
  bag: { alt: '봉투에 담는 모습', Fallback: ShoppingBagOutlinedIcon },
  bin: { alt: '전용 수거함에 넣는 모습', Fallback: MoveToInboxOutlinedIcon },
  call: { alt: '구청에 신청하는 모습', Fallback: PhoneOutlinedIcon },
  sticker: { alt: '신고 스티커를 붙이는 모습', Fallback: LocalOfferOutlinedIcon },
};

/** 그림은 칸 너비에 맞춰 커지고, 이 크기보다 커지지는 않는다 */
const PICTURE_SX = { width: '100%', maxWidth: 200, aspectRatio: '1 / 1', flexShrink: 0, borderRadius: 1, bgcolor: 'background.paper' };

/** 동작 그림(client/public/steps/이름.png)이나 품목 그림 + 동작 아이콘을 보여 주고, 파일이 없으면 MUI 아이콘으로 바꾼다. */
function StepPicture({ icon, picture }: { icon: StepIcon; picture: string | null }) {
  const [failed, setFailed] = useState(false);
  const { alt, Fallback } = STEP_PICTURE[icon];

  // 앞 칸에 이미 나온 그림이면 반복하지 않고 동작 아이콘을 크게 보여 준다. 설명은 바로 아래 문장이 한다
  if (!picture) {
    return (
      <Box role="img" aria-label={alt} sx={{ ...PICTURE_SX, display: 'grid', placeItems: 'center' }}>
        <Box
          sx={{
            width: '62%',
            aspectRatio: '1 / 1',
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            bgcolor: 'primary.light',
            color: 'primary.dark',
          }}
        >
          <Fallback aria-hidden sx={{ fontSize: { xs: 44, sm: 64 } }} />
        </Box>
      </Box>
    );
  }

  if (picture.startsWith('/objects/') && !failed) {
    return (
      <Box role="img" aria-label={alt} sx={{ ...PICTURE_SX, position: 'relative', display: 'grid', placeItems: 'center' }}>
        <Box
          component="img"
          src={picture}
          alt=""
          onError={() => setFailed(true)}
          sx={{ width: '86%', aspectRatio: '1 / 1', objectFit: 'contain' }}
        />
        <Box
          sx={{
            position: 'absolute',
            right: 6,
            bottom: 6,
            width: { xs: 34, sm: 44 },
            height: { xs: 34, sm: 44 },
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            bgcolor: 'primary.dark',
            color: 'primary.contrastText',
            border: '2px solid',
            borderColor: 'background.paper',
          }}
        >
          <Fallback aria-hidden sx={{ fontSize: { xs: 20, sm: 26 } }} />
        </Box>
      </Box>
    );
  }

  if (failed) {
    return (
      <Box sx={{ ...PICTURE_SX, display: 'grid', placeItems: 'center' }}>
        <Fallback titleAccess={alt} sx={{ fontSize: 72, color: 'primary.dark' }} />
      </Box>
    );
  }
  return (
    <Box
      component="img"
      src={picture}
      alt={alt}
      onError={() => setFailed(true)}
      sx={{ ...PICTURE_SX, objectFit: 'contain' }}
    />
  );
}

function StepCut({ step, number, picture }: { step: DisposalStep; number: number; picture: string | null }) {
  return (
    <Box
      component="li"
      sx={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 1,
        p: 1,
        pb: 2,
        borderRadius: 1, // theme 기준 12px (카드와 같은 모서리)
        bgcolor: 'primary.light',
        textAlign: 'center',
        // 컷이 3개면 휴대폰에서 마지막 컷이 한 줄을 다 쓴다 (빈칸이 남지 않게)
        '&:last-of-type:nth-of-type(odd)': { gridColumn: { xs: '1 / -1', sm: 'auto' } },
      }}
    >
      <Box
        component="span"
        sx={{
          position: 'absolute',
          zIndex: 1, // 그림 위에 번호가 보이게
          top: 12,
          left: 12,
          width: 24,
          height: 24,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          bgcolor: 'primary.dark',
          color: 'primary.contrastText',
          fontSize: '0.875rem',
          fontWeight: 700,
        }}
      >
        {number}
      </Box>
      <StepPicture icon={step.icon} picture={picture} />
      <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
        <EmphasisText text={step.text} />
      </Typography>
    </Box>
  );
}

/** 출처. https로 시작하는 주소일 때만 링크를 건다. */
function Source({ name, url }: { name?: string; url?: string }) {
  const href = url?.startsWith('https://') ? url : undefined;
  if (!name && !href) return null;
  return (
    <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
      출처:{' '}
      {href ? (
        <Link href={href} target="_blank" rel="noopener noreferrer" color="secondary">
          {name || '출처 보기'} (새 창)
        </Link>
      ) : (
        name
      )}
    </Typography>
  );
}

export function DisposalSteps({ item }: { item: Item }) {
  const { steps, where, sourceName, sourceUrl } = item;
  if (!steps?.length) return null;
  const pictures = stepPictures(item.id, steps);

  return (
    <Card component="section">
      <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
        <Typography variant="h2" component="h2" gutterBottom>
          간단 배출 방법
        </Typography>
        <Box
          component="ol"
          role="list" // 목록 점을 없애도 화면 낭독기가 목록으로 읽게 한다
          sx={{
            listStyle: 'none',
            m: 0,
            mt: 1,
            p: 0,
            display: 'grid',
            gap: 2,
            gridTemplateColumns: {
              xs: 'repeat(2, minmax(0, 1fr))',
              sm: `repeat(${Math.min(steps.length, 4)}, minmax(0, 1fr))`,
            },
          }}
        >
          {steps.map((step, index) => (
            <StepCut key={index} step={step} number={index + 1} picture={pictures[index]} />
          ))}
        </Box>

        {where && (
          <Box sx={{ mt: 3 }}>
            <Typography component="h3" sx={{ fontWeight: 700 }}>
              어디에 버리나요?
            </Typography>
            <Typography>{where}</Typography>
          </Box>
        )}
        <Source name={sourceName} url={sourceUrl} />
      </CardContent>
    </Card>
  );
}
