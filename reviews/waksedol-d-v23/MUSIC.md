# 왁세돌D 유튜브 음악 화면

`dist/music.html`이 게임(`index.html`)과 유튜브 공식 플레이어를 나란히 띄웁니다. 게임 코드는 바꾸지 않았습니다.

- **다른 버전에 넣기:** `music.html`, `music.css`, `music.js`, `songs.js`를 그 버전의 `index.html`과 같은 폴더에 두고 `music.html`을 엽니다. 게임 파일의 이름이 다르면 `music.js`의 `game.src`를 고칩니다.
- **곡 바꾸기:** `songs.js`의 곡명과 유튜브 주소를 고칩니다. 한 곡이 끝나면 다음 곡으로 넘어갑니다.
- **실행:** 유튜브는 파일을 직접 연 화면에서 재생을 막을 수 있으므로 웹 주소로 열어야 합니다. `python3 -m http.server 8023 --bind 127.0.0.1 --directory dist`를 실행한 뒤 <http://127.0.0.1:8023/music.html>을 엽니다.

## 지킬 점

[유튜브 플레이어 규칙](https://developers.google.com/youtube/terms/required-minimum-functionality)과 [개발자 정책](https://developers.google.com/youtube/terms/developer-policies)에 맞춘 부분입니다.

- 플레이어는 200×200 이상으로 항상 보이게 둡니다. 숨기거나 게임 화면으로 가리지 않습니다.
- 탭이 보이지 않으면 재생을 멈춥니다.
- 음원을 내려받거나 소리만 따로 재생하지 않습니다.
- `Referrer-Policy: no-referrer`를 쓰지 않습니다.
