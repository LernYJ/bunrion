// 품목 6개 고정 필드(name, category, howTo, caution, isCommonMistake)만으로
// 1초 결론 배너 · 4원칙 행동 스텝 · 번호형 단계 · 주의 포인트 분류를 파생하는 순수 유틸

import type { Item } from '../../../../shared/types';

export type DisposalTone = 'recycle' | 'general' | 'food' | 'bulky' | 'hazard' | 'special';

export type DisposalSummary = {
  headline: string;
  subBadge: string;
  shortHint: string;
  tone: DisposalTone;
};

export type ActionStepKey = 'empty' | 'rinse' | 'separate' | 'dispose';

export type ActionStep = {
  key: ActionStepKey;
  label: string;
  active: boolean;
};

export type CautionInfo = {
  hasDistrictDiff: boolean;
  hasProhibition: boolean;
  bullets: string[];
};

export const DISPOSAL_TONE_STYLE: Record<
  DisposalTone,
  { bg: string; border: string; color: string; badgeBg: string }
> = {
  recycle: { bg: '#ECFDF5', border: '#059669', color: '#047857', badgeBg: '#D1FAE5' },
  general: { bg: '#F1F5F9', border: '#64748B', color: '#334155', badgeBg: '#E2E8F0' },
  food: { bg: '#FEFCE8', border: '#CA8A04', color: '#854D0E', badgeBg: '#FEF08A' },
  bulky: { bg: '#FFF7ED', border: '#EA580C', color: '#9A3412', badgeBg: '#FFEDD5' },
  hazard: { bg: '#FEF2F2', border: '#DC2626', color: '#991B1B', badgeBg: '#FEE2E2' },
  special: { bg: '#EFF6FF', border: '#2563EB', color: '#1D4ED8', badgeBg: '#DBEAFE' },
};

/** 43종 전 품목 대상 1초 결론 및 목록 1줄 힌트 파생 */
export function getDisposalSummary(item: Item): DisposalSummary {
  const name = item.name;
  const cat = item.category;
  const howTo = item.howTo;
  const combined = `${name} ${howTo}`;

  if (name.includes('아이스팩') && howTo.includes('물') && howTo.includes('젤')) {
    return {
      headline: '재질 구분 필수 · 젤은 종량제봉투 / 물은 비닐류',
      subBadge: '재질 확인',
      shortHint: '젤=종량제 · 물=비닐류',
      tone: 'special',
    };
  }

  if (name.includes('폐전구') && combined.includes('LED') && combined.includes('백열')) {
    return {
      headline: 'LED는 폐형광등 수거함 · 백열전구는 종량제봉투',
      subBadge: '종류별 구분',
      shortHint: 'LED=수거함 · 백열=종량제',
      tone: 'hazard',
    };
  }

  if (name.includes('치약') && name.includes('튜브') && howTo.includes('펌프') && howTo.includes('종량제')) {
    return {
      headline: '본체·뚜껑은 플라스틱 · 펌프/복합 튜브는 종량제봉투',
      subBadge: '부속 분리',
      shortHint: '본체=플라스틱 · 펌프=종량제',
      tone: 'special',
    };
  }

  if (name.includes('폐의약품')) {
    return {
      headline: '약국·보건소·행정복지센터 폐의약품 전용 수거함',
      subBadge: '유해폐기물',
      shortHint: '약국·보건소 수거함',
      tone: 'hazard',
    };
  }

  if (cat === '생활계 유해폐기물') {
    return {
      headline: '행정복지센터·구청 유해폐기물 전용 수거함',
      subBadge: '유해폐기물',
      shortHint: '유해폐기물 수거함',
      tone: 'hazard',
    };
  }

  if (cat === '전지·조명') {
    const shortHint = name.includes('건전지')
      ? '폐건전지 전용 수거함'
      : name.includes('형광등')
        ? '폐형광등 전용 수거함'
        : '전용 수거함 배출';
    return {
      headline: '지정 전용 수거함 (행정복지센터·대리점 등)',
      subBadge: '전용 수거함',
      shortHint,
      tone: 'hazard',
    };
  }

  if (cat === '대형폐기물') {
    return {
      headline: '구청 대형폐기물 신고 후 스티커(납부필증) 부착',
      subBadge: '사전 신고',
      shortHint: '대형폐기물 신고 배출',
      tone: 'bulky',
    };
  }

  if (cat === '공사장 생활폐기물') {
    return {
      headline: '불연성 특수규격 마대(PP마대) 구입 후 배출',
      subBadge: '특수규격 마대',
      shortHint: '불연성 마대(PP마대)',
      tone: 'bulky',
    };
  }

  if (cat === '가전' && (howTo.includes('무상 회수') || howTo.includes('방문수거'))) {
    return {
      headline: '무상 방문수거(1599-0903) 또는 대형폐기물 신고',
      subBadge: '무상 방문수거',
      shortHint: '방문수거(1599-0903)',
      tone: 'bulky',
    };
  }

  if (name.includes('소형가전')) {
    return {
      headline: '지자체 소형가전 전용 수거함',
      subBadge: '전용 수거함',
      shortHint: '소형가전 전용 수거함',
      tone: 'recycle',
    };
  }

  if (name.includes('종이팩') || howTo.includes('종이팩 전용')) {
    return {
      headline: '종이팩 전용 수거함 (없으면 끈으로 묶어 배출)',
      subBadge: '별도 배출',
      shortHint: '종이팩 전용 수거함',
      tone: 'recycle',
    };
  }

  if (name.includes('투명 페트병')) {
    return {
      headline: '투명 페트병 전용 분리배출 (별도 봉투)',
      subBadge: '별도 배출',
      shortHint: '투명 페트병 전용 배출',
      tone: 'recycle',
    };
  }

  if (name.includes('헌옷')) {
    return {
      headline: '의류 전용 수거함 또는 문전수거',
      subBadge: '전용 수거함',
      shortHint: '의류 전용 수거함',
      tone: 'recycle',
    };
  }

  if (name.includes('폐식용유')) {
    return {
      headline: '폐식용유 전용 수거함',
      subBadge: '전용 수거함',
      shortHint: '폐식용유 전용 수거함',
      tone: 'recycle',
    };
  }

  if (name.includes('타이어') || howTo.includes('역회수')) {
    return {
      headline: '정비업소·판매소 등 역회수 경로',
      subBadge: '역회수 배출',
      shortHint: '정비업소·역회수 배출',
      tone: 'special',
    };
  }

  if (name.includes('연탄재') || cat === '기타') {
    return {
      headline: '완전히 식힌 뒤 투명 비닐봉투에 별도 배출',
      subBadge: '화재 주의',
      shortHint: '냉각 후 투명 봉투',
      tone: 'special',
    };
  }

  if (cat === '음식물') {
    return {
      headline: '물기·이물질 제거 후 음식물쓰레기 전용 용기',
      subBadge: '음식물류',
      shortHint: '음식물 전용 용기',
      tone: 'food',
    };
  }

  if (cat === '일반쓰레기' && howTo.includes('특수규격 마대')) {
    return {
      headline: '종량제봉투 또는 특수규격 마대 (거주 구청 확인)',
      subBadge: '구청별 상이',
      shortHint: '종량제 · PP마대',
      tone: 'general',
    };
  }

  if (cat === '일반쓰레기' || howTo.includes('종량제봉투')) {
    return {
      headline: '종량제봉투 (일반쓰레기)',
      subBadge: '일반쓰레기',
      shortHint: '종량제봉투',
      tone: 'general',
    };
  }

  return {
    headline: `${cat} 재활용 분리배출`,
    subBadge: '재활용',
    shortHint: `${cat} 분리배출`,
    tone: 'recycle',
  };
}

