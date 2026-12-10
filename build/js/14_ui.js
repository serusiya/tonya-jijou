'use strict';
/* ★檔案總覽：主介面（首頁、大盤、商路）
 * - UI.s：介面暫存狀態（分頁、選取物品、面板…，不存檔）。ACT[name]：data-act 按鈕處理；CHG：data-chg 變更處理。
 * - renderHome/renderMarket/renderRoutes：三個主畫面；說明視窗 UI.showInfo。畫面文字在 04_ui_text.js（home.*、mk.*、rt.*、pos.*、ci.*）。
 * - planOf/autoShip：參加協議時出貨預設＝穩定供貨線×本期比例（維持九成／減供七成）；未參加時預設＝穩定供貨線。未按「出貨」則推進一旬時自動出貨。 */
/* ======================= 14_ui 介面核心：頂欄、分頁、跑馬燈、大盤、商路 ======================= */
/** 介面暫存狀態（不存檔）：分頁、選取物品、面板、筆記篩選、商路設定… */
const UI={s:{tab:'home',focus:null,ship:0,buy:10,sheet:null,sheetLock:false,notesQ:'',notesF:'all',route:{mode:'sea',dest:null},intro:null,openNote:null}};
/** ACT：data-act 點擊處理表；CHG：data-chg 變更處理表。新增按鈕＝在 HTML 加 data-act 並在此註冊。 */
const ACT={},CHG={};
/** 四個主分頁。 */
const TAB_IDS=['market','routes','notes','estate'];
/** 好感數值→文字（冷淡…莫逆）。 */
const affWord=a=>NAMES.aff[a<15?0:a<35?1:a<55?2:a<75?3:4];
/** 好感數值→標籤色。 */
const affCls=a=>a<15?'red':a<35?'gray':a<55?'green':'gold';
/** 繪製進度條。 */
const bar=(v,max,cls)=>'<div class="bar '+(cls||'')+'"><i style="width:'+clamp(v/max*100,0,100)+'%"></i></div>';
/** 帶正負號的數字。 */
const sgn=n=>(n>=0?'+':'')+fmt(n);
/** 季節圖示。 */
const SEASON_ICON={spring:'🌸',summer:'☀️',autumn:'🍁',winter:'❄️'};

/* ---------- 切換分頁 ---------- */
/** 切換主分頁並重繪。 */
UI.go=function(tab){
  UI.s.tab=tab;UI.s.route.oth=false;   // 委託採買目的地「沒有本業貨」那一區回到收合（第三百九十三節）
  ['home',...TAB_IDS].forEach(t=>$('#view-'+t).classList.toggle('hidden',t!==tab));
  $$('#bottom button').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));
  UI.render();
  $('#main').scrollTop=0;sfx.step();
};
/** 重繪目前分頁與頂部資訊。 */
UI.render=function(){
  if(!G)return;
  syncPeaks();
  updateTop();
  const t=UI.s.tab;
  if(t==='home')renderHome();
  else if(t==='market')renderMarket();
  else if(t==='routes')renderRoutes();
  else if(t==='notes')renderNotes();
  else if(t==='estate')renderEstate();
  const od=Object.values(G.rel).some(r=>r.promises.some(p=>!p.done&&G.turn>p.due-1));
  const vq=voyQPending()>0;                      // 出運清單還有人沒出發：商路按鈕亮紅點（21_trade.js〔voyage〕）
  $$('#bottom button').forEach(b=>{const old=b.querySelector('.nav-dot');if(old)old.remove();if((b.dataset.tab==='notes'&&od)||(b.dataset.tab==='routes'&&vq)){const d=document.createElement('i');d.className='nav-dot';b.appendChild(d)}});
  const kg=kakeGaps().length>0;                  // 定約掛賣本旬還缺貨：兩個「推進一旬」按鈕亮紅點（31_trips.js〔kake〕）
  $$('#b-next,.home-next').forEach(b=>{const old=b.querySelector('.nav-dot');if(old)old.remove();b.classList.toggle('kgap',kg);if(kg){const d=document.createElement('i');d.className='nav-dot';b.appendChild(d)}});
};
/** 頂部左欄的稱號與職務（第三百四十、三百五十六節）：有就取代姓名與年齡；京商金色排最前，稱號紅色，職務綠色。gap＝中間空一小格（擠不下一行時 updateTop 改成不空）。新的稱號、職務加在這裡。 */
function topTagsHtml(gap=true){
  const K=[],T=[],J=[];
  if(typeof kyoOn==='function'&&kyoOn())K.push(UT('top.t.kyo'));
  if((G.dpTitle||0)>=2)T.push(UT('top.t.gou'));else if((G.dpTitle||0)>=1)T.push(UT('top.t.big'));
  if(typeof gmIsMe==='function'&&gmIsMe())J.push(UT('top.j.gm'));
  if(typeof mtyOn==='function'&&mtyOn())J.push(UT('top.j.mty'));   // 年行司（第三百六十八節）
  const L=K.map(t=>[t,TITLE_COL.kyo]).concat(T.map(t=>[t,TITLE_COL.red]),J.map(t=>[t,TITLE_COL.green]));
  if(!L.length)return '';
  return L.map(([t,c])=>'<span style="color:'+c+'">'+esc(t)+'</span>').join(gap?'<span style="display:inline-block;width:0.35em"></span>':'');
}
/** 名號顏色：頂部欄與取得名號的演出共用。 */
const TITLE_COL={kyo:'#ffe680',red:'#ff6b5e',green:'#5ce68b'};
/** 更新頂部資訊（日期、現款、私房錢、知名度、行動點數）。 */
function updateTop(){
  $('#d-date').textContent=dateStr();
  {const tg=topTagsHtml(),el=$('#d-age');if(tg){el.innerHTML=tg;if(el.offsetHeight>(parseFloat(getComputedStyle(el).lineHeight)||20)*1.5)el.innerHTML=topTagsHtml(false)}else el.textContent=UT('top.age',{n:G.me.given,a:myAge()})}   // 擠到第二行就不空格
  $('#d-silver').textContent=fmt(G.silver);
  $('#d-silver').style.color=G.silver<0?'#ff7a7a':'#fff';
  {const D=(G.debts||[]).filter(d=>!d.paid),e=$('#d-debt');if(e){if(D.length){const tot=D.reduce((a,d)=>a+d.amt,0),near=Math.max(0,Math.min(...D.map(d=>d.due-G.turn)));e.textContent=UT('top.debt',{a:fmt(tot),w:near?UT('top.debtIn',{n:near}):UT('top.debtNow')});e.title=UT('top.debtTip',{a:fmt(tot),w:near?UT('top.debtTipIn',{n:near}):UT('top.debtNow')});e.style.color=near<=2?'#ff9a7a':'';e.classList.remove('hidden')}else e.classList.add('hidden')}}
  $('#d-gold').textContent=fmt(Math.round(G.gold));
  updateAP();updateFame();
  { const a=$('#d-ap'); if(a&&(G.exile||0)>0) a.textContent=UT('top.exile',{n:G.exile}); else if(a&&visitAway()) a.textContent=UT('top.away',{n:G.away.until-G.turn+1}); else if(a&&(G.injured||0)>0) a.textContent=UT(G.injKind==='sick'?'top.sick':'top.injured',{n:G.injured}); }
  setTicker();
}
let _tk='';
/** 更新新聞跑馬燈。 */
function setTicker(){
  const t=G.ticker.slice(0,6).join(UT('top.tickerSep'))||'……';
  if(t===_tk)return;_tk=t;
  const old=$('#ticker-txt'),n=old.cloneNode();n.textContent=t;n.style.animationDuration=Math.max(26,t.length*0.42)+'s';old.parentNode.replaceChild(n,old);
}

/* ---------- 宅邸（首頁） ---------- */
/** 首頁：各處所卡片數字、倉庫狀態、新手提示（無介紹人/無員工），並同步場景。 */
function renderHome(){
  const city=homeCity();
  $('#badge-season').textContent=UT('home.season',{i:SEASON_ICON[season()],s:seasonName(season()),c:CYCLE_NAMES[G.cycle-1]});
  {const st=$('#badge-store');if(st)st.textContent=UT('scene.store',{u:invUsed(),c:invCap()})}
  const al=$('#badge-alert');
  let a='';if(disasterNow())a=UT('home.dis.'+G.disaster.type);else if(banditHome())a=UT('home.bandit.'+G.bandit.type);else if(sumoActive())a=UT('home.sumo');else if(G.festival)a='🏮 '+G.festival;else if(G.cartel.sanction>0)a=UT('home.sanction',{n:G.cartel.sanction});else if((G.staple.idx||1)>2.2)a=UT('home.riot');else if(Object.values(G.mk).some(m=>m.ev>1.5))a=UT('home.market');
  al.textContent=a;al.classList.toggle('hidden',!a);
  $('#loc-city').textContent=UT('home.city',{c:city.name});
  $('#home-next-ap').textContent=UT('body.nextAp',{a:apLeft(),m:apMaxNow()})+(kakeGaps().length?UT('body.kakeGap'):'');
  {const fw=$('#fest-walk');if(fw)fw.innerHTML=festWalkHtml()}   // 節慶當旬：逛祭典（26_system.js〔festwalk〕）
  {const gm=$('#guild-meet');if(gm)gm.innerHTML=meetHomeHtml()}   // 例會旬：問屋公會例會（25_guild.js〔meeting〕）
  $('#n-off').textContent=UT('home.nOff',{n:officialsOf(G.cityId).length});
  $('#n-flower').textContent=UT('home.nFlower',{a:oiranOnStage().length,b:oiranAll().length});
  $('#n-res').textContent=UT('home.nRes',{n:resident().length});
  const fl=Object.keys(G.inv).reduce((a,k)=>a+(COMM_MAP[k].flam?G.inv[k]:0),0);
  $('#wh-line').textContent=UT('home.wh',{n:G.wh.n,u:invUsed(),c:invCap(),f:fl,g:guardCount()});
  const st=fl>invUsed()*0.5&&fl>20?['alert','red']:fl>0?['watch','gold']:['safe','green'];
  const w=$('#wh-state');w.textContent=UT('home.wh.'+st[0]);w.className='tag '+st[1];
  $('#wh-guard').textContent=G.lastSpoil||'';
  const tip=$('#home-tip');
  if(!G.intros.length){tip.innerHTML=UT('home.tipNoIntro');tip.classList.remove('hidden')}
  else if(!G.emps.length){tip.innerHTML=UT('home.tipNoEmp');tip.classList.remove('hidden')}
  else tip.classList.add('hidden');
  sceneSync();
}
/** 商邸可拜訪的人（同行、座客、掮客…，不含已聘者）。 */
const resident=()=>cityNpcs(G.cityId).filter(n=>['rival','guest','broker','smuggler','manager'].includes(n.role)&&!hiddenSmuggler(n.cid)&&!jailed(n)&&!n.hired&&!G.emps.some(e=>e.cid===n.cid));

