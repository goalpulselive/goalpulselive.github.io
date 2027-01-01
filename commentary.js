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
    /* Same robust shapes as app.js: "116/3 (11.2 ov)", "164-5",
       plain runs, or {runs,wickets} objects. Exact-match parsing
       made a suffixed score invisible and broke innings detection. */
    if (score && typeof score === "object") {
      const runs = Number(score.runs ?? score.total ?? score.score_runs);
      if (Number.isFinite(runs)) {
        const wkts = Number(score.wickets ?? score.wkts ?? score.wickets_down);
        return { runs, wickets: Number.isFinite(wkts) ? wkts : 0 };
      }
      if (score.score !== undefined) return parseCricketScore(score.score);
      return null;
    }
    const hit = String(score ?? "").match(/(\d+)\s*[\/-]\s*(\d+)\b/);
    if (hit) return { runs: Number(hit[1]), wickets: Number(hit[2]) };
    const plain = String(score ?? "").trim().match(/^\s*(\d+)\s*(?:\(|$)/);
    return plain ? { runs: Number(plain[1]), wickets: 0 } : null;
  }
  function parseGoals(score) {
    const hit = String(score ?? "").match(/^\s*(\d+)\s*$/);
    return hit ? Number(hit[1]) : null;
  }
  /* "12.3" overs -> 75 balls. A ball digit above 5 is not valid. */
  function ballsFromOvers(overs) {
    if (overs && typeof overs === "object")
      overs = overs.overs ?? overs.overs_bowled ?? overs.value;
    const hit = String(overs ?? "").trim().match(/^(\d+)(?:\.(\d))?\b/);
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
    const suffix = String(side === "home" ? m.hs : m.as)
      .match(/\(\s*(\d+(?:\.\d)?)\s*(?:\/\s*\d+\s*)?ov\b/i);
    if (suffix) { const b = ballsFromOvers(suffix[1]); if (b !== null) return b; }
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
  /* Automatic innings / target from the scores themselves — same rule
     as the poster (app.js inningsInfo): both teams scored with one
     innings complete = 2nd innings chase, one team scored = 1st
     innings. A feed status ordinal that contradicts the scores
     (e.g. "1st innings" during a chase) is ignored. Home/away never
     decides the innings. */
  function inningsInfo(m) {
    const empty = { label: "", number: null, battingSide: null, battingName: "",
      overs: "", balls: null, target: null, need: null, ballsLeft: null,
      requiredRate: null, state: "" };
    if (!m || m.sport === "football") return empty;
    const raw = m.raw || {};
    const statusText = [raw.status_text, m.minute, m.info, raw.result_text,
      m.hs, m.as, raw.home_score_text, raw.away_score_text]
      .filter(Boolean).join(" ");
    const limit = formatOversLimit(m);
    const sideData = (side) => {
      let score = parseCricketScore(side === "home" ? m.hs : m.as);
      if (!score) score = parseCricketScore(raw[side + "_score_text"] ?? raw[side + "_score"]);
      const innings = Array.isArray(raw[side + "_innings"]) ? raw[side + "_innings"] : [];
      if (!score && innings.length) score = parseCricketScore(innings[innings.length - 1]);
      const balls = sideOversBalls(m, side);
      return { side, name: side === "home" ? m.home : m.away, score, balls,
        inningsCount: innings.length,
        started: !!score && (score.runs > 0 || score.wickets > 0 || (balls || 0) > 0) };
    };
    const home = sideData("home"), away = sideData("away");
    const sides = [home, away];
    const complete = (s) => !!s.score && (s.score.wickets >= 10 ||
      (limit !== null && s.balls !== null && s.balls >= limit * 6));
    const chaseHint = /\bchase\b|\btarget\b|\b2nd\s+innings\b/i.test(statusText);
    for (const s of sides) {
      const other = s === home ? away : home;
      if (!s.started && s.score && s.inningsCount > 0 && (complete(other) || chaseHint))
        s.started = true;
    }
    const batted = sides.filter((s) => s.started);
    const targetHit = statusText.match(/target\s*(?:of\s*)?(\d+)/i);
    const explicitTarget = targetHit ? Number(targetHit[1]) : null;
    const ordinalHit = statusText.match(/\b(1st|2nd|3rd|4th)\s+innings\b/i);
    const statusOrdinal = ordinalHit
      ? { "1st": 1, "2nd": 2, "3rd": 3, "4th": 4 }[ordinalHit[1].toLowerCase()] : null;
    const finished = m.status === "finished" ||
      /\bwon by\b|\bmatch (?:tied|drawn|abandoned)\b/i.test(statusText);
    const breakNow = /innings\s+break/i.test(statusText) && !finished;
    const totalEntries = home.inningsCount + away.inningsCount;

    let number = null, batting = null, state = "";
    if (finished && (batted.length || m.status === "finished")) {
      state = "finished";
      number = batted.length >= 2 ? 2 : (statusOrdinal || (batted.length ? 1 : null));
      batting = batted.length >= 2
        ? (complete(home) && !complete(away) ? away
          : complete(away) && !complete(home) ? home
          : (home.score && away.score
              ? (home.score.runs > away.score.runs ? home : away) : batted[0]))
        : batted[0] || null;
    } else if (breakNow) {
      state = "break";
      number = batted.length >= 1 ? batted.length + 1 : (statusOrdinal ? statusOrdinal + 1 : 2);
      batting = sides.find((s) => !s.started) || null;
    } else if (batted.length >= 2) {
      number = totalEntries >= 3 ? totalEntries : 2;
      state = "chase";
      if (complete(home) && !complete(away)) batting = away;
      else if (complete(away) && !complete(home)) batting = home;
      else if (totalEntries >= 3)
        batting = home.inningsCount > away.inningsCount ? home
          : away.inningsCount > home.inningsCount ? away : null;
      else batting = home.score.runs <= away.score.runs ? home : away;
    } else if (batted.length === 1) {
      const done = batted[0], other = done === home ? away : home;
      if ((complete(done) && chaseHint) || explicitTarget !== null) {
        number = 2; state = "chase"; batting = other;
      } else {
        number = 1; state = "first"; batting = done;
      }
    } else if (statusOrdinal) {
      number = statusOrdinal; state = number >= 2 ? "chase" : "first";
    }
    if (!number && !state) return empty;

    const otherSide = batting ? (batting === home ? away : home) : null;
    let target = null;
    if (explicitTarget !== null || state === "chase" || state === "break") {
      if (explicitTarget !== null) target = explicitTarget;
      else if (otherSide && otherSide.score) target = otherSide.score.runs + 1;
      else if (state === "break" && batted.length === 1) target = batted[0].score.runs + 1;
    }
    const balls = batting ? batting.balls : null;
    const need = (target !== null && batting && batting.score && state === "chase")
      ? Math.max(0, target - batting.score.runs) : null;
    const ballsLeft = (limit !== null && balls !== null && state === "chase")
      ? Math.max(0, limit * 6 - balls) : null;
    const requiredRate = (need !== null && ballsLeft)
      ? Number((need / (ballsLeft / 6)).toFixed(2)) : null;
    const ordinal = (n) => n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : n + "th";
    const label = state === "finished" ? "Match Finished"
      : state === "break" ? "Innings Break"
      : number ? ordinal(number) + " Innings" : "";
    return { label, number, battingSide: batting ? batting.side : null,
      battingName: batting ? batting.name : "",
      overs: balls !== null ? oversTextFromBalls(balls) + " Overs" : "",
      balls, target, need, ballsLeft, requiredRate, state, limit };
  }
  /* Short auto situation line for commentary entries, e.g.
     "2nd Innings — Melbourne Renegades need 82 from 77 balls, target 165." */
  function situationText(m) {
    const info = inningsInfo(m);
    if (!info.label) return "";
    let text = info.label;
    if (info.overs && info.state !== "break") text += ", " + info.overs.toLowerCase();
    if (info.state === "chase" && info.target !== null) {
      text += " — target " + info.target;
      if (info.need !== null && info.battingName)
        text += ", " + info.battingName + " need " + info.need +
          (info.ballsLeft !== null ? " from " + info.ballsLeft + " balls" : "") +
          (info.requiredRate !== null
            ? ", required run rate " + info.requiredRate.toFixed(2) : "");
    } else if (info.state === "break" && info.target !== null) {
      text += " — target " + info.target + " when play resumes";
    }
    return text + ".";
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
  let entrySeq = 0;
  function addEntry(list, tag, text, meta, now) {
    list.push({ id: ++entrySeq, tag, text, meta: meta || "", time: clockText(now) });
  }


  /* ===== Voice commentary (browser speechSynthesis) =====
     Default OFF: browsers require a user tap before speech, and no
     sound should start by surprise. Only entries created AFTER voice
     is turned on are spoken, one at a time from a queue. Turning
     voice off cancels speech and clears the queue. */
  const EXCITED_TAGS = /^(FOUR|SIX|WICKET|GOAL|RESULT|\d+ UP|(?:[4-9]|\d{2,}) RUNS)$/;
  const FILLER_AFTER_MS = 45000; /* ~45s of silence -> situation update */
  const FILLER_CHECK_MS = 5000;
  const voice = { on: false, queue: [], speaking: false, engine: null, bound: false,
    utterance: null, lastActivityAt: 0, fillerTimer: null, fillerCount: 0 };

  function browserEngine() {
    if (typeof global.speechSynthesis === "undefined" ||
        typeof global.SpeechSynthesisUtterance === "undefined") return null;
    return {
      speak(text, opts, done) {
        const u = new global.SpeechSynthesisUtterance(text);
        u.lang = "en-GB";
        u.rate = opts.rate;
        u.pitch = opts.pitch;
        u.volume = 1;
        try {
          const voices = global.speechSynthesis.getVoices() || [];
          const en = voices.find((v) => /^en[-_]/i.test(v.lang || "")) ||
                     voices.find((v) => /english/i.test(v.name || ""));
          if (en) u.voice = en;
        } catch (_) { /* default voice is fine */ }
        let finished = false;
        const finish = () => { if (!finished) { finished = true; voice.utterance = null; done(); } };
        u.onend = finish;
        u.onerror = (ev) => {
          /* Retry once with the plain default voice (no lang/voice
             pick) — some Android browsers reject en-GB picks when
             the voice list is still empty. */
          if (!finished && !opts.retried &&
              !/interrupted|canceled|cancelled/i.test(String(ev && ev.error || ""))) {
            const retry = new global.SpeechSynthesisUtterance(text);
            retry.rate = opts.rate; retry.volume = 1;
            retry.onend = finish; retry.onerror = finish;
            voice.utterance = retry;
            try { global.speechSynthesis.resume(); } catch (_) {}
            global.speechSynthesis.speak(retry);
            return;
          }
          finish();
        };
        /* Keep a live reference: Chrome can garbage-collect an
           unreferenced utterance and silently never speak it.
           resume() clears the paused state Chrome/Android often
           starts in, which made the button look dead. */
        voice.utterance = u;
        try { global.speechSynthesis.resume(); } catch (_) {}
        global.speechSynthesis.speak(u);
      },
      cancel() { try { global.speechSynthesis.cancel(); } catch (_) {} }
    };
  }
  function voiceEngine() {
    if (!voice.engine) voice.engine = browserEngine();
    return voice.engine;
  }
  function voiceSupported() { return !!voiceEngine(); }

  /* Make score text speak naturally: 164/5 -> "164 for 5". */
  function spokenText(entry) {
    return String(entry.text || "")
      .replace(/(\d+)\s*\/\s*(\d+)/g, "$1 for $2")
      .replace(/\bvs\b/g, "versus")
      .replace(/\bov\b/g, "overs")
      .replace(/[—–]/g, ", ")
      .replace(/\s+/g, " ")
      .trim();
  }
  function pumpVoice() {
    if (!voice.on || voice.speaking || !voice.queue.length) return;
    const engine = voiceEngine();
    if (!engine) { voice.queue = []; return; }
    const entry = voice.queue.shift();
    voice.speaking = true;
    const excited = EXCITED_TAGS.test(entry.tag || "");
    engine.speak(spokenText(entry),
      { rate: excited ? 1.1 : 1.0, pitch: excited ? 1.25 : 1.02 },
      () => { voice.speaking = false; voice.lastActivityAt = Date.now(); pumpVoice(); });
  }
  function enqueueVoice(entries) {
    if (!voice.on) return;
    voice.lastActivityAt = Date.now();
    for (const e of entries) voice.queue.push(e);
    /* Never build a long backlog: keep only the newest few. */
    if (voice.queue.length > 6) voice.queue = voice.queue.slice(-6);
    pumpVoice();
  }

  /* ===== Continuous commentary filler =====
     International broadcasts never go quiet. With voice ON, if no
     new score entry has arrived for ~45 seconds, a situation update
     is spoken (and added to the feed): score, overs, target / need,
     run rate, wickets in hand — rotating sentence shapes, numbers
     always from the live score, no invented player names. Voice
     OFF stops the timer and all speech immediately. */
  function situationEntry(m, now) {
    const list = [];
    if (!m || m.status !== "live") return list;
    if (m.sport === "football") {
      addEntry(list, "SITUATION", pickPhrase("fillerFootball", [
        "Let us bring you up to date: " + scoreLine(m) + " in the " + m.league +
          (m.minute ? ", " + m.minute + " on the clock" : "") + ". Still everything to play for here.",
        "Scoreboard check — " + m.home + " " + m.hs + ", " + m.away + " " + m.as +
          ". The next goal in this one could be absolutely enormous.",
        "The tension is building in the " + m.league + ". It remains " + scoreLine(m) +
          (m.minute ? " at " + m.minute : "") + ", and neither side is giving an inch."
      ]), m.minute, now);
      return list;
    }
    const info = inningsInfo(m);
    const snap = snapshot(m);
    const batting = info.battingSide === "home"
      ? { name: m.home, score: snap.home, balls: snap.homeBalls }
      : info.battingSide === "away"
        ? { name: m.away, score: snap.away, balls: snap.awayBalls } : null;
    const situation = situationText(m);
    const runRate = batting && batting.score && batting.balls
      ? (batting.score.runs / (batting.balls / 6)).toFixed(2) : null;
    const wicketsInHand = batting && batting.score ? 10 - batting.score.wickets : null;
    const templates = [
      "Let us bring you right up to date in the " + m.league + ": " + scoreLine(m) + ". " +
        (situation || "This match is beautifully poised."),
      "The equation is fascinating. " + (situation || scoreLine(m) + ".") +
        (runRate ? " The run rate is sitting at " + runRate + "." : ""),
      "Scoreboard check, and what a contest this is: " + scoreLine(m) + ". " +
        (info.need !== null && info.ballsLeft !== null
          ? info.battingName + " need " + info.need + " from " + info.ballsLeft +
            " balls — every single delivery matters now."
          : "Plenty of cricket still to come in this one."),
      (batting && batting.score
        ? batting.name + " are " + batting.score.runs + " for " + batting.score.wickets +
          (batting.balls ? " after " + oversTextFromBalls(batting.balls) + " overs" : "") +
          (wicketsInHand !== null ? ", with " + wicketsInHand + " wickets in hand" : "") +
          ". One big over could swing this match."
        : "This " + m.league + " clash is on a knife edge: " + scoreLine(m) + "."),
      "The crowd is right into this one. " + scoreLine(m) + ". " +
        (info.requiredRate !== null
          ? "Required rate " + info.requiredRate.toFixed(2) + " — the pressure is on, ball after ball."
          : situation || "Stay with us, this is building beautifully.")
    ];
    addEntry(list, "SITUATION", pickPhrase("fillerCricket", templates),
      info.overs ? info.overs.replace(" Overs", " ov") : "", now);
    return list;
  }
  function continuousTick(nowMs) {
    if (!voice.on || voice.speaking || voice.queue.length) return [];
    if (!state || !state.lastMatch || state.lastMatch.status !== "live") return [];
    const now = typeof nowMs === "number" ? nowMs : Date.now();
    if (now - voice.lastActivityAt < FILLER_AFTER_MS) return [];
    const entries = situationEntry(state.lastMatch, new Date(now));
    if (!entries.length) return [];
    voice.fillerCount += 1;
    voice.lastActivityAt = now;
    state.entries = state.entries.concat(entries).slice(-MAX_ENTRIES);
    enqueueVoice(entries);
    voice.lastActivityAt = now; /* filler clock runs from this update */
    render(state.lastMatch);
    return entries;
  }
  function startFillerTimer() {
    stopFillerTimer();
    if (typeof global.setInterval !== "function") return;
    voice.fillerTimer = global.setInterval(() => continuousTick(), FILLER_CHECK_MS);
    if (voice.fillerTimer && typeof voice.fillerTimer.unref === "function")
      voice.fillerTimer.unref();
  }
  function stopFillerTimer() {
    if (voice.fillerTimer !== null && typeof global.clearInterval === "function")
      global.clearInterval(voice.fillerTimer);
    voice.fillerTimer = null;
  }


  /* ===== Crowd ambience (generated with WebAudio) =====
     No broadcast recording is copied: the crowd is synthesized in
     the browser from filtered noise — a low stadium murmur in the
     background and a loud cheer swell on FOUR / SIX / WICKET /
     GOAL / RESULT. Default OFF; starts only from a button tap
     (browser autoplay rule). Voice On also starts the crowd and
     Voice Off stops it; the Crowd button toggles it on its own.
     Ambience volume stays low so commentary stays clear. */
  const CHEER_TAGS = /^(FOUR|SIX|WICKET|GOAL|RESULT|\d+ WICKETS!)$/;
  const crowd = { on: false, ctx: null, master: null, nodes: [], cheers: 0, engine: null };

  function noiseBuffer(ctx, seconds) {
    const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * seconds)), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      /* Slightly brown noise: softer, more like a distant crowd
         than harsh white hiss. */
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    return buffer;
  }
  function browserCrowdEngine() {
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    return {
      start() {
        if (!crowd.ctx) {
          crowd.ctx = new AC();
          crowd.master = crowd.ctx.createGain();
          crowd.master.gain.value = 0.9;
          crowd.master.connect(crowd.ctx.destination);
        }
        const ctx = crowd.ctx;
        if (ctx.state === "suspended") ctx.resume();
        this.stopAmbience();
        const buffer = noiseBuffer(ctx, 3);
        /* Layer 1: low stadium rumble/murmur. */
        const src1 = ctx.createBufferSource(); src1.buffer = buffer; src1.loop = true;
        const low = ctx.createBiquadFilter(); low.type = "lowpass"; low.frequency.value = 520;
        const g1 = ctx.createGain(); g1.gain.value = 0.055;
        src1.connect(low); low.connect(g1); g1.connect(crowd.master); src1.start();
        /* Layer 2: mid crowd voices band, slowly swelling. */
        const src2 = ctx.createBufferSource(); src2.buffer = buffer; src2.loop = true;
        src2.playbackRate.value = 0.83;
        const band = ctx.createBiquadFilter(); band.type = "bandpass";
        band.frequency.value = 1150; band.Q.value = 0.45;
        const g2 = ctx.createGain(); g2.gain.value = 0.028;
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
        const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.013;
        lfo.connect(lfoGain); lfoGain.connect(g2.gain); lfo.start();
        src2.connect(band); band.connect(g2); g2.connect(crowd.master); src2.start();
        crowd.nodes = [src1, src2, lfo];
      },
      stopAmbience() {
        for (const n of crowd.nodes) { try { n.stop(); } catch (_) {} try { n.disconnect(); } catch (_) {} }
        crowd.nodes = [];
      },
      stop() { this.stopAmbience(); },
      cheer(big) {
        if (!crowd.ctx) this.start();
        const ctx = crowd.ctx;
        if (ctx.state === "suspended") ctx.resume();
        const now = ctx.currentTime;
        const dur = big ? 3.4 : 2.4;
        const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, dur + 0.5);
        const band = ctx.createBiquadFilter(); band.type = "bandpass"; band.Q.value = 0.6;
        band.frequency.setValueAtTime(750, now);
        band.frequency.exponentialRampToValueAtTime(1750, now + 0.35);
        band.frequency.exponentialRampToValueAtTime(950, now + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(big ? 0.34 : 0.24, now + 0.18);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        src.connect(band); band.connect(g); g.connect(crowd.master);
        src.start(now); src.stop(now + dur + 0.1);
        /* Applause: short clap bursts scattered over the cheer. */
        const claps = big ? 26 : 16;
        for (let i = 0; i < claps; i++) {
          const t = now + 0.05 + Math.random() * (dur - 0.4);
          const c = ctx.createBufferSource(); c.buffer = noiseBuffer(ctx, 0.08);
          const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1600;
          const cg = ctx.createGain();
          cg.gain.setValueAtTime(0.10 + Math.random() * 0.08, t);
          cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
          c.connect(hp); hp.connect(cg); cg.connect(crowd.master);
          c.start(t); c.stop(t + 0.1);
        }
      }
    };
  }
  function crowdEngine() {
    if (!crowd.engine) crowd.engine = browserCrowdEngine();
    return crowd.engine;
  }
  function crowdSupported() { return !!crowdEngine(); }
  function setCrowd(on) {
    if (on && !crowdSupported()) { crowd.on = false; return false; }
    crowd.on = !!on;
    const engine = crowdEngine();
    if (engine) { if (crowd.on) engine.start(); else engine.stop(); }
    if (state) state.renderedSig = "";
    render(state ? state.lastMatch : null);
    return crowd.on;
  }
  /* Cheer for the big moments in a batch of fresh entries. Runs
     whether or not voice is on, as long as crowd itself is on. */
  function crowdReact(entries) {
    if (!crowd.on || !entries || !entries.length) return 0;
    const hits = entries.filter((e) => CHEER_TAGS.test(e.tag || ""));
    if (!hits.length) return 0;
    const engine = crowdEngine();
    if (!engine) return 0;
    const big = hits.some((e) => /^(SIX|WICKET|GOAL|RESULT|\d+ WICKETS!)$/.test(e.tag || ""));
    crowd.cheers += 1;
    engine.cheer(big);
    return 1;
  }

  function setVoice(on) {
    if (on && !voiceSupported()) { voice.on = false; return false; }
    voice.on = !!on;
    if (voice.on) {
      /* Clear any stuck/paused speech from before, inside the tap
         handler, then speak the confirmation straight away. */
      voice.queue = []; voice.speaking = false;
      const engine = voiceEngine();
      if (engine) engine.cancel();
      voice.lastActivityAt = Date.now();
      enqueueVoice([{ tag: "VOICE", text: "Voice on. Continuous live commentary is on — every update, and the match situation, will be spoken as this game unfolds." }]);
      startFillerTimer();
      setCrowd(true); /* crowd ambience joins the commentary */
    } else {
      stopFillerTimer();
      setCrowd(false); /* voice off = crowd off too */
      voice.queue = [];
      voice.speaking = false;
      const engine = voiceEngine();
      if (engine) engine.cancel();
    }
    if (state) state.renderedSig = "";
    render(state ? state.lastMatch : null);
    return voice.on;
  }
  if (typeof global.speechSynthesis !== "undefined" &&
      typeof global.speechSynthesis.addEventListener === "function") {
    try {
      global.speechSynthesis.addEventListener("voiceschanged", () => {
        if (state) { state.renderedSig = ""; render(state.lastMatch); }
      });
    } catch (_) { /* button works with default voice anyway */ }
  }
  function bindVoiceButton(box) {
    if (voice.bound || !box || typeof box.addEventListener !== "function") return;
    voice.bound = true;
    box.addEventListener("click", (ev) => {
      if (!ev.target || !ev.target.closest) return;
      const voiceBtn = ev.target.closest("#lcVoiceBtn");
      if (voiceBtn && !voiceBtn.disabled) { setVoice(!voice.on); return; }
      const crowdBtn = ev.target.closest("#lcCrowdBtn");
      if (crowdBtn && !crowdBtn.disabled) setCrowd(!crowd.on);
    });
  }

  function baselineEntry(m, snap, now) {
    const list = [];
    if (m.status === "live") {
      const situation = snap.sport !== "football" ? situationText(m) : "";
      addEntry(list, "LIVE",
        m.home + " vs " + m.away + " is live in the " + m.league + ". " +
        scoreLine(m) + ". " +
        (situation ? situation + " " : "") +
        "Auto commentary is now following the live score updates.",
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


  /* Shared score-delta classification for the big overlay (app.js) and
     commentary, so both always agree. The feed is polled every 10
     seconds and SportScore caches up to ~60 seconds, so several balls
     often arrive in ONE update: an exact +4/+6 over several balls is
     NOT proof of a boundary. Only one ball (dBalls === 1) with +4/+6
     is FOUR!/SIX!. A grouped update of 4+ runs shows a truthful
     "8 RUNS" big update instead of a false boundary claim. Unknown
     balls (null) also cannot prove a boundary, so it is "4 RUNS". */
  function classifyScoreDelta(dRuns, dWkts, dBalls) {
    if (dRuns === null || dRuns === undefined || dWkts === null || dWkts === undefined)
      return { kind: null, label: "" };
    if (dRuns < 0 || dWkts < 0 || (dBalls !== null && dBalls !== undefined && dBalls < 0))
      return { kind: null, label: "" }; /* score correction, not an event */
    if (dWkts > 0)
      return { kind: "wicket", label: dWkts > 1 ? dWkts + " WICKETS!" : "WICKET!" };
    if (dBalls === 1 && dRuns === 4) return { kind: "four", label: "FOUR!" };
    if (dBalls === 1 && dRuns === 6) return { kind: "six", label: "SIX!" };
    if (dRuns >= 4) return { kind: "runs", label: dRuns + " RUNS" };
    return { kind: null, label: "" };
  }


  /* Broadcast-style phrasing: rotating sentence shapes so consecutive
     entries never read like a stamped form. Every line carries the
     team, score and overs; chase lines add target / need / required
     rate when the scores prove them. Nothing is invented: a grouped
     multi-ball update is described as runs from those balls, never
     as a single ball, and no batter/bowler names are guessed. */
  const phraseCounters = {};
  function pickPhrase(key, options) {
    const n = phraseCounters[key] || 0;
    phraseCounters[key] = n + 1;
    return options[n % options.length];
  }
  function scoreAt(s) {
    return s.name + " " + String(s.score).replace(/\s*\([^)]*\)\s*$/, "") +
      (s.balls !== null && s.balls !== undefined
        ? " after " + oversTextFromBalls(s.balls) + " overs" : "");
  }
  function chaseTail(m, s) {
    if (!s.other || s.cur.runs > s.other.runs) return "";
    const need = s.other.runs + 1 - s.cur.runs;
    const limit = formatOversLimit(m);
    if (limit && s.balls !== null && s.balls < limit * 6) {
      const ballsLeft = limit * 6 - s.balls;
      return " They need " + need + " from " + ballsLeft + " balls" +
        (ballsLeft ? ", required rate " + (need / (ballsLeft / 6)).toFixed(2) : "") + ".";
    }
    return " They need " + need + " more to win.";
  }
  function rateTail(s) {
    return s.balls ? " Run rate " + (s.cur.runs / (s.balls / 6)).toFixed(2) + "." : "";
  }
  function resultText(m, snap) {
    const home = snap.home, away = snap.away;
    if (!home || !away) return "Match finished in the " + m.league + ": " + scoreLine(m) + ".";
    if (home.runs === away.runs)
      return "Match tied! " + m.home + " " + m.hs + ", " + m.away + " " + m.as +
        " in the " + m.league + ". What a finish.";
    const winner = home.runs > away.runs
      ? { name: m.home, score: home, text: m.hs, balls: snap.homeBalls, otherText: m.as, other: away }
      : { name: m.away, score: away, text: m.as, balls: snap.awayBalls, otherText: m.hs, other: home };
    const loserName = winner.name === m.home ? m.away : m.home;
    /* Chasing side wins by wickets in hand; defending side by runs.
       The side that batted second is the one whose innings ended
       short of the full overs or with wickets down chasing. */
    const limit = formatOversLimit(m);
    const otherComplete = winner.other.wickets >= 10 ||
      (limit !== null && (winner.name === m.home ? snap.awayBalls : snap.homeBalls) !== null &&
       (winner.name === m.home ? snap.awayBalls : snap.homeBalls) >= limit * 6);
    const winnerComplete = winner.score.wickets >= 10 ||
      (limit !== null && winner.balls !== null && winner.balls >= limit * 6);
    const winnerChased = otherComplete && !winnerComplete;
    const margin = winnerChased
      ? "win by " + (10 - winner.score.wickets) + " wickets"
      : "win by " + (winner.score.runs - winner.other.runs) + " runs";
    return "RESULT! IT IS ALL OVER! " + winner.name + " " + margin + " against " + loserName +
      " in the " + m.league + ". Final scores: " + m.home + " " + m.hs +
      ", " + m.away + " " + m.as + ".";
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
      const situation = situationText(m);
      addEntry(list, "BREAK",
        "That is the innings break in the " + m.league + ". " + scoreLine(m) + "." +
        (situation ? " " + situation + " What a chase we have in store!" : ""),
        "", now);
    }
    /* A side appearing with a score = the chase / next innings has begun. */
    for (const s of appeared) {
      if (s.other) {
        const target = s.other.runs + 1;
        addEntry(list, "CHASE",
          "Here we go with the chase, hold on to your seats! " + s.name + " need " + target + " to win — they are " +
          s.score + ". This one is set up for a thriller.", oversTextFromBalls(s.balls) ? oversTextFromBalls(s.balls) + " ov" : "", now);
      }
    }
    if (appeared.length) return list;

    for (const s of changed) {
      const dRuns = s.cur.runs - s.before.runs;
      const dWkts = s.cur.wickets - s.before.wickets;
      const dBalls = (s.balls !== null && s.prevBalls !== null) ? s.balls - s.prevBalls : null;
      const ovMeta = s.balls !== null ? oversTextFromBalls(s.balls) + " ov" : "";
      if (dRuns < 0 || dWkts < 0) continue; /* score correction, not an event */

      const event = classifyScoreDelta(dRuns, dWkts, dBalls);
      const at = scoreAt(s);
      if (event.kind === "wicket") {
        addEntry(list, "WICKET", pickPhrase("wicket", [
          event.label + " OH, THAT IS HUGE! The breakthrough comes at last! " + at + "." +
            (dRuns > 0 ? " " + dRuns + (dRuns === 1 ? " run" : " runs") + " came with it." : "") + chaseTail(m, s),
          event.label + " GONE! " + s.name + (dWkts > 1 ? " lose " + dWkts + " wickets" : " lose a wicket") +
            " and this match has just turned on its head! " + at + "." + chaseTail(m, s),
          event.label + " MASSIVE moment in this match, the crowd is on its feet! " + at + "." + rateTail(s)
        ]), ovMeta, now);
      } else if (event.kind === "four") {
        addEntry(list, "FOUR", pickPhrase("four", [
          "FOUR! BANG! Crunched away to the boundary, nobody moved! " + at + "." + chaseTail(m, s),
          "FOUR! Oh, that is glorious timing — it races away, no chance for the fielders! " + at + ".",
          "FOUR! SMASHED through the covers and the crowd absolutely loves it! " + at + "." + rateTail(s),
          "FOUR! Short, wide and absolutely punished! " + at + "." + chaseTail(m, s)
        ]), ovMeta, now);
      } else if (event.kind === "six") {
        addEntry(list, "SIX", pickPhrase("six", [
          "SIX! LAUNCHED! That has gone all the way, what an enormous strike! " + at + "." + chaseTail(m, s),
          "SIX! OH MY WORD, that is huge — straight into the stands, fetch that one! " + at + ".",
          "SIX! That is absolutely enormous, the bowler can only turn and watch it sail away! " + at + "." + rateTail(s),
          "SIX! Clean as a whistle, high and handsome over the rope! " + at + "." + chaseTail(m, s)
        ]), ovMeta, now);
      } else if (dBalls === 1 && dRuns === 0) {
        addEntry(list, "DOT BALL", pickPhrase("dot", [
          "Dot ball — good, tight bowling. " + at + "." + chaseTail(m, s),
          "No run. The pressure builds on " + s.name + ". " + at + ".",
          "Beaten! Oh, that whistled past — nothing doing that ball. " + at + "." + rateTail(s),
          "Dot ball, the fielders are up and buzzing. " + at + "."
        ]), ovMeta, now);
      } else if (dBalls === 1 && dRuns >= 1 && dRuns <= 3) {
        const word = dRuns === 1 ? "single" : dRuns === 2 ? "two" : "three";
        addEntry(list, dRuns + (dRuns === 1 ? " RUN" : " RUNS"), pickPhrase("run" + dRuns, [
          "Worked away for " + (dRuns === 1 ? "a single" : word) + " — " + at + "." + chaseTail(m, s),
          "Pushed into the gap, they take " + (dRuns === 1 ? "the single" : word) + ". " + at + ".",
          "Smart cricket, " + word + " added. " + at + "." + rateTail(s),
          "Nudged away and they scamper through for " + (dRuns === 1 ? "a single" : word) + ". " + at + "."
        ]), ovMeta, now);
      } else if (event.kind === "runs" || dRuns > 0) {
        /* Grouped update: several balls arrived together in one feed
           refresh, so describe the runs across those balls — never
           claim a single-ball boundary we cannot prove. */
        const ballsText = dBalls !== null && dBalls > 1 ? " from " + dBalls + " balls" : "";
        addEntry(list, dRuns + (dRuns === 1 ? " RUN" : " RUNS"), pickPhrase("grouped", [
          dRuns + " runs" + ballsText + " — " + s.name + " keep the scoreboard moving. " + at + "." + chaseTail(m, s),
          "The runs are flowing: " + dRuns + ballsText + ". " + at + "." + rateTail(s),
          s.name + " add " + dRuns + ballsText + " and the momentum is with them. " + at + ".",
          "Busy period for " + s.name + " — " + dRuns + " runs" + ballsText + ". " + at + "." + chaseTail(m, s)
        ]), ovMeta, now);
      } else if (dBalls !== null && dBalls > 1 && dRuns === 0) {
        addEntry(list, "PRESSURE", pickPhrase("pressure", [
          "No run from the last " + dBalls + " balls — the squeeze is on. " + at + "." + chaseTail(m, s),
          "Tight bowling, " + dBalls + " balls without a run. " + at + "."
        ]), ovMeta, now);
      }

      for (const mark of [50, 100, 150, 200, 250, 300]) {
        if (s.before.runs < mark && s.cur.runs >= mark) {
          addEntry(list, mark + " UP", pickPhrase("milestone", [
            "And that brings up the " + mark + " for " + s.name + ", listen to this crowd! " + scoreAt(s) + "." + rateTail(s),
            mark + " on the board for " + s.name + " — " + scoreAt(s) + "." + chaseTail(m, s)
          ]), ovMeta, now);
        }
      }

      /* Over completed (crossed a multiple of 6 balls). */
      if (dBalls !== null && dBalls > 0 &&
          Math.floor(s.balls / 6) > Math.floor(s.prevBalls / 6)) {
        const overNo = Math.floor(s.balls / 6);
        const overRuns = (s.prevBalls % 6 === 0 && dBalls <= 6)
          ? dRuns + (dRuns === 1 ? " run" : " runs") + " from the over. " : "";
        let text = pickPhrase("over", [
          "End of over " + overNo + ". " + overRuns + scoreAt(s) + "." + rateTail(s),
          "Over " + overNo + " done — " + overRuns + scoreAt(s) + "." + rateTail(s),
          "That is the over, number " + overNo + " complete. " + overRuns + scoreAt(s) + "."
        ]);
        text += chaseTail(m, s);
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
      state = { key: snap.key, prev: snap, entries: baselineEntry(m, snap, now), renderedSig: "", lastMatch: m };
      enqueueVoice(state.entries);
      crowdReact(state.entries);
      return state.entries;
    }
    state.lastMatch = m;
    const prev = state.prev;
    let fresh = [];
    if (snap.status !== prev.status) {
      if (snap.status === "live") {
        addEntry(fresh, "LIVE",
          "We are live: " + m.home + " vs " + m.away + " in the " + m.league +
          ". " + scoreLine(m) + ".", m.minute, now);
      } else if (snap.status === "finished") {
        if (snap.sport === "football") {
          addEntry(fresh, "RESULT",
            "Full time in the " + m.league + ": " + scoreLine(m) + ".", m.minute, now);
        } else {
          addEntry(fresh, "RESULT", resultText(m, snap), m.minute, now);
        }
      }
    } else if (snap.statusText && prev.statusText && snap.statusText !== prev.statusText &&
               /half|break|innings|stumps|tea|lunch/i.test(snap.statusText)) {
      /* Never repeat a feed innings ordinal that contradicts the
         scores — show the auto-derived situation instead. */
      const info = snap.sport !== "football" ? inningsInfo(m) : null;
      const ordinalHit = snap.statusText.match(/\b(1st|2nd|3rd|4th)\s+innings\b/i);
      const statusOrdinal = ordinalHit
        ? { "1st": 1, "2nd": 2, "3rd": 3, "4th": 4 }[ordinalHit[1].toLowerCase()] : null;
      if (info && statusOrdinal && info.number && statusOrdinal !== info.number) {
        const situation = situationText(m);
        if (situation) addEntry(fresh, "STATUS",
          situation + " " + scoreLine(m) + ".", "", now);
      } else {
        addEntry(fresh, "STATUS",
          snap.statusText + " — " + scoreLine(m) + ".", m.minute, now);
      }
    }
    if (snap.status === "live") {
      fresh = fresh.concat(snap.sport === "football"
        ? footballEvents(m, prev, snap, now)
        : cricketEvents(m, prev, snap, now));
    }
    if (fresh.length) {
      state.entries = state.entries.concat(fresh).slice(-MAX_ENTRIES);
      enqueueVoice(fresh);
      crowdReact(fresh);
    }
    state.prev = snap;
    return state.entries;
  }

  function render(m, opts) {
    if (typeof document === "undefined") return;
    const box = document.querySelector("#liveCommentary");
    if (!box) return;
    bindVoiceButton(box);
    if (m && state) state.lastMatch = m;
    const entries = state ? state.entries : [];
    const sig = (state ? state.key : "") + "|" + entries.length + "|" +
      (entries.length ? entries[entries.length - 1].text : "") +
      "|voice:" + (voiceSupported() ? (voice.on ? "on" : "off") : "unsupported") +
      "|crowd:" + (crowdSupported() ? (crowd.on ? "on" : "off") : "unsupported");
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
      (voiceSupported()
        ? '<button type="button" id="lcVoiceBtn" class="lc-voice-btn' + (voice.on ? " on" : "") +
          '" aria-pressed="' + (voice.on ? "true" : "false") + '">' +
          (voice.on ? "🔊 Voice On — tap to stop" : "🔇 Voice Off — tap to listen") + "</button>"
        : '<button type="button" id="lcVoiceBtn" class="lc-voice-btn" disabled ' +
          'title="Voice is not supported in this browser">🔇 Voice not supported in this browser</button>') +
      (crowdSupported()
        ? '<button type="button" id="lcCrowdBtn" class="lc-crowd-btn' + (crowd.on ? " on" : "") +
          '" aria-pressed="' + (crowd.on ? "true" : "false") + '">' +
          (crowd.on ? "📣 Crowd On — tap to stop" : "📣 Crowd Off — tap for stadium noise") + "</button>"
        : '<button type="button" id="lcCrowdBtn" class="lc-crowd-btn" disabled ' +
          'title="Crowd sound is not supported in this browser">📣 Crowd not supported</button>') +
      (m ? "<small>" + esc(m.home) + " vs " + esc(m.away) + " • " + esc(m.league) + "</small>" : "") +
      "</div>" +
      '<p class="lc-note">Generated automatically from live score updates checked every 10 seconds — ' +
      "not official ball-by-ball commentary, so an update can appear a little after the moment. " +
      "With voice on, situation updates keep the commentary flowing between score changes, " +
      "and generated crowd noise cheers the big moments.</p>" +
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
    parseCricketScore, ballsFromOvers, formatOversLimit, classifyScoreDelta,
    inningsInfo, situationText,
    getEntries: () => (state ? state.entries.slice() : []),
    reset: () => { state = null; },
    setVoice, voiceSupported, spokenText,
    isVoiceOn: () => voice.on,
    setCrowd, crowdSupported, crowdReact,
    isCrowdOn: () => crowd.on,
    crowdCheers: () => crowd.cheers,
    _setCrowdEngineForTest: (engine) => {
      crowd.engine = engine; crowd.on = false; crowd.cheers = 0;
    },
    situationEntry, continuousTick, FILLER_AFTER_MS,
    fillerCount: () => voice.fillerCount,
    voiceQueueLength: () => voice.queue.length + (voice.speaking ? 1 : 0),
    _setVoiceEngineForTest: (engine) => {
      stopFillerTimer();
      voice.engine = engine; voice.on = false; voice.queue = []; voice.speaking = false;
      voice.lastActivityAt = 0; voice.fillerCount = 0;
    }
  };
  global.GoalPulseCommentary = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
