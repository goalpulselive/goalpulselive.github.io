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
function teamColor(name,fallback,leagueIsPsl){
  const t=typeof pslTeamFor==="function"?pslTeamFor(name,leagueIsPsl):null;
  return (t&&t.color)||fallback||"#334155";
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
function renderHeroLiveNow(){
  const box=$("#heroLiveNow"); if(!box) return;
  const live=MATCHES.filter(m=>m.status==="live");
  const m=live[0]||MATCHES[0]; if(!m) return;
  const isLive=m.status==="live";
  const others=live.slice(1,4);
  syncScoreSlides(m);
  renderMatchBanner(m);
  box.innerHTML=`<div class="hln-head"><span class="hln-live ${isLive?"":"next"}">${isLive?"● LIVE NOW":"NEXT MATCH"}</span><span class="hln-league">${m.sport==="football"?"⚽":"🏏"} ${esc(m.league)}</span><span class="hln-updated" id="heroLiveUpdated">${isLive?"Auto updates every 10 seconds":"Live score will appear here automatically"}</span></div>
  <div class="hln-body">
    <div class="hln-team"><span class="badge hln-badge" style="background:${esc(teamColor(m.home,m.color1,/\bpsl\b|pakistan super league/i.test(String(m.league||""))))}">${esc(initials(m.home))}</span><strong>${esc(m.home)}</strong></div>
    <div class="hln-score"><b>${esc(m.hs)}</b><span>—</span><b>${esc(m.as)}</b><small>● ${esc(m.minute)}</small></div>
    <div class="hln-team away"><strong>${esc(m.away)}</strong><span class="badge hln-badge" style="background:${esc(teamColor(m.away,m.color2,/\bpsl\b|pakistan super league/i.test(String(m.league||""))))}">${esc(initials(m.away))}</span></div>
  </div>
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
   {src:"images/psl-teams/islamabad-jonny-bairstow.jpg",alt:"Jonny Bairstow, Islamabad United",credit:"Dave Morton, Public domain / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Revis_and_Bairstow.jpg"},
   {src:"images/psl-teams/islamabad-shadab-khan.png",alt:"Shadab Khan, Islamabad United captain",credit:"Pakistan Cricket, CC BY 3.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Shadab_Khan.png"}]},
 {tokens:["karachi kings"],color:"#1d4ed8",city:"karachi",photos:[
   {src:"images/psl-teams/karachi-adil-rashid.jpg",alt:"Adil Rashid, Karachi Kings",credit:"Dave Morton, Public domain / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:1_13_Adil_Rashid.jpg"},
   {src:"images/psl-teams/karachi-hasan-ali.jpg",alt:"Hasan Ali, Karachi Kings",credit:"A I MD hasan, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Hasan_ali_(cropped).jpg"}]},
 {tokens:["qalandars"],color:"#12805c",city:"lahore",photos:[{src:"images/psl-teams/lahore-sikandar-raza.jpg",alt:"Sikandar Raza, Lahore Qalandars",credit:"Storm machine, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Sikandar_Raza_2022.jpg"}]},
 {tokens:["multan sultans"],color:"#0e7490",city:"multan",photos:[{src:"images/psl-teams/multan-steve-smith.jpg",alt:"Steve Smith, Multan Sultans",credit:"DustyNail, CC0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:20251224_Steve_Smith_02.jpg"}]},
 {tokens:["zalmi"],color:"#eab308",city:"peshawar",photos:[{src:"images/psl-teams/peshawar-aaron-hardie.jpg",alt:"Aaron Hardie, Peshawar Zalmi",credit:"Servite et contribuere, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Aaron_Hardie_Bowling_5_December,_2026.jpg"}]},
 {tokens:["gladiators"],color:"#7c3aed",city:"quetta",photos:[{src:"images/psl-teams/quetta-wanindu-hasaranga.jpg",alt:"Wanindu Hasaranga, Quetta Gladiators",credit:"04 ATM 04, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:Waniya.jpg"}]},
 {tokens:["rawalpindiz"],color:"#475569",city:"rawalpindi",photos:[{src:"images/psl-teams/rawalpindiz-david-warner.jpg",alt:"David Warner, Rawalpindiz",credit:"Neb, CC BY-SA 4.0 / Wikimedia Commons",url:"https://commons.wikimedia.org/wiki/File:David_Warner_200_vs_South_Africa_2.jpg"}]}
];
const GADDAFI_SLIDE={src:"images/gaddafi-psl.jpg",alt:"Gaddafi Stadium Lahore during PSL",credit:"PCB via Wikimedia Commons, CC0"};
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
if(typeof window!=="undefined") window.GoalPulseSlides={slideSetForMatch,syncScoreSlides,showScoreSlide,renderMatchBanner,teamColor,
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

