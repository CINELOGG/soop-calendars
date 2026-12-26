import assert from "node:assert/strict";
import test from "node:test";
import worker from "./waktaverse-scheduler.mjs";
const branch = "wak-stage22-gomem";
const checkedHead = "2fe150cc69bcb1ee4b0860a520ec17f9c789e6c7";
const stamp = s => Date.parse(s + ":00+09:00");
const hour = 3600000;
const first = stamp("2026-12-26T15:08");
const end = stamp("2027-01-02T14:08");
const old = new Date(first - hour).toISOString();
const legacy = [51907643907, 51907785262, 51907967611, 51908294986];
const row = id => ({id, head_branch: branch, created_at: old, updated_at: old, status: "completed"});
const json = value => Response.json(value);
const token = "fixture";
const cron = "8 * * * *";
let history, sha, calls, now, response;
function reset() {
  calls = []; sha = checkedHead; history = legacy.map(row); response = 204;
}
const send = (at, delay=0, trigger=cron) => {
  now = at + delay;
  return worker.scheduled({scheduledTime:at,cron:trigger},{GH_TOKEN:token});
};
const submitted = () => calls.filter(c => c.body);
test.beforeEach(reset);
const realNow = Date.now, realFetch = globalThis.fetch;
test.before(() => {
  Date.now = () => now;
  globalThis.fetch = async (url, options) => {
    calls.push({url,body:options.body});
    assert.equal(options.redirect,"manual");
    if (url.endsWith("/git/ref/heads/"+branch)) {
      assert.equal(options.headers.Authorization,"Bearer "+token);
      if(sha==="denied") return new Response(null,{status:403});
      return json({object:{sha}});
    }
    if (url.includes("raw.githubusercontent.com/")) {
      assert.equal(options.headers,undefined);
      if (url.includes("/live.json?")) return json({waktaverse:{liveChecked:"2026-12-26 08:00"}});
      return new Response('<script id="syncData">{"vodChecked":"2026-12-25 17:25"}</script>');
    }
    assert.equal(options.headers.Authorization, "Bearer "+token);
    if (url.endsWith("/dispatches")) return new Response(null,{status:response});
    if (url.includes("wak-auto.yml/runs?")) return json({workflow_runs:[]});
    if (url.includes("wak-gomem.yml/runs?branch="+branch)) return json({workflow_runs:history});
    if (url.includes("/actions/runs/")) return json(row(Number(url.split("/").pop())));
    throw new Error("Unexpected request");
  };
});
test.after(()=>{Date.now=realNow;globalThis.fetch=realFetch});
test("No web trigger, outside trial, mismatched tick, future or delayed event",async()=>{
  assert.equal((await worker.fetch()).status,404);
  for (const t of [first-hour, end+hour, first+60000]) await send(t);
  await send(first,-1);await send(first,600001);await send(first,0,"* * * * *");
  assert.equal(calls.length,0);
});
test("Skip queued runs, same hour dispatches, completed retries and changed branches",async()=>{
  history[2].status="queued";await send(first);
  history[2].status="completed";history[2].updated_at=new Date(first-60000).toISOString();await send(first);
  history=[{...row(1),created_at:new Date(first).toISOString()}];await send(first);
  history=[];await assert.rejects(send(first),/history/);
  sha="changed";await assert.rejects(send(first),/branch/);
  assert.equal(submitted().length,0);
});
test("Ref lookup denied: no dispatch or fallback to unverified code",async()=>{
  sha="denied";
  await assert.rejects(send(first),/403/);
  assert.equal(calls.length,1);
  assert.equal(submitted().length,0);
});
test("First eligible tick dispatches the trial once even on concurrent and repeated delivery",async()=>{
  await Promise.all([send(first),send(first)]);await send(first);
  assert.equal(submitted().length,1);
  assert.ok(submitted()[0].url.endsWith("/actions/workflows/wak-gomem.yml/dispatches"));
  assert.deepEqual(JSON.parse(submitted()[0].body),{ref:branch});
});
test("No blind retries on a dispatch error",async()=>{
  response=502;
  await assert.rejects(send(first+hour),/502/);
  await send(first+hour);
  assert.equal(submitted().length,1);
});
test("Old run IDs outside the history page, last trial hour, then stop",async()=>{
  history=[row(9)];response=200;
  await send(end);await send(end+hour);
  assert.equal(calls.filter(c=>c.url.includes("/actions/runs/")).length,4);
  assert.equal(submitted().length,1);
});
test("Original live and replay workflow at 25 and 55 stays separate",async()=>{
  for (const slot of ["10:25","09:55"]) await send(stamp("2026-12-27T"+slot),0,"25,55 * * * *");
  assert.deepEqual(submitted().map(x=>JSON.parse(x.body)),[
    {ref:"main",inputs:{jobs:"live,vods"}},{ref:"main",inputs:{jobs:"live"}}]);
  assert.ok(submitted().every(x=>x.url.endsWith("/wak-auto.yml/dispatches")));
});
