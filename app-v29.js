/* Site shell: builds the header, league tabs, menu and footer on every page.
 * Two zones share one bar. Channel 67 Sports is the news site; the CTE League is its own
 * black-and-gold site inside it. SITE below is the only place navigation is defined. */
const CTE_SITE={
 main:[['index.html','news','News'],['game-day.html','game','Scores'],['sportsbook.html','book','Sportsbook'],['league.html','league','CTE League']],
 sections:[['','Latest'],['recaps','Recaps'],['previews','Previews'],['rankings','Power rankings'],['moves','Trades & draft'],['columns','Columns']],
 league:[
  {label:'Home',pages:[['league.html','League home']]},
  {label:'Standings',pages:[['standings.html','Standings'],['playoff-war-room.html','Playoffs'],['calendar.html','Key dates']]},
  {label:'Teams',pages:[['teams.html','All teams'],['head-to-head.html','Head to head'],['rivalries.html','Rivalries']]},
  {label:'Moves',pages:[['transactions.html','Transactions'],['timeline.html','Timeline']]},
  {label:'Draft',pages:[['draft-central.html','Rookie draft'],['draft-capital.html','Future picks']]},
  {label:'History',pages:[['state-of-the-union.html','State of the Union'],['records.html','Record book'],['trophy-room.html','Trophy room'],['history-lab.html','History lab']]},
  {label:'Lounge',pages:[['league-lounge.html','League Lounge']]},
  {label:'Rules',pages:[['rules.html','Rulebook']]}
 ],
 news:['index.html','news.html','article.html','game-day.html','scores.html','schedule.html','matchup.html','sportsbook.html','search.html'],
 alias:{'team.html':'teams.html','rivalry.html':'rivalries.html','league-history.html':'state-of-the-union.html','changes.html':'transactions.html'}
};
if(typeof module==='object'&&module.exports)module.exports=CTE_SITE;
else (()=>{'use strict';
const file=location.pathname.split('/').pop()||'index.html',here=CTE_SITE.alias[file]||file,isNews=CTE_SITE.news.includes(file);
const glyphs={news:'M4 4h13v16H6a2 2 0 0 1-2-2z M17 9h3v9a2 2 0 0 1-3 2 M7.5 8h6 M7.5 12h6 M7.5 16h6',game:'M3 6h18v12H3z M12 6v12 M6.5 10v4 M17.5 10v4',book:'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z M9 7v2 M9 11v2 M9 15v2',league:'M12 3l8 3v6c0 5-3.5 8-8 9-4.500-1-8-4-8-9V6z',more:'M4 7h16 M4 12h16 M4 17h16',search:'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M16 16l5 5'};
const icon=k=>`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyphs[k]}"/></svg>`;
const link=(href,label,on,extra='')=>`<a href="${href}"${on?' aria-current="page"':''}>${extra}<span>${label}</span></a>`;
document.body.classList.add('c7',isNews?'c7-news':'c7-league');
document.querySelectorAll('body.n-legacy > .league-shell > .league-header, body.n-legacy > .league-nav').forEach(el=>el.remove());
const mainOn=!isNews?'league.html':['game-day.html','scores.html','schedule.html','matchup.html'].includes(file)?'game-day.html':file==='sportsbook.html'?file:file==='search.html'?'':'index.html';
const header=document.createElement('header');header.className='c7-top';
header.innerHTML=`<a class="c7-logo" href="index.html" aria-label="Channel 67 Sports home"><i aria-hidden="true">67</i><span>Channel 67 Sports</span></a><nav class="c7-nav" aria-label="Main navigation">${CTE_SITE.main.map(([h,i,l])=>link(h,l,h===mainOn,icon(i))).join('')}</nav><a class="c7-icon" href="search.html" aria-label="Search">${icon('search')}</a><button class="c7-icon n-menu-button" type="button" aria-label="Open menu" aria-haspopup="dialog" aria-controls="networkMenu">${icon('more')}</button>`;
const rows=[header];
if(!isNews){
 const group=CTE_SITE.league.find(g=>g.pages.some(([h])=>h===here));
 const lg=document.createElement('div');lg.className='c7-lg';
 lg.innerHTML=`<div class="c7-lg-in"><a class="c7-crest" href="league.html"><img src="cte-mark.webp" width="52" height="52" alt=""><strong>CTE League</strong></a><nav class="c7-tabs" aria-label="CTE League">${CTE_SITE.league.map(g=>link(g.pages[0][0],g.label,g===group)).join('')}</nav></div>${group&&group.pages.length>1?`<nav class="c7-sub" aria-label="${group.label}">${group.pages.map(([h,l])=>link(h,l,h===here)).join('')}</nav>`:''}`;
 rows.push(lg);
}else if(['index.html','news.html','article.html'].includes(file)){
 const q=new URLSearchParams(location.search),on=file==='news.html'&&!q.get('by')?q.get('section')||'':file==='index.html'?'':null;
 const sec=document.createElement('nav');sec.className='c7-sections';sec.setAttribute('aria-label','News sections');
 sec.innerHTML=CTE_SITE.sections.map(([k,l])=>link(k?'news.html?section='+k:'news.html',l,file==='news.html'&&k===on)).join('');
 rows.push(sec);
}
document.body.prepend(...rows);
for(const el of document.querySelectorAll('.c7-tabs [aria-current],.c7-sections [aria-current]')){const box=el.parentElement;if(box.scrollWidth>box.clientWidth)box.scrollLeft=el.offsetLeft-box.offsetLeft-24}
const menu=document.createElement('dialog');menu.id='networkMenu';menu.className='c7-menu';menu.setAttribute('aria-labelledby','menuTitle');
const list=(title,items)=>`<section><h3>${title}</h3>${items.map(([h,l])=>link(h,l,h===here)).join('')}</section>`;
menu.innerHTML=`<div class="c7-menu-head"><h2 id="menuTitle">Menu</h2><button class="c7-icon c7-menu-close" type="button" aria-label="Close menu">×</button></div><div class="c7-menu-team"></div><div class="c7-menu-cols">${list('Channel 67 Sports',[['index.html','Front page'],['news.html','All stories'],['game-day.html','Scores'],['sportsbook.html','Sportsbook'],['news.html?by=carl','Concussion Carl'],['news.html?by=anita','Anita Headcheck'],['search.html','Search']])}${list('CTE League',CTE_SITE.league.slice(0,4).flatMap(g=>g.pages))}${list('Draft, history and rules',CTE_SITE.league.slice(4).flatMap(g=>g.pages))}</div><div class="n-install"><button class="n-button" id="networkInstall" hidden>Install the app</button><p id="installText">Add Channel 67 to your Home Screen for the full app.</p></div>`;document.body.append(menu);
let focusBack=null;const menuButtons=[...document.querySelectorAll('.n-menu-button')];menuButtons.forEach(button=>{button.setAttribute('aria-expanded','false');button.addEventListener('click',()=>{if(menu.open)return;focusBack=button;menu.showModal();menuButtons.forEach(el=>el.setAttribute('aria-expanded','true'));document.body.classList.add('n-menu-open')})});
menu.querySelector('.c7-menu-close').onclick=()=>menu.close();menu.addEventListener('click',e=>{if(e.target===menu){const r=menu.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)menu.close()}});menu.addEventListener('close',()=>{document.body.classList.remove('n-menu-open');menuButtons.forEach(el=>el.setAttribute('aria-expanded','false'));if(focusBack?.isConnected)focusBack.focus()});
let installPrompt;addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;document.getElementById('networkInstall').hidden=false});document.getElementById('networkInstall').onclick=async()=>{if(!installPrompt)return;await installPrompt.prompt();installPrompt=null;document.getElementById('networkInstall').hidden=true};if(/iphone|ipad|ipod/i.test(navigator.userAgent))document.getElementById('installText').textContent='On iPhone: Safari → Share → Add to Home Screen.';
const offline=document.createElement('div');offline.className='n-offline';offline.role='status';offline.textContent='You’re offline · showing saved pages';document.body.append(offline);const sync=()=>offline.hidden=navigator.onLine;addEventListener('online',sync);addEventListener('offline',sync);sync();
const team=menu.querySelector('.c7-menu-team');
team.innerHTML='<label for="myTeam">My team</label><select id="myTeam"><option value="">Choose a team</option>'+Object.values(window.CTE_LEAGUE_DATA?.owners||{}).filter(o=>o.status==='active').map(o=>'<option value="'+o.id+'">'+o.name+'</option>').join('')+'</select><a id="myTeamLink" href="teams.html">All teams</a>';
team.hidden=!window.CTE_LEAGUE_DATA;const myTeam=team.querySelector('select');try{myTeam.value=localStorage.getItem('cte_my_team')||'';}catch(_){}
const updateTeamLink=()=>{const a=document.getElementById('myTeamLink');a.href=myTeam.value?'team.html?owner='+encodeURIComponent(myTeam.value):'teams.html';a.textContent=myTeam.value?'Go to my team':'All teams';};updateTeamLink();myTeam.onchange=()=>{try{localStorage.setItem('cte_my_team',myTeam.value)}catch(_){}updateTeamLink();dispatchEvent(new Event('cte:my-team'));};
const main=document.querySelector('main');if(main&&!main.id)main.id='main';if(main)main.setAttribute('tabindex','-1');if(main&&!main.querySelector('h1')){const old=main.querySelector('h2');if(old){const heading=document.createElement('h1');heading.innerHTML=old.innerHTML;heading.className=old.className;heading.id=old.id;old.replaceWith(heading);}}
const skip=document.createElement('a');skip.className='n-skip';skip.href='#'+(main?.id||'main');skip.textContent='Skip to content';document.body.prepend(skip);
// Browsers share the canonical address, so point it at the page that carries this link's own picture.
{const q=new URLSearchParams(location.search),id=q.get('id'),o=q.get('owner'),key=file==='article.html'&&/^[\w-]+$/.test(id||'')?id:file==='team.html'&&CTE_LEAGUE_DATA?.owners?.[o]?.status==='active'?'t-'+o:{'game-day.html':'scores','sportsbook.html':'sportsbook','league.html':'league','playoff-war-room.html':'bracket','standings.html':'standings','trophy-room.html':'trophies','rules.html':'rules'}[file];
if(key&&!(file==='game-day.html'&&q.get('week'))){const l=document.querySelector('link[rel=canonical]')||document.head.appendChild(Object.assign(document.createElement('link'),{rel:'canonical'}));l.href=new URL('share/'+key+'.html',location.href).href}}
if(file==='article.html'){const progress=document.createElement('div');progress.className='n-reading-progress';progress.setAttribute('aria-hidden','true');document.body.append(progress);let ticking=false;const update=()=>{progress.style.transform=`scaleX(${scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)})`;ticking=false};addEventListener('scroll',()=>{if(!ticking){ticking=true;requestAnimationFrame(update)}},{passive:true});update()}

document.querySelectorAll('body > .n-footer, body > .footer, body > footer').forEach(el=>el.remove());
const foot=document.createElement('footer');foot.className='c7-foot';
foot.innerHTML=`<div><strong>${isNews?'Channel 67 Sports':'CTE League'}</strong><p>${isNews?'News, scores and odds for the CTE League.':'A 12-team dynasty league. Scores and rosters come from Sleeper.'}</p></div><nav aria-label="Footer">${CTE_SITE.main.map(([h,,l])=>`<a href="${h}">${l}</a>`).join('')}<a href="rules.html">Rulebook</a></nav><p>Presented by Show Me Industries</p>`;
if(main)main.after(foot);else document.body.append(foot);
// Older progressive styles must sit before the theme layer so the theme wins.
const cteGlow=document.querySelector('link[href*="css/cte-theme.css"]'),shellCss=document.querySelector('link[href*="css/c67.css"]');
const cteAddStyle=href=>{const l=document.createElement('link');l.rel='stylesheet';l.href=href;const before=cteGlow||shellCss;if(before)before.before(l);else document.head.append(l);return l};
cteAddStyle('css/cte-quality.css?v=6');
if('serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('./sw-v22.js').catch(()=>{}));
})();