/** 대전시 4원칙 기반 행동 아이콘 스텝 파생 */
export function getActionSteps(item: Item): ActionStep[] {
  const text = `${item.howTo} ${item.caution}`;
  const hasEmpty = /비우|물기|제거|빼|식힌|소화/.test(text);
  const hasRinse = /헹구|헹궈|세척|씻|이물질/.test(text);
  const hasSeparate = /떼고|떼어|분리|제거|스프링|라벨|뚜껑|자르지/.test(text);

  let disposeLabel = '전용 배출';
  if (item.category === '대형폐기물' || item.howTo.includes('방문수거')) {
    disposeLabel = '신고 배출';
  } else if (item.category === '일반쓰레기' && !item.name.includes('아이스팩')) {
    disposeLabel = '종량제 배출';
  }

  return [
    { key: 'empty', label: '비우기', active: hasEmpty },
    { key: 'rinse', label: '헹구기', active: hasRinse },
    { key: 'separate', label: '분리하기', active: hasSeparate },
    { key: 'dispose', label: disposeLabel, active: true },
  ];
}

/** 마침표 기준으로 안내 문장을 자연스러운 1~3개 단계 배열로 분리 */
export function splitSteps(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const parts: string[] = [];
  let current = '';
  let parenDepth = 0;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '(') parenDepth++;
    if (ch === ')' && parenDepth > 0) parenDepth--;
    current += ch;

    if (ch === '.' && parenDepth === 0) {
      const next = trimmed[i + 1];
      if (!next || /\s/.test(next)) {
        const cleaned = current.trim();
        if (cleaned) parts.push(cleaned);
        current = '';
      }
    }
  }

  const tail = current.trim();
  if (tail) parts.push(tail);

  if (parts.length <= 3) return parts;
  return [...parts.slice(0, 2), parts.slice(2).join(' ')];
}

/** 주의사항 문장에서 구청별 기준 차이 및 금지/위험 여부 분류 */
export function parseCautionInfo(caution: string): CautionInfo {
  const trimmed = caution.trim();
  const hasDistrictDiff = /구청|조례|유성구|서구|중구|대덕구|동구/.test(trimmed);
  const hasProhibition = /불가|안 됨|아님|않기|말 것|금지|없음|고장|위험/.test(trimmed);
  const bullets = splitSteps(trimmed);

  return {
    hasDistrictDiff,
    hasProhibition,
    bullets: bullets.length > 0 ? bullets : trimmed ? [trimmed] : [],
  };
}
