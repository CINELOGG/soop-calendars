# 왁세돌D v44 검토본

[첫 화면](dist/index.html#L11-L22) · [7곡 목록](youtube-links.md) · [곡 선택과 링크 갱신](dist/play.js#L86-L103) · [기기 음악·영상 미니 플레이어](dist/local-music.js)

이 브랜치의 v44 코드는 `reviews/waksedol-d-v44/dist`에 있습니다. 첫 화면에서 곡을 고르면 재생 링크가 바뀌고, 새로고침 후에도 선택이 유지됩니다. 유튜브 링크는 새 탭에서 열립니다. 사용자가 기기에서 직접 고른 음악·영상은 미니 플레이어로 재생합니다.

## 실행과 확인

저장소 루트에서 아래 명령을 실행하고 [로컬 첫 화면](http://127.0.0.1:8023/)을 엽니다. 별도의 패키지 설치나 빌드는 필요 없습니다.

```sh
cd reviews/waksedol-d-v44
node test.cjs
python3 -m http.server 8023 --bind 127.0.0.1 --directory dist
```

- Node.js 24에서 8개 테스트 묶음이 통과했습니다. 곡 선택, 기기 파일 재생 제어, 출발, 스킬, 콤보, 맵, 결승선 판정과 결과 화면을 검사합니다.
- Chromium에서 1440×900과 390×844 화면으로 7곡의 제목과 링크를 목록에 대조하고 선택 유지, 카트 7대 표시, 주행 시작을 확인했습니다. 외부 영상 재생과 실제 기기 음질은 검사하지 않았습니다.

## 원본 미디어를 뺀 범위

캐릭터·응원단 그림 5장과 음성·효과음 62개를 제외했습니다. 카트 색과 번호가 그림 자리에 표시됩니다. 자막과 링크, 코드로 합성하는 효과음은 유지했습니다.

| 파일 | 검토본에만 적용한 변경 |
| --- | --- |
| [index.html](dist/index.html) | 첫 화면의 그림 미리 불러오기 생략 |
| [roster-art.js](dist/roster-art.js) | 원본과 같은 프레임 크기에 색상과 번호 표시 |
| [sound.js](dist/sound.js) | 음성 및 녹음된 효과음 요청 생략 |

[restore-source.patch](restore-source.patch)는 위 세 파일의 코드 차이만 담습니다. 그대로 실행할 때는 패치가 필요 없습니다. 원본 v44의 코드와 비교하려면 별도 작업 사본의 저장소 루트에서 아래 명령을 실행합니다. 적용 후 14개 파일 전부가 배포본의 텍스트 소스와 바이트 단위로 일치하는지 확인했습니다. 원본 이미지나 소리 파일은 패치에도 들어 있지 않습니다.

```sh
git apply --directory=reviews/waksedol-d-v44 reviews/waksedol-d-v44/restore-source.patch
```
