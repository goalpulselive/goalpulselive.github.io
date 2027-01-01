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
/* Innings label for the poster score bar. Taken from the feed status
   text only ("1st innings", "2nd innings", "Innings break"); if the
   status does not say it clearly, the raw status is shown instead —
   an innings number is never guessed. Overs come from the feed's
   innings data / detail text for the batting side where available. */
function inningsLabel(m){
  const text=String(m.minute||"")+" "+String(m.info||"");
  const hit=text.match(/\b(1st|2nd|3rd|4th)\s+innings\b/i);
  if(hit) return hit[1].toLowerCase()+" Innings";
  if(/innings\s+break/i.test(text)) return "Innings Break";
  return "";
}
function oversLabel(m){
  const raw=m.raw||{};
  const sides=[["home",m.home],["away",m.away]];
  for(const [side] of sides){
    const innings=raw[side+"_innings"];
    if(Array.isArray(innings)&&innings.length){
      const latest=innings[innings.length-1];
      if(latest&&latest.overs!==undefined&&String(latest.overs)!=="0")
        return latest.overs+" Overs";
    }
  }
  const hit=String(m.info||"").match(/([\d.]+)\s+overs/i);
  return hit?hit[1]+" Overs":"";
}
function posterClockText(m){
  if(m.sport==="football") return esc(m.minute);
  const inn=inningsLabel(m),ov=oversLabel(m);
  if(inn&&ov) return esc(inn)+" • "+esc(ov);
  if(inn) return esc(inn);
  if(ov) return esc(ov);
  return esc(m.minute);
}
/* Two short lines in the score bar centre so a long status can never
   squeeze the score under a badge on narrow screens. */
function posterClockParts(m){
  if(m.sport==="football") return {main:esc(m.minute),sub:"MATCH CLOCK"};
  const inn=inningsLabel(m),ov=oversLabel(m);
  if(inn&&ov) return {main:esc(inn),sub:esc(ov).toUpperCase()};
  if(inn) return {main:esc(inn),sub:"OVERS / STATUS"};
  if(ov) return {main:esc(ov),sub:"INNINGS • OVERS"};
  return {main:esc(m.minute),sub:"INNINGS • OVERS"};
}

/* FOUR! / SIX! big overlay. The top live cricket score is tracked
   between the 10-second checks: exactly +4 runs shows FOUR!, exactly
   +6 shows SIX!, for about 3.5 seconds, then it hides itself. The
   first live score seen is only a baseline (no overlay), and a match
   change, innings change, score going down, or both sides changing
   never triggers it. Note: the feed is checked every 10 seconds and
   SportScore caches for up to ~60 seconds, so a boundary can appear
   on screen a little after it was hit — it is not ball-by-ball live. */
let boundaryBaseline=null,boundaryHideTimer=null;
function parseRuns(score){
  const hit=String(score??"").match(/^\s*(\d+)\s*\//);
  return hit?Number(hit[1]):null;
}
function boundaryMatchKey(m){
  return [m.sport,m.league,m.home,m.away,m.startsAt||""].join("|").toLowerCase();
}
function showBoundaryOverlay(kind,teamName,score,color){
  if(typeof document==="undefined") return;
  let el=document.querySelector("#boundaryOverlay");
  if(!el){
    el=document.createElement("div");
    el.id="boundaryOverlay";
    el.setAttribute("aria-live","polite");
    document.body.appendChild(el);
  }
  el.style.setProperty("--boundary",color||"#f26d00");
  el.innerHTML=`<div class="boundary-card"><span class="boundary-kind">${kind==="four"?"FOUR!":"SIX!"}</span><span class="boundary-team">${esc(teamName)} · ${esc(score)}</span></div>`;
  el.classList.remove("show");
  void el.offsetWidth; /* restart the pop animation */
  el.classList.add("show");
  clearTimeout(boundaryHideTimer);
  boundaryHideTimer=setTimeout(()=>el.classList.remove("show"),3600);
}
function checkBoundary(m){
  if(!m||m.sport!=="cricket"||m.status!=="live"){boundaryBaseline=null;return null;}
  /* Only track fresh live-feed scores: the built-in snapshot / cached
     scores must not become a baseline that a later fetch "jumps" from. */
  if(typeof window!=="undefined"&&!window.__goalpulseLiveData) return null;
  const key=boundaryMatchKey(m);
  const home=parseRuns(m.hs),away=parseRuns(m.as);
  if(!boundaryBaseline||boundaryBaseline.key!==key){
    boundaryBaseline={key,home,away};
    return null;
  }
  const prev=boundaryBaseline;
  boundaryBaseline={key,home,away};
  /* A side that has not batted yet shows "—" (null): null -> null is
     no change, null -> a score is the innings change. */
  const delta=(now,before)=>(now===null&&before===null)?0:(now===null||before===null)?null:now-before;
  const dHome=delta(home,prev.home);
  const dAway=delta(away,prev.away);
  /* Innings/team change: a side appears or resets — never a boundary. */
  if(dHome===null||dAway===null) return null;
  let kind=null,team=null,score=null;
  if((dHome===4||dHome===6)&&dAway===0){kind=dHome===4?"four":"six";team=m.home;score=m.hs;}
  else if((dAway===4||dAway===6)&&dHome===0){kind=dAway===4?"four":"six";team=m.away;score=m.as;}
  if(!kind) return null;
  const [c1,c2]=posterColors(m);
  showBoundaryOverlay(kind,team,score,team===m.home?c1:c2);
  return kind;
}
if(typeof window!=="undefined") window.GoalPulseBoundary={checkBoundary,parseRuns,inningsLabel,oversLabel,
  getBaseline:()=>boundaryBaseline};

function renderHeroLiveNow(){
  const box=$("#heroLiveNow"); if(!box) return;
  const live=MATCHES.filter(m=>m.status==="live");
  const m=live[0]||MATCHES[0]; if(!m) return;
  const isLive=m.status==="live";
  const others=live.slice(1,4);
  syncScoreSlides(m);
  checkBoundary(m);
  if(window.GoalPulseCommentary) window.GoalPulseCommentary.updateAndRender(m,{fresh:!!window.__goalpulseLiveData});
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

