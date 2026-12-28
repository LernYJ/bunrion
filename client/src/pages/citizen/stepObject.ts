// 동작 그림 12장에는 페트병, 종이 상자처럼 정해진 물건이 그려져 있다.
// 그림 속 물건이 품목과 다르면 엉뚱해 보이므로, 그때는 '품목 그림 + 동작 아이콘'으로 바꿔 보여 준다.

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

/** 한 칸에 어울리는 그림의 주소. 동작 그림이 품목과 맞으면 동작 그림, 아니면 품목 그림 */
function pictureFor(itemId: number, icon: StepIcon): string {
  const fits = PICTURE_FITS[icon];
  const useObject = fits && !fits.includes(itemId) && itemId <= LAST_PICTURE_ID;
  return useObject ? `/objects/${itemId}.png` : `/steps/${icon}.png`;
}

/** 칸마다 보여 줄 그림의 주소. 같은 그림은 품목마다 한 번만 쓰고, 다시 나올 칸은 null(동작 아이콘) */
export function stepPictures(itemId: number, steps: DisposalStep[]): (string | null)[] {
  const pictures = steps.map((step) => pictureFor(itemId, step.icon));
  return pictures.map((picture, index) => (pictures.indexOf(picture) === index ? picture : null));
}
