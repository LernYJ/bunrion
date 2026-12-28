// 동작 그림 12장에는 페트병, 종이 상자처럼 정해진 물건이 그려져 있다.
// 그림 속 물건이 품목과 다르면 엉뚱해 보이므로, 그때는 '품목 그림 + 동작 아이콘'으로 바꿔 보여 준다.
// 같은 그림이 한 품목 안에서 다시 나오면, 공용 장면 그림(/steps/common/*.png)을 쓰고 없으면 동작 아이콘으로 보여 준다.

import type { DisposalStep, StepIcon } from '../../../../shared/types';

/** 품목 그림(client/public/objects/번호.png)이 있는 마지막 번호. 품목과 그림을 추가하면 이 숫자도 올린다 */
const LAST_PICTURE_ID = 50;

/** 동작 그림을 그대로 써도 되는 품목 번호. 여기 없는 이름(call, bag, wrap)은 어느 품목에나 어울린다 */
const PICTURE_FITS: Partial<Record<StepIcon, number[]>> = {
  empty: [13], // 음료가 든 페트병
  rinse: [13], // 페트병
  remove: [13], // 페트병의 라벨
  bin: [13], // 페트병과 재활용 수거함
  flatten: [1], // 종이 상자
  dry: [2], // 종이팩
  tie: [3], // 신문지
  tape: [19, 21], // 건전지
  sticker: [40], // 의자
};

/** 음식물 물기 빼기 그림이 맞는 품목 번호 */
const FOOD_DRAIN_IDS = new Set([25, 26, 31, 32, 33]);

/** 한 칸에 어울리는 그림의 주소. 동작 그림이 품목과 맞으면 동작 그림, 아니면 품목 그림 */
function pictureFor(itemId: number, icon: StepIcon): string {
  const fits = PICTURE_FITS[icon];
  const useObject = fits && !fits.includes(itemId) && itemId <= LAST_PICTURE_ID;
  return useObject ? `/objects/${itemId}.png` : `/steps/${icon}.png`;
}

/** 앞 칸 그림이 반복될 때 대신 보여 줄 공용 장면 그림(client/public/steps/common/*.png). 없으면 null(동작 아이콘) */
function commonPictureFor(itemId: number, step: DisposalStep): string | null {
  const { icon, text } = step;

  if (icon === 'dry' && (FOOD_DRAIN_IDS.has(itemId) || text.includes('물기'))) {
    return '/steps/common/drain-strainer.png';
  }
  if (icon === 'sticker' && itemId === 31) {
    return '/steps/common/food-sticker.png';
  }
  if (icon === 'bag') {
    return '/steps/common/bag-tied.png';
  }
  if (icon === 'call') {
    if (text.includes('결제') || text.includes('수수료')) return '/steps/common/call-pay.png';
    if (text.includes('날짜') || text.includes('5개')) return '/steps/common/call-calendar.png';
    if (text.includes('예약') || text.includes('신고') || text.includes('확인')) return '/steps/common/call-reserve.png';
    return null;
  }
  if (icon === 'bin') {
    if (text.includes('RFID') || text.includes('종량기') || (itemId === 25 && text.includes('배출')) || itemId === 30) {
      return '/steps/common/bin-rfid.png';
    }
    if (text.includes('지정') || text.includes('공동집하') || text.includes('지자체')) {
      return '/steps/common/bin-designated.png';
    }
    if (
      text.includes('전용 수거함') ||
      text.includes('전지 수거함') ||
      text.includes('폐형광등 수거함') ||
      text.includes('폐의약품 수거함') ||
      text.includes('대리점')
    ) {
      return '/steps/common/bin-special.png';
    }
    if (text.includes('통에 모아요') || text.includes('병에 모아요')) {
      return null;
    }
    if (
      text.includes('분리배출') ||
      text.includes('유리병 수거함') ||
      text.includes('고철류') ||
      text.includes('비닐류') ||
      text.includes('플라스틱류') ||
      text.includes('캔류') ||
      text.includes('묶거나 봉투에 담아 배출')
    ) {
      return '/steps/common/bin-recycle.png';
    }
  }
  return null;
}

/** 품목·단계별 전용 과정 그림(client/public/steps/detail/품목번호-단계번호.png)이 있는 컷 */
const DETAIL_PICTURES = new Set([
  '1-2', '2-2', '3-2', '4-2', '4-3', '5-2', '5-3', '7-2', '7-3',
  '10-2', '10-3', '11-2', '12-3', '14-2', '14-3', '15-2', '17-2', '17-3',
  '19-3', '23-2', '30-2', '35-2', '37-2', '38-2', '48-2', '49-2', '49-3',
  '50-4',
]);

/** 칸마다 보여 줄 그림의 주소. 같은 그림은 품목마다 한 번만 쓰고, 다시 나올 칸은 전용 과정 그림 → 공용 장면 그림 → 동작 아이콘 순으로 고른다 */
export function stepPictures(itemId: number, steps: DisposalStep[]): (string | null)[] {
  const used = new Set<string>();
  return steps.map((step, index) => {
    const primary = pictureFor(itemId, step.icon);
    if (!used.has(primary)) {
      used.add(primary);
      return primary;
    }
    const detailKey = `${itemId}-${index + 1}`;
    if (DETAIL_PICTURES.has(detailKey)) {
      const detail = `/steps/detail/${detailKey}.png`;
      used.add(detail);
      return detail;
    }
    const common = commonPictureFor(itemId, step);
    if (common && !used.has(common)) {
      used.add(common);
      return common;
    }
    return null;
  });
}
