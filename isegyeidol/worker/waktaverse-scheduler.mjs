// 왁타버스 캘린더의 GitHub Actions 지연 보완용 Worker
// Cloudflare Cron (UTC) 25,55 * * * * + 8 * * * * (고멤 시험 전용)
// 일반 웹 요청은 GitHub Actions를 실행할 수 없습니다.
const REPO = "CINELOGG/soop-calendars";
const WORKFLOW = "https://api.github.com/repos/" + REPO + "/actions/workflows/wak-auto.yml";
const MINUTE = 60000;

function kst(value) {
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value)) throw new Error("Invalid timestamp");
  const ms = Date.parse(value.replace(" ", "T") + ":00+09:00");
  if (!Number.isFinite(ms)) throw new Error("Invalid KST date");
  return ms;
}

async function publicData(path, at) {
  const url = "https://raw.githubusercontent.com/" + REPO + "/main/" + path;
  const res = await fetch(url + "?minute=" + Math.floor(at / MINUTE), {
    redirect: "manual", signal: AbortSignal.timeout(12000)
  });
  if (!res.ok) throw new Error(path + " HTTP " + res.status);
  return res;
}

async function github(token, suffix, body, endpoint = WORKFLOW) {
  const res = await fetch(endpoint + suffix, {
    method: body ? "POST" : "GET",
    headers: {
      "User-Agent": "waktaverse-scheduler",
      "Accept": "application/vnd.github+json",
      "Content-Type": "application/json",
      ...(token ? { "Authorization": "Bearer " + token } : {}),
      "X-GitHub-Api-Version": "2026-03-10"
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000),
    redirect: "manual"
  });
  if (!res.ok) throw new Error("GitHub Actions HTTP " + res.status);
  return res;
}

const TRIAL_BRANCH = "wak-stage22-gomem";
const TRIAL_HEAD = "2fe150cc69bcb1ee4b0860a520ec17f9c789e6c7";
const API = "https://api.github.com/repos/" + REPO;
const TRIAL = API + "/actions/workflows/wak-gomem.yml";
const LEGACY = [51907643907, 51907785262, 51907967611, 51908294986];
const HOUR = 60 * MINUTE;
const FIRST = kst("2026-12-26 15:00");
const END = kst("2027-01-02 15:00"); // Last eligible tick is 14:08 KST.
let lastRequested = 0;
const pending = new Set();

function inWindow(at, now) {
  return Number.isFinite(at) && at >= FIRST && at < END && now >= at &&
    now < END && now - at <= 10 * MINUTE && new Date(at).getUTCMinutes() === 8;
}

// The four old run IDs can be rerun without changing created_at. Check their
// latest activity as well as the new dispatch history during the handover.
async function trial(at, token) {
  const hour = Math.floor(at / HOUR) * HOUR;
  if (hour <= lastRequested || pending.has(hour)) return;
  pending.add(hour);
  const get = async path => (await github(token, path, null, API)).json();
  try {
    // Public branch check, no additional token scope required.
    const ref = await (await github(null, "/git/ref/heads/" + TRIAL_BRANCH, null, API)).json();
    if (ref.object?.sha !== TRIAL_HEAD) throw new Error("Unreviewed trial branch");
    const history = await (await github(token, "/runs?branch=" + TRIAL_BRANCH + "&per_page=30", null, TRIAL)).json();
    const runs = history.workflow_runs;
    if (!Array.isArray(runs) || !runs.length) throw new Error("Missing trial history");
    for (const run of runs) {
      if (run.head_branch !== TRIAL_BRANCH || !Number.isFinite(Date.parse(run.created_at))) {
        throw new Error("Invalid trial run");
      }
      if (run.status !== "completed" || Date.parse(run.created_at) >= hour) {
        console.log("Trial already started or pending", run.id);
        return;
      }
    }
    for (const id of LEGACY) {
      const run = runs.find(r => r.id === id);
      // After the original runs roll out of the first page, consult them directly.
      const last = run || await get("/actions/runs/" + id);
      if (last.head_branch !== TRIAL_BRANCH || !Number.isFinite(Date.parse(last.updated_at))) {
        throw new Error("Invalid trial handover");
      }
      if (last.status !== "completed" || Date.parse(last.updated_at) >= hour) {
        console.log("Trial legacy job pending or updated", id);
        return;
      }
    }
    if (!inWindow(at, Date.now())) return;
    // One POST only. On an ambiguous response the monitor checks GitHub.
    lastRequested = hour;
    const res = await github(token, "/dispatches", { ref: TRIAL_BRANCH }, TRIAL);
    console.log("Gomem trial accepted", new Date(hour).toISOString(), res.status);
  } finally {
    pending.delete(hour);
  }
}

export default {
  fetch() {
    return new Response("Not found", { status: 404 });
  },

  async scheduled(event, env) {
    const at = event.scheduledTime;
    const now = Date.now();
    if (event.cron === "8 * * * *") {
      if (!inWindow(at, now)) return;
      const token = env.GH_TOKEN?.trim();
      if (!token) throw new Error("GH_TOKEN is missing");
      return trial(at, token);
    }
    if (![25, 55].includes(new Date(at).getUTCMinutes())) return;
    if (now - at > 10 * MINUTE) return console.log("Skipped late trigger");
    const token = env.GH_TOKEN?.trim();
    if (!token) throw new Error("GH_TOKEN is missing");

    const local = new Date(at + 9 * 3600000).toISOString();
    const day = local.slice(0, 10);
    const slot = local.slice(11, 16);
    const due = { "10:25": "10:02", "10:55": "10:02", "17:25": "17:12", "17:55": "17:12", "18:25": "17:12" }[slot];
    const jobs = [];
    const failures = [];

    try {
      const data = await (await publicData("live.json", at)).json();
      const checked = kst(data.waktaverse.liveChecked);
      if (at - checked >= 25 * MINUTE) jobs.push("live");
    } catch (err) {
      failures.push("live: " + err.message);
    }

    if (due) {
      try {
        const html = await (await publicData("isegyeidol/index.html", at)).text();
        const match = html.match(/<script\b[^>]*\bid=["']syncData["'][^>]*>([\s\S]*?)<\/script>/i);
        if (!match) throw new Error("Missing syncData");
        const checked = kst(JSON.parse(match[1]).vodChecked);
        if (checked < kst(day + " " + due)) jobs.push("vods");
      } catch (err) {
        failures.push("vods: " + err.message);
      }
    }

    if (jobs.length) {
      const res = await github(token, "/runs?branch=main&per_page=20");
      const { workflow_runs: runs } = await res.json();
      if (!Array.isArray(runs)) throw new Error("Missing workflow history");
      const busy = runs.some(run =>
        run.status !== "completed" ||
        (run.event === "workflow_dispatch" && now - Date.parse(run.created_at) < 20 * MINUTE)
      );
      if (busy) {
        console.log("Skipped busy or recently dispatched workflow");
      } else {
        const requested = jobs.join(",");
        const result = await github(token, "/dispatches", {
          ref: "main", inputs: { jobs: requested }
        });
        console.log("Dispatch accepted", requested, result.status);
      }
    } else if (!failures.length) {
      console.log("Up to date", slot);
    }
    if (failures.length) throw new Error(failures.join(" / "));
  }
};