/* ---------- 大盤 ---------- */
/** 迷你折線圖（行情走勢）。 */
function spark(h,up){
  if(!h||h.length<2)return '';
  const mn=Math.min(...h),mx=Math.max(...h),rg=Math.max(0.0001,mx-mn);
  const pts=h.map((v,i)=>(i*(66/(h.length-1)))+','+(18-((v-mn)/rg)*16)).join(' ');
  return '<svg class="sparkline" viewBox="0 0 66 20"><polyline fill="none" stroke="'+(up?'#b3261e':'#1e7e34')+'" stroke-width="2" points="'+pts+'"/></svg>';
}
/** 本旬牌價比前次收市高或低多少兩（約略整數）。 */
function chgAmt(name,cur){const h=G.mk[name].hist;if(h.length<2)return 0;return Math.round(cur-h[h.length-2])}
/** 價差文字：「約 +3 兩」「約 -2 兩」「約 +0 兩」；零值也視為非負並用紅色。 */
const amtTxt=d=>UT('mk.amt',{d:(d>=0?'+':'-')+Math.abs(d)});
/** 價格欄（市價）下方的短版價差：「+3」「-2」「+0」。 */
const amtShort=d=>(d>=0?'+':'-')+Math.abs(d);
function chg(name){const h=G.mk[name].hist;if(h.length<2)return 0;return (h[h.length-1]-h[h.length-2])/Math.max(0.01,h[h.length-2])*100}
/** 協議立場的短說明。 */
const cartelStanceTxt=()=>UT('mk.stance.'+G.cartel.state);
/** 大盤畫面：本旬買賣總表（最上方）、貨物選項、行情、本旬買賣（出貨與進貨合併，下方是這項貨的折線圖）、市佔率、公會、合約、主食行情。 */
function renderMarket(){
  const own=mkComms();
  if(!UI.s.focus||!G.mk[UI.s.focus]||!own.some(c=>c.name===UI.s.focus))UI.s.focus=(own.find(c=>tradeOK(c.name))||own[0]).name;
  const name=UI.s.focus,c=COMM_MAP[name],m=G.mk[name],have=G.inv[name]||0;
  UI.s.ship=planOf(name);
  const buy=unitBuyCost(name),mkt=marketQuote(name);
  let h='<div class="pixel-box" style="padding:8px">';
  h+='<div class="row" style="border-bottom:1px solid #b5a98f;padding-bottom:5px"><div><b>'+UT('mk.title',{p:guildPolicyName()})+'</b><div class="tiny muted">'+UT('mk.lead')+(cartelPolicy()==='normal'?UT(guildMember()?'mk.leadNormal':'mk.leadNormalNone',{r:UT('diff.ratio.'+diffNow())}):UT('mk.leadRestrict'))+UT('mk.leadTail')+'</div></div><span class="tag gold">'+UT('mk.seasonTag',{s:seasonName(season())})+'</span></div>';
  h+=planCard();                                   // 本旬買賣總表放在最上方：頁面說明之下、貨物選項之上
  h+='<div style="margin-top:6px">'+own.map(x=>'<span class="pill '+(x.name===name?'on':'')+'" data-act="focus" data-n="'+esc(x.name)+'">'+(tradeOK(x.name)?'':'🔒')+esc(x.short.slice(0,7))+(sakeBanned(x.name)?UT('sake.banChip'):shipLocked(x.name)?UT('mk.lock.chip'):'')+'</span>').join('')+'</div>';
  h+='<div class="card" style="background:#fff8eb;margin-top:4px"><div class="row"><div><b style="font-size:16px;color:#9b2c3a">'+esc(c.short)+'</b>'+infoBtn(name)+' <span class="tag">'+NM('kind',c.kind)+'</span>'+(c.flam?'<span class="tag red">'+UT('mk.flam')+'</span>':'')+'</div><div style="text-align:right" class="small">'+UT('mk.base',{p:fmt1(c.base)})+'</div></div>';
  h+=(m.quoteFloor?'<div class="tiny up" style="text-align:center">'+UT('mk.floorNote')+'</div>':'');
  h+='<div class="grid3 small" style="margin-top:5px;text-align:center"><div class="card" style="margin:0">'+UT('mk.price')+'<br><b class="'+(chg(name)>=0?'up':'down')+'" id="m-price">'+fmt1(mkt)+'</b><div class="tiny '+(chgAmt(name,mkt)>=0?'up':'down')+'">'+UT('mk.vsLast',{d:amtShort(chgAmt(name,mkt))})+'</div></div><div class="card" style="margin:0">'+UT('mk.buyPrice')+'<br><b>'+fmt1(buy)+'</b>'+'<div class="tiny muted">'+UT(guildMember()?'mk.jointPrice':'mk.price')+'</div>'+'</div><div class="card" style="margin:0">'+UT('mk.stock')+'<br><b>'+have+'</b>'+(have>0?'<div class="tiny muted">'+UT('mk.avg',{p:fmt1(avgCostOf(name))})+'</div>':'')+'</div></div>';
  {const bkDisc=typeof bekkeOn==='function'&&bekkeOn()&&G.bekke.inG&&!guildMember()&&!(G.cartel.sanction>0);   // 你在協議外、別家在協議裡：進貨九六折的備註（第三百七十五節）
   h+='<div class="tiny muted" style="margin-top:4px;text-align:center">'+(bkDisc?UT('mk.trade.bkDisc',{p:Math.round((1-BKO().disc)*100)}):'')+UT('mk.trade.closeRange',{p:'<b id="m-close">'+closeRangeTxt(name,tradeOK(name)?planOf(name):0)+'</b>'})+'</div>'}
  h+='</div>';
  // 本旬買賣（未取得交易許可的貨，只顯示行情）
  if(!tradeOK(name))h+='<div class="notice">🔒 '+esc(tradeLockMsg(name))+'</div>';
  h+=tradeCard(name);                              // 沒有交易許可也能進貨，出貨拉霸變灰
  h+=G.lastSpoil?'<div class="notice" style="margin-top:6px">'+UT('mk.lastSpoil',{s:esc(G.lastSpoil)})+'</div>':'';
  h+=shareCard()+guildInfoCard();
  h+=kakeCard();                                   // 定約掛賣（原行情表的位置；31_trips.js〔kake〕）
  h+='<div class="small bold" style="margin:6px 0 3px">'+UT('mk.stapleTitle')+'</div>';
  h+=riotKeys().filter(k=>G.mk[k]).map(k=>{const si=stapleIndexLive(k);return '<div class="mkt-row lock"><div><b class="small">'+esc(COMM_MAP[k].short)+'</b>'+infoBtn(k)+'<div class="tiny muted">'+UT('mk.stapleBase',{p:fmt1(COMM_MAP[k].base)})+'</div></div><div class="row" style="gap:8px">'+spark(G.mk[k].hist,chg(k)>=0)+'<div style="text-align:right;width:70px"><b id="si-'+k+'" class="'+(si>2?'up':'')+'">'+Math.round(si*100)+'%</b><div class="tiny muted">'+UT('mk.vsBase')+'</div></div></div></div>'}).join('');
  h+='</div>';
  $('#view-market').innerHTML=h;updateQuote();
}
/** 大盤依賴度的顯示（相場面板逐項貨顯示）。 */
function depDisplay(x){
  const R=ODDS.dapanDependency;if(x.turns<R.win)return UT('mk.dep.wait',{n:x.turns,w:R.win});
  if(x.total>0&&x.coverage<R.knownMin)return UT('mk.dep.source');
  return x.value===null?UT('mk.dep.none'):(x.value*100).toFixed(2)+'%';
}
/** 市佔率卡片：我與本城同行的佔比與趨勢。 */
function shareCard(){
  shareFactor();const sh=G.share;if(!sh)return '';
  const rows=sh.rows.map(r=>({n:r.name,v:r.share,pv:r.prev,tag:(typeof gmCid==='function'&&gmCid()===r.cid?UT('mk.share.gm'):'')+(r.raided?UT('mk.share.raided'):r.ev>1.1?UT('mk.share.hot'):r.ev<0.9?UT('mk.share.hurt'):'')})).concat([{n:UT('mk.share.me'),v:sh.me,pv:null,me:true,tag:typeof gmIsMe==='function'&&gmIsMe()?UT('mk.share.gm'):''}]).sort((a,b)=>b.v-a.v);
  const line=r=>{const pct=(r.v*100).toFixed(1);const tr=r.pv!==null&&r.pv!==undefined?(r.v>r.pv+0.002?'<span class="up">▲</span>':r.v<r.pv-0.002?'<span class="down">▼</span>':''):'';return '<div style="margin-top:3px"><div class="row tiny"><span'+(r.me?' style="font-weight:bold;color:#9b2c3a"':'')+'>'+esc(r.n)+r.tag+' '+tr+'</span><b>'+pct+'%</b></div>'+bar(r.v,0.5,r.me?'gold':'gray')+'</div>'};
  return '<div class="card"><div class="row"><b class="small">'+UT('mk.share.title')+'</b><span class="tag '+(sh.factor>=1?'green':'red')+'">'+UT(sh.factor>=1.25?'mk.share.f1':sh.factor>=1.05?'mk.share.f2':sh.factor>=0.95?'mk.share.f3':'mk.share.f4')+'</span></div>'+rows.map(line).join('')
   +'<div class="tiny muted" style="margin-top:4px">'+UT('mk.share.others',{p:(sh.others*100).toFixed(1)})+'</div>'
   +(()=>{const m=typeof dpShareMul==='function'&&dpShareMul();return m?'<div class="tiny" style="margin-top:2px;color:#9b2c3a">'+UT(m.k==='during'?'mk.share.dpStop':'mk.share.dpCool',{n:m.left||0})+'</div>':''})()+(typeof sgNote==='function'?sgNote():'')   // 大盤放話（第三百七十四節）
   +citySatLine()
   +'</div>';
}
/** 市佔卡底下一行：這一期城裡的貨夠不夠（敘事，不顯示比例；第二百四十八節）。 */
function citySatLine(){const v=citySatAvg();if(v===null)return '';const t=citySatTier(v);return '<div class="tiny" style="margin-top:3px;color:'+(t>=2?'#2f6b3a':'#b3392b')+'">'+UT('mk.citySat.'+t)+'</div>'}
/** 下旬開頭的預估庫存：賣出後加上本旬預定進貨，再扣預估損耗（易腐貨照下一旬的月份起伏）。 */
function nextStock(name,ship,buy){
  const c=COMM_MAP[name],n=Math.max(0,kakeFree(name)-ship)+buy,m=G.cycle===3?G.month%12+1:G.month;
  return Math.max(0,n-Math.round(n*decayNow(c,m)));
}
/** 本旬預定出貨的總量與預估入帳（推進一旬時先出貨、後進貨，所以進貨可以用到這些倉位與貨款）。 */
function shipPlanTotals(){let q=0,rev=0;mkTrade().forEach(c=>{const v=planOf(c.name);if(v>0){q+=v;rev+=quoteSale(c.name,v).revenue}});return {q,rev}}
/** 【本旬買賣】單項貨的出貨與進貨：頂端顯示協議配額，下面是兩個滑桿。 */
function tradeCard(name){
  const c=COMM_MAP[name],m=G.mk[name],have=kakeFree(name),ship=UI.s.ship,bq=buyPlanOf(name),bmax=maxBuy(name,true),quota=quotaOf(name),buy=unitBuyCost(name),q=quoteSale(name,ship),idx=riotLevelLive();
  let h='<div class="card" id="trade-card"><div class="row"><b class="small">'+UT('mk.trade.title',{n:esc(c.short)})+'</b><span class="tiny muted" style="text-align:right">'+UT('mk.trade.cap',{u:invUsed(),c:invCap()})+'</span></div>';
  h+='<div class="tiny muted" style="margin:4px 0">'+(isGoyo(name)?UT('mk.trade.goyoLine',{n:buyLimit(name)}):UT('mk.trade.quota',{q:quota,s:UT('mk.trade.stance.'+G.cartel.state),l:supplyLine(name)+(typeof bekkeOn==='function'&&bekkeOn()?UT('mk.trade.lineBk'):'')}))+((typeof dpKnockCap==='function'&&dpKnockCap(name)<Infinity)?UT('mk.trade.dpCap',{n:dpKnockCap(name)}):'')+'</div>'+kakeHeldNote(name);
  h+='<div style="border-top:1px dashed #b5a98f;padding-top:4px"><div class="row"><b class="small">'+UT('mk.trade.ship')+'</b><b id="q-q" style="color:#9b2c3a">'+UT('mk.units',{n:ship})+'</b></div>';
  h+=stepRow('<div class="qwrap" style="flex:1;min-width:0"><i class="qover" id="q-over-bar"></i><input id="slider-ship" class="qslider" type="range" min="0" max="'+Math.max(1,have)+'" value="'+ship+'" step="1" '+(have<1||shipLocked(name)||sakeBanned(name)||!tradeOK(name)?'disabled':'')+'></div>','slider-ship',have<1||ship<=0||shipLocked(name)||sakeBanned(name)||!tradeOK(name),have<1||ship>=have||shipLocked(name)||sakeBanned(name)||!tradeOK(name));
  h+='<div class="tiny" id="q-over" style="color:#b3261e;font-weight:bold"></div><div class="tiny" id="q-ret" style="color:#8a4a12;font-weight:bold"></div>';
  h+='<div id="q-lock">'+shipLockHtml(name,ship)+'</div>';   // 停賣鎖（第二百九十九節）   // 超出協議配額的提醒（shipBarSync）
  h+='<div class="tiny">'+UT('mk.trade.after',{p:'<b id="q-price">'+UT('mk.liang',{a:fmt1(q.price)})+'</b>',r:'<b id="q-rev" style="color:#b3261e">'+UT('mk.liang',{a:fmt(q.revenue)})+'</b>'})+'</div></div>';
  h+='<div style="border-top:1px dashed #b5a98f;padding-top:4px;margin-top:4px"><div class="row"><b class="small">'+UT('mk.trade.buy')+'</b><b id="b-q" style="color:#9b2c3a">'+UT('mk.units',{n:bq})+'</b></div>';
  h+=stepRow('<input id="slider-buy" type="range" min="0" max="'+Math.max(1,bmax)+'" value="'+bq+'" step="1" '+(bmax<1?'disabled':'')+'>','slider-buy',bmax<1||bq<=0,bmax<1||bq>=bmax);
  h+='<div class="tiny">'+UT('mk.trade.unit',{p:fmt1(buy),c:'<b id="b-cost">'+UT('mk.liang',{a:fmt(Math.round(buy*bq))})+'</b>'})+'</div></div>';
  h+=priceChart(name);                             // 這項貨的收市價折線圖（原本集中在頁面下方的行情表）
  h+='<div class="tiny muted" style="margin-top:6px">'+UT('mk.trade.demand',{d:m.D})+(m.ev>1.15?'<span class="up">'+UT('mk.trend.up')+'</span>':m.ev<0.9?'<span class="down">'+UT('mk.trend.down')+'</span>':UT('mk.trend.flat'))+(festActive()?' <span class="up">'+UT(festHot(c)?'mk.fest.hot':'mk.fest.all')+'</span>':'')+(daimyoMult(c)>1?' <span class="up">'+UT('mk.daimyo')+'</span>':'')+(sumoMult(c)>1?' <span class="up">'+UT('mk.sumo')+'</span>':'')+(fastMult(c)>1?' <span class="up">'+UT('mk.fast')+'</span>':'')+(wifeMult(c)>1?' <span class="up">'+UT('mk.wifeFans')+'</span>':'')+(c.luxury&&m.lux&&m.lux.ph==='dry'?' <span class="down">'+UT('mk.lux.dry')+'</span>':c.luxury&&m.lux&&m.lux.ph==='burst'?' <span class="up">'+UT('mk.lux.burst')+'</span>':'')+'</div>';
  {const hn=tempHelpNote();if(hn)h+='<div class="tiny" style="margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#27407a">'+hn+'</div>'}   // 差配人臨時打工（21_trade.js〔duties〕）
  h+='<div class="row tiny" style="margin-top:6px"><b>'+UT('mk.dep.title',{w:ODDS.dapanDependency.win})+'</b><b>'+depDisplay(itemDapanDependency(name))+'</b></div>';   // 這項貨的大盤依賴度
  if(monoItem(name))h+=UT('f8.monoTag',{n:G.mono.until-G.turn+1});                                    // 專賣株（29_favors.js〔favor8〕）
  rivalsHere().filter(suspended).forEach(r=>{h+=UT('f8.suspTag',{n:esc(nameOf(r.cid)),t:r.suspUntil-G.turn+1})});   // 株札暫扣
  h+='<div class="row" style="margin-top:6px"><div class="small"><b>'+UT('mk.riotBar')+'</b> <div id="riot-bar" style="width:130px;margin-top:2px">'+riotBarHtml(idx)+'</div></div></div>';
  h+='</div>';
  return h;
}
/** 【本旬買賣總表】所有本業貨這一旬的出貨、進貨與下旬開頭；點一列切換到那項貨。 */
function planCard(){
  const L=mkComms();let rev=0,cost=0;
  let h='<div class="card" id="order-card" style="background:#fff8eb"><b class="small">'+UT('mk.plan.title')+'</b><div class="row" style="margin:4px 0;gap:4px;justify-content:flex-start">'+['planMax','planQuota','planClear'].map(k=>'<button class="pixel-btn btn-sm" data-act="'+k+'">'+UT('btn.'+k)+'</button>').join('')+'</div>'+((G.exile||0)>0?'<div class="tiny muted">'+UT('mk.plan.away')+'</div>':'');
  h+=L.map(c=>{const n=c.name,s=planOf(n),b=buyPlanOf(n);rev+=s>0?quoteSale(n,s).revenue:0;cost+=Math.round(unitBuyCost(n)*b);
    return '<div class="row small" data-act="focus" data-n="'+esc(n)+'" style="margin-top:3px;cursor:pointer'+(n===UI.s.focus?';font-weight:bold;color:#9b2c3a':'')+'"><span>'+esc(c.short)+(shipLocked(n)?UT('mk.lock.chip'):'')+'</span><span>'+UT('mk.plan.row',{s,b,n:nextStock(n,s,b)})+'</span></div>'}).join('')||'<div class="tiny muted">'+UT('mk.plan.none')+'</div>';
  h+='<div class="row tiny muted" style="margin-top:3px;border-top:1px dashed #b5a98f;padding-top:3px"><span>'+UT('mk.plan.rev',{a:fmt(rev)})+'</span><span>'+UT('mk.plan.cost',{a:fmt(cost)})+'</span></div>';
  return h+'</div>';
}
/** 滑桿拖動或按快速鈕後，即時更新本旬買賣面板與總表。 */
/** 預估收市價範圍的文字（照拉霸出貨量）。 */
const closeRangeTxt=(name,ship)=>{const [a,b]=closeRange(name,ship||0);return UT('mk.range',{a:fmt1(a),b:fmt1(b)})};
function refreshTrade(){
  const name=UI.s.focus;if(!name||!$('#trade-card'))return;
  {const mc=$('#m-close');if(mc)mc.textContent=closeRangeTxt(name,UI.s.ship)}
  const ship=UI.s.ship,q=quoteSale(name,ship),bmax=maxBuy(name,true),sb=$('#slider-buy');
  if(sb){sb.max=Math.max(1,bmax);sb.disabled=bmax<1}
  const bq=buyPlanOf(name);if(sb){sb.value=bq;rangeFill(sb)}
  $('#q-q').textContent=UT('mk.units',{n:ship});$('#q-price').textContent=UT('mk.liang',{a:fmt1(q.price)});$('#q-rev').textContent=UT('mk.liang',{a:fmt(q.revenue)});
  $('#b-q').textContent=UT('mk.units',{n:bq});$('#b-cost').textContent=UT('mk.liang',{a:fmt(Math.round(unitBuyCost(name)*bq))});
  const oc=$('#order-card');if(oc)oc.outerHTML=planCard();
  {const lk=$('#q-lock'),t=shipLockHtml(name,ship);if(lk&&lk.innerHTML!==t)lk.innerHTML=t}   // 拉到 0 時出現停賣鈕
  {const rb=$('#riot-bar');if(rb)rb.innerHTML=riotBarHtml(riotLevelLive());riotKeys().forEach(k=>{const e=$('#si-'+k);if(e){const si=stapleIndexLive(k);e.textContent=Math.round(si*100)+'%';e.className=si>2?'up':''}})}   // 打毀指數跟著出貨拉霸即時變（第三百一十五節）
  shipBarSync();
}
/** 出貨拉霸的配額色（樣式見 rangeFill）：配額以內紅色，超出的那一段黑色閃爍，下方一行小字（只在參加協議時；第二百八十六節）。 */
function shipBarSync(){
  const el=$('#slider-ship'),bar=$('#q-over-bar'),tip=$('#q-over');if(!el)return;
  const max=Math.max(1,+el.max),v=el.disabled?0:+el.value,qg=guildMember()&&!isGoyo(UI.s.focus)?quotaOf(UI.s.focus):Infinity,qd=typeof dpKnockCap==='function'?dpKnockCap(UI.s.focus):Infinity,q=Math.min(qg,qd),pc=x=>clamp(x/max*100,0,100);
  const vp=pc(v),a=Math.min(vp,q===Infinity?100:pc(q)),over=q!==Infinity&&v>q;
  el.style.background='linear-gradient(to right,var(--red) 0 '+rangeAt(a)+',transparent '+rangeAt(a)+' '+rangeAt(vp)+','+RANGE_BG+' '+rangeAt(vp)+' 100%)';
  if(bar){bar.style.left=rangeAt(a);bar.style.width='calc((100% - '+RANGE_THUMB+'px) * '+((vp-a)/100).toFixed(4)+')';bar.style.display=over?'block':'none'}
  {const t=over?UT(qd<qg?'mk.trade.overDp':'mk.trade.over',{n:v-q}):'';if(tip&&tip.textContent!==t)tip.textContent=t}   // 內容沒變就不寫，免得觸發拉霸上色的監看（rangeFillAll）
  {const rt=$('#q-ret'),t=v>0&&v>shipCap(UI.s.focus)?UT('mk.returnWarn'):'';if(rt&&rt.textContent!==t)rt.textContent=t}
}
const updateQuote=refreshTrade;
/** 單項出貨設定（滑桿用）。 */
function setShipPlan(v){const n=UI.s.focus;G.plan=G.plan||{};G.plan[n]=shipLocked(n)||sakeBanned(n)?0:clamp(v,0,kakeFree(n));UI.s.ship=G.plan[n];if(G.sold)delete G.sold[n]}
/** 總表按鈕：最大（每項進貨排到上限，出貨不動）、照配額（每項進貨設為協議配額，出貨不動）、清除（只清進貨）。 */
/** 一鍵排進貨。hold：這些貨保留玩家自己排的量、不重排（停賣中的貨按「照配額」時，第三百四十五節）。 */
function planAllBuy(f,hold){const keep={};ownComms().forEach(c=>{if(!tradeOK(c.name)&&G.buyPlan&&G.buyPlan[c.name]!==undefined)keep[c.name]=G.buyPlan[c.name]});if(hold)mkTrade().forEach(c=>{if(hold(c.name)&&G.buyPlan&&G.buyPlan[c.name]!==undefined)keep[c.name]=G.buyPlan[c.name]});const L=mkTrade().filter(c=>!(c.name in keep));G.buyPlan=keep;L.forEach(c=>{G.buyPlan[c.name]=0});let tot=0;L.forEach(c=>{const q=Math.max(0,Math.min(f(c.name),maxBuy(c.name,true)));G.buyPlan[c.name]=q;tot+=q});return tot}
ACT.planMax=()=>{const t=planAllBuy(n=>Infinity);toast(t?MSG('buyMax.ok',{tot:t}):MSG('buyMax.none'));UI.render()};
ACT.planQuota=()=>{let short=0;planAllBuy(n=>shipLocked(n)?0:quotaOf(n),shipLocked);tradeComms().forEach(c=>{if(!shipLocked(c.name)&&(G.buyPlan[c.name]||0)<quotaOf(c.name))short++});   // 停賣中的貨不排進貨，保留玩家手動的量（第三百四十五節）
  toast(MSG(short?'plan.quotaShort':'plan.quota'));UI.render()};
