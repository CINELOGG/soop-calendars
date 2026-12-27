# 왁세돌D v45 · 유튜브 음악 화면

v44 원본에 유튜브 공식 플레이어를 붙인 완성본을 만드는 파일입니다. 원본 그림, 음성, 게임 코드는 들어 있지 않습니다. 비공개 v44 원본이 있어야 완성본을 만들 수 있습니다.

| 파일 | 내용 |
| --- | --- |
| `index.html`, `music.css`, `music.js` | 새 첫 화면. 게임을 프레임으로 띄우고 아래쪽 띠에 플레이어, 곡 순서, 진행 막대, 음량, 다음 곡, 닫기를 표시 |
| `build.cjs` | v44 원본 폴더에서 완성본 `dist`를 만들고, 케이가 PC에서 실행 중인 완성본과 같은지 확인 |

## 만드는 방법

```
node build.cjs <WaksedolD-v44 폴더> <새로 만들 dist 폴더>
```

`WaksedolD-v44`는 `dist`와 `checks`가 들어 있는 비공개 원본 폴더입니다. 원본은 바꾸지 않습니다. "완성본과 같습니다"가 나오면 새 `dist` 전체를 게임 사이트에 올립니다. 하나라도 다르면 오류로 끝납니다.

원본에서 바뀌는 것은 네 가지입니다.

1. 원래 `index.html`은 내용 그대로 `game.html`이 됩니다.
2. 위의 새 파일 세 개를 넣습니다.
3. 원본에 있는 `checks/compact-layout.patch`를 `style.css`에 적용합니다.
4. `local-music.js`에 내 음악·영상을 틀 때 유튜브를 닫도록 알리는 한 줄을 넣습니다.

`music.js`에는 `controls.patch`의 재생 패널 수정이 이미 들어 있으므로 그 패치를 다시 적용하지 않습니다.

## 사이트 설정

- 콘텐츠 보안 정책(CSP)이 있으면 `script-src`와 `frame-src`에 `'self'`와 `https://www.youtube.com`을 허용합니다. `style-src`에 `'unsafe-inline'`이 없으면 음향 설정의 유튜브 음량 줄이 흐트러집니다.
- 게임이 같은 사이트의 프레임에서 열리므로 `X-Frame-Options: DENY`와 `frame-ancestors 'none'`은 쓸 수 없습니다. `SAMEORIGIN`과 `'self'`는 됩니다.
- `Referrer-Policy: no-referrer`이면 유튜브가 재생을 막습니다. `strict-origin-when-cross-origin`을 권합니다.
- 주소가 같아야 기존 기록(`wak-timeattack-map1-v1`)과 응원단 그림(`wak-map1-cheers`)이 남습니다. 저장소를 초기화하지 않습니다. 유튜브 음량은 `wak-youtube-volume`에 따로 저장합니다.

플레이어는 200×200 이상으로 항상 보여야 하며, 숨기거나 다른 화면으로 가리면 [유튜브 규칙](https://developers.google.com/youtube/terms/required-minimum-functionality)에 어긋납니다.
