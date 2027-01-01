// GoalPulse Live — automatic live scores via the free public SportScore API.
// No API key is used. SportScore requires a visible "Powered by SportScore"
// dofollow attribution link on pages using its data; it is in index.html.
// API docs/terms: https://sportscore.com/developers/
(function () {
  "use strict";

  const API_BASE = "https://sportscore.com/api/widget/matches/";
  const SOURCE_ID = "goalpulselive.github.io";
  const LIVE_REFRESH_MS = 10_000; // Check every 10s while a match is live.
  const IDLE_REFRESH_MS = 60_000; // Slower check when nothing is live (saves API quota).
  // SportScore free tier: ~10,000 requests/24h/IP, responses edge-cached 60s.
  // 10s polling = 2 requests (football+cricket) = 720/hour during live play,
  // within the daily limit for normal viewing; new source data can still take
  // up to ~60s to appear because of SportScore's own edge cache.
  const MAX_BACKOFF_MS = 300_000;
  const REQUEST_TIMEOUT_MS = 12_000;
  const CACHE_KEY = "goalpulse-live-scores-v1";
  const CACHE_MAX_AGE_MS = 10 * 60_000;
  const SPORTS = ["football", "cricket"];
  const COLORS = ["#0a2a5e", "#f26d00", "#12805c", "#7c3aed", "#c2185b", "#0277bd", "#b45309", "#374151"];

  let refreshTimer = null;
  let failureCount = 0;
  let requestInFlight = false;
  let lastSuccessfulAt = null;

  const $ = (selector) => document.querySelector(selector);
  const clean = (value, fallback = "") => String(value ?? fallback).trim();
  const pktTime = (date) => new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true
  }).format(date).toUpperCase() + " PKT";
  const pktDateTime = (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Time TBC";
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Karachi", day: "numeric", month: "short",
      hour: "numeric", minute: "2-digit", hour12: true
    }).format(date).toUpperCase() + " PKT";
  };
  const colorFor = (name) => {
    let hash = 0;
    for (const char of clean(name)) hash = ((hash << 5) - hash + char.charCodeAt(0)) | 0;
    return COLORS[Math.abs(hash) % COLORS.length];
  };

  function setStatus(message, state = "loading") {
    const status = $("#liveApiStatus");
    if (status) {
      status.dataset.state = state;
      status.innerHTML = `<span class="live-api-dot" aria-hidden="true"></span>${message}`;
    }
    const heroUpdated = $("#heroLiveUpdated");
    if (heroUpdated) heroUpdated.textContent = state === "live" && lastSuccessfulAt
      ? `Updated ${pktTime(lastSuccessfulAt)} • Auto check every 10 seconds`
      : state === "fallback"
        ? "Live feed unavailable • Showing last checked scores"
        : "Connecting… Auto check every 10 seconds";
    const heroScoreUpdated = $("#heroScoreUpdated");
    if (heroScoreUpdated) heroScoreUpdated.textContent = state === "live" && lastSuccessfulAt
      ? `Updated ${pktTime(lastSuccessfulAt)} • Auto check every 10 seconds`
      : state === "fallback"
        ? "Live feed unavailable • Showing last checked scores"
        : "Connecting… Auto check every 10 seconds";
    const hero = $("#heroLiveStatus");
    if (hero) hero.textContent = state === "live"
      ? `● AUTO LIVE SCORES • UPDATED ${pktTime(lastSuccessfulAt || new Date())}`
      : state === "fallback"
        ? "● LIVE FEED UNAVAILABLE • SHOWING LAST CHECKED SCORES"
        : "● CONNECTING TO LIVE SCORES…";
  }

  function scoreText(match, side) {
    const score = match[`${side}_score_text`] ?? match[`${side}_score`];
    const innings = match[`${side}_innings`];
    const latest = Array.isArray(innings) && innings.length ? innings[innings.length - 1] : null;
    if (match.status === "live" && clean(score) === "0/0" && latest &&
        ["0", "0.0"].includes(String(latest.overs))) return "—";
    if (score !== null && score !== undefined && clean(score) !== "") return clean(score);
    return match.status === "upcoming" ? (side === "home" ? "v" : "") : "—";
  }

  function oversText(match, side) {
    const innings = match[`${side}_innings`];
    if (!Array.isArray(innings) || !innings.length) return "";
    const latest = innings[innings.length - 1];
    return latest && latest.overs !== undefined ? `${latest.overs} overs` : "";
  }

  function normalize(match, sport) {
    const status = clean(match.status, "upcoming").toLowerCase();
    const liveMinute = clean(match.live_minute);
    const statusText = clean(match.status_text, status);
    const homeOvers = oversText(match, "home");
    const awayOvers = oversText(match, "away");
    const minute = status === "live"
      ? (liveMinute ? `${liveMinute}' • ${statusText}` : statusText)
      : status === "finished" ? "Full time / Finished" : pktDateTime(match.time);
    const detail = [
      status === "live" ? "Auto-updating live score" : status === "finished" ? "Final result" : "Upcoming match",
      homeOvers && `${clean(match.home)} ${homeOvers}`,
      awayOvers && `${clean(match.away)} ${awayOvers}`,
      clean(match.result_text),
      `Starts ${pktDateTime(match.time)}`
    ].filter(Boolean).join(" • ");

    const normalized = {
      sport,
      league: clean(match.competition, sport === "football" ? "Football" : "Cricket"),
      minute,
      home: clean(match.home, "Home team"),
      away: clean(match.away, "Away team"),
      hs: scoreText(match, "home"),
      as: scoreText(match, "away"),
      info: detail,
      venue: clean(match.country, "International"),
      color1: colorFor(match.home),
      color2: colorFor(match.away),
      status,
      popular: Boolean(match.competition_popular),
      startsAt: match.time || null,
      sourceUrl: match.url ? `https://sportscore.com${match.url}` : "https://sportscore.com/",
      raw: match
    };
    /* Sab auto: the feed status text can say "1st innings" during a
       chase. Derive innings/overs/target from the scores (commentary.js
       inningsInfo, loaded before this file) and show that everywhere —
       poster, cards, ticker and Match Centre all read `minute`. */
    if (sport === "cricket" && status === "live" &&
        typeof window !== "undefined" && window.GoalPulseCommentary &&
        typeof window.GoalPulseCommentary.inningsInfo === "function") {
      const info = window.GoalPulseCommentary.inningsInfo(normalized);
      if (info.label) {
        normalized.minute = info.overs ? `${info.label} • ${info.overs}` : info.label;
        normalized.innings = info;
      }
    }
    return normalized;
  }

  function rank(match) {
    const statusRank = match.status === "live" ? 0 : match.status === "upcoming" ? 1 : 2;
    return statusRank * 10 + (match.popular ? 0 : 1);
  }

  function selectMatches(groups) {
    const selected = [];
    for (const group of groups) {
      const sorted = [...group].sort((a, b) => rank(a) - rank(b) || new Date(a.startsAt || 0) - new Date(b.startsAt || 0));
      selected.push(...sorted.slice(0, 8));
    }
    return selected.sort((a, b) => rank(a) - rank(b)).slice(0, 12);
  }

  async function fetchSport(sport) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const url = `${API_BASE}?sport=${encodeURIComponent(sport)}&limit=30&src=${encodeURIComponent(SOURCE_ID)}`;
      const response = await fetch(url, {
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`${sport} API returned ${response.status}`);
      const payload = await response.json();
      if (!payload || !Array.isArray(payload.matches)) throw new Error(`${sport} API returned invalid data`);
      return payload.matches.map((match) => normalize(match, sport));
    } finally {
      clearTimeout(timeout);
    }
  }

  function saveCache(matches) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        savedAt: Date.now(),
        matches: matches.map(({ raw, ...match }) => match)
      }));
    } catch (_) {
      // Storage can be unavailable in private browsing; live data still works.
    }
  }

  function loadCache() {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (!cached || !Array.isArray(cached.matches) || !cached.matches.length) return null;
      if (Date.now() - Number(cached.savedAt || 0) > CACHE_MAX_AGE_MS) return null;
      return cached;
    } catch (_) {
      return null;
    }
  }

  function applyMatches(matches, updatedAt, fresh) {
    if (!Array.isArray(matches) || !matches.length) return false;
    // FOUR/SIX overlay tracking starts only from a fresh live fetch,
    // never from the built-in snapshot or cached scores.
    if (fresh) window.__goalpulseLiveData = true;
    MATCHES = matches;
    lastSuccessfulAt = updatedAt || new Date();
    renderTicker();
    renderHero();
    renderLive();
    updateMatchCentre(matches);
    return true;
  }

  function updateMatchCentre(matches) {
    const featured = matches.find((m) => m.sport === "cricket" && m.status === "live" && m.popular)
      || matches.find((m) => m.sport === "cricket" && m.status === "live")
      || matches.find((m) => m.sport === "cricket");
    if (!featured) return;

    const title = $("#mcTitle");
    const subtitle = $("#mcSubtitle");
    const updated = $("#mcUpdated");
    const homeName = $("#mcHomeName");
    const awayName = $("#mcAwayName");
    const homeScore = $("#mcHomeScore");
    const awayScore = $("#mcAwayScore");
    const homeMeta = $("#mcHomeMeta");
    const awayMeta = $("#mcAwayMeta");
    const strip = $("#mcStrip");
    if (title) title.textContent = `${featured.home} vs ${featured.away}`;
    if (subtitle) subtitle.textContent = `${featured.league} • ${featured.venue} • ${pktDateTime(featured.startsAt)}`;
    if (updated) updated.innerHTML = `Auto updated<br><b>${pktTime(lastSuccessfulAt || new Date())}</b><span>Checks every 10 seconds in live play</span>`;
    if (homeName) homeName.textContent = featured.home;
    if (awayName) awayName.textContent = featured.away;
    if (homeScore) homeScore.textContent = featured.hs;
    if (awayScore) awayScore.textContent = featured.as;
    if (homeMeta) homeMeta.textContent = oversText(featured.raw || {}, "home") || featured.minute;
    if (awayMeta) awayMeta.textContent = oversText(featured.raw || {}, "away") || featured.minute;
    if (strip) {
      strip.innerHTML = `<span><b>Status</b> ${featured.minute}</span><span><b>Competition</b> ${featured.league}</span><span><b>Country</b> ${featured.venue}</span><span><b>Source</b> SportScore live API</span>`;
    }

    MATCH_CENTRE.summary = `<div class="mc-grid"><article><h3>Live match situation</h3><p><b>${featured.home} ${featured.hs}</b> vs <b>${featured.away} ${featured.as}</b>.</p><p>${featured.info}</p></article><article><h3>Auto refresh</h3><p>This scoreboard checks the free SportScore API every <b>10 seconds</b> while a match is live (every 60 seconds when nothing is live). SportScore caches its own data for up to 60 seconds, so a brand-new score can take up to about a minute to reach this page. If the feed fails, the last checked scores stay on screen.</p></article><article><h3>Match info</h3><dl class="mc-info"><dt>Series</dt><dd>${featured.league}</dd><dt>Status</dt><dd>${featured.minute}</dd><dt>Country</dt><dd>${featured.venue}</dd><dt>Start</dt><dd>${pktDateTime(featured.startsAt)}</dd></dl></article></div>`;
    MATCH_CENTRE.scorecard = `<div class="mc-table-wrap"><table class="mc-table"><thead><tr><th>Team</th><th>Score</th><th>Status</th></tr></thead><tbody><tr><td><b>${featured.home}</b></td><td>${featured.hs}</td><td>${oversText(featured.raw || {}, "home") || featured.minute}</td></tr><tr><td><b>${featured.away}</b></td><td>${featured.as}</td><td>${oversText(featured.raw || {}, "away") || featured.minute}</td></tr></tbody></table></div><p class="mc-small">Team totals update automatically from SportScore. Detailed batting figures are shown only when the free feed provides them; nothing is invented.</p>`;
    MATCH_CENTRE.commentary = `<ol class="mc-commentary"><li><span>LIVE</span><div><b>${featured.minute}</b><p>${featured.home} ${featured.hs} vs ${featured.away} ${featured.as}. ${featured.info}</p></div></li></ol><p class="mc-small">This is an automatic score update, not copied ball-by-ball commentary.</p>`;
    const active = document.querySelector("[data-mc].active")?.dataset.mc || "summary";
    if (["summary", "scorecard", "commentary"].includes(active)) renderMatchCentre(active);
  }

  function schedule(delay = LIVE_REFRESH_MS) {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refresh, delay);
  }

  async function refresh() {
    if (requestInFlight) return;
    if (document.hidden) { schedule(LIVE_REFRESH_MS); return; }
    requestInFlight = true;
    setStatus(lastSuccessfulAt ? `Live feed connected • checking for new scores…` : "Connecting to free live-score API…", lastSuccessfulAt ? "live" : "loading");
    try {
      const results = await Promise.allSettled(SPORTS.map(fetchSport));
      const groups = results.filter((r) => r.status === "fulfilled" && r.value.length).map((r) => r.value);
      const matches = selectMatches(groups);
      if (!matches.length) throw new Error("No matches returned");
      failureCount = 0;
      applyMatches(matches, new Date(), true);
      saveCache(matches);
      const partial = groups.length < SPORTS.length;
      const hasLive = groups.some((group) => group.some((match) => match.status === "live"));
      const delay = hasLive ? LIVE_REFRESH_MS : IDLE_REFRESH_MS;
      setStatus(`Auto live scores connected${partial ? " (one sport feed delayed)" : ""} • Updated ${pktTime(lastSuccessfulAt)} • Next check in ${delay / 1000} seconds`, "live");
      schedule(delay);
    } catch (error) {
      failureCount += 1;
      const cached = loadCache();
      if (cached && !lastSuccessfulAt) applyMatches(cached.matches, new Date(cached.savedAt));
      const delay = Math.min(30_000 * (2 ** (failureCount - 1)), MAX_BACKOFF_MS);
      setStatus(`Live feed temporarily unavailable • showing ${cached || lastSuccessfulAt ? "last successful" : "last checked"} scores • retrying in ${Math.round(delay / 1000)} seconds`, "fallback");
      schedule(delay);
    } finally {
      requestInFlight = false;
    }
  }

  function start() {
    const cached = loadCache();
    if (cached) {
      applyMatches(cached.matches, new Date(cached.savedAt));
      setStatus(`Showing recently cached scores • Updated ${pktTime(lastSuccessfulAt)} • checking live feed…`, "live");
    }
    refresh();
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refresh();
    });
    window.addEventListener("online", refresh);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