ACT.planClear=()=>{G.buyPlan={};tradeComms().forEach(c=>{G.buyPlan[c.name]=0});toast(MSG('plan.clear'));UI.render()};
/** 選取大盤物品。 */
ACT.focus=el=>{UI.s.focus=el.dataset.n;renderMarket();sfx.tap()};
/** 進貨計畫：滑桿設定的本旬進貨量，推進一旬時自動下單。 */
function maxBuy(name,ui){
  const u=unitBuyCost(name)||1;let oq=0,oc=0;
  mkComms().forEach(c=>{const k=c.name;if(k===name)return;const q=buyRaw(k);oq+=q;oc+=Math.round(unitBuyCost(k)*q)});
  let room=itemRoom(name),wh=invCap()-invUsed()-pendingQty(),cash=G.silver;
  if(ui){                                           // 畫面試算：推進一旬時先出貨、後進貨，出貨空出的倉位與入帳都算進來
    const T=shipPlanTotals();wh+=T.q;cash+=T.rev;
    room=Math.max(0,wh);
  }
  return Math.max(0,Math.min(buyLeft(name),room,wh-oq,Math.floor((cash-oc)/u)));
}
/** 這項貨本旬的進貨設定（未夾上限）：你動過就照你的；沒動過時預設 0，遠島期間（主人不在）照協議配額。 */
const awayMode=()=>(G.exile||0)>0||visitAway();   // 遠島，或出門到外城友人家作客（31_trips.js〔outfriend〕）
function buyRaw(name){const v=(G.buyPlan||{})[name];if(v!==undefined)return Math.max(0,v||0);return awayMode()&&!shipLocked(name)?quotaOf(name):0}   // 不在店裡時照配額進貨，停賣中的貨不進（第三百四十五節）
function buyPlanOf(name){G.buyPlan=G.buyPlan||{};return clamp(buyRaw(name),0,maxBuy(name,true))}
function autoBuy(log){
  const plan={},got=[],kept=[],cut=[],touched=new Set(Object.keys(G.buyPlan||{}));
  mkComms().forEach(c=>{const v=buyRaw(c.name);if(v>0)plan[c.name]=v});
  G.buyPlan=Object.assign({},plan);                     // 只留還沒下單的計畫：maxBuy 會替它們保留倉位與現款
  mkComms().forEach(c=>{
    const want=plan[c.name]||0;if(want<=0)return;
    delete G.buyPlan[c.name];                           // 下單前先移出計畫：下了單的量已算進待到貨訂單量、也已扣現款，不能再保留一次
    const q=Math.min(want,maxBuy(c.name));if(q<want)cut.push(c.short+'×'+(want-q));if(q>0){const r=buyGoods(c.name,q);if(r.ok){(touched.has(c.name)?got:kept).push(c.short+'×'+q);if(TURNRP){TURNRP.buy=TURNRP.buy||{};const o=TURNRP.buy[c.short]||(TURNRP.buy[c.short]={q:0,cost:0});o.q+=q;o.cost+=r.cost}}}   // 旬報：大盤進貨逐項記錄
  });
  if(got.length)log.push(NEWS('autoBuy.1',{got:got.join(NAMES_SEP)}));
  if(kept.length)log.push(NEWS('away.buy',{got:kept.join(NAMES_SEP)}));   // 遠島期間照配額進貨
  if(cut.length)log.push(NEWS('autoBuy.short',{cut:cut.join(NAMES_SEP)}));
  G.buyPlan={};
}
/** 按下『出貨』：以目前預設/滑桿量出貨並標記本旬已出貨。 */
ACT.ship=el=>{
  const name=UI.s.focus,qty=UI.s.ship;
  if(qty<=0){G.sold=G.sold||{};G.sold[name]=true;toast(MSG('ship.1'));renderMarket();return}
  playFx('cart',MSG('sell.shipping'),COMM_MAP[name].short+' × '+qty,()=>{
    const r=sellGoods(name,qty);toast(r.msg);if(r.ok){coinFx();G.sold=G.sold||{};G.sold[name]=true;G.plan[name]=0}UI.render();say(thought());
  },950);
};
document.addEventListener('input',e=>{if(e.target.id==='slider-buy'){G.buyPlan=G.buyPlan||{};G.buyPlan[UI.s.focus]=+e.target.value;refreshTrade();return}if(e.target.id==='slider-ship'){setShipPlan(+e.target.value);refreshTrade()}});

