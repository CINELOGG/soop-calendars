'use strict';
// Exercise wrapping and card widths without distributing recorded lines.
const kartLines = Karts.map(([name]) => [
  name + ' 카트 주행이 끝났습니다. 기록과 점수를 확인해 주세요.',
  '긴 문장 검사입니다. 작은 화면에서도 대사와 점수, 이동 거리, 남은 연료가 보이고 결과표 아래에 카트가 온전히 보이는지 확인해 주세요.'
]);
function resultLine(id) { return kartLines[id][typeof location !== 'undefined' && location.search.includes('long=1') ? 1 : 0] }
