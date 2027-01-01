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
let heroIdx=0,heroTimer;
function renderHero(){
 const photoCount={football:0,cricket:0};
 $("#heroSlides").innerHTML=MATCHES.map((m,i)=>{const photos=HERO_PHOTOS[m.sport],photo=photos[photoCount[m.sport]++%photos.length];return `<article class="hero-slide ${i===0?"active":""}"><img class="hero-photo" src="${photo.src}" alt="${photo.alt}" width="3840" height="2560" ${i===0?'fetchpriority="high"':'loading="lazy"'} decoding="async"><div class="hero-shade"></div><div class="hero-content"><p class="league">${m.sport==="football"?"⚽":"🏏"} FEATURED LIVE • ${esc(m.league.toUpperCase())}</p><div class="hero-teams"><div><span class="badge" style="background:${esc(m.color1)}">${esc(initials(m.home))}</span><h3>${esc(m.home)}</h3></div><div class="hero-score">${esc(m.hs)}<br><small>vs ${esc(m.as)}</small></div><div><span class="badge" style="background:${esc(m.color2)}">${esc(initials(m.away))}</span><h3>${esc(m.away)}</h3></div></div><p class="hero-minute">● ${esc(m.minute)}</p><p class="hero-meta">${esc(m.info)}<br>📍 ${esc(m.venue)}</p></div><a class="hero-credit" href="${photo.url}" target="_blank" rel="noopener noreferrer">Photo: ${photo.credit} (Free)</a></article>`}).join("");
 $("#heroDots").innerHTML=MATCHES.map((_,i)=>`<button class="hero-dot ${i===0?"active":""}" data-slide="${i}" aria-label="Slide ${i+1}"></button>`).join("");
 $$("[data-slide]").forEach(d=>d.onclick=()=>showHero(+d.dataset.slide));
 clearInterval(heroTimer);heroTimer=setInterval(()=>showHero(heroIdx+1),4000);
}
function showHero(i){heroIdx=(i+MATCHES.length)%MATCHES.length;$$(".hero-slide").forEach((s,j)=>s.classList.toggle("active",j===heroIdx));$$(".hero-dot").forEach((s,j)=>s.classList.toggle("active",j===heroIdx));}
function renderCats(){const cats=[["⚽","Football","football"],["🏏","Cricket","cricket"],["🔴","Live Now","all"],["📅","Schedule",""],["✅","Results",""],["🏆","Standings",""],["📰","News",""],["📺","Watch Official",""],["⭐","Premier League","football"],["🌍","World Cricket","cricket"]];$("#categories").innerHTML=cats.map(c=>`<button class="cat-card" data-cat="${c[2]}"><span class="cat-icon">${c[0]}</span>${c[1]}</button>`).join("");$$("[data-cat]").forEach(b=>b.onclick=()=>{if(b.dataset.cat){filter=b.dataset.cat;$$("[data-filter]").forEach(x=>x.classList.toggle("active",x.dataset.filter===filter));renderLive();}document.querySelector("#live").scrollIntoView({behavior:"smooth"});});}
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
renderTicker();renderHero();renderCats();renderLive();
$("#heroPrev").onclick=()=>showHero(heroIdx-1);$("#heroNext").onclick=()=>showHero(heroIdx+1);$("#catBtn").onclick=()=>$("#catMenu").classList.toggle("open");
renderRows("#scheduleList",SCHEDULE,false);
renderRows("#resultsList",RESULTS,true);
renderTable("football");renderNews();renderWatch();

function renderMatchCentre(key="summary"){
  $("#mcPanel").innerHTML=MATCH_CENTRE[key];
  $$("[data-mc]").forEach(b=>b.classList.toggle("active",b.dataset.mc===key));
}
$$("[data-mc]").forEach(b=>b.onclick=()=>renderMatchCentre(b.dataset.mc));
renderMatchCentre();