/* ---------- 商路 ---------- */
/** 商路畫面：許可與船長/飛腳狀態、出門採買中的人、委託採買面板與採買日誌。 */
function renderRoutes(){
  const R_=UI.s.route;
  const crew=m=>UT('rt.crewFree',{n:crewCount(m),f:Math.max(0,crewCount(m)-crewBusy(m))});
  let h='<div class="pixel-box" style="padding:8px"><div class="row" style="border-bottom:1px solid #b5a98f;padding-bottom:5px"><div><b>'+UT('rt.title')+'</b></div><span class="tag navy">'+UT('rt.slots',{c:crewCount('sea'),cc:slotCap('captain'),f:crewCount('land'),fc:slotCap('courier')})+'</span></div>';
  h+=routeMapCard();                               // 商路地圖（23_map.js〔routemap〕）
  h+='<div class="grid2 small" style="margin:6px 0;text-align:center"><div class="card" style="margin:0">'+UT('rt.sea')+'<br><b>'+(permitsOf().sea.all?UT('rt.allRegions'):UT('rt.nRegions',{n:Object.keys(permitsOf().sea).length}))+'</b><div class="tiny muted">'+UT('rt.captains',{c:crew('sea')})+'</div></div><div class="card" style="margin:0">'+UT('rt.land')+'<br><b>'+UT(landPermit()?'rt.got':'rt.notGot')+'</b><div class="tiny muted">'+UT('rt.couriers',{c:crew('land')})+'</div></div></div>';
  if(!anySea()&&!landPermit())h+='<div class="notice tiny">'+UT('rt.needPermit')+'</div>';
  if(G.ships.length){h+='<div class="small bold">'+UT('rt.outTitle')+'</div>'+G.ships.map(s=>'<div class="card"><div class="row"><b class="small">'+UT(s.mode==='land'?'rt.outLand':'rt.outSea',{n:esc(s.captName)})+'</b><span class="tag '+(s.eta<=1?'green':'gray')+'">'+UT('rt.left',{n:s.eta})+'</span></div><div class="tiny muted">'+(s.out?UT('rt.outSubOut',{c:esc(CITY(s.origId).name),g:COMM_MAP[s.out.name].short,q:s.out.q,b:fmt(s.budget)}):UT('rt.outSub',{c:esc(CITY(s.origId).name),b:fmt(s.budget),w:NM('crew',s.mode==='land'?'land':'sea')}))+'</div></div>').join('')}
  else h+='<div class="notice">'+UT('rt.noneOut')+'</div>';
  h+='<hr class="sep"><div class="small bold">'+UT('rt.entrust')+'</div><div style="margin:4px 0">'+['sea','land'].map(m=>'<span class="pill '+(R_.mode===m?'on':'')+'" data-act="rMode" data-m="'+m+'">'+UT(m==='sea'?'opt.modeSea':'opt.modeLand')+'</span>').join('')+'</div>';
  h+=voyCapCard(R_.mode==='land'?'land':'sea');    // 本業貨一趟能運多少（21_trade.js〔voyage〕）
  h+=ujobCard();                                   // 卸留請負的外運（28_relations.js〔regfavor4〕）
  h+=chumonCard();                                 // 外城友人的注文（31_trips.js〔outfriend〕）
  h+=voyagePanel();
  h+=voyQueueCard();
  h+=avCard();                                     // 陸路、海路自動排程（21_trade.js〔autovoy〕）
  h+=dlCard();                                     // 產地直達線（35_late_game.js〔dline〕）
  if(typeof kbCard==='function')h+=kbCard();       // 官船：御船年寄借（35_late_game.js〔kanbune〕）
  h+=VOY_NOTE;VOY_NOTE='';                         // 順序：加入出運清單 → 一起出發 → 自動排程／產地直達線／官船 → 長說明
  h+=voyLogCard();
  h+='<hr class="sep"><div class="tiny muted">'+UT('rt.foot')+'</div></div>';
  $('#view-routes').innerHTML=h;
}
/** 商路：選海運/陸路。 */
ACT.rMode=el=>{UI.s.route.mode=el.dataset.m;UI.s.route.dest=null;renderRoutes()};
/* ---------- 說明視窗：官吏職位、貿易物品 ---------- */
/** 關閉目前視窗後要接續執行的動作（例如旬報後依序顯示人物事件）。 */
var INFO_AFTER=null;
/** 顯示置中的說明視窗（官吏職位、貿易物品）。 */
UI.showInfo=(title,html)=>{$('#info-title').textContent=title;$('#info-body').innerHTML=html;$('#info-bd').classList.remove('hidden');$('#info-body').scrollTop=0};
/** 關閉說明視窗。 */
UI.hideInfo=()=>{ $('#info-bd').classList.add('hidden');$('#info-bd').classList.remove('over-start');const f=INFO_AFTER;INFO_AFTER=null;if(f)setTimeout(f,0) };
/** 說明視窗的欄位格式。 */
const ik=(k,v)=>v?'<div class="ik">'+k+'</div><div class="iv">'+esc(v)+'</div>':'';
/** 官階名稱的簡稱（「一階·小吏」→「一階」）。 */
const rankShort=t=>t.split(/[\u30FB\u00B7]/)[0];
/** 官吏職位說明內容（職掌、能辦的請託、升遷等；請託由請託表產生，見 posFavors）。 */
function posInfoHtml(id){
  const p=OFF_POS[id];if(!p)return '<div class="notice">'+UT('pos.none')+'</div>';
  const sys=OFFICIALS.systems[p.court],rk=RANK_INFO[p.rank];
  const nm=x=>OFF_POS[x]?UT('pos.next',{t:OFF_POS[x].title,r:rankShort(RANK_INFO[OFF_POS[x].rank].title)}):x;
  const tm=TOUR_MONTH[p.court];
  return '<div class="small"><span class="tag '+COURTS[p.court].cls+'">'+COURTS[p.court].name+'</span> <span class="tag gold">'+esc(rk.title)+'</span></div>'
   +ik(UT('pos.dept'),UT('pos.deptVal',{a:sys.name,b:sys.department}))+ik(UT('pos.duty'),p.duties)+(p.court!=='region'?ik(UT('pos.seat'),p.rank>=5?UT('pos.touring',{m:[tm,tm+3,tm+6,tm+9].join(NAMES_SEP)}):UT('pos.resident')):'')+ik(UT('pos.power'),rk.influence)+ik(UT('pos.merchant'),sys.merchant_interaction)
   +posFavorsHtml(id)+ik(UT('pos.promote'),(p.promotes_to||[]).map(nm).join(NAMES_SEP)||UT('pos.top'))+ik(UT('pos.cond'),p.promotion_conditions)
   +'<div class="ik">'+UT('pos.pay')+'</div><div class="iv">'+UT('pos.salary',{n:rk.salary_koku})+'</div>';
}
/** 顯示單一官吏職位說明。 */
ACT.posInfo=el=>{const p=OFF_POS[el.dataset.id];UI.pushInfo(UT('pos.title',{t:p?p.title:''}),posInfoHtml(el.dataset.id))};
/** 顯示職位一覽。 */
ACT.posList=()=>{
  let h='<div class="tiny muted">'+UT('pos.listLead')+'</div>';
  Object.keys(COURTS).forEach(ct=>{const sys=OFFICIALS.systems[ct];h+='<div class="ik" style="font-size:15px">'+UT('pos.listSys',{c:COURTS[ct].name,d:esc(sys.department)})+'</div><div class="tiny muted">'+esc(sys.core_function)+'</div>'+sys.positions.map(p=>'<div class="irow" data-act="posInfo" data-id="'+p.id+'"><b>'+esc(p.title)+'</b> <span class="tag gold">'+rankShort(RANK_INFO[p.rank].title)+'</span></div>').join('')});
  UI.showInfo(UT('pos.listTitle'),h);
};
/** 顯示貿易物品說明（資料來自 COMM_INFO，以物品代號為鍵）。 */
ACT.commInfo=el=>{
  const n=el.dataset.n,c=COMM_MAP[n],i=COMM_INFO[n];if(!c||!i)return;
  UI.showInfo(UT('ci.title',{n:c.short}),'<div class="small"><span class="tag">'+NM('kind',c.kind)+'</span> <span class="tag gray">'+esc(i.origin_type)+'</span>'+(c.flam?' <span class="tag red">'+UT('mk.flam')+'</span>':'')+'</div>'
   +ik(UT('ci.sys'),i.system_name)+ik(UT('ci.sysDesc'),i.system_desc)+ik(UT('ci.full'),i.name)+ik(UT('ci.unit'),i.unit)+'<div class="ik">'+UT('ci.base')+'</div><div class="iv">'+UT('ci.baseVal',{p:fmt1(c.base),d:(decayNow(c)*100).toFixed(1)})+(ODDS.spoil.amp[n]?UT('ci.spoilSeason'):'')+'</div>'
   +ik(UT('ci.cap'),UT('ci.capVal',{s:capOf(n,'sea'),l:capOf(n,'land')}))+ik(UT('ci.regions'),(i.primary_regions||[]).join(NAMES_SEP))+ik(UT('ci.season'),i.seasonal_traits)+ik(UT('ci.vol'),i.price_volatility)+ik(UT('ci.demand'),i.demand_strata)+ik(UT('ci.decay'),i.decay_rate));
};
/** 物品旁的『ⓘ說明』按鈕。 */
const infoBtn=n=>'<span class="ibtn" data-act="commInfo" data-n="'+esc(n)+'">'+UT('ci.btn')+'</span>';

