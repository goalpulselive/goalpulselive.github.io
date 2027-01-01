// GoalPulse Live — real snapshot checked 1 Jan 2027, 10:23 AM PKT. Sources: Premier League, Cricket Australia.
// API structure example:
//   Football: GET https://api.football-data.org/v4/competitions/PL/matches  (X-Auth-Token header, server-side only)
//   Cricket:  CricketData.org / TheSportsDB endpoints (key server-side only, cache 60s)
// Never put a real API key in this file.
const MATCHES = [
 {sport:"cricket",league:"Big Bash League • Match 19",minute:"4.2 ov",home:"Melbourne Renegades",away:"Sydney Sixers",hs:"—",as:"23/2",info:"LIVE at 10:23 AM PKT, 1 Jan 2027 • Source: Cricket Australia (cricket.com.au)",venue:"Melbourne",color1:"#d71920",color2:"#e6007e"},
 {sport:"football",league:"Premier League • Matchweek 19",minute:"1 Jan • 8:00 PM GMT",home:"Leeds United",away:"Everton",hs:"v",as:"",info:"First Premier League match of 2027 • 2 Jan, 1:00 AM PKT • Source: Premier League",venue:"Elland Road",color1:"#f5c400",color2:"#003399"},
 {sport:"cricket",league:"Big Bash League • Match 20",minute:"Today • 1:15 PM PKT",home:"Brisbane Heat",away:"Hobart Hurricanes",hs:"v",as:"",info:"Upcoming today, 1 Jan 2027 • Source: Cricket Australia",venue:"Brisbane",color1:"#00a9a5",color2:"#5e2d91"}
];
// Real match-player hero photos. Free Pexels licence; attribution is shown on every slide.
// These are editorial sports-action photos, not celebrity endorsements.
const HERO_PHOTOS = {
 football:[
  {src:"images/hero-football-action.jpg",alt:"Football players competing for the ball during a real match",credit:"Jeffrey Paa Kwesi Opare / Pexels",url:"https://www.pexels.com/photo/intense-soccer-match-action-on-the-field-36862551/"},
  {src:"images/hero-football-player.jpg",alt:"Football player controlling the ball during a real match",credit:"Franco Monsalvo / Pexels",url:"https://www.pexels.com/photo/football-player-on-field-during-match-32179245/"}
 ],
 cricket:[
  {src:"images/hero-cricket-action.jpg",alt:"Cricket batsman playing a shot while the wicketkeeper waits during a real match",credit:"Lorien le Poer Trench / Pexels",url:"https://www.pexels.com/photo/dynamic-cricket-match-action-shot-outdoors-30387508/"},
  {src:"images/hero-cricket-player.jpg",alt:"Cricket batsman and wicketkeeper in action during a real match",credit:"Lorien le Poer Trench / Pexels",url:"https://www.pexels.com/photo/cricketer-in-action-during-outdoor-match-30387507/"}
 ]
};
const SCHEDULE = [
 {date:"1 Jan",time:"1:15 PM PKT",teams:"Brisbane Heat vs Hobart Hurricanes",league:"Big Bash League • Source: Cricket Australia"},
 {date:"2 Jan",time:"1:00 AM PKT",teams:"Leeds United vs Everton",league:"Premier League • Elland Road • Source: Premier League"},
 {date:"2 Jan",time:"5:30 PM PKT",teams:"Brighton vs Manchester United",league:"Premier League • Source: Premier League"},
 {date:"2 Jan",time:"8:00 PM PKT",teams:"Arsenal vs Ipswich Town",league:"Premier League • Source: Premier League"},
 {date:"2 Jan",time:"8:00 PM PKT",teams:"Liverpool vs Coventry City",league:"Premier League • Source: Premier League"},
 {date:"3 Jan",time:"TBC PKT",teams:"India vs Zimbabwe — 1st ODI",league:"International • Kolkata • Source: Cricket Australia fixtures"},
 {date:"3–7 Jan",time:"Test",teams:"South Africa vs England — 3rd Test",league:"International • Cape Town • Source: Cricket Australia fixtures"}
];
const RESULTS = [
 {date:"FT",time:"31 Dec 2026",teams:"Adelaide Strikers 167/5 beat Melbourne Stars 103",league:"Big Bash League • Strikers won by 64 runs",score:"64 runs"},
 {date:"FT",time:"30 Dec 2026",teams:"Fulham 1 – 2 Arsenal",league:"Premier League • Arsenal six points clear",score:"1-2"},
 {date:"FT",time:"30 Dec 2026",teams:"Aston Villa 2 – 5 Liverpool",league:"Premier League",score:"2-5"},
 {date:"FT",time:"30 Dec 2026",teams:"Manchester United 2 – 0 Sunderland",league:"Premier League",score:"2-0"},
 {date:"FT",time:"30 Dec 2026",teams:"Ipswich Town 0 – 4 Chelsea",league:"Premier League",score:"0-4"},
 {date:"FT",time:"29 Dec 2026",teams:"Hull City 0 – 5 Leeds United",league:"Premier League",score:"0-5"},
 {date:"FT",time:"29 Dec 2026",teams:"Everton 0 – 0 Manchester City",league:"Premier League",score:"0-0"}
];
const STANDINGS = {
 football:{head:["#","Team","P","W","D","L","GD","Pts"],rows:[
  [1,"Arsenal",18,12,5,1,"+15",41,"zone"],[2,"Manchester City",18,10,5,3,"+12",35,"zone"],
  [3,"Brighton",18,10,4,4,"+25",34,"zone"],[4,"Liverpool",18,9,6,3,"+10",33,"zone"],
  [5,"Leeds United",18,8,6,4,"+13",30,""],[6,"Brentford",18,7,8,3,"+14",29,""],
  [18,"Fulham",18,2,7,9,"-13",13,"drop"],[19,"Crystal Palace",18,3,4,11,"-18",13,"drop"],[20,"Ipswich Town",18,3,4,11,"-21",13,"drop"]]},
 cricket:{head:["#","Team","P","W","L","NR","NRR","Pts"],rows:[
  [1,"Adelaide Strikers",5,3,2,0,"+0.946",6,"zone"],[2,"Sydney Thunder",5,3,2,0,"+0.865",6,"zone"],
  [3,"Melbourne Stars",5,3,2,0,"+0.190",6,"zone"],[4,"Brisbane Heat",5,3,2,0,"-0.550",6,"zone"],[5,"Sydney Sixers",4,2,2,0,"+0.688",4,""],[6,"Melbourne Renegades",4,2,2,0,"-0.217",4,""],[7,"Perth Scorchers",4,2,2,0,"-0.575",4,""],[8,"Hobart Hurricanes",4,0,4,0,"-1.888",0,""]]}
};
const NEWS = [
 {cat:"PREMIER LEAGUE • 1 JAN 2027",emoji:"⚽",bg:"linear-gradient(135deg,#0b5d34,#22e07a)",title:"Arsenal start 2027 six points clear at the top",text:"Arsenal beat Fulham 2-1 on 30 December and lead the Premier League with 41 points from 18 matches. Source: Premier League."},
 {cat:"BIG BASH • 31 DEC 2026",emoji:"🏏",bg:"linear-gradient(135deg,#123a8a,#2ea8ff)",title:"Strikers beat Stars by 64 runs on New Year's Eve",text:"Adelaide Strikers made 167/5 and bowled Melbourne Stars out for 103 at Adelaide Oval."},
 {cat:"CRICKET • 1 JAN 2027",emoji:"🏆",bg:"linear-gradient(135deg,#3a1c71,#ff7a1a)",title:"Kane Williamson knighted in New Year Honours",text:"Former New Zealand captain Kane Williamson was honoured for services to cricket in the 2027 New Year Honours."},
 {cat:"PSL 2027",emoji:"⭐",bg:"linear-gradient(135deg,#7a1030,#ff3b57)",title:"PSL Player Auction on 23 January 2027",text:"Overseas registration closes 10 January and retentions are due 13 January. Full fixtures are still to be announced."}
];
// Official / legal watch links only. Availability depends on country & rights.
const WATCH = [
 {name:"ICC Official",desc:"International cricket fixtures, scores and highlights, with ICC.tv live coverage in selected regions.",url:"https://www.icc-cricket.com/icc-events"},
 {name:"FIFA Official",desc:"Official World Cup and international football news, fixtures and highlights.",url:"https://www.fifa.com"},
 {name:"Premier League",desc:"Official fixtures, tables, statistics and the Where to Watch broadcaster guide.",url:"https://www.premierleague.com"},
 {name:"UEFA Official",desc:"Official Champions League and Europa League match centre and highlights.",url:"https://www.uefa.com"},
 {name:"ESPNcricinfo",desc:"Ball-by-ball commentary and scorecards with legal score coverage.",url:"https://www.espncricinfo.com"},
 {name:"BBC Sport",desc:"Live text commentary, scores and results across football, cricket and more.",url:"https://www.bbc.com/sport"}
];

