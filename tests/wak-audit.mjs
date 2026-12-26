import assert from 'node:assert/strict';
import {readAll,readOne,audit,duplicates,startDay,applyStarts,recheck,applyRecheck} from '../tools/wak-audit.mjs';
import {block} from '../tools/wak-auto.mjs';
const v=(id,extra={})=>({title_no:id,user_id:'ecvhao',reg_date:'2026-12-20 01:00:00',title_name:'제목 '+id,auth_no:101,ucc:{total_file_duration:3600000,file_type:'REVIEW'},...extra});
const pages={1:[v(1),v(2)],2:[v(3)]};
const page=url=>Number(new URL(url).searchParams.get('page'));
assert.equal((await readAll(0,async u=>({data:pages[page(u)]||[],meta:{last_page:2}}))).length,3);
assert.equal((await readAll(0,async u=>({data:pages[page(u)]||[]}))).length,3);
await assert.rejects(readAll(0,async()=>({data:[v(1)]})),/repeats/);
await assert.rejects(readAll(0,async()=>({})),/Unexpected/);
const row=(id,title='제목 '+id,length='1:00:00')=>[0,String(id),'2026-12-20',title,length,0,'',null,null];
const lists=[[v(1),v(2),v(3),v(4,{auth_no:102}),v(5)],null,[],[],[],[],[]];
const r=audit({stored:[row(1),row(2,'옛 제목'),row(9),[1,'77','2026-12-20','x','1:00',0,'',null,null]],review:{vod:{9:{id:5}}},lists});
assert.deepEqual(r.missing.map(x=>x[1]),['3']);
assert.deepEqual(r.restricted.map(x=>x[1]),['4']);
assert.deepEqual(r.changed,[[0,'2','title','옛 제목','제목 2']]);
assert.deepEqual(r.absent.map(x=>x[1]),['9'],'an unread channel must not look withdrawn');
assert.deepEqual(r.failed,[1]);
assert.deepEqual(duplicates([row(1,'a'),row(2,'a'),row(3,'b')]),[['1','2']]);
assert.deepEqual(await readOne(0,'9',async()=>({deleted:true})),{id:'9',member:0,status:'deleted'});
assert.equal((await readOne(0,'9',async()=>v(9,{auth_no:102,ucc:{flag:'BJ_HIDDEN'}}))).status,'private');
assert.equal((await readOne(0,'9',async()=>v(9))).status,undefined);
await assert.rejects(readOne(0,'9',async()=>v(8)),/Unexpected/);
// Uploaded 01:00 after one hour, so it began at midnight unless the thumbnail names an earlier broadcast day.
const thumb=day=>({ucc:{total_file_duration:3600000,file_type:'REVIEW',thumb:'//x/p?rowKey='+day+'_364A461D_299499247_2_r'}});
assert.equal(startDay(v(1)),'2026-12-20');
assert.equal(startDay(v(1,{reg_date:'2026-12-20 00:59:59'})),'2026-12-19');
assert.equal(startDay(v(1,thumb('20261219'))),'2026-12-19','a later part keeps the broadcast day');
assert.throws(()=>startDay(v(1,thumb('20261221'))),/start day/);
const kept=[...row(2)];kept[8]='2026-12-18';const late=[...row(3)];late[8]='2026-12-20';
const s=applyStarts([row(1),kept,late,row(4),[1,...row(5).slice(1)]],[1,2,3,5].map(i=>v(i,thumb('20261219'))));
assert.deepEqual(s.rows.map(x=>x[8]),['2026-12-19','2026-12-18','2026-12-19',null,null]);
assert.equal(s.changed.length,2);
// The daily recheck: 1 public, 2 deleted, 3 hidden, 4 unlisted but public, 5 public again, 6 of an unread channel, 7 unclear.
const site=(vod,rows)=>'<script id="vodData">'+JSON.stringify(rows)+'</script>\n<script id="reviewData">'+JSON.stringify({vod,sources:{}})+'</script>\n<script id="syncData">{"reviewUpdated":"2026-12-20 00:00"}</script>\n{\n "2":[1],\n "4":[1]\n}';
const old=site({3:{title:'정정'},5:{status:'private'}},[row(1),row(2),row(3)]),past=[row(4),row(5),[1,...row(6).slice(1)],row(7)];
const answers={2:{deleted:true},3:v(3,{auth_no:102,ucc:{flag:'BJ_HIDDEN'}}),4:v(4),7:{}};
const ask=async url=>{
 const one=url.match(/title\/(\d+)$/);if(one)return answers[one[1]];
 if(url.includes('/inehine/'))throw Error('down');
 return {data:url.includes('/ecvhao/')?[v(1),v(5)]:[],meta:{last_page:1}}
};
const found=await recheck(old,past,ask);
assert.deepEqual(found.gone,[{id:'2',status:'deleted'},{id:'3',status:'private'}]);
assert.deepEqual(found.back,['5']);assert.equal(found.unread,1);assert.equal(found.count,6);assert.equal(found.failed.length,2);
const marked=applyRecheck(old,{...found,checked:'2026-12-27 12:30'});
assert.deepEqual(block(marked.html,'reviewData').vod,{2:{status:'deleted'},3:{title:'정정',status:'private'}});
assert.equal(block(marked.html,'syncData').reviewUpdated,'2026-12-27 12:30');
assert(!marked.html.includes(' "2":[')&&marked.html.includes(' "4":['));
const twice=applyRecheck(marked.html,{...found,checked:'2026-12-28 12:30'});
assert.equal(twice.html,marked.html,'nothing new means no change and no deployment');
console.log('PASS replay audit');

// A confirmed trim or subscription change invalidates old seek links.
// A partial list, network failure or older snapshot may not overwrite a correction.
const trimmed=site({},[row(1),row(2)]);
const list=async url=>({data:url.includes('ecvhao')?[v(1,{auth_no:107}),v(2,{ucc:{file_type:'REVIEW',total_file_duration:2270000}})]:[],meta:{last_page:1}});
const edits=await recheck(trimmed,[],list);
const next=applyRecheck(trimmed,{...edits,checked:'2026-12-27 11:30'});
assert.deepEqual(next.changed,['1','2']);
assert.deepEqual(block(next.html,'reviewData').vod,{1:{locked:1},2:{length:'37:50'}});
assert.equal(applyRecheck(next.html,{...edits,checked:'2026-12-27 11:31'}).html,next.html);
assert.equal(applyRecheck(next.html,{gone:[{id:'1',status:'deleted'}],checked:'2026-12-27 10:00'}).html,next.html);
assert.deepEqual((await recheck(next.html,[],list)).changes,[]);
assert.deepEqual((await recheck(next.html,[],async()=>{throw Error('offline')})).changes,[]);
const malformed=await recheck(trimmed,[],async url=>url.includes('/title/')?v(1,{reg_date:null}):{data:url.includes('ecvhao')?[v(1,{reg_date:null}),v(2,{auth_no:107})]:[],meta:{last_page:1}});
assert.deepEqual(malformed.changes.map(row=>row.id),['2']);
assert.deepEqual(malformed.gone,[]);
assert.equal(malformed.failed.length,1);
assert.equal(applyRecheck(next.html,{gone:[{id:'1',status:'deleted'}],checked:'2026-12-27 11:30'}).html,next.html);
