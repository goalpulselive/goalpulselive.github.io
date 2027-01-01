const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const initials=n=>String(n).split(" ").map(w=>w[0]).filter(Boolean).slice(0,2).join("").toUpperCase();
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let filter="all", query="";

function card(m){
  const hw=String(m.hs)>String(m.as);
  return `<article class="card">
    <div class="card-top"><span class="league-name">${m.sport==="football"?"⚽":"🏏"} ${esc(m.league)}</span><span class="minute">● ${esc(m.minute)}</span></div>
    <div class="team-row ${hw?"winner":"loser"}"><span class="badge-sm" style="background:${esc(m.color1)}">${esc(initials(m.home))}</span><span class="name">${esc(m.home)}</span><span class="score">${esc(m.hs)}</span></div>
    <div class="team-row ${hw?"loser":"winner"}"><span class="badge-sm" style="background:${esc(m.color2)}">${esc(initials(m.away))}</span><span class="name">${esc(m.away)}</span><span class="score">${esc(m.as)}</span></div>
    <div class="card-foot">${esc(m.info)}<br>📍 ${esc(m.venue)} · <a href="#watch">Official watch links →</a></div>
  </article>`;
}
function renderLive(){
  const list=MATCHES.filter(m=>(filter==="all"||m.sport===filter)&&
    (m.home+" "+m.away+" "+m.league).toLowerCase().includes(query));
  $("#liveGrid").innerHTML=list.map(card).join("");
  $("#emptyMsg").hidden=list.length>0;
  $("#statLive").textContent=MATCHES.filter(m=>m.status==="live").length || MATCHES.length;
}
let heroIdx=0,heroTimer,heroCount=1;
function heroMatches(){
  const live=MATCHES.filter(m=>m.status==="live");
  return live.length?live:MATCHES.slice(0,4);
}

/* Match banner over the slide: gives the background slide the identity of
   the exact top live match (teams, league, score, overs/minute) and updates
   with every score refresh, without resetting the slide. The background
   photos are real sport/team photos, not photos of the exact live match. */
/* Known team colours for the match poster (original design, no logos).
   Unknown teams keep the feed colour; posterColors() guarantees the two
   sides never share the same colour. */
const KNOWN_TEAM_COLORS=[
 ["sydney sixers","#e6007e"],["melbourne renegades","#d71920"],
 ["sydney thunder","#6db33f"],["melbourne stars","#009444"],
 ["perth scorchers","#f26522"],["brisbane heat","#00a9a5"],
 ["hobart hurricanes","#5e2d91"],["adelaide strikers","#0099d8"],
 ["pakistan","#046a38"],["india","#1c4ed8"],["australia","#00843d"],
 ["england","#1b2a6b"],["new zealand","#111827"],["south africa","#007749"],
 ["sri lanka","#1e3a8a"],["bangladesh","#006a4e"],["west indies","#7b1e3b"],
 ["afghanistan","#2563eb"],["zimbabwe","#c8102e"],["ireland","#169b62"],
 ["arsenal","#c8102e"],["chelsea","#034694"],["liverpool","#c8102e"],
 ["manchester city","#2f7fc4"],["manchester united","#c8102e"],
 ["tottenham","#132257"],["newcastle","#111827"],["everton","#003399"],
 ["leeds","#b45309"],["brighton","#0057b8"],["aston villa","#670e36"],
 ["west ham","#7c2d3e"],["real madrid","#8a6d1d"],["barcelona","#a50044"],
 ["bayern","#c8102e"],["paris saint","#004170"],["inter","#0068a8"],
 ["milan","#c8102e"],["juventus","#111827"]
];
function teamColor(name,fallback,leagueIsPsl){
  const n=String(name||"").toLowerCase();
  const known=KNOWN_TEAM_COLORS.find(([tok])=>n.includes(tok));
  if(known) return known[1];
  const t=typeof pslTeamFor==="function"?pslTeamFor(name,leagueIsPsl):null;
  return (t&&t.color)||fallback||"#334155";
}
function posterColors(m){
  const leagueIsPsl=/\bpsl\b|pakistan super league/i.test(String(m.league||""));
  let c1=teamColor(m.home,m.color1,leagueIsPsl);
  let c2=teamColor(m.away,m.color2,leagueIsPsl);
  if(c1.toLowerCase()===c2.toLowerCase()){
    const alt=["#0a2a5e","#f26d00","#12805c","#7c3aed","#0277bd","#b45309"];
    c2=alt.find(c=>c.toLowerCase()!==c1.toLowerCase())||"#0a2a5e";
  }
  return [c1,c2];
}
/* Dark text on light team colours, white text on dark ones. */
function onColor(hex){
  const h=String(hex||"").replace("#","");
  if(h.length<6) return "#fff";
  const r=parseInt(h.slice(0,2),16),g=parseInt(h.slice(2,4),16),b=parseInt(h.slice(4,6),16);
  return (0.299*r+0.587*g+0.114*b)>165?"#0b1220":"#fff";
}
/* Poster side photo: the team's own licensed player photo where we have
   one (PSL), otherwise a real action photo of the same sport. A generic
   action photo is never presented as that team's player. */
