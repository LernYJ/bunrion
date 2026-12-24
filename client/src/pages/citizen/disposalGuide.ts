// 품목 상세(화면 2)의 '한 줄 결론'과 '구청별 주의사항'을 Item 의 글에서 뽑아내는 함수 모음.
// 데이터(server/data/items.json)에 없는 내용은 지어내지 않는다.

import type { Item } from '../../../../shared/types';

/**
 * 품목 이름에 들어 있는 말 → 한 줄 결론. 위에서부터 먼저 맞는 것을 쓴다.
 * howTo 를 줄인 문장이므로, items.json 의 howTo 를 바꾸면 여기도 함께 확인한다.
 */
const HEADLINE_BY_NAME: [keyword: string, headline: string][] = [
  ['아이스팩', '물 아이스팩은 비닐류로, 젤 아이스팩은 종량제봉투에 버려요'],
  ['종이팩', '일반 종이와 섞지 말고 종이팩 전용 수거함에 버려요'],
  ['투명 페트병', '라벨을 떼고 다른 플라스틱과 따로 모아 버려요'],
  ['깨진 유리', '신문지로 싸서 종량제봉투에 버려요'],
  ['부탄가스', '내용물을 완전히 비우고 금속류로 분리배출해요'],
  ['튜브', '본체·뚜껑은 플라스틱류로, 펌프와 복합재질 튜브는 종량제봉투에 버려요'],
  ['판유리', '유리병으로 재활용되지 않고, 구마다 버리는 방법이 달라요'],
  ['뼈·조개껍데기', '음식물쓰레기에 섞지 말고 따로 버려요'],
  ['음식물쓰레기', '이물질과 물기를 빼고 구청이 정한 방식으로 버려요'],
  ['폐전구', 'LED 전구는 폐형광등 수거함에, 백열전구는 종량제봉투에 버려요'],
  ['건전지', '제품에서 빼서 지정 수거함이나 전자제품 대리점에 버려요'],
  ['소형가전', '소형가전 분리수거함에 버려요'],
  ['대형 가전', '무상 회수나 방문수거를 이용하거나 대형폐기물로 버려요'],
  ['헌옷', '의류 전용수거함에 버려요'],
  ['폐식용유', '모아서 폐식용유 전용 수거함에 버려요'],
  ['타이어', '정비업소나 판매소에 돌려보내요'],
  ['형광등', '형광등 분리배출 용기에 버려요'],
];

/** 이름으로 정하지 못한 재활용 품목은 분류로 정한다. */
const HEADLINE_BY_CATEGORY: Record<string, string> = {
  종이: '종이류로 분리배출해요',
  유리: '유리병으로 분리배출해요',
  금속: '금속류로 분리배출해요',
  플라스틱: '플라스틱류로 분리배출해요',
  비닐: '비닐류로 분리배출해요',
  스티로폼: '스티로폼으로 분리배출해요',
};

/** 한 줄 결론. 품목에 where(어디에 버리는지)가 있으면 그것을 먼저 쓴다. 확실히 정할 수 없는 품목이면 null (화면에서는 결론 상자를 숨긴다) */
export function getHeadline(item: Item): string | null {
  if (item.where) return item.where;
  const byName = HEADLINE_BY_NAME.find(([keyword]) => item.name.includes(keyword));
  if (byName) return byName[1];
  if (item.category === '일반쓰레기') {
    return item.howTo.includes('종량제봉투') ? '종량제봉투에 버려요' : null;
  }
  return HEADLINE_BY_CATEGORY[item.category] ?? null;
}

const DISTRICT = /유성구|대덕구|동구|중구|서구/;
const ASK_DISTRICT = /구청|조례|구마다|다른 구/;

export type DistrictNote = {
  label: string; // 구 이름. 특정 구가 아니라 구청에 확인하라는 내용이면 '구청 확인'
  text: string;
};

export type CautionGuide = {
  general: string[]; // 어느 구에나 해당하는 주의사항
  district: DistrictNote[]; // 구청별 주의사항
};

/** 마침표로 문장을 나누고, 'A, 서구는 B'처럼 한 문장에 구별 내용이 붙어 있으면 그 앞에서도 나눈다. */
function splitSentences(text: string): string[] {
  return text
    .split(/\.\s+|,\s+(?=(?:유성구|대덕구|동구|중구|서구)(?:는|의))/)
    .map((sentence) => sentence.trim().replace(/\.$/, ''))
    .filter(Boolean);
}

/** 주의사항을 공통과 구청별로 나눈다. 버리는 방법(howTo)에 구 이름이 나오는 문장도 함께 모은다. */
export function getCautionGuide(item: Item): CautionGuide {
  const isDistrict = (sentence: string) => DISTRICT.test(sentence) || ASK_DISTRICT.test(sentence);
  const howTos = splitSentences(item.howTo).filter((sentence) => DISTRICT.test(sentence));
  const cautions = splitSentences(item.caution);
  return {
    general: cautions.filter((sentence) => !isDistrict(sentence)),
    district: [...howTos, ...cautions.filter(isDistrict)].map((text) => ({
      label: text.match(DISTRICT)?.[0] ?? '구청 확인',
      text,
    })),
  };
}
