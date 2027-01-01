/* GoalPulse Live — Auto Commentary feed.
   Entries are generated ONLY from live score updates (checked every
   10 seconds): boundaries, wickets, over summaries, milestones,
   target / required run rate, football goals and status changes.
   This is NOT official ball-by-ball commentary and is labelled
   "Live Updates — Auto Commentary" on the page. Because the feed is
   polled and SportScore caches for up to ~60 seconds, an entry can
   appear a little after the moment it describes.
   The first fresh score for a match is a baseline: one current-status
   entry is shown, no invented past events. A new top match resets
   the feed. Snapshot/cached scores never create entries. */
(function (global) {
  "use strict";

  const MAX_ENTRIES = 40;
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  function parseCricketScore(score) {
    const hit = String(score ?? "").match(/^\s*(\d+)\s*\/\s*(\d+)\s*$/);
    return hit ? { runs: Number(hit[1]), wickets: Number(hit[2]) } : null;
  }
  function parseGoals(score) {
    const hit = String(score ?? "").match(/^\s*(\d+)\s*$/);
    return hit ? Number(hit[1]) : null;
  }
  /* "12.3" overs -> 75 balls. A ball digit above 5 is not valid. */
  function ballsFromOvers(overs) {
    const hit = String(overs ?? "").match(/^\s*(\d+)(?:\.(\d))?\s*$/);
    if (!hit) return null;
    const balls = hit[2] === undefined ? 0 : Number(hit[2]);
    if (balls > 5) return null;
    return Number(hit[1]) * 6 + balls;
  }
  function oversTextFromBalls(balls) {
    if (balls === null || balls === undefined) return "";
    return Math.floor(balls / 6) + "." + (balls % 6);
  }
  function sideOversBalls(m, side) {
    const raw = m.raw || {};
    const innings = raw[side + "_innings"];
    if (Array.isArray(innings) && innings.length) {
      const latest = innings[innings.length - 1];
      if (latest && latest.overs !== undefined) {
        const balls = ballsFromOvers(latest.overs);
        if (balls !== null) return balls;
      }
    }
    const name = side === "home" ? m.home : m.away;
    const info = String(m.info || "");
    const escaped = String(name || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const hit = info.match(new RegExp(escaped + "\\s+([\\d.]+)\\s+overs", "i"));
    return hit ? ballsFromOvers(hit[1]) : null;
  }
  function matchKey(m) {
    return [m.sport, m.league, m.home, m.away, m.startsAt || ""].join("|").toLowerCase();
  }
  function snapshot(m) {
    const cricket = m.sport !== "football";
    return {
      key: matchKey(m),
      sport: m.sport,
      status: m.status,
      minute: String(m.minute || ""),
      statusText: String((m.raw && m.raw.status_text) || m.minute || ""),
      home: cricket ? parseCricketScore(m.hs) : parseGoals(m.hs),
      away: cricket ? parseCricketScore(m.as) : parseGoals(m.as),
      homeBalls: cricket ? sideOversBalls(m, "home") : null,
      awayBalls: cricket ? sideOversBalls(m, "away") : null
    };
  }
  function formatOversLimit(m) {
    const text = (String(m.league || "") + " " + String(m.info || "")).toLowerCase();
    if (/\bt20\b|big bash|\bbbl\b|\bpsl\b|pakistan super league|\bipl\b/.test(text)) return 20;
    if (/\bodi\b|one day|one-day/.test(text)) return 50;
    return null;
  }
  function clockText(now) {
    try {
      return new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Karachi", hour: "numeric", minute: "2-digit", hour12: true
      }).format(now).toUpperCase() + " PKT";
    } catch (_) { return ""; }
  }

  let state = null; /* {key, prev, entries[], battingSide, renderedSig} */

  function scoreLine(m) {
    return m.home + " " + m.hs + " vs " + m.away + " " + m.as;
  }
  function addEntry(list, tag, text, meta, now) {
    list.push({ tag, text, meta: meta || "", time: clockText(now) });
  }

  function baselineEntry(m, snap, now) {
    const list = [];
    if (m.status === "live") {
      addEntry(list, "LIVE",
        m.home + " vs " + m.away + " is live in the " + m.league + ". " +
        scoreLine(m) + (snap.sport !== "football" && m.minute ? " — " + m.minute + "." : ".") +
        " Auto commentary is now following the live score updates.",
        m.sport === "football" ? m.minute : "", now);
    } else if (m.status === "finished") {
      addEntry(list, "RESULT", scoreLine(m) + " in the " + m.league + ".", m.minute, now);
    } else {
      addEntry(list, "NEXT",
        m.home + " vs " + m.away + " in the " + m.league + " is coming up. " +
        "Live updates will start here when the match goes live.",
        m.minute, now);
    }
    return list;
  }

  function cricketEvents(m, prev, snap, now) {
    const list = [];
    const sides = [
      { id: "home", name: m.home, score: m.hs, cur: snap.home, before: prev.home, balls: snap.homeBalls, prevBalls: prev.homeBalls, other: snap.away },
      { id: "away", name: m.away, score: m.as, cur: snap.away, before: prev.away, balls: snap.awayBalls, prevBalls: prev.awayBalls, other: snap.home }
    ];
    const changed = sides.filter((s) => s.cur && s.before &&
      (s.cur.runs !== s.before.runs || s.cur.wickets !== s.before.wickets ||
       (s.balls !== null && s.prevBalls !== null && s.balls !== s.prevBalls)));
    const appeared = sides.filter((s) => s.cur && !s.before);
    const inningsBreak = /innings\s+break/i.test(snap.statusText) &&
      !/innings\s+break/i.test(prev.statusText);

    if (inningsBreak) {
      addEntry(list, "BREAK",
        "Innings break in the " + m.league + ". " + scoreLine(m) + ".",
        "", now);
    }
    /* A side appearing with a score = the chase / next innings has begun. */
    for (const s of appeared) {
      if (s.other) {
        const target = s.other.runs + 1;
        addEntry(list, "CHASE",
          s.name + " begin the chase. Target " + target + " — " + s.name +
          " are " + s.score + ".", oversTextFromBalls(s.balls) ? oversTextFromBalls(s.balls) + " ov" : "", now);
      }
    }
    if (appeared.length) return list;

    for (const s of changed) {
      const dRuns = s.cur.runs - s.before.runs;
      const dWkts = s.cur.wickets - s.before.wickets;
      const dBalls = (s.balls !== null && s.prevBalls !== null) ? s.balls - s.prevBalls : null;
      const ovMeta = s.balls !== null ? oversTextFromBalls(s.balls) + " ov" : "";
      if (dRuns < 0 || dWkts < 0) continue; /* score correction, not an event */

      if (dWkts > 0) {
        addEntry(list, "WICKET",
          "WICKET! " + s.name + (dWkts > 1 ? " lose " + dWkts + " wickets" : " lose a wicket") +
          " — now " + s.score + (ovMeta ? " after " + ovMeta.replace(" ov", " overs") : "") + ".",
          ovMeta, now);
      } else if (dRuns === 4 && (dBalls === null || dBalls <= 1)) {
        addEntry(list, "FOUR",
          "FOUR! " + s.name + " find the boundary and move to " + s.score + ".",
          ovMeta, now);
      } else if (dRuns === 6 && (dBalls === null || dBalls <= 1)) {
        addEntry(list, "SIX",
          "SIX! Big hit from " + s.name + " — they move to " + s.score + ".",
          ovMeta, now);
      } else if (dRuns > 0) {
        addEntry(list, "RUNS",
          s.name + " add " + dRuns + (dRuns === 1 ? " run" : " runs") +
          " since the last update and move to " + s.score + ".",
          ovMeta, now);
      }

      for (const mark of [50, 100, 150, 200, 250, 300]) {
        if (s.before.runs < mark && s.cur.runs >= mark) {
          addEntry(list, mark + " UP",
            s.name + " bring up their " + mark + " — " + s.score +
            (s.balls ? ", run rate " + (s.cur.runs / (s.balls / 6)).toFixed(2) : "") + ".",
            ovMeta, now);
        }
      }

      /* Over completed (crossed a multiple of 6 balls). */
      if (dBalls !== null && dBalls > 0 &&
          Math.floor(s.balls / 6) > Math.floor(s.prevBalls / 6)) {
        const overNo = Math.floor(s.balls / 6);
        let text = "End of over " + overNo + ": " + s.name + " " + s.score +
          (s.balls ? ", current run rate " + (s.cur.runs / (s.balls / 6)).toFixed(2) : "") + ".";
        /* Chase equation, only when the target is certain from the scores. */
        if (s.other && s.cur.runs <= s.other.runs) {
          const need = s.other.runs + 1 - s.cur.runs;
          const limit = formatOversLimit(m);
          if (limit && s.balls < limit * 6) {
            const ballsLeft = limit * 6 - s.balls;
            text += " They need " + need + " from " + ballsLeft + " balls, required run rate " +
              (need / (ballsLeft / 6)).toFixed(2) + ".";
          } else {
            text += " They need " + need + " more to win.";
          }
        }
        addEntry(list, "OVER " + overNo, text, ovMeta, now);
      }
    }
    return list;
  }

  function footballEvents(m, prev, snap, now) {
    const list = [];
    const sides = [
      { name: m.home, cur: snap.home, before: prev.home },
      { name: m.away, cur: snap.away, before: prev.away }
    ];
    for (const s of sides) {
      if (s.cur !== null && s.before !== null && s.cur > s.before) {
        addEntry(list, "GOAL",
          "GOAL! " + s.name + " score — it is now " + m.home + " " + m.hs +
          "-" + m.as + " " + m.away + ".",
          m.minute, now);
      }
    }
    return list;
  }

  /* Feed one fresh top-match update. Returns the entries list
     (oldest first). Non-fresh (snapshot/cache) updates do nothing. */
  function update(m, opts) {
    opts = opts || {};
    if (!m || opts.fresh === false) return state ? state.entries : [];
    const now = opts.now || new Date();
    const snap = snapshot(m);
    if (!state || state.key !== snap.key) {
      state = { key: snap.key, prev: snap, entries: baselineEntry(m, snap, now), renderedSig: "" };
      return state.entries;
    }
    const prev = state.prev;
    let fresh = [];
    if (snap.status !== prev.status) {
      if (snap.status === "live") {
        addEntry(fresh, "LIVE",
          "We are live: " + m.home + " vs " + m.away + " in the " + m.league +
          ". " + scoreLine(m) + ".", m.minute, now);
      } else if (snap.status === "finished") {
        addEntry(fresh, "FULL TIME",
          "Full time in the " + m.league + ": " + scoreLine(m) + ".", m.minute, now);
      }
    } else if (snap.statusText && prev.statusText && snap.statusText !== prev.statusText &&
               /half|break|innings|stumps|tea|lunch/i.test(snap.statusText)) {
      addEntry(fresh, "STATUS",
        snap.statusText + " — " + scoreLine(m) + ".", m.minute, now);
    }
    if (snap.status === "live") {
      fresh = fresh.concat(snap.sport === "football"
        ? footballEvents(m, prev, snap, now)
        : cricketEvents(m, prev, snap, now));
    }
    if (fresh.length) {
      state.entries = state.entries.concat(fresh).slice(-MAX_ENTRIES);
    }
    state.prev = snap;
    return state.entries;
  }

  function render(m, opts) {
    if (typeof document === "undefined") return;
    const box = document.querySelector("#liveCommentary");
    if (!box) return;
    const entries = state ? state.entries : [];
    const sig = (state ? state.key : "") + "|" + entries.length + "|" +
      (entries.length ? entries[entries.length - 1].text : "");
    if (state && state.renderedSig === sig) return;
    if (state) state.renderedSig = sig;
    const isLive = m && m.status === "live";
    const items = entries.slice().reverse().map((e) =>
      '<li class="lc-item"><span class="lc-tag">' + esc(e.tag) + '</span>' +
      '<div class="lc-body"><p>' + esc(e.text) + "</p>" +
      '<small>' + esc([e.meta, e.time].filter(Boolean).join(" • ")) + "</small></div></li>"
    ).join("");
    box.innerHTML =
      '<div class="lc-head"><span class="lc-live' + (isLive ? "" : " next") + '">' +
      (isLive ? "● LIVE UPDATES" : "MATCH UPDATES") + "</span>" +
      "<strong>Auto Commentary</strong>" +
      (m ? "<small>" + esc(m.home) + " vs " + esc(m.away) + " • " + esc(m.league) + "</small>" : "") +
      "</div>" +
      '<p class="lc-note">Generated automatically from live score updates checked every 10 seconds — ' +
      "not official ball-by-ball commentary, so an update can appear a little after the moment.</p>" +
      (items
        ? '<ol class="lc-feed">' + items + "</ol>"
        : '<p class="lc-wait">Connecting to the live score feed… updates will appear here.</p>');
  }

  function updateAndRender(m, opts) {
    const entries = update(m, opts);
    render(m, opts);
    return entries;
  }

  const api = {
    update, render, updateAndRender, snapshot,
    parseCricketScore, ballsFromOvers, formatOversLimit,
    getEntries: () => (state ? state.entries.slice() : []),
    reset: () => { state = null; }
  };
  global.GoalPulseCommentary = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