function posterSidePhoto(m,name,side){
  const leagueIsPsl=/\bpsl\b|pakistan super league/i.test(String(m.league||""));
  const bbl=typeof bblTeamFor==="function"?bblTeamFor(name):null;
  if(bbl&&bbl.photos&&bbl.photos.length) return bbl.photos[0];
  const t=typeof pslTeamFor==="function"?pslTeamFor(name,leagueIsPsl):null;
  if(t&&t.photos&&t.photos.length) return t.photos[0];
  const photos=m.sport==="football"?HERO_PHOTOS.football:HERO_PHOTOS.cricket;
  return photos[side==="home"?0:1]||photos[0];
}
function renderMatchBanner(m){
  const banner=$("#hlnMatchBanner"); if(!banner||!m) return;
  const isLive=m.status==="live";
  const leagueIsPsl=/\bpsl\b|pakistan super league/i.test(String(m.league||""));
  const c1=teamColor(m.home,m.color1,leagueIsPsl),c2=teamColor(m.away,m.color2,leagueIsPsl);
  banner.style.background=`linear-gradient(90deg,${c1} 0%,rgba(3,10,24,.92) 38%,rgba(3,10,24,.92) 62%,${c2} 100%)`;
  banner.innerHTML=`<div class="hmb-row">
    <span class="hmb-live ${isLive?"":"next"}">${isLive?"● LIVE":"NEXT"}</span>
    <span class="hmb-team"><span class="hmb-badge" style="background:${esc(c1)}">${esc(initials(m.home))}</span><strong>${esc(m.home)}</strong></span>
    <span class="hmb-score"><b>${esc(m.hs)}</b><span>—</span><b>${esc(m.as)}</b></span>
    <span class="hmb-team away"><strong>${esc(m.away)}</strong><span class="hmb-badge" style="background:${esc(c2)}">${esc(initials(m.away))}</span></span>
  </div>
  <div class="hmb-meta">${m.sport==="football"?"⚽":"🏏"} ${esc(m.league)}<span>● ${esc(m.minute)}</span></div>`;
}
/* ===== Automatic innings / overs / target (sab auto) =====
   The innings is derived from the SCORES themselves, never from
   home/away and never blindly from the feed status text (the feed
   said "1st innings" while Melbourne Renegades 83/2 were chasing
   Sydney Sixers 164/5 — that is the 2nd innings):
   - both teams have a score and one innings is complete (all out
     or full overs) while the other side is batting = 2nd innings,
     target = completed score + 1;
   - only one team has batted = 1st innings;
   - "innings break" / chase / target / "won by" status text is read
     too, but a status ordinal that contradicts the scores loses.
   Overs shown are always the BATTING side's overs. */
