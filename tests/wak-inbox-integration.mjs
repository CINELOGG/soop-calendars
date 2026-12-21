import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {call} from '../tools/wak-inbox/test.mjs';
const script=readFileSync(new URL('../dist/report.html',import.meta.url),'utf8').split('<script>')[1].split('</script>')[0];
const elements={},get=id=>elements[id]??=({id,hidden:false,value:'',disabled:false,focus(){},setCustomValidity(){},reportValidity(){},reset(){},querySelector:()=>get('lookupButton')});
get('kind').selectedOptions=[{text:'숲 챕터'}];get('kind').value='chapter';
get('kind').options=[];get('member').options=[];get('preview').hidden=true;
let posts=0,fail=true,handle,code;
const fetch=async(url,opt)=>{
 const path=new URL(url).pathname;
 if(path==='/health')return Response.json({ok:true,service:'wak-inbox-v1'});
 if(path.endsWith('status.json'))return Response.json({[handle]:'verified'});
 const body=JSON.parse(opt.body);
 const result=await call(body,path);
 if(path==='/report'){
  posts++;assert.equal(body.video,'215436955');assert.equal(body.description,'전송 모의 검증');
  if(fail){fail=false;code=body.receipt;assert.equal(result.status,201);throw Error('connection lost after write')}
  assert.equal(result.status,200);assert.equal(code,body.receipt);
 }else handle=result.data.handle;
 return Response.json(result.data,{status:result.status});
};
const listeners=new Set();
const window={addEventListener:(key,fn)=>listeners.add(fn),removeEventListener:(key,fn)=>listeners.delete(fn),confirm:()=>false};
runInNewContext(script,{window,document:{getElementById:get,querySelectorAll:()=>[]},location:{hash:'#video=215436955'},URLSearchParams,crypto,fetch,setTimeout,clearTimeout,AbortController,AbortSignal});
get('description').value='전송 모의 검증';get('video').value='https://vod.sooplive.com/player/215436955?private=1';
get('point').value='6:29:44';const ev={preventDefault(){},target:get('lookup')};
get('report').onsubmit(ev);assert.equal(posts,0);assert.match(get('summary').textContent,/change_second=23384/);
await get('send').onclick();assert.match(get('message').textContent,/확인하지 못/);assert.equal(get('preview').hidden,false);
await get('send').onclick();assert.equal(get('reference').textContent,code);assert.equal(get('done').hidden,false);
await get('lookup').onsubmit(ev);assert.match(get('lookupResult').textContent,/수정 완료/);
assert.equal(listeners.size,1);
get('again').onclick();assert.equal(get('done').hidden,false);
window.confirm=()=>true;get('again').onclick();
assert.equal(get('done').hidden,true);assert.equal(listeners.size,0);
assert.equal(get('number').value,'');
console.log('PASS report script -> in-memory D1 -> lost response, retry, receipt, status. No external requests.');