/* ---------- 出貨預設＝本期有效協議配額；未按「出貨」，推進一旬時自動出貨 ---------- */
/** 某物品本旬的預定出貨量：參加協議時預設為穩定供貨線的九成／七成；未參加時為穩定供貨線。不超過庫存，可被滑桿覆蓋（存在 G.plan）。 */
/** 停賣鎖（第二百九十九節）：鎖住的貨每旬預設出貨 0；只有出貨量是 0 時才能上鎖。G.shipLock={貨:true}。 */
const shipLocked=name=>!!(G&&G.shipLock&&G.shipLock[name]);
/** 開局（含遷居後的新城）：本業奢侈品預設停賣。 */
function shipLockInit(){G.shipLock={};ownComms().forEach(c=>{if(c.luxury)G.shipLock[c.name]=true})}
ACT.shipLock=()=>{const n=UI.s.focus;if(!n)return;G.shipLock=G.shipLock||{};
  if(shipLocked(n)){delete G.shipLock[n];G.plan=G.plan||{};delete G.plan[n];toast(MSG('shipLock.off',{n:COMM_MAP[n].short}))}
  else{if(planOf(n)>0){toast(MSG('shipLock.need'));return}G.shipLock[n]=true;G.plan=G.plan||{};G.plan[n]=0;toast(MSG('shipLock.on',{n:COMM_MAP[n].short}))}
  sfx.tap();renderMarket()};
