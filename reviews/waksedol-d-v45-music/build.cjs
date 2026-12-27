'use strict';
// 비공개 v44 원본 폴더에서 v45 완성본의 dist를 만듭니다. 원본은 읽기만 합니다.
// 사용법: node build.cjs <WaksedolD-v44 폴더> <새로 만들 dist 폴더>
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const [source, out] = process.argv.slice(2);
if (!source || !out) throw new Error('사용법: node build.cjs <WaksedolD-v44 폴더> <새로 만들 dist 폴더>');
if (fs.existsSync(out)) throw new Error('이미 있는 폴더입니다: ' + out);
const at = (...parts) => path.join(out, ...parts);
const lf = text => text.replace(/\r\n/g, '\n');

fs.cpSync(path.join(source, 'dist'), out, { recursive: true });
fs.renameSync(at('index.html'), at('game.html'));
for (const name of ['index.html', 'music.css', 'music.js'])
  fs.writeFileSync(at(name), lf(fs.readFileSync(path.join(__dirname, name), 'utf8')));

// 인계본의 작은 화면 보정은 style.css 끝에 붙는 줄뿐입니다.
const patch = lf(fs.readFileSync(path.join(source, 'checks/compact-layout.patch'), 'utf8'));
const added = patch.split('\n').filter(line => line.startsWith('+') && !line.startsWith('+++')).map(line => line.slice(1) + '\n');
fs.appendFileSync(at('style.css'), added.join(''));

// 내 음악·영상을 틀면 유튜브 플레이어를 닫도록 알립니다. (controls.patch와 같은 줄)
const local = fs.readFileSync(at('local-music.js'), 'utf8');
const anchor = '  const current=track,n=++attempt;\n';
if (local.split(anchor).length !== 2) throw new Error('local-music.js가 v44 원본과 다릅니다.');
fs.writeFileSync(at('local-music.js'), local.replace(anchor, anchor +
  "  if(typeof Event==='function')document.dispatchEvent?.(new Event('wak-local-start'));\n"));

// 케이 PC에서 실행 중인 완성본과 모든 파일이 같은지 확인합니다.
const EXPECTED = '27219bbfb23742ad92cc628515ec1df663de4bf78dd0b1ea0315269408b47bdc';
const files = fs.readdirSync(out, { recursive: true }).map(name => name.split(path.sep).join('/'))
  .filter(name => fs.statSync(at(name)).isFile()).sort();
const sha = data => crypto.createHash('sha256').update(data).digest('hex');
const total = sha(files.map(name => name + ' ' + sha(fs.readFileSync(at(name))) + '\n').join(''));
if (total !== EXPECTED) throw new Error('완성본과 다릅니다. 원본이 v44 그대로인지 확인해 주세요. ' + total);
console.log('완성본과 같습니다. 파일 ' + files.length + '개: ' + out);
