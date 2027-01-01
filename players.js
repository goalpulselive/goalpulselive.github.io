/* GoalPulse Live — Players section.
   Data honesty rules:
   - Current batters / bowler / out players / goal scorers are shown ONLY
     when the free SportScore match-detail feed actually returns them
     (documented endpoint: GET /api/widget/match/?sport=..&slug=.. —
     "score, status, lineups, timeline"). Nothing is guessed.
   - The free feed's cricket scorecard is team innings totals; when it
     returns no player-by-player data for a match, the section says so
     plainly and shows only verified facts: captains we know, wickets
     fallen, batting side/target, and — for the exact checked
     1 Jan 2027 Renegades v Sixers match — the verified playing XIs in
     listed order, with "next in listed order" clearly labelled as
     listed order (batting order can change; it is not a promise).
   - Detail is checked at most every 60 seconds per match (SportScore
     edge-caches 60s), so player data can lag the score a little. */
(function () {
  "use strict";
  const DETAIL_BASE = "https://sportscore.com/api/widget/match/";
  const SOURCE_ID = "goalpulselive.github.io";
  const DETAIL_TTL_MS = 60_000;
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clean = (v) => String(v ?? "").trim();
  const asArray = (v) => Array.isArray(v) ? v : (v && typeof v === "object" ? Object.values(v) : []);

  /* Verified playing XIs for ONE exact checked match only
     (Big Bash League Match 19, 1 Jan 2027, checked snapshot in
     data.js). Never reused for another match/date. */
  const CHECKED_XI = {
    home: "Melbourne Renegades", away: "Sydney Sixers",
    datePrefix: "2027-01-01", leagueHint: /big bash/i,
    homeXI: ["Jake Fraser-McGurk", "Josh Brown", "Harry Dixon", "Jonny Bairstow (wk)",
      "Michael Bracewell", "Will Sutherland (c)", "Harry Manenti", "Ben Manenti",
      "Tom Rogers", "Matt Hennig", "Mustafizur Rahman"],
    awayXI: ["Tim Seifert", "Oliver Davies", "Josh Philippe (wk)", "Lachlan Shaw",
      "Jack Edwards (c)", "Jordan Silk", "Hayden Kerr", "Joel Davies",
      "Ben Dwarshuis", "Chris Jordan", "Sean Abbott"]
  };
  function checkedXIFor(m) {
    if (!m || m.sport !== "cricket") return null;
    const same = (a, b) => clean(a).toLowerCase() === clean(b).toLowerCase();
    if (!same(m.home, CHECKED_XI.home) || !same(m.away, CHECKED_XI.away)) return null;
    if (!CHECKED_XI.leagueHint.test(String(m.league || ""))) return null;
    const starts = clean(m.startsAt || (m.raw && m.raw.time));
    if (starts && !starts.startsWith(CHECKED_XI.datePrefix)) return null;
    return CHECKED_XI;
  }

  function slugFor(m) {
    const raw = (m && m.raw) || {};
    if (clean(raw.slug)) return clean(raw.slug);
    const url = clean(raw.url);
    const hit = url.match(/\/match\/([^/?#]+)/);
    if (hit) return hit[1];
    return "";
  }
  function matchKey(m) {
    return [m.sport, m.league, m.home, m.away, m.startsAt || ""].join("|").toLowerCase();
  }
  function scoreParts(score) {
    const hit = String(score ?? "").match(/(\d+)\s*[\/-]\s*(\d+)\b/);
    return hit ? { runs: Number(hit[1]), wickets: Number(hit[2]) } : null;
  }
  function inningsOf(m) {
    try {
      if (typeof window !== "undefined" && window.GoalPulseBoundary &&
          window.GoalPulseBoundary.inningsInfo) return window.GoalPulseBoundary.inningsInfo(m);
    } catch (_) { /* fall through */ }
    return { label: "", battingSide: null, battingName: "", overs: "", target: null, need: null, ballsLeft: null, state: "" };
  }
  function captainFor(m, name, side) {
    try {
      if (typeof posterSidePhoto === "function") {
        const photo = posterSidePhoto(m, name, side);
        if (photo && photo.captain) return photo.captain;
      }
    } catch (_) { /* known captains only */ }
    return "";
  }

  /* ---- Defensive parsing of the SportScore match-detail payload ----
     Field names vary by sport/feed version, so several documented-style
     shapes are accepted. A player is only used when a real name string
     is present in the payload. */
  function playerName(p) {
    if (typeof p === "string") return clean(p);
    if (!p || typeof p !== "object") return "";
    return clean(p.name || p.player_name || p.playerName || p.batsman || p.batter ||
      p.bowler || p.full_name || p.display_name || p.scorer || p.goal_scorer ||
      (typeof p.player === "string" ? p.player :
        p.player && (p.player.name || p.player.player_name)));
  }
  function num(p, keys) {
    for (const k of keys) {
      if (p && p[k] !== undefined && p[k] !== null && clean(p[k]) !== "" &&
          !Number.isNaN(Number(p[k]))) return Number(p[k]);
    }
    return null;
  }
  function truthy(v) { return v === true || v === 1 || /^(true|yes|y|1)$/i.test(clean(v)); }
  function detailRoot(payload) {
    if (!payload || typeof payload !== "object") return {};
    return payload.match || payload.detail || payload.data || payload;
  }
  function collectInnings(root) {
    const out = [];
    const pushAll = (v) => { for (const inn of asArray(v)) if (inn && typeof inn === "object") out.push(inn); };
    pushAll(root.innings);
    pushAll(root.scorecard && root.scorecard.innings);
    pushAll(root.home_innings); pushAll(root.away_innings);
    if (Array.isArray(root.scorecard)) pushAll(root.scorecard);
    return out;
  }
  function battingEntries(inn) {
    return asArray(inn.batting || inn.batsmen || inn.batters || inn.batting_card);
  }
  function bowlingEntries(inn) {
    return asArray(inn.bowling || inn.bowlers || inn.bowling_card);
  }
  function isOutEntry(p) {
    if (truthy(p.is_out) || truthy(p.out) || truthy(p.dismissed)) return true;
    const d = clean(p.dismissal || p.how_out || p.howOut || p.status).toLowerCase();
    return !!d && !/not out|batting|yet to bat|did not bat|dnb/.test(d) &&
      /c |b |lbw|run out|st |hit wicket|retired out|out/.test(d);
  }
  function hasBatted(p) {
    if (truthy(p.current) || truthy(p.is_batting) || truthy(p.batting) ||
        truthy(p.not_out) || truthy(p.on_strike) || truthy(p.onStrike)) return true;
    const d = clean(p.dismissal || p.how_out || p.status).toLowerCase();
    if (/not out|batting/.test(d)) return true;
    return num(p, ["runs", "r"]) !== null || num(p, ["balls", "b", "balls_faced"]) !== null;
  }
  function batterLine(p) {
    const runs = num(p, ["runs", "r"]), balls = num(p, ["balls", "b", "balls_faced"]);
    const fours = num(p, ["fours", "4s"]), sixes = num(p, ["sixes", "6s"]);
    let s = playerName(p);
    if (truthy(p.on_strike) || truthy(p.onStrike)) s += " *";
    if (runs !== null) s += ` — ${runs}${balls !== null ? ` (${balls}b` : ""}` +
      `${balls !== null && (fours !== null || sixes !== null) ? `, ${fours ?? 0}×4 ${sixes ?? 0}×6` : ""}` +
      `${balls !== null ? ")" : ""}`;
    return s;
  }
  function bowlerLine(p) {
    const overs = p.overs ?? p.o, runs = num(p, ["runs", "runs_conceded", "r"]),
      wkts = num(p, ["wickets", "w"]), econ = num(p, ["economy", "econ"]);
    let s = playerName(p);
    const bits = [];
    if (wkts !== null || runs !== null) bits.push(`${wkts ?? 0}/${runs ?? 0}`);
    if (overs !== undefined && clean(overs) !== "") bits.push(`${clean(overs)} overs`);
    if (econ !== null) bits.push(`econ ${econ}`);
    return bits.length ? `${s} — ${bits.join(" • ")}` : s;
  }
  function lineupNames(root, side) {
    const pools = [root.lineups, root.lineup, root.teams, root.squads, root.players];
    for (const pool of pools) {
      if (!pool || typeof pool !== "object") continue;
      const list = pool[side] || pool[side + "_team"] || pool[side + "_lineup"];
      const names = asArray(list).map(playerName).filter(Boolean);
      if (names.length) return names;
    }
    const direct = asArray(root[side + "_lineup"] || root[side + "_players"] ||
      root[side + "_squad"] || root[side + "_xi"]);
    return direct.map(playerName).filter(Boolean);
  }
  function timelineEvents(root) {
    return asArray(root.timeline || root.events || root.incidents || root.commentary);
  }
  /* Extract only what the payload truly contains. */
  function parseDetail(payload, m) {
    const root = detailRoot(payload);
    const result = { batters: [], bowler: "", nextBatter: "", outPlayers: [],
      goalScorers: [], homeXI: [], awayXI: [], hasPlayerData: false };
    const innings = collectInnings(root);
    const currentInn = innings.length ? innings[innings.length - 1] : null;
    if (currentInn) {
      const batting = battingEntries(currentInn).filter((p) => playerName(p));
      const out = batting.filter(isOutEntry);
      const atCrease = batting.filter((p) => !isOutEntry(p) && hasBatted(p));
      result.outPlayers = out.map((p) => {
        const d = clean(p.dismissal || p.how_out || p.howOut);
        const runs = num(p, ["runs", "r"]);
        return playerName(p) + (runs !== null ? ` ${runs}` : "") + (d ? ` (${d})` : "");
      });
      /* At most two batters can be at the crease; take the last two
         not-out batted entries in card order. */
      result.batters = atCrease.slice(-2).map(batterLine);
      const bowling = bowlingEntries(currentInn).filter((p) => playerName(p));
      const currentBowler = bowling.find((p) =>
        truthy(p.current) || truthy(p.is_bowling) || truthy(p.bowling_now));
      if (currentBowler) result.bowler = bowlerLine(currentBowler);
      else if (clean(root.current_bowler || root.bowler)) {
        result.bowler = clean(root.current_bowler || root.bowler);
      }
      /* Next batter only from an explicit field or a full batting
         order in the payload — never invented. */
      if (clean(root.next_batter || root.next_batsman)) {
        result.nextBatter = clean(root.next_batter || root.next_batsman);
      } else if (batting.length > atCrease.length + out.length) {
        const yet = batting.find((p) => !isOutEntry(p) && !hasBatted(p));
        if (yet) result.nextBatter = playerName(yet) + " (next in listed order)";
      }
    }
    result.homeXI = lineupNames(root, "home");
    result.awayXI = lineupNames(root, "away");
    if (m && m.sport === "football") {
      for (const ev of timelineEvents(root)) {
        if (!ev || typeof ev !== "object") continue;
        const type = clean(ev.type || ev.event || ev.kind).toLowerCase();
        if (!/goal/.test(type) || /miss|disallow|var/.test(type)) continue;
        const name = playerName(ev) || clean(ev.scorer || ev.goal_scorer);
        if (!name) continue;
        const minute = clean(ev.minute ?? ev.time ?? ev.clock);
        const team = clean(ev.team || ev.team_name);
        result.goalScorers.push(`${name}${minute ? ` ${minute}'` : ""}${team ? ` (${team})` : ""}`);
      }
    }
    result.hasPlayerData = !!(result.batters.length || result.bowler ||
      result.outPlayers.length || result.goalScorers.length ||
      result.homeXI.length || result.awayXI.length);
    return result;
  }

  const detailCache = new Map(); // key -> {at, data|null, failed}
  let currentMatch = null;

  async function fetchDetail(m) {
    const slug = slugFor(m);
    if (!slug || typeof fetch !== "function") return null;
    const url = `${DETAIL_BASE}?sport=${encodeURIComponent(m.sport)}` +
      `&slug=${encodeURIComponent(slug)}&src=${encodeURIComponent(SOURCE_ID)}`;
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 12000) : null;
    try {
      const res = await fetch(url, { headers: { Accept: "application/json" },
        cache: "no-store", signal: controller ? controller.signal : undefined });
      if (!res.ok) throw new Error("detail " + res.status);
      return parseDetail(await res.json(), m);
    } finally { if (timer) clearTimeout(timer); }
  }

  function card(title, lines, emptyText) {
    const body = lines && lines.length
      ? `<ul class="pl-list">${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`
      : `<p class="pl-empty">${esc(emptyText)}</p>`;
    return `<article class="pl-card"><h3>${esc(title)}</h3>${body}</article>`;
  }

  function render(m, detail, detailState) {
    const box = typeof document !== "undefined" && document.querySelector("#livePlayers");
    if (!box || !m) return;
    const isLive = m.status === "live";
    const info = inningsOf(m);
    const xi = checkedXIFor(m);
    const battingSide = info.battingSide;
    const battingName = info.battingName || (battingSide === "home" ? m.home :
      battingSide === "away" ? m.away : "");
    const battingScore = scoreParts(battingSide === "home" ? m.hs :
      battingSide === "away" ? m.as : "");
    const homeCap = captainFor(m, m.home, "home");
    const awayCap = captainFor(m, m.away, "away");
    const captains = [
      homeCap ? `${m.home} — ★ ${homeCap} (captain)` : "",
      awayCap ? `${m.away} — ★ ${awayCap} (captain)` : ""
    ].filter(Boolean);

    let cards = "", note = "";
    if (m.sport === "football") {
      const scorers = detail ? detail.goalScorers : [];
      cards = card("⚽ Goal scorers", scorers,
        detailState === "loading" ? "Checking the free feed for goal scorers…" :
        "Goal scorers are not in the free feed for this match yet.");
      const xiLines = [];
      if (detail && detail.homeXI.length) xiLines.push(`${m.home}: ${detail.homeXI.join(", ")}`);
      if (detail && detail.awayXI.length) xiLines.push(`${m.away}: ${detail.awayXI.join(", ")}`);
      cards += card("👥 Lineups", xiLines,
        "Lineups are not in the free feed for this match yet.");
      note = "Scorers and lineups appear automatically only when the free SportScore match feed provides them — nothing is invented.";
    } else {
      const batters = detail ? detail.batters : [];
      const bowler = detail && detail.bowler ? [detail.bowler] : [];
      const out = detail ? detail.outPlayers : [];
      let next = detail && detail.nextBatter ? [detail.nextBatter] : [];
      if (!next.length && xi && battingSide && battingScore &&
          battingScore.wickets < 10 && info.state !== "finished" && info.state !== "break") {
        const order = battingSide === "home" ? xi.homeXI : xi.awayXI;
        const idx = battingScore.wickets + 2; // two at the crease in listed order
        if (order[idx]) next = [`${order[idx]} — next in the listed XI order for ${battingName}`];
      }
      const checking = detailState === "loading";
      cards =
        card(`🏏 Batting now${battingName ? " — " + battingName : ""}`, batters,
          checking ? "Checking the free feed for the batters at the crease…" :
          "Current batters are not provided by the free feed for this match.") +
        card("🎯 Bowler", bowler,
          checking ? "Checking the free feed for the bowler…" :
          "Current bowler is not provided by the free feed for this match.") +
        card("⏭️ Next batter", next,
          "Next batter will show when the feed or a verified XI order provides it.") +
        card(`❌ Out${battingScore ? ` — ${battingScore.wickets} wicket${battingScore.wickets === 1 ? "" : "s"} down` : ""}`,
          out,
          battingScore
            ? `${battingScore.wickets} wicket${battingScore.wickets === 1 ? " has" : "s have"} fallen${battingName ? " for " + battingName : ""}; out players' names are not in the free feed for this match.`
            : "Out players will show when the feed provides them.");
      if (captains.length) cards += card("★ Captains", captains, "");
      const xiLines = [];
      const homeXI = (detail && detail.homeXI.length) ? detail.homeXI : (xi ? xi.homeXI : []);
      const awayXI = (detail && detail.awayXI.length) ? detail.awayXI : (xi ? xi.awayXI : []);
      if (homeXI.length) xiLines.push(`${m.home} XI: ${homeXI.join(", ")}`);
      if (awayXI.length) xiLines.push(`${m.away} XI: ${awayXI.join(", ")}`);
      if (xiLines.length) {
        cards += card("👥 Playing XIs (listed order)", xiLines, "");
      }
      note = (detail && detail.hasPlayerData)
        ? "Player details update automatically from the free SportScore match feed (checked every minute). “Next in listed order” can change — batting order is the captain's call."
        : "Live player-by-player data (who is batting/bowling) is not in the free SportScore feed for this match, so no names are guessed. Captains, wickets and any verified XI above are checked facts; the full scorecard opens from the match link below.";
    }

    const situation = m.sport === "football"
      ? `${m.home} ${m.hs} – ${m.as} ${m.away} • ${m.minute}`
      : [info.label, info.overs, battingName && battingScore
          ? `${battingName} ${battingScore.runs}/${battingScore.wickets}` : "",
         info.target ? `Target ${info.target}` : "",
         info.need !== null && info.need !== undefined
           ? `need ${info.need}${info.ballsLeft ? ` from ${info.ballsLeft} balls` : ""}` : ""]
          .filter(Boolean).join(" • ") || `${m.home} ${m.hs} – ${m.as} ${m.away}`;
    box.innerHTML =
      `<div class="pl-head"><span class="pl-live ${isLive ? "" : "next"}">${isLive ? "● LIVE" : "NEXT"}</span>` +
      `<strong>Players — who is playing</strong><small>${esc(m.home)} vs ${esc(m.away)} • ${esc(m.league)}</small></div>` +
      `<p class="pl-situation">${esc(situation)}</p>` +
      `<div class="pl-grid">${cards}</div>` +
      `<p class="pl-note">${esc(note)}` +
      (m.sourceUrl ? ` <a href="${esc(m.sourceUrl)}" target="_blank" rel="noopener noreferrer">Full match page ↗</a>` : "") +
      `</p>`;
  }

  function update(m) {
    if (!m) return;
    currentMatch = m;
    const key = matchKey(m);
    const cached = detailCache.get(key);
    const fresh = cached && (Date.now() - cached.at < DETAIL_TTL_MS);
    render(m, cached ? cached.data : null, fresh || cached ? "ready" : "loading");
    if (fresh || (cached && cached.pending)) return;
    const entry = cached || { at: 0, data: null, pending: false };
    entry.pending = true;
    detailCache.set(key, entry);
    fetchDetail(m).then((data) => {
      entry.at = Date.now(); entry.data = data; entry.pending = false;
      if (currentMatch && matchKey(currentMatch) === key) render(currentMatch, data, "ready");
    }).catch(() => {
      entry.at = Date.now(); entry.pending = false; // keep last good data, retry after TTL
      if (currentMatch && matchKey(currentMatch) === key) {
        render(currentMatch, entry.data, "ready");
      }
    });
  }

  const api = { update, parseDetail, checkedXIFor, slugFor, render };
  if (typeof window !== "undefined") {
    window.GoalPulsePlayers = api;
    const start = () => {
      try {
        const live = (typeof MATCHES !== "undefined" ? MATCHES : []).filter((x) => x.status === "live");
        const top = live[0] || (typeof MATCHES !== "undefined" ? MATCHES[0] : null);
        if (top) update(top);
      } catch (_) { /* live.js refresh will call update via renderHero */ }
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();
  }
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