function cricketScoreParts(score){
  /* Live-feed shapes vary: "116/3", "116/3 (11.2 ov)",
     "164/5 (20/20 ov, target 165)", "164-5", plain runs, or an
     object {runs,wickets}. The old exact-match parser failed on
     suffixed scores, so one side looked "not batted" and the poster
     fell back to the feed's wrong "1st innings" during a chase. */
  if(score&&typeof score==="object"){
    const runs=Number(score.runs??score.total??score.score_runs);
    if(Number.isFinite(runs)){
      const wkts=Number(score.wickets??score.wkts??score.wickets_down);
      return {runs,wickets:Number.isFinite(wkts)?wkts:null};
    }
    if(score.score!==undefined) return cricketScoreParts(score.score);
    return null;
  }
  const text=String(score??"").trim();
  const hit=text.match(/(\d+)\s*[\/-]\s*(\d+)\b/);
  if(hit) return {runs:Number(hit[1]),wickets:Number(hit[2])};
  const plain=text.match(/^\s*(\d+)\s*(?:\(|$)/);
  return plain?{runs:Number(plain[1]),wickets:null}:null;
}
function ballsFromOversText(overs){
  /* "11.2", 11.2, "11.2 ov", "11.2/20 ov" all mean 68 balls. */
  if(overs&&typeof overs==="object") overs=overs.overs??overs.overs_bowled??overs.value;
  const hit=String(overs??"").trim().match(/^(\d+)(?:\.(\d))?\b/);
  if(!hit) return null;
  const balls=hit[2]===undefined?0:Number(hit[2]);
  return balls>5?null:Number(hit[1])*6+balls;
}
function oversFromScoreText(score){
  const hit=String(score??"").match(/\(\s*(\d+(?:\.\d)?)\s*(?:\/\s*\d+\s*)?ov\b/i);
  return hit?ballsFromOversText(hit[1]):null;
}
function oversTextFromBalls(balls){
  return balls===null||balls===undefined?"":Math.floor(balls/6)+"."+(balls%6);
}
function cricketFormatLimit(m){
  const raw=m.raw||{};
  const declared=Number(raw.overs_limit||raw.max_overs||raw.format_overs);
  if(declared===20||declared===50) return declared;
  const text=(String(m.league||"")+" "+String(m.info||"")+" "+
    String(raw.competition||"")+" "+String(raw.format||"")).toLowerCase();
  if(/\bt20\b|big bash|\bbbl\b|\bpsl\b|pakistan super league|\bipl\b|twenty20/.test(text)) return 20;
  if(/\bodi\b|one day|one-day/.test(text)) return 50;
  return null;
}
function cricketSideData(m,side){
  const raw=m.raw||{};
  const name=side==="home"?m.home:m.away;
  let score=cricketScoreParts(side==="home"?m.hs:m.as);
  if(!score) score=cricketScoreParts(raw[side+"_score_text"]??raw[side+"_score"]);
  const innings=Array.isArray(raw[side+"_innings"])?raw[side+"_innings"]:[];
  const latest=innings.length?innings[innings.length-1]:null;
  /* Score can also live inside the innings entry itself. */
  if(!score&&latest) score=cricketScoreParts(latest);
  if(score&&score.wickets===null&&latest){
    const wkts=Number(latest.wickets??latest.wkts);
    if(Number.isFinite(wkts)) score={runs:score.runs,wickets:wkts};
  }
  let balls=latest?ballsFromOversText(latest.overs??latest.overs_bowled):null;
  if(balls===null) balls=oversFromScoreText(side==="home"?m.hs:m.as);
  if(balls===null) balls=oversFromScoreText(raw[side+"_score_text"]);
  if(balls===null){
    const escaped=String(name||"").replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
    const hit=String(m.info||"").match(new RegExp(escaped+"\\s+([\\d.]+)\\s+overs","i"));
    if(hit) balls=ballsFromOversText(hit[1]);
  }
  return {side,name,score,balls,inningsCount:innings.length,
    started:!!score&&(score.runs>0||(score.wickets||0)>0||(balls||0)>0)};
}
function inningsInfo(m){
  const empty={label:"",number:null,battingSide:null,battingName:"",overs:"",
    balls:null,target:null,need:null,ballsLeft:null,requiredRate:null,state:""};
  if(!m||m.sport==="football") return empty;
  const raw=m.raw||{};
  const statusText=[raw.status_text,m.minute,m.info,raw.result_text,m.hs,m.as,
    raw.home_score_text,raw.away_score_text].filter(Boolean).join(" ");
  const limit=cricketFormatLimit(m);
  const home=cricketSideData(m,"home"),away=cricketSideData(m,"away");
  const sides=[home,away];
  const complete=s=>!!s.score&&((s.score.wickets||0)>=10||
    (limit!==null&&s.balls!==null&&s.balls>=limit*6));
  /* A 0/0 side whose innings entry exists has just started batting —
     but only trust that when the other innings is already complete
     (or the status says chase/target), so pre-filled empty innings
     entries before the match cannot fake a 2nd innings. */
  const chaseHint=/\bchase\b|\btarget\b|\b2nd\s+innings\b/i.test(statusText);
  for(const s of sides){
    const other=s===home?away:home;
    if(!s.started&&s.score&&s.inningsCount>0&&(complete(other)||chaseHint))
      s.started=true;
  }
  const batted=sides.filter(s=>s.started);
  const explicitTarget=(()=>{const hit=statusText.match(/target\s*(?:of\s*)?(\d+)/i);
    return hit?Number(hit[1]):null;})();
  const ordinalHit=statusText.match(/\b(1st|2nd|3rd|4th)\s+innings\b/i);
  const statusOrdinal=ordinalHit?{ "1st":1,"2nd":2,"3rd":3,"4th":4 }[ordinalHit[1].toLowerCase()]:null;
  const finished=m.status==="finished"||/\bwon by\b|\bmatch (?:tied|drawn|abandoned)\b/i.test(statusText);
  const breakNow=/innings\s+break/i.test(statusText)&&!finished;
  const totalInningsEntries=home.inningsCount+away.inningsCount;

  let number=null,batting=null,state="";
  if(finished&&(batted.length||m.status==="finished")){
    state="finished";
    number=batted.length>=2?2:(statusOrdinal||(batted.length?1:null));
    batting=batted.length>=2?(complete(home)&&!complete(away)?away:
      complete(away)&&!complete(home)?home:
      (home.score&&away.score?(home.score.runs>away.score.runs?home:away):batted[0]))
      :batted[0]||null;
  }else if(breakNow){
    state="break";
    number=batted.length>=1?batted.length+1:(statusOrdinal?statusOrdinal+1:2);
    batting=sides.find(s=>!s.started)||null;
  }else if(batted.length>=2){
    /* Both scores on the board in a limited-overs match can only be
       the chase — whatever the status text claims. In a multi-innings
       (Test) match the innings entries count the innings instead. */
    number=totalInningsEntries>=3?totalInningsEntries:2;
    state="chase";
    if(complete(home)&&!complete(away)) batting=away;
    else if(complete(away)&&!complete(home)) batting=home;
    else if(totalInningsEntries>=3)
      batting=home.inningsCount>away.inningsCount?home:
        away.inningsCount>home.inningsCount?away:null;
    else batting=home.score.runs<=away.score.runs?home:away;
  }else if(batted.length===1){
    const done=batted[0],other=done===home?away:home;
    if((complete(done)&&chaseHint)||explicitTarget!==null){
      number=2;state="chase";batting=other;
    }else{
      number=1;state="first";batting=done;
    }
  }else if(statusOrdinal){
    number=statusOrdinal;state=number>=2?"chase":"first";
  }
  if(!number&&!state) return empty;

  const otherSide=batting?(batting===home?away:home):null;
  let target=null;
  if(explicitTarget!==null||state==="chase"||state==="break"){
    if(explicitTarget!==null) target=explicitTarget;
    else if(otherSide&&otherSide.score) target=otherSide.score.runs+1;
    else if(state==="break"&&batted.length===1) target=batted[0].score.runs+1;
  }
  const balls=batting?batting.balls:null;
  let overs=balls!==null?oversTextFromBalls(balls)+" Overs":"";
  if(!overs&&batted.length===1){
    const hit=String(m.minute||"").match(/^\s*([\d.]+)\s*ov\b/i);
    if(hit) overs=hit[1]+" Overs";
  }
  const need=(target!==null&&batting&&batting.score&&state==="chase")
    ?Math.max(0,target-batting.score.runs):null;
  const ballsLeft=(limit!==null&&balls!==null&&state==="chase")
    ?Math.max(0,limit*6-balls):null;
  const requiredRate=(need!==null&&ballsLeft)
    ?Number((need/(ballsLeft/6)).toFixed(2)):null;
  const ordinal=n=>n===1?"1st":n===2?"2nd":n===3?"3rd":n+"th";
  const label=state==="finished"?"Match Finished":
    state==="break"?"Innings Break":
    number?ordinal(number)+" Innings":"";
  return {label,number,battingSide:batting?batting.side:null,
    battingName:batting?batting.name:"",overs,balls,target,need,
    ballsLeft,requiredRate,state,limit};
}
function inningsLabel(m){return inningsInfo(m).label;}
function oversLabel(m){return inningsInfo(m).overs;}
/* One auto line under the score bar: target / need / balls left in a
   chase, target at the break, result when finished. Empty otherwise. */
function posterTargetText(m){
  if(!m||m.sport==="football") return "";
  const info=inningsInfo(m);
  if(info.state==="chase"&&info.target!==null){
    let text=`TARGET ${info.target}`;
    if(info.need!==null) text+=` • ${esc(info.battingName)} need ${info.need}`;
    if(info.ballsLeft!==null) text+=` from ${info.ballsLeft} balls`;
    if(info.requiredRate!==null) text+=` • RRR ${info.requiredRate.toFixed(2)}`;
    return text;
  }
  if(info.state==="break"&&info.target!==null)
    return `INNINGS BREAK • TARGET ${info.target} when play resumes`;
  if(info.state==="finished"){
    const raw=m.raw||{};
    const result=String(raw.result_text||"").trim();
    if(result) return esc(result);
    if(info.target!==null&&info.battingName)
      return `TARGET WAS ${info.target}`;
  }
  return "";
}
function posterClockText(m){
  if(m.sport==="football") return esc(m.minute);
  const info=inningsInfo(m);
  if(info.label&&info.overs) return esc(info.label)+" • "+esc(info.overs);
  if(info.label) return esc(info.label);
  if(info.overs) return esc(info.overs);
  return esc(m.minute);
}
/* Two short lines in the score bar centre so a long status can never
   squeeze the score under a badge on narrow screens. */
function posterClockParts(m){
  if(m.sport==="football") return {main:esc(m.minute),sub:"MATCH CLOCK"};
  const info=inningsInfo(m);
  if(info.label&&info.overs) return {main:esc(info.label),sub:esc(info.overs).toUpperCase()};
  if(info.label) return {main:esc(info.label),sub:"OVERS / STATUS"};
  if(info.overs) return {main:esc(info.overs),sub:"INNINGS • OVERS"};
  return {main:esc(m.minute),sub:"INNINGS • OVERS"};
}

/* FOUR! / SIX! / WICKET! / runs big overlay.
   The top live cricket score is tracked between the 10-second checks
   using BOTH the runs delta and the balls (overs) delta, because the
   feed is polled and SportScore caches for up to ~60 seconds: several
   balls often arrive in one update, so an exact +4/+6 alone missed
   real boundaries and could also claim false ones. Rules (shared
   with commentary.js classifyScoreDelta, so overlay and commentary
   always agree):
   - one ball +4 = FOUR!, one ball +6 = SIX!;
   - grouped update of 4+ runs = big "8 RUNS" update, never a false
     FOUR/SIX claim;
   - wicket(s) = big WICKET! overlay.
   The first fresh live score is only a baseline (no overlay); a match
   change, innings change, score going down, or both sides changing
   never triggers it. Snapshot/cached scores never become a baseline.
   Truth: because of the feed cache the overlay can appear a little
   after the boundary was hit — it is not ball-by-ball instant. */
let boundaryBaseline=null,boundaryHideTimer=null;
function parseRuns(score){
  const hit=String(score??"").match(/^\s*(\d+)\s*\//);
  return hit?Number(hit[1]):null;
}
function boundaryMatchKey(m){
  return [m.sport,m.league,m.home,m.away,m.startsAt||""].join("|").toLowerCase();
}
function classifyBoundaryDelta(dRuns,dWkts,dBalls){
  const shared=typeof window!=="undefined"&&window.GoalPulseCommentary&&
    window.GoalPulseCommentary.classifyScoreDelta;
  if(shared) return shared(dRuns,dWkts,dBalls);
  if(dRuns<0||dWkts<0||(dBalls!==null&&dBalls<0)) return {kind:null,label:""};
  if(dWkts>0) return {kind:"wicket",label:dWkts>1?dWkts+" WICKETS!":"WICKET!"};
  if(dBalls===1&&dRuns===4) return {kind:"four",label:"FOUR!"};
  if(dBalls===1&&dRuns===6) return {kind:"six",label:"SIX!"};
  if(dRuns>=4) return {kind:"runs",label:dRuns+" RUNS"};
  return {kind:null,label:""};
}
function showBoundaryOverlay(kind,label,teamName,score,color,detail){
  if(typeof document==="undefined") return;
  let el=document.querySelector("#boundaryOverlay");
  if(!el){
    el=document.createElement("div");
    el.id="boundaryOverlay";
    el.setAttribute("aria-live","polite");
    document.body.appendChild(el);
  }
  el.style.setProperty("--boundary",color||"#f26d00");
  const long=String(label||"").length>6?" long":"";
  el.innerHTML=`<div class="boundary-card"><span class="boundary-kind${long}">${esc(label)}</span><span class="boundary-team">${esc(teamName)} · ${esc(score)}${detail?" · "+esc(detail):""}</span></div>`;
  el.classList.remove("show");
  void el.offsetWidth; /* restart the pop animation */
  el.classList.add("show");
  clearTimeout(boundaryHideTimer);
  boundaryHideTimer=setTimeout(()=>el.classList.remove("show"),4200);
}
/* Console-only demo to verify the overlay visuals, e.g.
   GoalPulseBoundary.demo("six") — deliberately NO demo button on
   the live page. */
function boundaryDemo(kind){
  const samples={four:["FOUR!","Melbourne Renegades","91/2","#d71920","8.0 overs"],
    six:["SIX!","Melbourne Renegades","97/2","#d71920","8.1 overs"],
    wicket:["WICKET!","Melbourne Renegades","97/3","#d71920","8.2 overs"],
    runs:["8 RUNS","Melbourne Renegades","105/3","#d71920","9.0 overs"]};
  const sample=samples[kind]||samples.six;
  showBoundaryOverlay(kind,sample[0],sample[1],sample[2],sample[3],sample[4]);
  return kind;
}
function boundarySideState(m,side){
  const data=cricketSideData(m,side);
  if(!data.score) return null;
  return {runs:data.score.runs,wickets:data.score.wickets,balls:data.balls};
}
function checkBoundary(m){
  if(!m||m.sport!=="cricket"||m.status!=="live"){boundaryBaseline=null;return null;}
  /* Only track fresh live-feed scores: the built-in snapshot / cached
     scores must not become a baseline that a later fetch "jumps" from. */
  if(typeof window!=="undefined"&&!window.__goalpulseLiveData) return null;
  const key=boundaryMatchKey(m);
  const home=boundarySideState(m,"home"),away=boundarySideState(m,"away");
  if(!boundaryBaseline||boundaryBaseline.key!==key){
    boundaryBaseline={key,home,away};
    return null;
  }
  const prev=boundaryBaseline;
  boundaryBaseline={key,home,away};
  const sides=[
    {name:m.home,score:m.hs,cur:home,before:prev.home,colorIndex:0},
    {name:m.away,score:m.as,cur:away,before:prev.away,colorIndex:1}
  ];
  /* A side appearing = innings change; a side vanishing = correction.
     Neither is ever a boundary. */
  if(sides.some(s=>(!s.before&&s.cur)||(s.before&&!s.cur))) return null;
  const changed=sides.filter(s=>s.cur&&s.before&&
    (s.cur.runs!==s.before.runs||s.cur.wickets!==s.before.wickets||
     (s.cur.balls!==null&&s.before.balls!==null&&s.cur.balls!==s.before.balls)));
  /* Only the batting side may change; both sides changing is a feed
     correction / innings swap, not an event we can name. */
  if(changed.length!==1) return null;
  const s=changed[0];
  const dRuns=s.cur.runs-s.before.runs;
  const dWkts=(s.cur.wickets??0)-(s.before.wickets??0);
  const dBalls=(s.cur.balls!==null&&s.before.balls!==null)
    ?s.cur.balls-s.before.balls:null;
  const event=classifyBoundaryDelta(dRuns,dWkts,dBalls);
  if(!event.kind) return null;
  const colors=posterColors(m);
  const detail=s.cur.balls!==null?oversTextFromBalls(s.cur.balls)+" overs":"";
  showBoundaryOverlay(event.kind,event.label,s.name,s.score,
    colors[s.colorIndex],detail);
  return event.kind;
}
if(typeof window!=="undefined") window.GoalPulseBoundary={checkBoundary,parseRuns,inningsLabel,oversLabel,
  inningsInfo,posterTargetText,posterClockParts,classifyBoundaryDelta,
  demo:boundaryDemo,showBoundaryOverlay,
  getBaseline:()=>boundaryBaseline};


/* Compact live score card inside the hero text column (user asked
   "Yahan pe score card add kar do" on the hero screenshot). Rendered
   from the SAME top live match object as the poster on every refresh,
   so both always agree. Whole card links to Match Centre. */
function renderHeroScoreCard(m,isLive,c1,c2){
  const card=$("#heroScoreCard"); if(!card||!m) return;
  const clock=posterClockParts(m);
  const target=posterTargetText(m);
  const row=(name,score,color)=>`<span class="hsc-row"><span class="hsc-badge" style="background:${esc(color)};color:${onColor(color)}">${esc(initials(name))}</span><span class="hsc-team">${esc(name)}</span><strong class="hsc-score">${esc(score)}</strong></span>`;
  card.innerHTML=`<span class="hsc-head"><span class="hsc-live ${isLive?"":"next"}">${isLive?"● LIVE":"NEXT MATCH"}</span><span class="hsc-league">${m.sport==="football"?"⚽":"🏏"} ${esc(m.league)}</span></span>
  ${row(m.home,m.hs,c1)}
  ${row(m.away,m.as,c2)}
  <span class="hsc-meta"><b>${clock.main}${clock.sub?" • "+clock.sub:""}</b>${target?`<span>${target}</span>`:""}</span>
  <span class="hsc-foot"><span id="heroScoreUpdated">${isLive?"Auto updates every 10 seconds":"Live score will appear here automatically"}</span><span class="hsc-open">Match Centre →</span></span>`;
}
function renderHeroLiveNow(){
  const box=$("#heroLiveNow"); if(!box) return;
  const live=MATCHES.filter(m=>m.status==="live");
  const m=live[0]||MATCHES[0]; if(!m) return;
  const isLive=m.status==="live";
  const others=live.slice(1,4);
  syncScoreSlides(m);
  checkBoundary(m);
  if(window.GoalPulseCommentary) window.GoalPulseCommentary.updateAndRender(m,{fresh:!!window.__goalpulseLiveData});
  if(window.GoalPulsePlayers) window.GoalPulsePlayers.update(m);
  /* Match poster (original layout in the feel of a broadcast match
     poster): left team side, right team side, LIVE in the middle,
     score bar below. Rebuilt on every score refresh, so the poster
     always shows the top live match; the slide behind it keeps its
     own rotation and is not reset. */
  const [c1,c2]=posterColors(m);
  const homePhoto=posterSidePhoto(m,m.home,"home");
  const awayPhoto=posterSidePhoto(m,m.away,"away");
  /* Original team emblem instead of a photo or a real team logo:
     real logos are trademarked with no usage rights, so each side
     shows a big shield emblem in the team colours with the team
     initials. Captain name strip stays where the captain is known. */
  const side=(name,photo,color,cls)=>`<div class="poster-side ${cls}" style="--team:${esc(color)}">
      <span class="poster-emblem" style="color:${onColor(color)}"><span class="poster-emblem-initials">${esc(initials(name))}</span><span class="poster-emblem-ball">${m.sport==="football"?"⚽":"🏏"}</span></span>
      <strong class="poster-team-name">${esc(name)}</strong>
      ${photo.captain?`<span class="poster-captain">★ Captain · ${esc(photo.captain)}</span>`:""}
    </div>`;
  const clock=posterClockParts(m);
  renderHeroScoreCard(m,isLive,c1,c2);
  box.innerHTML=`<div class="hln-head"><span class="hln-live ${isLive?"":"next"}">${isLive?"● LIVE NOW":"NEXT MATCH"}</span><span class="hln-league">${m.sport==="football"?"⚽":"🏏"} ${esc(m.league)}</span><span class="hln-updated" id="heroLiveUpdated">${isLive?"Auto updates every 10 seconds":"Live score will appear here automatically"}</span></div>
  <div class="match-poster" style="--c1:${esc(c1)};--c2:${esc(c2)}">
    <div class="poster-main">
      ${side(m.home,homePhoto,c1,"home")}
      <div class="poster-centre">
        <span class="poster-live ${isLive?"":"next"}">${isLive?"● LIVE":"NEXT"}</span>
        <span class="poster-today">${isLive?"Today's Match":"Coming Up"}</span>
        <span class="poster-vs">VS</span>
      </div>
      ${side(m.away,awayPhoto,c2,"away")}
    </div>
    <div class="poster-names">
      <span style="background:${esc(c1)};color:${onColor(c1)}">${esc(m.home)}</span>
      <span style="background:${esc(c2)};color:${onColor(c2)}">${esc(m.away)}</span>
    </div>
    <div class="poster-scorebar">
      <span class="poster-badge small" style="background:${esc(c1)};color:${onColor(c1)}">${esc(initials(m.home))}</span>
      <b class="poster-score">${esc(m.hs)}</b>
      <span class="poster-clock"><b>${clock.main}</b><small>${clock.sub}</small></span>
      <b class="poster-score">${esc(m.as)}</b>
      <span class="poster-badge small" style="background:${esc(c2)};color:${onColor(c2)}">${esc(initials(m.away))}</span>
    </div>
    ${posterTargetText(m)?`<div class="poster-target">${posterTargetText(m)}</div>`:""}
    <div class="poster-league">${m.sport==="football"?"⚽":"🏏"} ${esc(m.league)}</div>
  </div>
  <p class="poster-credit">Original team emblems in team colours — no copied logos.</p>
  <div class="hln-foot"><span>${esc(m.info)} · 📍 ${esc(m.venue)}</span><a href="#match-centre">Open Match Centre →</a></div>
  ${others.length?`<div class="hln-others">${others.map(o=>`<a class="hln-mini-card" href="#live"><span class="hln-mini-head"><b>● LIVE</b><small>${o.sport==="football"?"⚽":"🏏"} ${esc(o.league)}</small></span><span class="hln-mini-row"><span>${esc(o.home)}</span><strong>${esc(o.hs)}</strong></span><span class="hln-mini-row"><span>${esc(o.away)}</span><strong>${esc(o.as)}</strong></span><span class="hln-mini-foot">${esc(o.minute)}</span></a>`).join("")}</div>`:""}`;
}
function renderHero(){ renderHeroLiveNow(); }
function showHero(i){heroIdx=((i%heroCount)+heroCount)%heroCount;$$(".hero-slide").forEach((s,j)=>s.classList.toggle("active",j===heroIdx));$$(".hero-dot").forEach((s,j)=>s.classList.toggle("active",j===heroIdx));}
function renderCats(){const cats=[["⚽","Football","football"],["🏏","Cricket","cricket"],["🔴","Live Now","all"],["📅","Schedule",""],["✅","Results",""],["🏆","Standings",""],["📰","News",""],["📺","Watch Official",""],["⭐","Premier League","football"],["🌍","World Cricket","cricket"]];$("#categories").innerHTML=cats.map(c=>`<button class="cat-card" data-cat="${c[2]}"><span class="cat-icon">${c[0]}</span>${c[1]}</button>`).join("");$$("[data-cat]").forEach(b=>b.onclick=()=>{if(b.dataset.cat){filter=b.dataset.cat;$$("[data-filter]").forEach(x=>x.classList.toggle("active",x.dataset.filter===filter));renderLive();}document.querySelector("#live").scrollIntoView({behavior:"smooth"});});}

/* Match highlights image slide behind the live score (images only, no video).
   The slide set automatically follows the top match on the scoreboard:
   cricket score -> cricket photos, football score -> football photos,
   PSL match -> both teams' player photos first, then Gaddafi Stadium.
   These are real sport/team photos, not photos of the exact live match. */
const PSL_TEAM_PHOTOS=[
 {tokens:["kingsmen"],color:"#334155",city:"hyderabad",photos:[{src:"images/psl-teams/hyderabad-mitchell-marsh.jpg",alt:"Mitchell Marsh, Hyderabad Kingsmen",credit:"Prime Video AU & NZ, CC BY 3.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Mitchell_Marsh_The_Test_clip.png"}]},
 {tokens:["islamabad united"],color:"#d71920",city:"islamabad",photos:[
   {src:"images/psl-teams/islamabad-shadab-khan.png",alt:"Shadab Khan, Islamabad United captain",captain:"Shadab Khan",credit:"Pakistan Cricket, CC BY 3.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Shadab_Khan.png"},
   {src:"images/psl-teams/islamabad-jonny-bairstow.jpg",alt:"Jonny Bairstow, Islamabad United",credit:"Dave Morton, Public domain / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Revis_and_Bairstow.jpg"}]},
 {tokens:["karachi kings"],color:"#1d4ed8",city:"karachi",photos:[
   {src:"images/psl-teams/karachi-adil-rashid.jpg",alt:"Adil Rashid, Karachi Kings",credit:"Dave Morton, Public domain / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:1_13_Adil_Rashid.jpg"},
   {src:"images/psl-teams/karachi-hasan-ali.jpg",alt:"Hasan Ali, Karachi Kings",credit:"A I MD hasan, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Hasan_ali_(cropped).jpg"}]},
 {tokens:["qalandars"],color:"#12805c",city:"lahore",photos:[{src:"images/psl-teams/lahore-sikandar-raza.jpg",alt:"Sikandar Raza, Lahore Qalandars",credit:"Storm machine, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Sikandar_Raza_2022.jpg"}]},
 {tokens:["multan sultans"],color:"#0e7490",city:"multan",photos:[{src:"images/bbl-teams/perth-scorchers-ashton-turner.jpg",alt:"Ashton Turner, Multan Sultans captain",captain:"Ashton Turner",credit:"NAPARAZZI, CC BY-SA 2.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:ASHTON_TURNER_(15520068750).jpg"},{src:"images/psl-teams/multan-steve-smith.jpg",alt:"Steve Smith, Multan Sultans",credit:"DustyNail, CC0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:20251224_Steve_Smith_02.jpg"}]},
 {tokens:["zalmi"],color:"#eab308",city:"peshawar",photos:[{src:"images/psl-teams/peshawar-aaron-hardie.jpg",alt:"Aaron Hardie, Peshawar Zalmi",credit:"Servite et contribuere, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Aaron_Hardie_Bowling_5_December,_2026.jpg"}]},
 {tokens:["gladiators"],color:"#7c3aed",city:"quetta",photos:[{src:"images/psl-teams/quetta-wanindu-hasaranga.jpg",alt:"Wanindu Hasaranga, Quetta Gladiators",credit:"04 ATM 04, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Waniya.jpg"}]},
 {tokens:["rawalpindiz"],color:"#475569",city:"rawalpindi",photos:[{src:"images/psl-teams/rawalpindiz-david-warner.jpg",alt:"David Warner, Rawalpindiz",credit:"Neb, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:David_Warner_200_vs_South_Africa_2.jpg"}]}
];
/* Big Bash League team player photos — free-license only (Wikimedia
   Commons CC / public domain), credit shown on the poster. No team
   logos: usage rights for logos are not available. Players are in
   each club's 2026-27 squad; an older photo may show a previous kit. */
const BBL_TEAM_PHOTOS=[
 {tokens:["sydney sixers"],photos:[{src:"images/bbl-teams/sydney-sixers-jack-edwards.jpg",alt:"Jack Edwards, Sydney Sixers captain in pink kit",captain:"Jack Edwards",credit:"QWisps, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:20261222_Edwards.jpg"}]},
 {tokens:["melbourne renegades"],photos:[{src:"images/bbl-teams/melbourne-renegades-will-sutherland.jpg",alt:"Will Sutherland, Melbourne Renegades captain in red kit",captain:"Will Sutherland",credit:"@evermorestation, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Will_Sutherland_2023_BBL_(cropped).png"}]},
 {tokens:["melbourne stars"],photos:[{src:"images/bbl-teams/melbourne-stars-peter-siddle.jpg",alt:"Peter Siddle, Melbourne Stars captain",captain:"Peter Siddle",credit:"Kroome111, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Peter_Siddle_2019.jpg"}]},
 {tokens:["sydney thunder"],photos:[{src:"images/psl-teams/rawalpindiz-david-warner.jpg",alt:"David Warner, Sydney Thunder captain",captain:"David Warner",credit:"Neb, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:David_Warner_200_vs_South_Africa_2.jpg"}]},
 {tokens:["perth scorchers"],photos:[{src:"images/bbl-teams/perth-scorchers-ashton-turner.jpg",alt:"Ashton Turner, Perth Scorchers captain",captain:"Ashton Turner",credit:"NAPARAZZI, CC BY-SA 2.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:ASHTON_TURNER_(15520068750).jpg"}]},
 {tokens:["brisbane heat"],photos:[{src:"images/bbl-teams/brisbane-heat-nathan-mcsweeney.jpg",alt:"Nathan McSweeney, Brisbane Heat captain in team kit",captain:"Nathan McSweeney",credit:"QWisps, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:20261226_McSweeney_-_01.jpg"}]},
 {tokens:["hobart hurricanes"],photos:[{src:"images/bbl-teams/hobart-hurricanes-adam-zampa.jpg",alt:"Adam Zampa, Hobart Hurricanes",credit:"Storm machine, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Adam_Zampa_2023.jpg"}]},
 {tokens:["adelaide strikers"],photos:[{src:"images/psl-teams/karachi-hasan-ali.jpg",alt:"Hasan Ali, Adelaide Strikers",credit:"A I MD hasan, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Hasan_ali_(cropped).jpg"}]}
];
function bblTeamFor(name){
  const n=String(name||"").toLowerCase();
  return BBL_TEAM_PHOTOS.find(t=>t.tokens.some(tok=>n.includes(tok)))||null;
}
const GADDAFI_SLIDE={src:"images/gaddafi-psl.jpg",alt:"Gaddafi Stadium Lahore during PSL",credit:"PCB via Wikimedia Commons, CC0"};
/* Big Bash League background slides — licensable images only
   (Wikimedia Commons free licenses, credit + source link shown on
   the slide). Actual BBL match photos and BBL home stadiums; no
   team logos copied, no generic cricket passed off as BBL. */
const BBL_SLIDES=[
 {src:"images/bbl-slide/bbl-mcg-match.jpg",alt:"Big Bash League match at the MCG, Melbourne Stars v Adelaide Strikers",credit:"BBL at the MCG — Totallynotarandomalt69, CC BY 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Melbourne_Stars_vs_Adelaide_Strikers_(MCG)_2026.jpg"},
 {src:"images/bbl-slide/bbl-fraser-mcgurk-century.jpg",alt:"Jake Fraser-McGurk celebrating his century, Sydney Sixers v Melbourne Renegades Big Bash League match",credit:"BBL Sixers v Renegades — QWisps, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:20261222_BBL,_Sixers_v_Renegades_-_05.jpg"},
 {src:"images/bbl-slide/bbl-sutherland-bowling.jpg",alt:"Will Sutherland bowling, Sydney Sixers v Melbourne Renegades Big Bash League match",credit:"BBL Sixers v Renegades — QWisps, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:20261222_BBL,_Sixers_v_Renegades_-_08.jpg"},
 {src:"images/bbl-slide/bbl-wildermuth.jpg",alt:"Jack Wildermuth during Sydney Sixers v Brisbane Heat Big Bash League match",credit:"BBL Sixers v Heat — QWisps, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:20261226_Wildermuth_-_01.jpg"},
 {src:"images/bbl-slide/bbl-scg-night.jpg",alt:"Sydney Cricket Ground at night, home of the Sydney Sixers",credit:"Sydney Cricket Ground — Halfang, CC BY-SA 3.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Sydney_cricket_ground_at_night.jpg"},
 {src:"images/bbl-slide/bbl-adelaide-oval.jpg",alt:"Adelaide Oval, home of the Adelaide Strikers",credit:"Adelaide Oval — Trentino Priori, CC BY-SA 3.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Adelaide_Oval_-_panoramio_(cropped).jpg"},
 {src:"images/bbl-slide/bbl-gabba.jpg",alt:"The Gabba Brisbane during a cricket match, home of the Brisbane Heat",credit:"The Gabba — Rae Allen, CC BY 2.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:The_Gabba_Panorama.jpg"}
];
const CRICKET_SLIDES=[HERO_PHOTOS.cricket[0],HERO_PHOTOS.cricket[1],
 {src:"images/cricket-action.jpg",alt:"Cricket match action",credit:"Suzy Hazelwood / Pexels"}];
const FOOTBALL_SLIDES=[HERO_PHOTOS.football[0],HERO_PHOTOS.football[1],
 {src:"images/football-stadium.jpg",alt:"Football stadium during a match",credit:"Simon Gough / Pexels"}];
function pslTeamFor(name,leagueIsPsl){
  const n=String(name||"").toLowerCase();
  return PSL_TEAM_PHOTOS.find(t=>t.tokens.some(tok=>n.includes(tok))||(leagueIsPsl&&n.includes(t.city)))||null;
}
function slideSetForMatch(m){
  if(!m) return {key:"cricket",slides:CRICKET_SLIDES};
  const league=String(m.league||"").toLowerCase();
  const leagueIsPsl=/\bpsl\b|pakistan super league/.test(league);
  const home=pslTeamFor(m.home,leagueIsPsl),away=pslTeamFor(m.away,leagueIsPsl);
  if(m.sport!=="football"&&(home||away||leagueIsPsl)){
    const seen=new Set(),slides=[];
    [...(home?home.photos:[]),...(away?away.photos:[]),GADDAFI_SLIDE,HERO_PHOTOS.cricket[0]]
      .forEach(sl=>{if(!seen.has(sl.src)){seen.add(sl.src);slides.push(sl);}});
    return {key:"psl:"+(home?home.city:"-")+":"+(away?away.city:"-"),slides};
  }
  if(m.sport==="football") return {key:"football",slides:FOOTBALL_SLIDES};
  const bblHome=bblTeamFor(m.home),bblAway=bblTeamFor(m.away);
  const leagueIsBbl=/big bash|\bbbl\b/.test(league);
  if(bblHome||bblAway||leagueIsBbl){
    const seen=new Set(),slides=[];
    [...(bblHome?bblHome.photos:[]),...(bblAway?bblAway.photos:[]),...BBL_SLIDES]
      .forEach(sl=>{if(!seen.has(sl.src)){seen.add(sl.src);slides.push(sl);}});
    return {key:"bbl:"+String(m.home).toLowerCase()+":"+String(m.away).toLowerCase(),slides};
  }
  return {key:"cricket",slides:CRICKET_SLIDES};
}
let currentSlides=[],currentSlideKey="",pendingSlideKey="",scoreSlideIdx=0,scoreSlideTimer=null;
function showScoreSlide(i){
  const imgs=$$("#hlnSlides img"),dots=$$("#hlnSlideDots span");
  if(!imgs.length||!currentSlides.length) return;
  scoreSlideIdx=((i%imgs.length)+imgs.length)%imgs.length;
  imgs.forEach((im,j)=>im.classList.toggle("active",j===scoreSlideIdx));
  dots.forEach((d,j)=>d.classList.toggle("active",j===scoreSlideIdx));
  const credit=$("#hlnPhotoCredit"),slide=currentSlides[scoreSlideIdx];
  if(credit&&slide){
    credit.textContent="Match photo: "+slide.credit;
    if(slide.url){credit.href=slide.url;credit.removeAttribute("aria-disabled");}
    else{credit.removeAttribute("href");}
  }
}
function applySlideSet(set){
  const box=$("#hlnSlides"),dots=$("#hlnSlideDots");
  if(!box) return;
  currentSlides=set.slides;currentSlideKey=set.key;pendingSlideKey="";
  box.innerHTML=currentSlides.map((sl,j)=>`<img src="${esc(sl.src)}" alt="" ${j===0?'fetchpriority="high"':'loading="lazy"'} decoding="async">`).join("");
  if(dots) dots.innerHTML=currentSlides.map(()=>"<span></span>").join("");
  showScoreSlide(0);
}
/* Called on every score render. Same match/sport/team set = no change, so the
   10-second score update never resets or jumps the slide. A new set is
   preloaded first so the background crossfades without a blank blink. */
function syncScoreSlides(m){
  const set=slideSetForMatch(m);
  if(set.key===currentSlideKey||set.key===pendingSlideKey) return false;
  if(!currentSlides.length){applySlideSet(set);return true;}
  pendingSlideKey=set.key;
  let done=false;
  const swap=()=>{if(done||pendingSlideKey!==set.key)return;done=true;applySlideSet(set);};
  const pre=new Image();
  pre.onload=swap;pre.onerror=swap;pre.src=set.slides[0].src;
  setTimeout(swap,1200);
  return true;
}
function startScoreSlides(){
  const live=MATCHES.filter(m=>m.status==="live");
  syncScoreSlides(live[0]||MATCHES[0]);
  const reduced=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(reduced||scoreSlideTimer) return;
  scoreSlideTimer=setInterval(()=>{if(!document.hidden&&currentSlides.length>1)showScoreSlide(scoreSlideIdx+1);},6000);
}
if(typeof window!=="undefined") window.GoalPulseSlides={slideSetForMatch,syncScoreSlides,showScoreSlide,renderMatchBanner,teamColor,posterColors,posterSidePhoto,renderHeroLiveNow,BBL_SLIDES,
  getState:()=>({key:currentSlideKey,idx:scoreSlideIdx,srcs:currentSlides.map(s=>s.src)})};

function renderRows(el,rows,score){
  $(el).innerHTML=rows.map(r=>`<div class="row">
    <div class="when"><strong>${r.date}</strong>${r.time}</div>
    <div class="teams">${r.teams}<small>${r.league}</small></div>
    ${score?`<div class="ft">${r.score}</div>`:`<span class="chip">Upcoming</span>`}
  </div>`).join("");
}
function renderTable(kind){
  const t=STANDINGS[kind];
  $("#standingsTable").innerHTML=
   `<tr>${t.head.map((h,i)=>`<th class="${i>1?"num":""}">${h}</th>`).join("")}</tr>`+
   t.rows.map(r=>`<tr class="${r[8]||""}">${r.slice(0,8).map((c,i)=>`<td class="${i>1?"num":""}">${i===1?"<strong>"+c+"</strong>":c}</td>`).join("")}</tr>`).join("");
}
function renderNews(){
  $("#newsGrid").innerHTML=NEWS.map(n=>`<article class="card news-card">
    <div class="news-img" style="background:${n.bg}">${n.emoji}</div>
    <div class="news-body"><span class="cat">${n.cat}</span><h3>${n.title}</h3><p>${n.text}</p></div>
  </article>`).join("");
}
function renderWatch(){
  $("#watchGrid").innerHTML=WATCH.map(w=>`<div class="card watch-card">
    <h3>${w.name}</h3><p>${w.desc}</p>
    <a href="${w.url}" target="_blank" rel="noopener noreferrer">Open official site ↗</a>
  </div>`).join("");
}
function renderTicker(){
  const items=MATCHES.map(m=>`<span><b>${esc(m.minute)}</b> ${esc(m.home)} ${esc(m.hs)} – ${esc(m.as)} ${esc(m.away)} (${esc(m.league)})</span>`).join("");
  $("#tickerTrack").innerHTML=items+items;
}
$$("[data-filter]").forEach(b=>b.onclick=()=>{filter=b.dataset.filter;
  $$("[data-filter]").forEach(x=>x.classList.toggle("active",x===b));renderLive();});
$$("[data-table]").forEach(b=>b.onclick=()=>{
  $$("[data-table]").forEach(x=>x.classList.toggle("active",x===b));renderTable(b.dataset.table);});
$("#searchInput").addEventListener("input",e=>{query=e.target.value.toLowerCase();renderLive();});
renderTicker();renderHero();startScoreSlides();renderCats();renderLive();
$("#catBtn").onclick=()=>$("#catMenu").classList.toggle("open");
renderRows("#scheduleList",SCHEDULE,false);
renderRows("#resultsList",RESULTS,true);
renderTable("football");renderNews();renderWatch();

function renderMatchCentre(key="summary"){
  $("#mcPanel").innerHTML=MATCH_CENTRE[key];
  $$("[data-mc]").forEach(b=>b.classList.toggle("active",b.dataset.mc===key));
}
$$("[data-mc]").forEach(b=>b.onclick=()=>renderMatchCentre(b.dataset.mc));
renderMatchCentre();