/** 出貨區的停賣鈕與說明：出貨量是 0 或已鎖住時才出現。 */
function shipLockHtml(name,ship){
  if(!tradeOK(name))return '<div class="tiny" style="margin-top:4px;color:#6b6370">'+UT('mk.lockBuyOnly')+'</div>';   // 沒有交易許可：只能進貨囤著
  if(sakeBanned(name))return '<div class="tiny" style="margin-top:4px;color:#b3261e">'+UT('sake.banNote',{t:sakeBanLeft()})+'</div>';   // 禁酒令期間不能出貨
  const L=shipLocked(name);if(!L&&ship>0)return '';
  const c=COMM_MAP[name],m=G.mk[name],burst=c.luxury&&m&&m.lux&&m.lux.ph==='burst';
  const note=L?UT(burst?'mk.lock.burst':c.luxury?'mk.lock.lux':'mk.lock.warn'):UT('mk.lock.hint');
  return '<div class="row" style="margin-top:4px;gap:6px;justify-content:flex-start;align-items:center"><button class="pixel-btn btn-sm'+(L?' btn-gold':'')+'" data-act="shipLock">'+UT(L?'btn.shipUnlock':'btn.shipLock')+'</button><span class="tiny" style="color:'+((L&&!c.luxury)||burst?'#b3261e':'#6b6370')+'">'+note+'</span></div>';
}
function planOf(name){
  if(shipLocked(name)||sakeBanned(name)||!tradeOK(name)){G.plan=G.plan||{};G.plan[name]=0;return 0}   // 停賣鎖；禁酒令；沒有交易許可只能買不能賣   // 停賣鎖；禁酒令（34_industry.js〔sake〕）
  const have=kakeFree(name);G.plan=G.plan||{};       // 定約掛賣保留的貨不能出貨（31_trips.js〔kake〕）
  if(G.plan[name]===undefined)G.plan[name]=Math.min(quotaOf(name),have);   // 預設照本旬配額
  return clamp(G.plan[name],0,have);
}
/** 【穩定供貨線】本城該物品需求 × 你的市佔率，四捨五入（可以是 0：冷門奢侈品在小城常如此）。出貨量達此線才算穩定供貨；0 的貨不列入判定。 */
function supplyLine(name){if(sakeBanned(name))return 0;if(monoItem(name))return Math.max(0,Math.round(G.mk[name].D||0));const sh=((G.share&&G.share.me)||0.05)+suspBonus();return Math.max(0,Math.round((G.mk[name].D||0)*sh*supplyCut()))}   // 專賣＝本城全部需求；株札暫扣的份額轉給你（29_favors.js〔favor8〕）
/** 推進一旬前，對本旬沒按『出貨』的物品自動按預定量出貨，並清空本旬計畫。 */
function autoShip(log){
  G.sold=G.sold||{};G.plan=G.plan||{};
  const rep={rev:0,ship:[],ret:[],market:[],marketDate:dateStr(),fame:0,publicSpend:Object.assign({},G.publicSpend||{})};
  G.publicSpend={};
  const own=mkTrade();let short=[],squeeze=[],judged=0,allMet=true;          // 未取得交易許可的貨不算進穩定供貨線
  G.shipQuota={};mkComms().forEach(c=>{G.shipQuota[c.name]=quotaOf(c.name)});   // 出貨當下的配額：違約判定（evalCartel）在日期前進後才做，專賣株、株札暫扣剛好到期時不能改用到期後的配額
  own.forEach(c=>{
    const quota=quotaOf(c.name),have=G.inv[c.name]||0;
    const q=planOf(c.name);let shipped=0;
    if(q>0){
      const cap=shipCap(c.name),sellQ=Math.min(q,cap),ret=q-sellQ;
      if(sellQ>0){const r=sellGoods(c.name,sellQ);if(r.ok){shipped=sellQ;rep.rev+=r.revenue;rep.ship.push({n:c.short,q:sellQ,rev:r.revenue})}}
      if(ret>0){
        const exact=ret*ODDS.shipReturn.loss,loss=Math.min(ret,Math.floor(exact)+(rnd()<(exact%1)?1:0));
        if(loss>0)stockTake(c.name,loss,false);
        rep.ret.push({n:c.short,ret,loss});
      }
    }
    /* 穩定供貨線＝本城需求 × 你的市佔率；出貨量沒達到就算未能穩定供貨。
       已參加協議、配額低於供貨線、而你已出到配額（含超賣）＝同業壓貨波及（刻意保留的守約代價，旬報另列）；其餘（含未參加協議）＝出貨不足 */
    const line=c.luxury||tradeGrace(c.name)?0:supplyLine(c.name);if(line>0)judged++;   // 奢侈品不計入穩定供貨的判定（第二百七十五節）；許可剛下來的前三旬不判（第三百一十二節）
    if(line>0&&shipped<line){(guildMember()&&quota<line&&shipped>=quota?squeeze:short).push(c.short);allMet=false}   // 未參加協議沒有配額約束，一律算出貨不足
  });
  /* 穩定供貨：全部商品出貨量達穩定供貨線 → 知名度 +1～3；有商品未達 → -1～3 */
  if(short.length||squeeze.length){rep.fame=-(1+Math.floor(rnd()*3));rep.short=short;rep.squeeze=squeeze}   // 兩種扣分相同
  else if(allMet&&judged>0)rep.fame=1+Math.floor(rnd()*3);   // 沒有任何一項貨的供貨線 ≥1：這一旬不判定
  rep.supplyStable=judged>0&&allMet;               // 全品項達線才記為穩定供貨旬（壓力的「供貨不穩」用；季度人口改看全城滿足比例，第二百四十八節）
  const stableUp=rep.fame>0;
  if(rep.fame>0){const f0=G.fame||0;rep.fame=Math.round(Math.max(0,Math.min(rep.fame,ODDS.fame.gate-f0))*10)/10;if(!rep.fame)rep.fameGate=true}   // 穩定供貨是小事件：到門檻（125）就不再加
  if(rep.fame)setFame((G.fame||0)+rep.fame);
  if(stableUp){G.mybias=Math.min(4,(G.mybias||1)*(1+0.01*rep.fame*(typeof sgGrowMul==='function'?sgGrowMul():1)));rep.shareUp=true}   // 穩定供貨：市佔率微幅增加
  if(rep.ship.length){const t=NEWS('autoShip.1',{rev:rep.ship.map(x=>x.n+'×'+x.q+UT('mk.revParen',{a:fmt(x.rev)})).join(NAMES_SEP)});log.push(t);pushNews(t)}
  if(rep.ret.length){const t=NEWS('autoShip.ret',{items:rep.ret.map(x=>NEWS('autoShip.retItem',{n:x.n,r:x.ret,l:x.loss?NEWS('autoShip.retLoss',{l:x.loss}):''})).join(NAMES_SEP)});log.push(t);pushNews(t)}
  markShipOk();                                    // 市佔修正：本旬出貨是否達配額一半（11_market.js 的 shareAdjust）
  TURNRP=rep;
  delete G.lastShip;delete G.lastBuy;              // 舊存檔：大番頭延續的數字不再使用
  G.plan={};G.sold={};
}

