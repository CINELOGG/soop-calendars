'use strict';
// Order follows the garage. Text is chosen once per completed run.
const ineDeclaration='그냥 확실하게 얘기할게요. 소통 안 합니다, 저는. 제 맘대로 할 거예요. 제 맘대로. 앞으로도 계속 제 맘대로 하겠습니다.';
const inePrize='그냥 이기려는 생각만 하세요. 상금 드릴 테니까.';
const ineBaby='아니 그러니까, 나도 너무 뽑고 싶지! 들어 봐. 한 번도 플레이를 안 해 보셨대. 완전 인재잖아. 나도 뽑고 싶어! 나도 뽑고 싶은데 린걸 님은 갓난애기가 아니잖아. 다른, 다른 분들은 “응애, 응애” 하는데 린걸 님은 “어머니, 분유는, 분유통은 제가 잡고 먹겠습니다. 힘드시잖아요.” 이렇게 하시는 분이잖아요!';
const ineSurgery='아이씨, 미친 새끼 아니야? 아니, 그 수술 아니라고! 아니야, 그 수술 아니야!';
const jingDebut='MBC V+ 음중에 이세돌 나온 거 봤어? 뭐야, 이거? 강렬한 존재감을 남긴 데뷔곡 TOP 10. 잠깐만, 이 라인업에 왜 우리가… 에? 영광입니다. 어머, 세상에. 라인업이… 아니, 저희가 있어도 되는 걸까요?';
const jingRace='와! 가자, 짜장아! 와!';
const jingPet='왜 돈 다 안 먹고 다녀? 내가 메이플 펫도 아니고.';
const lilpaHug='안아 달라고요?';
const lilpaBrain='나 진짜 이 말 해도 되나? 조, 존나 섹시해! 와, 아니 저 뇌섹… 미쳤다.';
const lilpaMain='나야 나! 나 이세돌 메인보컬이라고! 이러면서 내가…';
const lilpaWow='아니, 와우를 그렇게 좋아하면 말을 하지 그랬어, 얘들아!';
const juruWow='어… 아, 하지 마? 아, 와우 하지 마? 믿지 않습니다. 속지 않습니다.';
const juruRank='접대 끝나니깐 귀신같이 10등, 인정? 음… 다들 근데 역시 프로라 그런가? 연기도 잘하시네? 너무 자연스러워서 순간 내 실력인 줄 알고 착각할 뻔했어.';
const juruRumor='히힛, 히히히히, 헤헷. 이게 누구야? 신스몰게임동의 주르르 님 아니세요? 아! 아, 벌써 소문이 났… 퍼졌어요? 벌써 소문이 거기까지 퍼졌어요?';
const seguHidden='히든 내 거다! 히든 내 거다!';
const wakClub='와우는 롤이나 배그 처럼 언제든 꺼내먹을 수 있는 하나의 컨텐츠';
const wakMmo='와우를 안 해 보셨으면 MMO RPG를 해보신게 아닙니다';
const wakLight='와우는 처음 하시는 분들이 하기 좋은 라이트한 RPG 입니다.';
const chanLegend='진짜 레전드네, 그냥.';
const chanSoop='저는 진짜… 오히려, 어? 이분들이랑 진짜 만날 일은 없을 것 같다, 이런 생각 했거든요. 이세돌 데뷔하고 나서도? 왜냐면은 보통 이제 숲에 계시니까. 어쩌다 보니까 내가 숲에 오게 돼가지고… 근데 숲 온 거? 진짜 오히려 너무 좋아, 그냥.';
const chanWow='나 쉬었는데 왜 더 잘해졌지? 뭐지? 나 와우만 했는데.';
const chanConfident='나는 자신이 없다. 실패할 자신이.';
const kartLines=[
 [
  '와우 민심 조졌다고요? 잔디는 더 조졌어요 개조졌었어 매년매년 하지만 버축대 재밌었죠? 상관없는겁니다.',
  wakClub,
  wakMmo,
  wakLight,
  '올해는 제가 뭐… 쳐누워서 반년 동안 와우 해가지고.',
  '내년에는… 내년 초에 말씀드리겠습니다.',
  '나 마이크 꺼져 있다니까 뭔 소리야.',
  '더 많은 루키를 발굴을 한번 해보도록 하겠습니다.'
 ],
 [
  ineDeclaration,
  inePrize,
  ineBaby,
  '그러면 그렇게까진 미안하지 않은 것 같네요.',
  '내가 그게 마음에 들어야 돼.',
  '약속 같은 거 하면 안 된다고 생각해.',
  ineSurgery
 ],
 [
  '저리 가! 저리 가!',
  '와우를 더 하시겠다는 건가?',
  '안 꺼져 있어요…',
  jingDebut,
  jingRace,
  jingPet
 ],
 [
  '야야, 못하겠으면 나와 나와.',
  '아 잠시만, 내 돈인가?',
  '챠니의 방송 이제 내 거다!',
  lilpaHug,
  lilpaBrain,
  lilpaMain,
  lilpaWow
 ],
 [
  '아아! 내가 안 된다고 했잖아아아!',
  '와우단은 좋은 모니터 필요 없잖아!',
  '나도 너의 언니지.',
  juruWow,
  juruRank,
  juruRumor,
  '언니 나 돈 줘. 언니 나 밥 줘. 언니 나 운전해 줘.'
 ],
 [
  '아, 잠깐만! 나 대상인가?',
  '비챤 씨, 끝나고 남으세요.',
  '당신은 뭔데요?',
  seguHidden,
  '왜 내가 이 말에 신경을 써야 되지?',
  '왁굳님 졌잖아요. 왜 음음 하세요?',
  '와, 진짜 와우를 얼마나 사랑하는 거야?'
 ],
 [
  '그럼 실버에 있었겠죠.',
  '엮지 말아주세요. 모르는 사람입니다.',
  '조용히 하세요.',
  chanLegend,
  chanSoop,
  chanWow,
  chanConfident
 ]
];
const jingExitLine='앙! 거기 너? 너? 가서 빵 사 와!';
const secondLine='아, 나 2등이네~ (…) 역시 나야.';
// Match only the exact caption and kart supplied with each SOOP link.
const resultClips=[
 new Map([
  ['더 많은 루키를 발굴을 한번 해보도록 하겠습니다.',216403849]
 ]),
 new Map([
  ['그러면 그렇게까진 미안하지 않은 것 같네요.',200437723],
  ['내가 그게 마음에 들어야 돼.',200445867],
  [ineDeclaration,188207559],
  [inePrize,184094439],
  [ineBaby,185462223]
 ]),
 new Map([
  ['저리 가! 저리 가!',216337775],
  [jingDebut, 208636961],
  [jingRace, 212819063],
  [jingPet, 189280259]
 ]),
 new Map([
  ['야야, 못하겠으면 나와 나와.',216085129],
  ['챠니의 방송 이제 내 거다!',216293499],
  [lilpaHug, 210357639],
  [lilpaMain, 199195221],
  [lilpaWow, 208599861]
 ]),
 new Map([
  ['아아! 내가 안 된다고 했잖아아아!',215763979],
  [juruWow, 211480733],
  [juruRank, 204128221],
  ["언니 나 돈 줘. 언니 나 밥 줘. 언니 나 운전해 줘.", 214308363]
 ]),
 new Map([
  ['아, 잠깐만! 나 대상인가?',216417855],
  ['비챤 씨, 끝나고 남으세요.',216081145],
  [seguHidden, 191253543],
  ["왜 내가 이 말에 신경을 써야 되지?", 195796815],
  ["왁굳님 졌잖아요. 왜 음음 하세요?", 214532219],
  ["와, 진짜 와우를 얼마나 사랑하는 거야?", 208030153]
 ]),
 new Map([
  ['그럼 실버에 있었겠죠.',216081145],
  ['조용히 하세요.',216293499],
  [chanLegend, 192550495],
  [chanWow, 215667967],
  [chanConfident, 215838369]
 ])
];
// Verified SOOP posts for WAK. Written sources are separate from video and voice clips.
const wakSourcePosts=new Map([
 [wakClub,214122501],
 [wakMmo,211178831],
 [wakLight,211178831]
]);
function resultUrl(id,line){
 const clip=resultClips[id]?.get(line);
 if(clip)return 'https://vod.sooplive.com/player/'+clip;
 const post=id===0&&wakSourcePosts.get(line);
 return post?'https://www.sooplive.com/station/ecvhao/post/'+post:''
}
// Match the actual caption and driver. Reordering or adding lines must never shift voices.
const resultVoices=[
 new Map([
  ['와우 민심 조졌다고요? 잔디는 더 조졌어요 개조졌었어 매년매년 하지만 버축대 재밌었죠? 상관없는겁니다.','wak-01'],
  ['올해는 제가 뭐… 쳐누워서 반년 동안 와우 해가지고.','wak-05'],
  ['내년에는… 내년 초에 말씀드리겠습니다.','wak-06'],
  ['나 마이크 꺼져 있다니까 뭔 소리야.','wak-07'],
  ['더 많은 루키를 발굴을 한번 해보도록 하겠습니다.','wak-08']
 ]),
 new Map([
  [ineDeclaration,'ine-01'],
  [inePrize,'ine-02'],
  [ineBaby,'ine-03'],
  ['그러면 그렇게까진 미안하지 않은 것 같네요.','ine-04'],
  ['내가 그게 마음에 들어야 돼.','ine-05'],
  ['약속 같은 거 하면 안 된다고 생각해.','ine-06'],
  [ineSurgery,'ine-07']
 ]),
 new Map([
  ['저리 가! 저리 가!','jing-01'],
  ['와우를 더 하시겠다는 건가?','jing-02'],
  ['안 꺼져 있어요…','jing-03'],
  [jingDebut,'jing-04'],
  [jingRace,'jing-05'],
  [jingPet,'jing-06'],
  [jingExitLine,'jing-bread']
 ]),
 new Map([
  ['야야, 못하겠으면 나와 나와.','lilpa-01'],
  ['아 잠시만, 내 돈인가?','lilpa-02'],
  ['챠니의 방송 이제 내 거다!','lilpa-03'],
  [lilpaHug,'lilpa-04'],
  [lilpaBrain,'lilpa-05'],
  [lilpaMain,'lilpa-06'],
  [lilpaWow,'lilpa-07']
 ]),
 new Map([
  ['아아! 내가 안 된다고 했잖아아아!','juru-01'],
  ['와우단은 좋은 모니터 필요 없잖아!','juru-02'],
  ['나도 너의 언니지.','juru-03'],
  [juruWow,'juru-04'],
  [juruRank,'juru-05'],
  [juruRumor,'juru-06'],
  ['언니 나 돈 줘. 언니 나 밥 줘. 언니 나 운전해 줘.','juru-07']
 ]),
 new Map([
  ['아, 잠깐만! 나 대상인가?','segu-01'],
  ['비챤 씨, 끝나고 남으세요.','segu-02'],
  ['당신은 뭔데요?','segu-03'],
  [seguHidden,'segu-04'],
  ['왁굳님 졌잖아요. 왜 음음 하세요?','segu-06'],
  ['아, 나 2등이네~ (…) 역시 나야.','segu-silver']
 ]),
 new Map([
  ['그럼 실버에 있었겠죠.','chan-01'],
  ['엮지 말아주세요. 모르는 사람입니다.','chan-02'],
  ['조용히 하세요.','chan-03'],
  [chanLegend,'chan-04'],
  [chanSoop,'chan-05'],
  [chanWow,'chan-06'],
  [chanConfident,'chan-07']
 ])
];
const previousLine=[];
let jingExitSeen=false;
function resultLine(id,reason,placedSecond){
 let line,choices=kartLines[id];
 if(id===2&&(reason==='완주'||reason==='코스 이탈')){
  choices=choices.concat(jingExitLine);
  if(reason==='코스 이탈'&&!jingExitSeen){
   line=jingExitLine;
   jingExitSeen=true
  }
 }
 if(id===5&&reason==='완주'&&placedSecond)line=secondLine;
 const available=choices.filter(x=>x!==previousLine[id]);
 return previousLine[id]=line||available[Math.floor(Math.random()*available.length)]
}