const MATCH_CENTRE = {
 summary:`<div class="mc-grid"><article><h3>Match situation</h3><p>Sydney Sixers are <b>23/2 after 4.2 overs</b> at the checked snapshot. Melbourne Renegades are yet to bat.</p><div class="mc-kpis"><span><b>23</b>Runs</span><span><b>2</b>Wickets</span><span><b>4.2</b>Overs</span><span><b>5.31</b>Run rate</span></div></article><article><h3>Key moments</h3><ul class="mc-list"><li><b>2.5 ov</b> Oliver Davies dismissed by Mustafizur Rahman.</li><li><b>4.2 ov</b> Tim Seifert dismissed by Matt Hennig.</li><li><b>Bat flip</b> Sydney Sixers chose to bat first.</li></ul></article><article><h3>Match info</h3><dl class="mc-info"><dt>Series</dt><dd>Big Bash League 2026–27</dd><dt>Match</dt><dd>Match 19</dd><dt>Venue</dt><dd>Melbourne Cricket Ground</dd><dt>Start</dt><dd>1 Jan 2027 • 10:00 AM PKT</dd></dl></article></div>`,
 scorecard:`<div class="mc-table-wrap"><table class="mc-table"><thead><tr><th>Sydney Sixers innings</th><th>Status</th><th>R</th><th>B</th><th>SR</th></tr></thead><tbody>
 <tr><td>Tim Seifert</td><td>Dismissed — Hennig</td><td colspan="3">Verified dismissal; batting figures await live feed</td></tr>
 <tr><td>Oliver Davies</td><td>Dismissed — Mustafizur</td><td colspan="3">Verified dismissal; batting figures await live feed</td></tr>
 <tr><td>Josh Philippe</td><td>Playing XI</td><td colspan="3">Live figures await licensed feed</td></tr>
 <tr class="mc-total"><td colspan="2">Total</td><td colspan="3"><b>23/2</b> • 4.2 overs</td></tr></tbody></table></div><p class="mc-small">Full batting and bowling figures will populate automatically when a licensed live-score API is connected. No unverified player figures are invented.</p>`,
 commentary:`<ol class="mc-commentary"><li><span>4.2</span><div><b>WICKET</b><p>Matt Hennig removes Tim Seifert. Sixers lose their second wicket.</p></div></li><li><span>3.6</span><div><b>FOUR</b><p>Josh Philippe finds the boundary against Tom Rogers.</p></div></li><li><span>2.5</span><div><b>WICKET</b><p>Mustafizur Rahman dismisses Oliver Davies for the first breakthrough.</p></div></li><li><span>0.0</span><div><b>BAT FLIP</b><p>Sydney Sixers win the bat flip and elect to bat first at the MCG.</p></div></li></ol>`,
 points:`<div class="mc-table-wrap"><table class="mc-table"><thead><tr><th>#</th><th>Team</th><th>P</th><th>W</th><th>L</th><th>NRR</th><th>Pts</th></tr></thead><tbody>
 ${[[1,"Adelaide Strikers",5,3,2,"+0.946",6],[2,"Sydney Thunder",5,3,2,"+0.865",6],[3,"Melbourne Stars",5,3,2,"+0.190",6],[4,"Brisbane Heat",5,3,2,"-0.550",6],[5,"Sydney Sixers",4,2,2,"+0.688",4],[6,"Melbourne Renegades",4,2,2,"-0.217",4],[7,"Perth Scorchers",4,2,2,"-0.575",4],[8,"Hobart Hurricanes",4,0,4,"-1.888",0]].map(r=>`<tr class="${r[0]<=4?"mc-zone":""}"><td>${r[0]}</td><td><b>${r[1]}</b></td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td><td>${r[5]}</td><td><b>${r[6]}</b></td></tr>`).join("")}
 </tbody></table></div><p class="mc-small">Top four qualify for the finals. Table checked before Match 19.</p>`,
 schedule:`<div class="mc-fixtures">
 <article><span>1 JAN • LIVE</span><h3>Melbourne Renegades vs Sydney Sixers</h3><p>MCG, Melbourne • Match 19</p></article>
 <article><span>1 JAN • 1:15 PM PKT</span><h3>Brisbane Heat vs Hobart Hurricanes</h3><p>The Gabba, Brisbane • Match 20</p></article>
 <article><span>2 JAN</span><h3>Sydney Thunder vs Perth Scorchers</h3><p>ENGIE Stadium, Sydney • Match 21</p></article>
 <article><span>3 JAN</span><h3>Adelaide Strikers vs Sydney Sixers</h3><p>Manuka Oval, Canberra</p></article></div>`,
 squads:`<div class="mc-grid two"><article><h3>Melbourne Renegades XI</h3><ol class="mc-squad"><li>Jake Fraser-McGurk</li><li>Josh Brown</li><li>Harry Dixon</li><li>Jonny Bairstow (wk)</li><li>Michael Bracewell</li><li>Will Sutherland (c)</li><li>Harry Manenti</li><li>Ben Manenti</li><li>Tom Rogers</li><li>Matt Hennig</li><li>Mustafizur Rahman</li></ol></article><article><h3>Sydney Sixers XI</h3><ol class="mc-squad"><li>Tim Seifert</li><li>Oliver Davies</li><li>Josh Philippe (wk)</li><li>Lachlan Shaw</li><li>Jack Edwards (c)</li><li>Jordan Silk</li><li>Hayden Kerr</li><li>Joel Davies</li><li>Ben Dwarshuis</li><li>Chris Jordan</li><li>Sean Abbott</li></ol></article></div>`,
 stats:`<div class="mc-grid"><article><h3>Most runs</h3><ul class="mc-list"><li><b>Mark Chapman</b><span>212 runs</span></li><li><b>Jake Fraser-McGurk</b><span>208 runs</span></li><li><b>Josh Philippe</b><span>204 runs</span></li></ul></article><article><h3>Key bowlers</h3><ul class="mc-list"><li><b>Ben Dwarshuis</b><span>9 wickets</span></li><li><b>Jack Edwards</b><span>8 wickets</span></li><li><b>Tom Rogers</b><span>7 wickets</span></li></ul></article><article><h3>Table context</h3><p>Renegades and Sixers both entered this match on <b>4 points</b>, with two wins and two losses from four matches.</p></article></div>`
};