/* ---------- 拉霸兩側的加減鈕：每按一下照拉霸的單位加減（進出貨 1 單位、委託金 50 兩）；按住約半秒後連續加減 ---------- */
/** 把拉霸包成「［－］拉霸［＋］」；decOff／incOff＝初始是否變灰。 */
function stepRow(input,id,decOff,incOff){
  const b=(d,off)=>'<button class="pixel-btn btn-sm step-btn" style="min-width:36px" data-step="'+id+'" data-d="'+d+'" '+(off?'disabled':'')+'>'+UT(d<0?'step.dec':'step.inc')+'</button>';
  return '<div class="row step-row" style="gap:6px;align-items:center">'+b(-1,decOff)+input.replace('type="range"','type="range" style="flex:1;min-width:0"')+b(1,incOff)+'</div>';
}
/** 依拉霸目前的值與上下限，更新兩側按鈕是否可按。 */
function stepSync(){
  document.querySelectorAll('.step-row').forEach(row=>{
    const inp=row.querySelector('input[type=range]');if(!inp)return;const v=+inp.value;
    row.querySelectorAll('[data-step]').forEach(bt=>{bt.disabled=inp.disabled||(+bt.dataset.d<0?v<=+inp.min:v>=+inp.max)});
  });
}
/** 加減一格：改拉霸的值並觸發原本的 input 處理。 */
function stepOnce(bt){
  const inp=document.getElementById(bt.dataset.step);if(!inp||inp.disabled)return false;
  const st=+inp.step||1,nv=Math.max(+inp.min,Math.min(+inp.max,+inp.value+st*(+bt.dataset.d)));
  if(nv===+inp.value)return false;
  inp.value=nv;inp.dispatchEvent(new Event('input',{bubbles:true}));inp.dispatchEvent(new Event('change',{bubbles:true}));return true;   // change：讓 data-chg 的拉霸記下新值
}
let STEP_T=null;
const stepStop=()=>{if(STEP_T){clearTimeout(STEP_T);clearInterval(STEP_T);STEP_T=null}};
document.addEventListener('pointerdown',e=>{
  const bt=e.target.closest('[data-step]');if(!bt||bt.disabled)return;
  e.preventDefault();stepStop();if(!stepOnce(bt))return;sfx.tap&&sfx.tap();
  STEP_T=setTimeout(()=>{STEP_T=setInterval(()=>{const b2=document.querySelector('[data-step="'+bt.dataset.step+'"][data-d="'+bt.dataset.d+'"]');if(!b2||!stepOnce(b2))stepStop()},80)},450);
});
['pointerup','pointercancel','pointerleave','blur'].forEach(ev=>document.addEventListener(ev,stepStop,true));
/** 拉霸的「最低門檻」吸附（data-snap）：介於 0 與門檻之間時，往上拉跳到門檻，往下拉回到 0。 */
function snapVal(el){
  const v=+el.value,sn=+(el.dataset.snap||0),pv=+(el.dataset.prev||0);
  return sn&&v>0&&v<sn?(pv>=sn?0:sn):v;
}
/* ---------- 拉霸的統一樣式（第二百九十節）：細圓角軌道、紅色圓鈕；拉到的部分紅色、其餘淺色（出貨拉霸另有配額色，見 shipBarSync） ---------- */
const RANGE_THUMB=18,RANGE_BG='#ddd5c4';
/** 軌道上第 x%（0～100）的位置，照拉霸鈕中心換算。 */
const rangeAt=x=>'calc('+(RANGE_THUMB/2)+'px + (100% - '+RANGE_THUMB+'px) * '+(x/100).toFixed(4)+')';
/** 依目前數值重畫一支拉霸的填色。 */
function rangeFill(el){
  if(!el||el.type!=='range')return;if(el.id==='slider-ship'){shipBarSync();return}
  const lo=+el.min||0,hi=+el.max||100,p=hi>lo?clamp((+el.value-lo)/(hi-lo)*100,0,100):0,c=el.disabled?'#b9b2a6':'var(--red)';
  el.style.background='linear-gradient(to right,'+c+' 0 '+rangeAt(p)+','+RANGE_BG+' '+rangeAt(p)+' 100%)';
}
const rangeFillAll=()=>document.querySelectorAll('input[type=range]').forEach(rangeFill);
/** 畫面重繪、面板與說明視窗打開時，新出現的拉霸也上色，並將系統 Emoji 換成和風 SVG 圖示。 */
{let pend=false;new MutationObserver(()=>{if(pend||WA_BUSY)return;pend=true;requestAnimationFrame(()=>{pend=false;rangeFillAll();waIconify()})}).observe(document.documentElement,{childList:true,subtree:true})}
/** 拉動時即時更新旁邊的數字（data-lbl＝顯示元素 id；data-unit＝含 # 的單位格式）。 */
function rangeLabel(el){
  const id=el.dataset.lbl;if(!id)return;const t=document.getElementById(id);if(!t)return;
  const v=snapVal(el),u=el.dataset.unit;t.textContent=u?u.replace('#',fmt(v)):String(v);
}
document.addEventListener('input',e=>{if(e.target&&e.target.type==='range'){stepSync();rangeLabel(e.target);rangeFill(e.target)}});

/* ═════ [wa_icons] ═════ */
/* ======================= 和風木版 SVG 圖示系統 =======================
 * 將畫面中的系統 Emoji 自動替換為統一風格的 16×16 和風木版／朱印 SVG。
 * 只處理一般文字節點，略過輸入框、下拉選單、畫布與已替換的圖示節點。 */
