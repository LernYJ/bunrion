// 품목 상세의 글에서 중요한 말을 눈에 띄게 보여 준다.
// 데이터(items.json)에는 표시를 넣지 않고 화면에서만 찾아 꾸민다. 강조할 말을 바꾸려면 아래 세 목록만 고친다.
// 색을 구별하기 어려운 사람도 알 수 있게 모두 굵게 한다.

import type { ReactNode } from 'react';
import { Box } from '@mui/material';

/** 버리는 곳의 이름 */
const BIN =
  '(?:종이팩 전용|종이류|유리병|의류 전용|전지|지정|폐형광등|소형가전(?: 분리)?|폐식용유 전용|폐의약품|전용) ?수거함';

/** 하면 안 되는 것 → 빨간색. '유리병 수거함에 넣지 말아 주세요'처럼 장소까지 한 덩어리로 묶어, 버리는 곳으로 오해하지 않게 한다 */
const DONT = `(?:(?:${BIN}|음식물쓰레기|일반쓰레기|캔류|하수구나 변기|하수구)에 )?(?:넣지|섞지|버리지|자르지|분리하지|비우지|분해하지) (?:말고|말아 주세요)|(?:${BIN}에 )?넣을 수 없어요|(?:음식물쓰레기로 )?받지 않아요|(?:캔류로 )?재활용되지 않(?:아요|으니)|재활용이 (?:안 되니|어려우니)|깨진 형광등`;

/** 버리는 곳 → 초록색 */
const PLACE = `종량제봉투|${BIN}|특수규격 ?(?:마대|봉투\\(마대\\))|PP마대|전용 마대|대형폐기물(?!일)|음식물쓰레기로(?= 배출)|(?:종이|비닐|캔|플라스틱|금속|고철|전지)류로|무상 (?:방문수거|회수)|투명(?:·반투명| 비닐)? ?봉투|분리배출 용기|RFID 종량기|정비업소|소매점|약국(?:·보건소)?|공동집하장`;

/** 해야 하는 동작 → 굵게 */
const ACTION =
  "깨지지 않게|신문지로(?: 여러 번| 잘)? (?:싸서|싸요)|완전히 (?:비운|식힌|식혀요|비워요)|내용물을 비우고|헹(?:군 뒤|궈서|궈)|물기를(?: 최대한| 충분히)? (?:빼고|빼요|빼)|(?:끈으로 )?묶어(?:서| 주세요)?|'위험물'|구청에 (?:확인|신고)|테이프로 감거나|노즐을 눌러|스프링을 빼";

const PATTERN = new RegExp(`(${DONT})|(${PLACE})|(${ACTION})`, 'g');

export function EmphasisText({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(PATTERN)) {
    const color = match[1] ? 'error.dark' : match[2] ? 'primary.dark' : 'text.primary';
    parts.push(
      text.slice(last, match.index),
      <Box component="strong" key={match.index} sx={{ fontWeight: 700, color }}>
        {match[0]}
      </Box>,
    );
    last = match.index + match[0].length;
  }
  return (
    <>
      {parts}
      {text.slice(last)}
    </>
  );
}