var WA_BUSY=false;
const WA_SVG={
  '🏮':'<rect x="6" y="1" width="4" height="2" fill="#2b211d"/><rect x="4" y="3" width="8" height="9" rx="3" fill="#c0392b" stroke="#2b211d" stroke-width="1.2"/><path d="M4.5 6h7M4.5 9h7" stroke="#f5d08a" stroke-width="1"/><rect x="6" y="12" width="4" height="2" fill="#2b211d"/><path d="M8 14v1.5" stroke="#c0392b" stroke-width="1.2"/>',
  '⚙️':'<circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="2.4 1.5"/><circle cx="8" cy="8" r="2.2" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  '📈':'<path d="M2 13V3M2 13h12" stroke="currentColor" stroke-width="1.4" fill="none"/><path d="M4 10.5l3-3 2.5 2L13.5 5" stroke="#e5a93b" stroke-width="1.6" fill="none" stroke-linecap="square"/><path d="M11 5h2.5v2.5" stroke="#e5a93b" stroke-width="1.4" fill="none"/>',
  '🚪':'<rect x="2.5" y="2" width="11" height="12" fill="#d9c39b" stroke="#2b211d" stroke-width="1.3"/><path d="M8 2v12M2.5 6h11M2.5 10h11" stroke="#5a3f28" stroke-width="1"/><rect x="6.2" y="7.2" width="1.2" height="1.8" fill="#2b211d"/><rect x="8.6" y="7.2" width="1.2" height="1.8" fill="#2b211d"/>',
  '🏛️':'<path d="M1.5 6L8 2.2 14.5 6z" fill="#323d4a" stroke="#1a1612" stroke-width="1"/><rect x="2.5" y="6" width="11" height="1.5" fill="#9b2c3a"/><path d="M4 7.5v5.5M8 7.5v5.5M12 7.5v5.5" stroke="#3b2a1d" stroke-width="1.6"/><rect x="1.5" y="13" width="13" height="1.8" fill="#4a443e"/>',
  '🌸':'<g fill="#e38297" stroke="#8a2c44" stroke-width=".7"><circle cx="8" cy="4.2" r="2.5"/><circle cx="11.6" cy="6.8" r="2.5"/><circle cx="10.2" cy="11" r="2.5"/><circle cx="5.8" cy="11" r="2.5"/><circle cx="4.4" cy="6.8" r="2.5"/></g><circle cx="8" cy="8" r="1.7" fill="#f5d061"/>',
  '🏯':'<path d="M3 7l5-3 5 3z" fill="#2c3744" stroke="#1a1612" stroke-width=".9"/><rect x="4.5" y="7" width="7" height="2.6" fill="#f0e6d2" stroke="#1a1612" stroke-width=".8"/><path d="M1.5 11.2L8 8.6l6.5 2.6z" fill="#2c3744" stroke="#1a1612" stroke-width=".9"/><rect x="3" y="11.2" width="10" height="3.2" fill="#e6dac2" stroke="#1a1612" stroke-width=".8"/><path d="M6.5 14.4v-2.2h3v2.2" fill="#4b3428"/>',
  '⛵':'<path d="M8 2v9.5" stroke="#4b3428" stroke-width="1.3"/><path d="M4 4.5h8l-.8 5.8H4.8z" fill="#f4ece1" stroke="#2b211d" stroke-width="1"/><path d="M4.5 7.4h7" stroke="#9b2c3a" stroke-width="1"/><path d="M2 11.5h12l-1.8 2.8H3.8z" fill="#6d4b32" stroke="#2b211d" stroke-width="1"/>',
  '🏺':'<rect x="6" y="2" width="4" height="1.8" fill="#8b4d2f" stroke="#2b211d" stroke-width=".9"/><path d="M6.2 3.8L4 6.5c-.8 1.5-.6 4.8.8 6.2.8.8 5.6.8 6.4 0 1.4-1.4 1.6-4.7.8-6.2L9.8 3.8z" fill="#b86b3f" stroke="#2b211d" stroke-width="1"/><path d="M4.3 8.2h7.4" stroke="#e8dcc4" stroke-width="1"/>',
  '🧳':'<path d="M2 8.5Q8 2.5 14 8.5z" fill="#d4b068" stroke="#4b3428" stroke-width="1.1"/><path d="M5 8.5c0 2.6 1.3 4.5 3 4.5s3-1.9 3-4.5" fill="none" stroke="#9b2c3a" stroke-width="1.3"/><circle cx="8" cy="5.5" r="1" fill="#4b3428"/>',
  '🧺':'<path d="M5 6.5c0-2.5 6-2.5 6 0" fill="none" stroke="#5a3f28" stroke-width="1.3"/><path d="M2.5 6.5h11l-1.5 6.8H4z" fill="#d2a860" stroke="#4b3428" stroke-width="1.1"/><path d="M3.5 9.5h9M6 6.5v6.8M10 6.5v6.8" stroke="#7a5428" stroke-width=".8"/>',
  '📊':'<rect x="2" y="3" width="12" height="10" rx="1" fill="#e8d6b3" stroke="#2b211d" stroke-width="1.2"/><path d="M2.5 6.8h11" stroke="#2b211d" stroke-width="1.2"/><path d="M5 3.5v9M8 3.5v9M11 3.5v9" stroke="#7a5a38" stroke-width=".9"/><circle cx="5" cy="5" r="1.1" fill="#9b2c3a"/><circle cx="8" cy="9" r="1.1" fill="#2b211d"/><circle cx="11" cy="11" r="1.1" fill="#2b211d"/><circle cx="5" cy="10.5" r="1.1" fill="#2b211d"/>',
  '🗺️':'<path d="M2 3.5l4-1 4 1 4-1v10l-4 1-4-1-4 1z" fill="#efe2c4" stroke="#2b211d" stroke-width="1.1"/><path d="M6 2.5v10M10 3.5v10" stroke="#9e8762" stroke-width=".9"/><path d="M4 9.5q3-3.5 8-1.5" fill="none" stroke="#9b2c3a" stroke-width="1.2" stroke-dasharray="2 1"/>',
  '📜':'<rect x="3.5" y="2.2" width="9" height="11.6" fill="#f3e7cc" stroke="#2b211d" stroke-width="1.1"/><rect x="2" y="2" width="12" height="2" rx=".8" fill="#8b5a2b" stroke="#2b211d" stroke-width=".9"/><rect x="2" y="12" width="12" height="2" rx=".8" fill="#8b5a2b" stroke="#2b211d" stroke-width=".9"/><path d="M5.5 6h5M5.5 8.2h5M5.5 10.4h3.5" stroke="#5c4936" stroke-width="1"/>',
  '🔒':'<path d="M5.2 7V5a2.8 2.8 0 0 1 5.6 0v2" fill="none" stroke="#3a342d" stroke-width="1.5"/><rect x="3.2" y="7" width="9.6" height="7" rx="1" fill="#6b5c49" stroke="#1a1612" stroke-width="1.1"/><circle cx="8" cy="10.2" r="1.1" fill="#f4ece1"/><path d="M8 11v1.6" stroke="#f4ece1" stroke-width="1"/>',
  '👑':'<path d="M2 12L3.5 5l3 3.2L8 4l1.5 4.2 3-3.2L14 12z" fill="#e5b83b" stroke="#4b3412" stroke-width="1.1"/><rect x="2.5" y="12" width="11" height="2" fill="#9b2c3a" stroke="#4b3412" stroke-width=".9"/>',
  '📦':'<rect x="2.5" y="3.5" width="11" height="9.5" fill="#c99c5e" stroke="#2b211d" stroke-width="1.1"/><path d="M2.5 7h11M8 3.5v9.5" stroke="#5e3e20" stroke-width="1.1"/>',
  '🐎':'<path d="M3 13l1.2-4.5L6.5 7l2.5-3.2 2.2.8 1.5 2-1.5 1.2-1.4-.5-.8 2 2.4 1 .8 2.7h-1.6l-.6-1.8H6.5L5.2 13z" fill="#6b4428" stroke="#2b211d" stroke-width=".9"/>',
  '✉️':'<rect x="2" y="3.5" width="12" height="9" fill="#f5ecd8" stroke="#2b211d" stroke-width="1.1"/><path d="M2.5 4l5.5 4.5L13.5 4" fill="none" stroke="#5a4532" stroke-width="1.1"/><circle cx="8" cy="8.5" r="1.4" fill="#b3261e"/>',
  '🔥':'<path d="M8 1.8c2.2 2.8 4.4 4.8 4.4 7.6A4.4 4.4 0 0 1 3.6 9.4C3.6 6.8 5.2 5 6.4 3.6c0 1.4.8 2 1.2 2.2-.2-1.4.1-2.8.4-4z" fill="#d94e2a" stroke="#4a160c" stroke-width="1"/><path d="M8 7c1 1.2 1.8 2 1.8 3.2a1.8 1.8 0 0 1-3.6 0c0-1 .7-2 1.8-3.2z" fill="#f5c94c"/>',
  '⚔️':'<path d="M3 13L12.5 3.5M13 13L3.5 3.5" stroke="#495360" stroke-width="1.6" stroke-linecap="round"/><path d="M4.5 9.5l2 2M11.5 9.5l-2 2" stroke="#c89a2c" stroke-width="1.6"/>',
  '⛩️':'<path d="M1.5 4.2Q8 2.2 14.5 4.2v1.6H1.5z" fill="#b3261e" stroke="#3a1210" stroke-width=".8"/><rect x="2.5" y="7" width="11" height="1.4" fill="#b3261e"/><path d="M4.5 5.8V14M11.5 5.8V14" stroke="#b3261e" stroke-width="1.8"/>',
  '♨️':'<path d="M5 7.5c-.8-1.4.8-2.6 0-4M8 7.5c-.8-1.4.8-2.6 0-4M11 7.5c-.8-1.4.8-2.6 0-4" fill="none" stroke="#c0392b" stroke-width="1.3" stroke-linecap="round"/><ellipse cx="8" cy="11.5" rx="5.5" ry="2.4" fill="none" stroke="#c0392b" stroke-width="1.4"/>',
  '⚖️':'<path d="M8 2.5v11M4.5 13.5h7M3 5.2h10" stroke="#3b2f24" stroke-width="1.3"/><path d="M3.5 5.2l-1.5 4h3zM12.5 5.2l-1.5 4h3z" fill="#d9b24c" stroke="#3b2f24" stroke-width=".9"/>',
  '💰':'<ellipse cx="8" cy="8.2" rx="4.2" ry="5.8" fill="#e5b83b" stroke="#5a3c08" stroke-width="1.2"/><path d="M5.5 6.5h5M5.5 9.8h5" stroke="#8a5a08" stroke-width="1"/>',
  '🍶':'<path d="M6.6 2h2.8v2.4L11.5 7c.8 1.5.5 5-.6 6.2H5.1C4 12 3.7 8.5 4.5 7l2.1-2.6z" fill="#f0e7d5" stroke="#2b211d" stroke-width="1"/><path d="M4.5 8.8h7" stroke="#2a4a78" stroke-width="1.2"/>',
  '⚠️':'<path d="M8 2.2l6 11.2H2z" fill="#e5a93b" stroke="#2b211d" stroke-width="1.1"/><path d="M8 6.2v3.6" stroke="#9b2c3a" stroke-width="1.6"/><circle cx="8" cy="11.6" r=".9" fill="#9b2c3a"/>',
  '⭐':'<path d="M8 1.8l1.9 4 4.3.6-3.1 3 .7 4.3L8 11.7 4.2 13.7l.7-4.3-3.1-3 4.3-.6z" fill="#e5b83b" stroke="#6e4b0e" stroke-width=".9"/>'
};
const WA_KEYS=Object.keys(WA_SVG).sort((a,b)=>b.length-a.length);
const WA_RE=new RegExp('('+WA_KEYS.map(k=>k.replace(/[-\/\\^$*+?.()|[\]{}]/g,'\\$&').replace(/\uFE0F/g,'\\uFE0F?')).join('|')+')','g');
const WA_LOOKUP={};
WA_KEYS.forEach(k=>{WA_LOOKUP[k]=WA_SVG[k];WA_LOOKUP[k.replace(/\uFE0F/g,'')]=WA_SVG[k]});
const WA_SKIP=new Set(['SCRIPT','STYLE','INPUT','TEXTAREA','SELECT','OPTION','CANVAS','SVG','TITLE']);
/** 將指定容器內的文字節點 Emoji 替換成和風 SVG 圖示。 */
function waIconify(root){
  const el=root||document.getElementById('game-app');if(!el||WA_BUSY)return;
  WA_BUSY=true;
  try{
    const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,null,false),nodes=[];
    let n;while((n=w.nextNode())){
      const p=n.parentNode;if(!p||WA_SKIP.has(p.tagName)||(p.classList&&p.classList.contains('wa-ic')))continue;
      if(n.nodeValue&&WA_RE.test(n.nodeValue))nodes.push(n);
      WA_RE.lastIndex=0;
    }
    nodes.forEach(t=>{
      const s=t.nodeValue;WA_RE.lastIndex=0;
      const frag=document.createDocumentFragment();let last=0,m;
      while((m=WA_RE.exec(s))){
        if(m.index>last)frag.appendChild(document.createTextNode(s.slice(last,m.index)));
        const svg=WA_LOOKUP[m[0]]||WA_LOOKUP[m[0].replace(/\uFE0F/g,'')];
        if(svg){
          const sp=document.createElement('span');sp.className='wa-ic';sp.setAttribute('aria-hidden','true');
          sp.innerHTML='<svg viewBox="0 0 16 16">'+svg+'</svg>';
          frag.appendChild(sp);
        }else frag.appendChild(document.createTextNode(m[0]));
        last=m.index+m[0].length;
      }
      if(last<s.length)frag.appendChild(document.createTextNode(s.slice(last)));
      if(t.parentNode)t.parentNode.replaceChild(frag,t);
    });
  }finally{WA_BUSY=false}
}
window.addEventListener('DOMContentLoaded',()=>setTimeout(()=>waIconify(),0));
