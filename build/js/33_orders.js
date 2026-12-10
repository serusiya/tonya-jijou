/* ═════ [patron] ═════ */
'use strict';
/* ★檔案總覽：貴人訂貨（奢侈品的訂單；DESIGN_NOTES 第二百六十九、二百七十五節）
 * - 奢侈品照舊在相場（冷熱循環、地板價不變），另外有大官貴人的訂單，是「一賣吃三年」的主要來源。
 * - 誰會訂：本城三系四階以上官員（巡迴的五、六階只在來城那個月），以及番付身代欄上榜的旅商（大關約當六階、關脇與小結五階、前頭四階）；
 *   好感 80 以上、不是仇人才找你；只訂你有交易許可的本業奢侈品。
 * - 什麼時候：本城節慶與歲末（12 月下旬）兩段；交貨在節慶當旬或 12 月下旬那一次推進，訂單在交貨前約兩個月到一個月之間上門（回府時事件）。
 * - 份量：四階 1～2 件、五階 2～3 件、六階 3～5 件；每三到五年挑一段「大年」，件數加倍。開價基準價 2.5～3.5 倍，接下時說定。
 * - 同時最多八張（含還沒回覆的上門），每位貴人一季一張。由本店負責交貨：列在相場「📦 合約」卡，可以提早填貨；不算本城出貨。
 * - 交齊：現款入帳、對方好感 +10、知名度 +2～3（中事件）；旅商的轉手利潤記進他的身代。交不齊：失約，好感 −30、知名度 −2。
 * - 狀態 G.patron={y,seasons:[{k,due,from,to,big,asked:{}}],bigY,bigK,orders:[{id,cid,name,qty,unit,due,filled,k}]}；數值 ODDS.patron；
 *   台詞 LINES.patron；文字 pt.*（04_ui_text）；新聞 pt.*（06_news）。每旬 patronTick（advanceTurn，upkeep 之後）。 */
const PT=()=>ODDS.patron;
const ptState=()=>G.patron||(G.patron={y:null,seasons:[],bigY:G.year+rint(PT().bigEvery[0],PT().bigEvery[1]),bigK:null,orders:[]});
const ptOrders=()=>ptState().orders;
/** 某年月旬的旬數。 */
const ptTurnOf=(y,m,c)=>G.turn+(y-G.year)*36+(m-G.month)*3+(c-G.cycle);
/** 能接單的奢侈品（本業、有交易許可）。 */
const ptGoods=()=>tradeComms().filter(c=>c.luxury).concat(goyoComms());   // 帝都御用品也接（第三百三十四節）
/** 排今年與明年的兩段（節慶、歲末）：一月的節慶要在前一年就排，上門期才來得及。 */
function ptPlan(){
  const S=ptState(),P=PT();if(S.y===G.year)return;
  S.y=G.year;S.seasons=S.seasons.filter(x=>x.due>G.turn);
  const f=homeCity().special_festival;
  [G.year,G.year+1].forEach(y=>{
    const L=[];
    if(f&&f.month&&f.cycle)L.push({k:'fest',due:ptTurnOf(y,f.month,f.cycle)+1});
    L.push({k:'year',due:ptTurnOf(y,12,3)+1});
    if(S.bigY===y&&!S.bigK)S.bigK=pick(L).k;
    L.forEach(x=>{if(x.due-1<=G.turn||S.seasons.some(z=>z.due===x.due))return;S.seasons.push({k:x.k,y,due:x.due,from:x.due-1-P.lead[1],to:x.due-1-P.lead[0],big:S.bigY===y&&S.bigK===x.k,asked:{}})});
  });
}
/** 貴人的份量等級（4～6）；不是貴人回傳 0。 */
function ptTier(cid){
  const n=npc(cid);if(!n||!alive(cid)||n.cityId!==G.cityId||jailed(n))return 0;
  if(n.role==='official'&&n.pos&&CITY_COURTS.includes(n.pos.court)&&n.pos.rank>=4)return touring(n)&&!tourHere(n)?0:Math.min(6,n.pos.rank);
  if(n.role==='guest'&&!n.hired){const B=bzLast(),row=B&&B.w&&B.w.find(r=>r.k===cid);if(row)return row.i===0?6:row.i<=2?5:4}
  return 0;
}
/** 這一季會找你的貴人。 */
function ptBuyers(){
  const C=new Set();Object.values(G.world.npcs).forEach(n=>{if(n.cityId===G.cityId&&(n.role==='official'||n.role==='guest'))C.add(n.cid)});
  return [...C].filter(cid=>{const r=G.rel[cid];return r&&r.aff>=PT().aff&&!isEnemy(cid)&&ptTier(cid)>0});
}
/** 還沒交貨的單＋還沒回覆的上門。 */
const ptBusy=()=>ptOrders().length+homeQ().filter(e=>e.type==='patron'&&e.turn===G.turn).length;
/** 開一張單（份量、開價照當下）。 */
function ptOffer(cid,S){
  const P=PT(),cs=ptGoods();if(!cs.length)return null;
  const c=pick(cs),t=ptTier(cid),r=P.qty[t];if(!r)return null;
  let q=rint(r[0],r[1]);if(S.big)q*=P.bigMult;
  const unit=Math.round(c.base*(P.price[0]+rnd()*(P.price[1]-P.price[0]))*10)/10;
  return {cid,name:c.name,qty:q,unit,due:S.due,k:S.k,big:!!S.big};
}
/** 每旬：排程、上門、交貨。 */
function patronTick(log){
  if(!G||!G.world)return;
  ptPlan();const S0=ptState(),P=PT();
  // 交貨（到期那一次推進）
  S0.orders.filter(o=>o.due<=G.turn).forEach(o=>{
    S0.orders=S0.orders.filter(x=>x!==o);
    const have=Math.max(0,(G.inv[o.name]||0)-kakeHeld(o.name)),c=COMM_MAP[o.name],nm=nameOf(o.cid),r=R(o.cid);
    if(have>=o.qty){
      const rev=Math.round(o.qty*o.unit);stockTake(o.name,o.qty,false);
      if(o.goldPay){G.gold=(G.gold||0)+rev;if(G.bm){G.bm.vol=(G.bm.vol||0)+rev;if(typeof bmActive==='function')bmActive()}}
      else{G.silver+=rev;G.lastRev+=rev;G.life.peak=Math.max(G.life.peak,G.silver)}
      setAff(r,r.aff+P.doneAff);const f0=G.fame||0;addFame(rint(P.fame[0],P.fame[1]),'mid');const gf=Math.round(((G.fame||0)-f0)*10)/10;
      bzDeal(o.cid,Math.round(o.qty*(c.base*P.resell)),c.name);   // 旅商轉手的利潤記進他的身代（官員不記）
      logRel(o.cid,UT('pt.log.done',{g:c.short,q:o.qty,a:fmt(rev)}));
      const t=NEWS('pt.done',{n:nm,g:c.short,q:o.qty,a:fmt(rev),f:gf});pushNews(t);log.push(t);sfx.coin();
    }else{
      setAff(r,Math.max(0,r.aff-P.failAff));loseFame('patronFail');
      logRel(o.cid,UT('pt.log.fail',{g:c.short,q:o.qty}));
      const t=NEWS('pt.fail',{n:nm,g:c.short,q:o.qty,h:have,a:P.failAff});pushNews(t);log.push(t);sfx.bad();
    }
    o.filled=0;
  });
  S0.seasons=S0.seasons.filter(x=>x.due>G.turn);
  if(S0.bigK&&S0.bigY<=G.year&&!S0.seasons.some(x=>x.big)){S0.bigY=G.year+rint(P.bigEvery[0],P.bigEvery[1]);S0.bigK=null;S0.y=null}   // 大年那一段過了：排下一次（下一旬重排季程）
  // 上門（回府時事件）
  if(moving()||!ptGoods().length)return;
  S0.seasons.filter(x=>G.turn>=x.from&&G.turn<=x.to).forEach(S=>{
    if(S.big&&!S.told){S.told=true;const t=NEWS('pt.bigRumor');pushNews(t);log.push(t)}
    shuffle(ptBuyers()).forEach(cid=>{
      if(S.asked[cid]||ptBusy()>=P.max||!chance(P.p))return;
      const o=ptOffer(cid,S);if(!o)return;S.asked[cid]=true;queueHomeEvent({type:'patron',cid,o});
    });
  });
}
/* ---------- 上門的視窗 ---------- */
FACE_TITLE.patron='pt.ask.t';
FACE_EXT.patron=(e,name)=>{
  const o=e.o;if(!o||ptOrders().length>=PT().max||!tradeOK(o.name))return null;
  UI.s.ptOffer=o;const c=COMM_MAP[o.name],n=npc(o.cid),off=n&&n.role==='official';
  const when=UT(o.k==='fest'?'pt.when.fest':o.k==='fast'?'pt.when.fast':'pt.when.year',{f:(homeCity().special_festival||{}).name||''});
  return {line:TX(off?'patron.official':'patron.guest',{g:c.short,w:when}),effect:UT('pt.ask.eff',{g:c.short,q:o.qty,u:fmt1(o.unit),a:fmt(Math.round(o.qty*o.unit)),w:when,t:Math.max(1,o.due-1-G.turn)})+(o.goldPay?UT('bm.goldTag'):'')+(o.big?UT('pt.ask.big'):'')+stockRefTxt(o.name),   // 倉裡現有量（第三百四十七節）
    buttons:'<div class="grid2"><button class="pixel-btn btn-sm btn-gold" data-act="ptTake">'+UT('btn.ptTake')+'</button><button class="pixel-btn btn-sm" data-act="faceNext">'+UT('btn.ptPass')+'</button></div>'};
};
ACT.ptTake=()=>{
  const o=UI.s.ptOffer;UI.s.ptOffer=null;if(!o)return UI.hideInfo();
  if(ptOrders().length>=PT().max){toast(UT('pt.full'));return UI.hideInfo()}
  if(moving()){toast(UT('mv.noNew'));return UI.hideInfo()}
  const c=COMM_MAP[o.name];
  ptOrders().push(Object.assign({id:G.turn+'_'+Math.floor(rnd()*1e5),filled:0},o));
  logRel(o.cid,UT('pt.log.take',{g:c.short,q:o.qty}));
  toast(UT('pt.taken',{n:nameOf(o.cid),g:c.short,q:o.qty,t:Math.max(1,o.due-1-G.turn)}),4600);sfx.tap();UI.hideInfo();UI.render();
};
/* ---------- 接進合約卡（照上貢的做法：本店負責、可以提早填貨） ---------- */
{const _x=pactExtras;pactExtras=function(){const L=_x.apply(this,arguments);if(G&&G.patron)ptOrders().forEach(o=>{if(COMM_MAP[o.name])L.push({kind:'patron',ref:o,cid:o.cid,name:o.name,qty:o.qty,due:G.turn+1>=o.due})});return L}}

/* ═════ [govorder] ═════ */
'use strict';
/* ★檔案總覽：官府注文（只給礦產；DESIGN_NOTES 第二百七十八節）
 * - 平時小單：本城普請方、勘定方四階以上、好感 ≥60 的官員，每旬約一成二機會上門（回府時事件），同時最多一張。
 *   總值約 2,000～5,000 兩，三、四旬分批交（下一旬起每旬一批），價錢是接單當旬牌價加兩成。交完好感 +5。
 *   哪一旬交不齊就失約：該旬有多少交多少、照價入帳，好感 −30、知名度 −2，合約結束。
 * - 軍需大單（上貢類）：軍需事件那一次，約一半機會有一位普請方四階以上、好感 ≥60 的官員開口；一年最多兩張。
 *   每張總值依官階（四階約 8,000～15,000、五階 15,000～25,000、六階 25,000～40,000 兩），件數不超過本城需求的 12 倍（ODDS.gov.warCap，第三百五十二節）；
 *   開價依官階：四階基準價一倍六到兩倍（不低於平時牌價加兩成）、五階兩倍到兩倍四（不低於一倍半）、六階兩倍四到兩倍八（不低於一倍八）；四到六旬後一次交清。
 *   交齊：好感 +10、知名度 +2；交不齊：失約，好感 −30、知名度 −5。
 * - 兩種都由本店負責：不佔番頭、不受總資產限制、不算本城出貨、不加市佔；列在相場「📦 合約」卡（軍需單可以提早填貨）。
 * - 官員死去、關押或離城：他經手的單作廢，已交的照算。遷居籌備期間不上門。
 * - 狀態 G.gov={orders:[{id,kind:'govS'|'govW',cid,name,qty,unit,left?,start?,due?,filled}],war:{y,n},warT}；
 *   數值 ODDS.gov；台詞 LINES.gov；文字 gov.*（04_ui_text）；新聞 gov.*（06_news）。每旬 govTick（advanceTurn，patronTick 之後）。 */
const GV=()=>ODDS.gov;
const govOn=()=>!!(G&&G.sysKey==='mining');
const govState=()=>G.gov||(G.gov={orders:[],war:{y:G.year,n:0},warT:null});
const govOrders=()=>govState().orders;
/** 這位官員能不能下單：本城、在城（巡迴的只在來城時）、四階以上、好感夠、不是仇人；courts 指定官署。 */
function govOfficialOK(cid,courts){
  const n=npc(cid),r=G.rel[cid];
  if(!n||n.role!=='official'||!n.pos||!alive(cid)||jailed(n)||n.cityId!==G.cityId)return false;
  if(!courts.includes(n.pos.court)||n.pos.rank<GV().rank)return false;
  if(touring(n)&&!tourHere(n))return false;
  return !!(r&&r.aff>=GV().aff&&!isEnemy(cid));
}
const govOfficials=courts=>Object.values(G.world.npcs).filter(n=>govOfficialOK(n.cid,courts)).map(n=>n.cid);
/** 還在進行的單與還沒回覆的上門。 */
const govPending=k=>homeQ().filter(e=>e.type===k&&e.turn===G.turn).length;
const govHas=k=>govOrders().some(o=>o.kind===k)||govPending(k)>0;
/** 平時小單的開價。 */
function govSmallOffer(cid){
  const P=GV(),n=npc(cid),L=(P.smallGoods[n.pos.court]||[]).filter(k=>COMM_MAP[k]&&tradeOK(k));
  const turns=rint(P.smallTurns[0],P.smallTurns[1]),val=rint(P.smallVal[0],P.smallVal[1]);
  const cs=L.map(k=>{const unit=Math.round(marketQuote(k)*P.smallMarkup*10)/10,q=Math.min(Math.floor(val/turns/unit),Math.floor(itemCap(k)*0.5));return {name:k,unit,qty:q}}).filter(x=>x.qty>=1);
  if(!cs.length)return null;
  const c=pick(cs);return {kind:'govS',cid,name:c.name,qty:c.qty,unit:c.unit,left:turns};
}
/** 軍需大單的開價。 */
function govWarOffer(cid){
  const P=GV(),cs=tradeComms().filter(c=>commTag(c,'military'));if(!cs.length)return null;
  const c=pick(cs),cap=Math.max(1,Math.round((G.mk[c.name]?G.mk[c.name].D:cityD(homeCity(),c))*P.warCap)),m=G.mk[c.name]||{},V=P.warVal[Math.min(6,npc(cid).pos.rank)]||P.warVal[4];
  const calm=marketQuote(c.name)/Math.max(0.01,m.ev||1);   // 不含軍需漲幅的平時牌價
  const rk=Math.min(6,Math.max(4,npc(cid).pos.rank)),WP=P.warPrice[rk]||P.warPrice[4],WF=P.warFloor[rk]||P.warFloor[4];   // 開價依官階：五、六階不常在城，出價較好（第三百五十一節）
  const unit=Math.round(Math.max(c.base*(WP[0]+rnd()*(WP[1]-WP[0])),calm*WF)*10)/10;
  const qty=Math.min(cap,Math.max(P.warMin,Math.round(rint(V[0],V[1])/unit)));
  if(qty<1)return null;
  return {kind:'govW',cid,name:c.name,qty,unit,turns:rint(P.warTurns[0],P.warTurns[1])};
}
/** 扣掉其他合約保留的貨，這張單能動用的庫存。 */
const govAvail=o=>Math.max(0,(G.inv[o.name]||0)-(kakeHeld(o.name)-(o.filled||0)));
/** 每旬：作廢、交貨、上門。 */
function govTick(log){
  if(!G||!G.world||!G.gov&&!govOn())return;
  const S=govState(),P=GV(),put=t=>{pushNews(t);log.push(t)};
  if(S.war.y!==G.year)S.war={y:G.year,n:0};
  // 作廢：官員不在了
  S.orders.slice().forEach(o=>{
    const n=npc(o.cid);
    if(n&&alive(o.cid)&&!jailed(n)&&n.cityId===G.cityId)return;
    S.orders=S.orders.filter(x=>x!==o);o.filled=0;
    put(NEWS('gov.void',{n:nameOf(o.cid),g:COMM_MAP[o.name]?COMM_MAP[o.name].short:''}));
  });
  // 交貨
  S.orders.slice().forEach(o=>{
    const c=COMM_MAP[o.name];if(!c){S.orders=S.orders.filter(x=>x!==o);return}
    const r=R(o.cid),nm=nameOf(o.cid);
    if(o.kind==='govS'){
      if(G.turn<o.start)return;
      const q=Math.min(o.qty,govAvail(o)),amt=Math.round(q*o.unit);
      stockTake(o.name,q,false);G.silver+=amt;G.lastRev+=amt;o.filled=0;
      if(q<o.qty){
        S.orders=S.orders.filter(x=>x!==o);setAff(r,Math.max(0,r.aff-P.failAff));loseFame('govFail');
        logRel(o.cid,UT('gov.log.fail',{g:c.short,q:o.qty}));put(NEWS('gov.s.fail',{n:nm,g:c.short,q:o.qty,h:q,b:fmt(amt),a:P.failAff}));sfx.bad();return;
      }
      o.left--;
      if(o.left>0){put(NEWS('gov.s.give',{n:nm,g:c.short,q,a:fmt(amt),l:o.left}));return}
      S.orders=S.orders.filter(x=>x!==o);setAff(r,r.aff+P.smallAff);
      logRel(o.cid,UT('gov.log.done',{g:c.short}));put(NEWS('gov.s.done',{n:nm,g:c.short,q,a:fmt(amt),f:P.smallAff}));sfx.coin();
      return;
    }
    if(G.turn<o.due)return;
    S.orders=S.orders.filter(x=>x!==o);
    if(govAvail(o)>=o.qty){
      const rev=Math.round(o.qty*o.unit);stockTake(o.name,o.qty,false);
      if(o.goldPay){G.gold=(G.gold||0)+rev;if(G.bm){G.bm.vol=(G.bm.vol||0)+rev;if(typeof bmActive==='function')bmActive()}}
      else{G.silver+=rev;G.lastRev+=rev;G.life.peak=Math.max(G.life.peak,G.silver)}
      setAff(r,r.aff+P.warAff);const f0=G.fame||0;addFame(P.warFame,'mid');const gf=Math.round(((G.fame||0)-f0)*10)/10;
      logRel(o.cid,UT('gov.log.done',{g:c.short}));put(NEWS('gov.w.done',{n:nm,g:c.short,q:o.qty,a:fmt(rev),f:gf}));sfx.coin();
    }else{
      setAff(r,Math.max(0,r.aff-P.failAff));loseFame('govWarFail');
      logRel(o.cid,UT('gov.log.fail',{g:c.short,q:o.qty}));put(NEWS('gov.w.fail',{n:nm,g:c.short,q:o.qty,h:govAvail(o),a:P.failAff}));sfx.bad();
    }
    o.filled=0;
  });
  if(!govOn()||moving()){S.warT=null;return}
  // 軍需大單：這次推進碰上軍需
  if(S.warT!=null){
    S.warT=null;
    if(S.war.n<P.warPerYear&&chance(P.warP)){
      const L=shuffle(govOfficials(['administration']).filter(cid=>!S.orders.some(o=>o.cid===cid&&o.kind==='govW')));
      const o=L.length?govWarOffer(L[0]):null;
      if(o){S.war.n++;queueHomeEvent({type:'govW',cid:o.cid,o})}
    }
  }
  // 平時小單
  if(!govHas('govS')&&chance(P.smallP)){
    const L=shuffle(govOfficials(['administration','finance']));
    for(const cid of L){const o=govSmallOffer(cid);if(o){queueHomeEvent({type:'govS',cid,o});break}}
  }
}
/* 軍需事件：記下這一旬（govTick 再決定有沒有人開口） */
{const E=EVENTS.find(e=>e.k==='military');if(E){const _f=E.f;E.f=function(){const t=_f.apply(this,arguments);if(govOn())govState().warT=G.turn;return t}}}
/* ---------- 上門的視窗 ---------- */
/** 接單參考：倉裡現有多少這項貨（其他合約已留的另外註明；第三百四十六節）。 */
const govStockTxt=name=>stockRefTxt(name);   // 與掛賣、貴人訂貨共用（31_trips.js）
FACE_TITLE.govS='gov.s.t';
FACE_TITLE.govW='gov.w.t';
FACE_EXT.govS=(e)=>{
  const o=e.o;if(!o||govOrders().some(x=>x.kind==='govS')||!tradeOK(o.name)||!govOfficialOK(o.cid,['administration','finance']))return null;
  UI.s.govOffer=o;const c=COMM_MAP[o.name],ct=npc(o.cid).pos.court;
  return {line:TX(ct==='finance'?'gov.finance':'gov.admin',{g:c.short}),effect:UT('gov.s.eff',{g:c.short,q:o.qty,l:o.left,u:fmt1(o.unit),a:fmt(Math.round(o.qty*o.left*o.unit))})+govStockTxt(o.name),
    buttons:'<div class="grid2"><button class="pixel-btn btn-sm btn-gold" data-act="govTake">'+UT('btn.govTake')+'</button><button class="pixel-btn btn-sm" data-act="faceNext">'+UT('btn.ptPass')+'</button></div>'};
};
FACE_EXT.govW=(e)=>{
  const o=e.o;if(!o||!tradeOK(o.name)||!govOfficialOK(o.cid,['administration']))return null;
  UI.s.govOffer=o;const c=COMM_MAP[o.name];
  return {line:TX('gov.war',{g:c.short}),effect:UT('gov.w.eff',{g:c.short,q:o.qty,u:fmt1(o.unit),a:fmt(Math.round(o.qty*o.unit)),t:o.turns})+govStockTxt(o.name),
    buttons:'<div class="grid2"><button class="pixel-btn btn-sm btn-gold" data-act="govTake">'+UT('btn.govTake')+'</button><button class="pixel-btn btn-sm" data-act="faceNext">'+UT('btn.ptPass')+'</button></div>'};
};
ACT.govTake=()=>{
  const o=UI.s.govOffer;UI.s.govOffer=null;if(!o)return UI.hideInfo();
  if(moving()){toast(UT('mv.noNew'));return UI.hideInfo()}
  if(o.kind==='govS'&&govOrders().some(x=>x.kind==='govS')){toast(UT('gov.full'));return UI.hideInfo()}
  const c=COMM_MAP[o.name],id=G.turn+'_'+Math.floor(rnd()*1e5);
  if(o.kind==='govS')govOrders().push({id,kind:'govS',cid:o.cid,name:o.name,qty:o.qty,unit:o.unit,left:o.left,start:G.turn+2,filled:0});   // 交貨在日期前進之後判定：+2 才是「下一旬推進時交第一批」，與定約掛賣一致（第三百四十六節）
  else govOrders().push({id,kind:'govW',cid:o.cid,name:o.name,qty:o.qty,unit:o.unit,due:G.turn+o.turns+1,filled:0});   // 同上：照畫面寫的旬數交清
  logRel(o.cid,UT('gov.log.take',{g:c.short,q:o.qty}));
  toast(UT(o.kind==='govS'?'gov.s.taken':'gov.w.taken',{n:nameOf(o.cid),g:c.short,q:o.qty,l:o.left,t:o.turns}),4600);sfx.tap();UI.hideInfo();UI.render();
};
/* ---------- 接進合約卡 ---------- */
{const _x=pactExtras;pactExtras=function(){const L=_x.apply(this,arguments);if(G&&G.gov)govOrders().forEach(o=>{if(!COMM_MAP[o.name])return;
  if(o.kind==='govS')L.push({kind:'govS',ref:o,cid:o.cid,name:o.name,qty:o.qty,due:G.turn+1>=o.start,left:o.left});
  else L.push({kind:'govW',ref:o,cid:o.cid,name:o.name,qty:o.qty,due:G.turn+1>=o.due})});return L}}

/* ═════ [guide] ═════ */
'use strict';
/* ★檔案總覽：開業指引（DESIGN_NOTES 第二百八十三節）
 * - 每一世開局帶一次，只到第一次推進：① 出席例會 → ② 回相場 → ③ 按「照配額」或動進出貨拉霸 → ④ 按「推進一旬」。
 * - 狀態 G.guide={s:1～4}；結束（推進、按「不用帶了」）設為 null。舊存檔沒有就是 null，不帶。
 * - 玩家沒照順序走也行：在 ① 或 ② 進相場就跳到 ③；沒去例會就推進，例會照規則自動決議，指引照樣結束。
 * - 主畫面與相場頂端一張小卡；要按的東西加閃動金框（.guide-glow），② 時底部「相場」亮紅點。
 * - 文字 guide.*、btn.guideSkip（04_ui_text）；樣式 .guide-glow（style.css）。 */
const guideOn=()=>!!(G&&G.guide&&!G.ended);
/** 依目前狀態把步驟往前推（只進不退）。 */
function guideSync(){
  if(!guideOn())return;
  const g=G.guide;
  if(g.s===1){const M=meetNow();if(!M||M.done||(M.att&&!UI.s.sheet))g.s=2}
  if(g.s<=2&&UI.s.tab==='market')g.s=3;
}
/** 第 n 步的小卡。 */
function guideCard(){
  const s=G.guide.s;
  return '<div class="notice" id="guide-card" style="margin:6px 0;border-color:#e5a93b"><div class="row"><b class="small">'+UT('guide.title',{s,n:4})+'</b><span class="tiny" style="text-decoration:underline;cursor:pointer" data-act="guideSkip">'+UT('btn.guideSkip')+'</span></div><div class="small" style="margin-top:3px">'+UT('guide.'+s)+'</div></div>';
}
/** 重繪後套上指引：小卡、閃框、紅點。 */
function guideApply(){
  $$('.guide-glow').forEach(e=>e.classList.remove('guide-glow'));
  {const old=$('#guide-card');if(old)old.remove()}
  if(!guideOn())return;
  guideSync();
  const s=G.guide.s,tab=UI.s.tab;
  if(tab==='home'){const tip=$('#home-tip');if(tip){tip.classList.add('hidden');tip.insertAdjacentHTML('beforebegin',guideCard())}}
  else if(tab==='market'&&s>=3){const v=$('#view-market');if(v)v.insertAdjacentHTML('afterbegin',guideCard())}
  const glow=el=>{if(el)el.classList.add('guide-glow')};
  if(s===1)glow($('#guild-meet .loc')||$('#guild-meet button'));
  if(s===2){const b=$('#bottom button[data-tab="market"]');glow(b);if(b&&!b.querySelector('.nav-dot')){const d=document.createElement('i');d.className='nav-dot';b.appendChild(d)}}
  if(s===3)glow($('[data-act="planQuota"]'));
  if(s===4)$$('#b-next,.home-next').forEach(glow);
}
{const _r=UI.render;UI.render=function(){const r=_r.apply(this,arguments);try{guideApply()}catch(e){}return r}}
{const _c=UI.closeSheet;UI.closeSheet=function(){const r=_c.apply(this,arguments);if(guideOn())UI.render();return r}}
/** 按「照配額」或動過進出貨拉霸：到第 4 步。 */
const guideTouched=()=>{if(guideOn()&&G.guide.s<4){G.guide.s=4;guideApply()}};
{const _q=ACT.planQuota;ACT.planQuota=function(){if(guideOn()&&G.guide.s<4)G.guide.s=4;return _q.apply(this,arguments)}}
document.addEventListener('change',e=>{   // 拉霸放開、兩側加減鈕都會觸發 change
  if(e.target&&(e.target.id==='slider-ship'||e.target.id==='slider-buy'))guideTouched()});
ACT.guideSkip=()=>{if(G)G.guide=null;UI.render();sfx.tap()};
/** 第一次推進：指引結束。 */
{const _a=advanceTurn;advanceTurn=function(){if(G&&G.guide)G.guide=null;return _a.apply(this,arguments)}}

/* ═════ [help] ═════ */
'use strict';
/* ★檔案總覽：去店裡幫忙（DESIGN_NOTES 第二百八十八節）
 * - 名門商邸裡同業與旅商人的人物卡多一顆「去店裡幫忙」：扣 1 點行動（照常加壓力），一旬只能幫一次（G.helpT＝幫過的那一旬）。
 * - 報酬：私房錢 20～40 兩（對方在本城同業與旅商裡身代越高給得越多）；好感（旅商 +3～5、同業 +2～4）；
 *   三成機會順便探聽到對方的性向。只有已經認識的人才會讓你去幫忙；仇人不讓你進門。
 * - 知名度到 80（ODDS.help.stopFame，只看知名度、不算私房錢那一階；第四百一十一節）就永久停止（G.helpOff，之後掉回去也不再開放）；按鈕不再出現，當旬旬報一則。
 * - 數值 ODDS.help；台詞 LINES.help；文字 btn.help*、help.*（04_ui_text）；新聞 help.off（06_news）。 */
const HP=()=>ODDS.help;
/** 知名度到了門檻就永久停止。 */
function helpCheck(log){
  if(!G||G.helpOff)return;
  if((G.fame||0)>=HP().stopFame){G.helpOff=true;if(log&&G.turn>0){const t=NEWS('help.off');pushNews(t);log.push(t)}}
}
const helpOK=cid=>{const n=npc(cid),r=G.rel[cid];return !!(r&&r.bond&&n&&(n.role==='rival'||n.role==='guest')&&n.cityId===G.cityId&&alive(cid)&&!n.hired&&!jailed(n)&&!isEnemy(cid))};
/** 人物卡上的幫忙列。 */
function helpRow(cid){
  helpCheck();
  if(G.helpOff||!helpOK(cid))return '';
  const used=G.helpT===G.turn;
  return '<div style="margin-top:5px"><button class="pixel-btn btn-sm" data-act="help" data-cid="'+cid+'" '+(used?'disabled':'')+'>'+UT(used?'btn.helpUsed':'btn.help')+'</button> <span class="tiny muted">'+UT('help.note')+'</span></div>';
}
{const _pb=personBlock;personBlock=function(cid,ctx){
  const h=_pb.apply(this,arguments);
  if(ctx!=='res'||h.indexOf('class="card locked"')>=0)return h;   // 知名度不夠見不到的人不能去幫忙
  const row=helpRow(cid);if(!row)return h;
  return h.slice(0,h.lastIndexOf('</div>'))+row+'</div>';
}}
/** 這位在本城同業與旅商裡的身代排位（0～1，越大生意越大）。 */
function helpRankOf(cid){
  const L=Object.values(G.world.npcs).filter(n=>n.cityId===G.cityId&&(n.role==='rival'||n.role==='guest')&&alive(n.cid)).map(n=>({cid:n.cid,w:bzInit(n).bzw||0})).sort((a,b)=>a.w-b.w);
  const i=L.findIndex(x=>x.cid===cid);return L.length>1&&i>=0?i/(L.length-1):0.5;
}
ACT.help=el=>{
  const cid=el.dataset.cid;helpCheck();
  if(G.helpOff){toast(UT('help.offNote'));UI.render();refreshSheet();return}
  if(!helpOK(cid))return;
  if(G.helpT===G.turn){toast(UT('help.used'));return}
  if(!spendAP())return;
  const P=HP(),n=npc(cid),r=R(cid),rival=n.role==='rival';
  G.helpT=G.turn;
  const pay=Math.round(P.pay[0]+(P.pay[1]-P.pay[0])*helpRankOf(cid)*(0.8+0.2*rnd()));
  G.gold=(G.gold||0)+pay;
  const g=rival?P.affRival:P.affGuest,gain=rint(g[0],g[1]),a0=r.aff;setAff(r,r.aff+gain);
  let tip='';if(!r.topKnown&&chance(P.scout)){r.topKnown=true;tip=UT('help.scout',{t:top3Txt(cid)})}
  logRel(cid,UT('help.log',{a:pay}));
  const line=TX(rival?'help.rival':'help.guest');
  UI.showInfo(UT('help.t',{n:nameOf(cid)}),portraitHtml(cid,56)+'<div class="small" style="margin:5px 0">「'+esc(line)+'」</div>'
    +'<div class="notice tiny">'+UT('help.eff',{a:pay,g:Math.round(r.aff-a0)})+tip+'</div>');
  sfx.coin();UI.render();refreshSheet();
};
/** 每旬：檢查名望（advanceTurn 結尾前）。 */
{const _a=advanceTurn;advanceTurn=function(){const log=_a.apply(this,arguments);try{helpCheck(log)}catch(e){}return log}}

/* ═════ [kura] ═════ */
'use strict';
/* ★檔案總覽：御藏納（協議成員專屬官方物資採買；DESIGN_NOTES 第四百節）
 * - 只給協議成員（被查獲就會被踢出協議，所以「還在協議裡」就是本期沒被查獲；沒被抓到的私下超量官府不知道，不影響；第四百一十二節）。非大盤停貨、非遷居籌備、非遠島。
 * - 例會之後第 1～5 旬（例會那一旬不算；winLo～winHi）之間隨機抽一旬必定由在城町奉行所六階長官以「旬報後來訪」發布（確保連交 3 旬不跨下次例會）。
 * - 隨機挑 1～2 項本業已取得交易許可的必需品或一般品（不含奢侈品、排除禁酒令中的清酒）；
 *   每旬約本城穩定供貨線 0.5～0.8 倍（2 項分攤），並受整張 3 旬合計總價上限 5,000 兩鉗制。
 * - 單價鎖定接單當旬牌價的 1.3～1.35 倍；連續 3 旬於 autoShip 之前交貨並現銀入帳，不算本城出貨、不壓行情、不計協議配額。
 * - 可免費婉拒；交齊不另加官員好感；失約或中途離開協議／違約被查獲則立刻終止並以違約論處（知名度 −2）。
 * - 狀態 G.kura={mt,dueT,offered,active:{cid,items:[{name,qty,unit,filled}],left,start}|null}；數值 ODDS.kura。 */
const KU=()=>ODDS.kura;
const kuraState=()=>G.kura||(G.kura={mt:null,dueT:null,offered:false,active:null});
const kuraEligible=()=>!!(G&&!G.ended&&guildMember()&&!(G.exile>0)&&!(typeof dpStop==='function'&&dpStop())&&!(typeof moving==='function'&&moving()));
/** 發布御藏納的町奉行所長官：優先在城六階官員，極端空缺時退回在城最高階官員。 */
function kuraOfficial(){
  const L=officialsOf(G.cityId).filter(n=>n.pos&&alive(n.cid)&&!jailed(n)&&!awayNow(n));
  const top=L.filter(n=>n.pos.rank===6);
  if(top.length)return pick(top);
  return L.slice().sort((a,b)=>b.pos.rank-a.pos.rank)[0]||null;
}
const kuraItemsTxt=(L,withPrice)=>L.map(x=>withPrice?UT('kura.item',{g:COMM_MAP[x.name].short,q:x.qty,u:fmt1(x.unit)}):(COMM_MAP[x.name].short+' × '+x.qty)).join(UT('ppl.pt.2'));
/** 產生本期御藏納開價（1～2 項本業日常貨，整張 3 旬總價上限 5,000 兩）。 */
function kuraOffer(){
  const K=KU(),off=kuraOfficial();if(!off)return null;
  const pool=tradeComms().filter(c=>!c.luxury&&!(typeof sakeBanned==='function'&&sakeBanned(c.name)));
  if(!pool.length)return null;
  const cnt=pool.length>=2&&rnd()<0.5?2:1;
  const picked=shuffle(pool).slice(0,cnt);
  const items=picked.map(c=>{
    const mul=K.mulLo+rnd()*(K.mulHi-K.mulLo);
    const pr=K.priceLo+rnd()*(K.priceHi-K.priceLo);
    const unit=Math.round(marketQuote(c.name)*pr*10)/10;
    const qty=Math.max(1,Math.round(supplyLine(c.name)*mul/cnt));
    return {name:c.name,qty,unit,filled:0};
  });
  const tot=items.reduce((a,x)=>a+x.qty*x.unit*K.turns,0);
  if(tot>K.maxVal){
    const sc=K.maxVal/tot;
    items.forEach(x=>{x.qty=Math.max(1,Math.floor(x.qty*sc))});
  }
  return {cid:off.cid,items,turns:K.turns};
}
/** 離開協議或違約被查獲：立即終止進行中的御藏納並以違約論處（知名度 −2）。 */
function kuraAbort(log){
  const S=G&&G.kura;if(!S||!S.active)return;
  S.active=null;loseFame('kuraFail');sfx.bad();
  const t=NEWS('kura.leave');pushNews(t);if(log)log.push(t);
}
/** 每旬（自動出貨之前）：交出這一旬的御藏納；不算本城出貨、不壓行情、不計配額。 */
function kuraDeliver(log){
  const S=G&&G.kura,A=S&&S.active;if(!A||G.turn<A.start)return;
  if(!guildMember()){kuraAbort(log);return}
  let amt=0,short=false;const parts=[];
  A.items.forEach(it=>{
    const c=COMM_MAP[it.name];if(!c)return;
    const otherHeld=Math.max(0,kakeHeld(it.name)-(it.filled||0));
    const avail=Math.max(0,(G.inv[it.name]||0)-otherHeld);
    const q=Math.min(it.qty,avail);
    if(q>0)stockTake(it.name,q,false);
    amt+=Math.round(q*it.unit);
    it.filled=0;
    parts.push(c.short+' × '+q);
    if(q<it.qty)short=true;
  });
  G.silver+=amt;G.lastRev+=amt;G.life.peak=Math.max(G.life.peak,G.silver);
  const put=t=>{pushNews(t);if(log)log.push(t)};
  if(short){
    S.active=null;loseFame('kuraFail');sfx.bad();
    put(NEWS('kura.fail',{items:parts.join(UT('ppl.pt.2')),a:fmt(amt)}));return;
  }
  A.left--;
  if(A.left>0){put(NEWS('kura.give',{items:parts.join(UT('ppl.pt.2')),a:fmt(amt),l:A.left}));return}
  S.active=null;sfx.coin();
  put(NEWS('kura.done',{items:parts.join(UT('ppl.pt.2')),a:fmt(amt)}));
}
/** 每旬（日期前進與例會更新之後）：安排本季御藏納並於窗口內發布來訪事件。 */
function kuraTick(log){
  if(!G||G.ended)return;
  const S=kuraState(),K=KU();
  if(S.active&&!guildMember())kuraAbort(log);
  const mt=G.guild?G.guild.mt:null;
  if(mt!=null&&S.mt!==mt){S.mt=mt;S.offered=false;S.dueT=mt+rint(K.winLo,K.winHi)}
  if(!S.offered&&!S.active&&S.dueT!=null&&G.turn>=S.dueT&&G.turn<=S.mt+K.winHi&&kuraEligible()){
    const o=kuraOffer();
    if(o){S.offered=true;queueFaceEvent({type:'kura',cid:o.cid,o})}
  }
}
/* 掛進推進流程與退出協議 */
{const _y=yamiDeliver;yamiDeliver=function(log){const r=_y.apply(this,arguments);kuraDeliver(log);return r}}
{const _g=govTick;govTick=function(log){const r=_g.apply(this,arguments);kuraTick(log);return r}}
{const _f=guildForfeit;guildForfeit=function(){const r=_f.apply(this,arguments);if(G&&G.kura&&G.kura.active)kuraAbort();return r}}
{const _m=moveClearCity;moveClearCity=function(){if(G&&G.kura)G.kura=null;return _m.apply(this,arguments)}}
/* ---------- 旬報後來訪視窗 ---------- */
FACE_TITLE.kura='kura.t';
FACE_EXT.kura=(e)=>{
  const o=e.o;if(!o||!o.items||!o.items.length||kuraState().active||!kuraEligible())return null;
  if(!o.items.every(x=>COMM_MAP[x.name]&&tradeOK(x.name)&&!(typeof sakeBanned==='function'&&sakeBanned(x.name))))return null;
  UI.s.kuraOffer=o;
  const names=o.items.map(x=>COMM_MAP[x.name].short).join(UT('ppl.pt.2'));
  const tot=Math.round(o.items.reduce((a,x)=>a+x.qty*x.unit*o.turns,0));
  const stk=o.items.map(x=>stockRefTxt(x.name)).join('');
  return {
    line:TX('kura',{g:names}),
    effect:UT('kura.eff',{items:kuraItemsTxt(o.items,true),l:o.turns,a:fmt(tot)})+stk,
    buttons:'<div class="grid2"><button class="pixel-btn btn-sm btn-gold" data-act="kuraTake">'+UT('btn.kuraTake')+'</button><button class="pixel-btn btn-sm" data-act="faceNext">'+UT('btn.ptPass')+'</button></div>'
  };
};
ACT.kuraTake=()=>{
  const o=UI.s.kuraOffer;UI.s.kuraOffer=null;if(!o)return UI.hideInfo();
  if(moving()){toast(UT('mv.noNew'));return UI.hideInfo()}
  if(!guildMember()){toast(UT('kura.noMember'));return UI.hideInfo()}
  const S=kuraState();if(S.active){toast(UT('kura.full'));return UI.hideInfo()}
  S.active={cid:o.cid,items:o.items.map(x=>({name:x.name,qty:x.qty,unit:x.unit,filled:0})),left:o.turns,start:G.turn+1};
  toast(UT('kura.taken',{items:kuraItemsTxt(o.items,false),l:o.turns}),4600);
  sfx.tap();save();UI.hideInfo();UI.render();
};
/* ---------- 接進相場「📦 合約」卡與私宅「商行往來」 ---------- */
{const _x=pactExtras;pactExtras=function(){
  const L=_x.apply(this,arguments),A=G&&G.kura&&G.kura.active;
  if(A&&A.items)A.items.forEach(it=>{if(COMM_MAP[it.name])L.push({kind:'kura',ref:it,cid:A.cid,name:it.name,qty:it.qty,due:G.turn>=A.start,left:A.left})});
  return L;
}}
{const _d=dealGroups;dealGroups=function(){
  const res=_d.apply(this,arguments),A=G&&G.kura&&G.kura.active;
  if(A&&A.items){
    const g=res.find(x=>x[0]==='pact');
    if(g)A.items.forEach(it=>{if(COMM_MAP[it.name])g[1].push({t:UT('deal2.kura',{g:COMM_MAP[it.name].short,q:it.qty}),s:UT(A.left>0?'deal2.left':'deal2.now',{n:A.left})})});
  }
  return res;
}}

/* ═════ [stall] ═════ */
'use strict';
/* ★去市場擺攤（DESIGN_NOTES 第四百一十一節）
 * - 現款落到 2,000 兩以下（ODDS.stall.cashMax），旬末由店裡的人開口建議（大番頭→番頭→手代→學徒；都沒有就是自己的念頭，記在旬報）。
 *   建議過才出現；現款回到 2,000 兩以上就收起來，之後再掉下來會再建議一次（G.stall.told）。
 * - 主畫面「推進一旬」正上方一顆大按鈕：自己批貨去市場賣（不動店裡的貨，不算出貨、不壓行情、不計配額），扣 3 點行動（照常加壓力），
 *   現款 +200～300 兩，知名度 −1（不低於知名度地板）；一旬一次（G.stall.t）。現款超過 2,000 兩就不能擺。遠島、遷居籌備期間不能擺。
 * - 數值 ODDS.stall；台詞 LINES.stall；文字 body.stall*、btn.stall*、stall.*（04_ui_text）；新聞 stall.*（06_news）。 */
const STL=()=>ODDS.stall;
const stallState=()=>G.stall||(G.stall={told:false,t:null});
const stallOpen=()=>!!(G&&!G.ended&&stallState().told&&G.silver<=STL().cashMax);
const stallBlocked=()=>(G.exile||0)>0||(typeof moving==='function'&&moving());
/** 開口建議的人：大番頭→番頭（含海陸番頭）→手代→學徒；都沒有回傳 null。 */
function stallAdvisor(){
  for(const rk of ['chief','banto','seaBanto','landBanto','clerk','apprentice']){const e=G.emps.find(x=>x.rank===rk&&!x.away);if(e)return e}
  return null;
}
/** 旬末：現款落到門檻以下就建議一次；回到門檻以上就收起來。 */
function stallTick(log){
  if(!G||G.ended)return;const S=stallState();
  if(G.silver>STL().cashMax){S.told=false;return}
  if(S.told)return;
  S.told=true;const e=stallAdvisor();
  if(e)queueFaceEvent({type:'stallTip',empId:e.id,turn:G.turn});
  else{const t=NEWS('stall.self',{a:fmt(STL().cashMax)});pushNews(t);log.push(t)}
}
{const _a=advanceTurn;advanceTurn=function(){const log=_a.apply(this,arguments);try{stallTick(log);if(G&&!G.ended)save()}catch(e){}return log}}
FACE_TITLE.stallTip='stall.tip.t';
FACE_EXT.stallTip=e=>{if(!stallOpen())return null;return {line:TX('stall.tip'),effect:UT('stall.tip.eff',{ap:STL().ap,a:STL().pay[0],b:STL().pay[1],c:fmt(STL().cashMax)})}};
/** 主畫面那顆大按鈕。 */
function stallBtnSync(){
  const b=$('#home-stall');if(!b)return;
  const on=stallOpen();b.classList.toggle('hidden',!on);if(!on)return;
  const used=stallState().t===G.turn;b.classList.toggle('used',used);
  $('#home-stall-d').textContent=used?UT('stall.used'):UT('body.stall.d',{ap:STL().ap});
}
{const _r=renderHome;renderHome=function(){const r=_r.apply(this,arguments);try{stallBtnSync()}catch(e){}return r}}
ACT.stall=()=>{
  if(!stallOpen()){toast(UT('stall.rich',{a:fmt(STL().cashMax)}));UI.render();return}
  const S=stallState(),P=STL();
  if(S.t===G.turn){toast(UT('stall.used'));return}
  if(stallBlocked()){toast(UT('stall.blocked'));return}
  if(apLeft()<P.ap){toast(UT('stall.noAp',{ap:P.ap}));return}
  for(let i=0;i<P.ap;i++)spendAP();
  S.t=G.turn;
  const pay=rint(P.pay[0],P.pay[1]);G.silver+=pay;G.lastRev+=pay;
  const lost=loseFame('stall');
  UI.showInfo(UT('stall.t'),'<div class="small" style="margin:5px 0">'+esc(TX('stall.go'))+'</div><div class="notice tiny">'+UT('stall.eff',{a:fmt(pay),f:fmt1(lost)})+'</div>'+UT('face.buttons'));
  sfx.coin();UI.render();
};

/* ═════ [ojob] ═════ */
'use strict';
/* ★替官府跑腿抄寫（官員版的去店裡幫忙；DESIGN_NOTES 第四百一十一節）
 * - 本城町奉行所一、二階、已經認識（有交情）的官員卡片上多一顆「替官府跑腿」；仇人、下獄、出巡不在的不行。
 * - 扣 1 點行動（照常加壓力）；跟去店裡幫忙分開算，一旬一次（G.ojobT）。
 * - 報酬：多半是私房錢 20～40 兩；三成改給 1～3 件本業的必需品或一般品，入倉庫（公款這邊）；倉庫放不下就照給私房錢。對方好感 +2～3。
 * - 知名度到 80 就永久停止（G.ojobOff）。數值 ODDS.ojob；台詞 LINES.ojob；文字 btn.ojob*、ojob.*（04_ui_text）；新聞 ojob.off（06_news）。 */
const OJ=()=>ODDS.ojob;
function ojobCheck(log){
  if(!G||G.ojobOff)return;
  if((G.fame||0)>=OJ().stopFame){G.ojobOff=true;if(log&&G.turn>0){const t=NEWS('ojob.off');pushNews(t);log.push(t)}}
}
const ojobOK=cid=>{const n=npc(cid),r=G.rel[cid];return !!(r&&r.bond&&n&&n.role==='official'&&n.pos&&n.pos.court!=='region'&&n.pos.rank<=2&&n.cityId===G.cityId&&alive(cid)&&!jailed(n)&&!awayNow(n)&&!isEnemy(cid))};
{const _pb=personBlock;personBlock=function(cid,ctx){
  const h=_pb.apply(this,arguments);
  if(ctx!=='yamen'||h.indexOf('class="card locked"')>=0)return h;
  ojobCheck();if(G.ojobOff||!ojobOK(cid))return h;
  const used=G.ojobT===G.turn;
  const row='<div style="margin-top:5px"><button class="pixel-btn btn-sm" data-act="ojob" data-cid="'+cid+'" '+(used?'disabled':'')+'>'+UT(used?'btn.ojobUsed':'btn.ojob')+'</button> <span class="tiny muted">'+UT('ojob.note')+'</span></div>';
  return h.slice(0,h.lastIndexOf('</div>'))+row+'</div>';
}}
ACT.ojob=el=>{
  const cid=el.dataset.cid;ojobCheck();
  if(G.ojobOff){toast(UT('ojob.offNote'));UI.render();refreshSheet();return}
  if(!ojobOK(cid))return;
  if(G.ojobT===G.turn){toast(UT('ojob.used'));return}
  if(!spendAP())return;
  const P=OJ(),r=R(cid);G.ojobT=G.turn;
  let eff='';
  const L=tradeComms().filter(c=>!c.luxury&&!(typeof sakeBanned==='function'&&sakeBanned(c.name)));
  const q0=rint(P.goodsQ[0],P.goodsQ[1]);
  if(L.length&&chance(P.goodsP)&&itemRoom(L[0].name)>=q0){
    const c=pick(L),unit=marketQuote(c.name);addStock(c.name,q0,unit);stockAdd(c.name,q0,false);
    eff=UT('ojob.goods',{g:c.short,q:q0});logRel(cid,UT('ojob.log.goods',{g:c.short,q:q0}));
  }else{
    const pay=rint(P.pay[0],P.pay[1]);G.gold=(G.gold||0)+pay;
    eff=UT('ojob.gold',{a:pay});logRel(cid,UT('ojob.log.gold',{a:pay}));
  }
  const a0=r.aff;setAff(r,r.aff+rint(P.aff[0],P.aff[1]));
  UI.showInfo(UT('ojob.t',{n:nameOf(cid)}),portraitHtml(cid,56)+'<div class="small" style="margin:5px 0">「'+esc(TX('ojob.say'))+'」</div>'
    +'<div class="notice tiny">'+eff+UT('ojob.aff',{g:Math.round(r.aff-a0)})+'</div>');
  sfx.coin();UI.render();refreshSheet();
};
{const _a=advanceTurn;advanceTurn=function(){const log=_a.apply(this,arguments);try{ojobCheck(log)}catch(e){}return log}}

/* ═════ [brokerlot] ═════ */
'use strict';
/* ★仲買人調貨、商人請託冷卻顯示（DESIGN_NOTES 第四百一十七節）
 * - 仲買人調貨：不在協議裡（guildShunned）時，仲買人的請託多一項「調貨」。挑貨與份量跟同業調貨一樣（共用 25_guild.js〔dealers〕 的 rivalLot 快取：
 *   本旬缺口金額最大的本業貨，30～50 件、金額上限 3,000～4,000 兩，再受倉位、單項上限、現款限制），價錢是同業調貨的一成一（ODDS.brokerLot.mult）。
 *   拜訪打勝、好感 ≥60 才能開口；好感 −10，冷卻 3 旬（跟仲買人其他請託共用）。大盤停貨期間不肯（只列一行說明）。參加協議時不出現（去找同業調貨）。
 * - 冷卻顯示：旅商人、仲買人、同業、私梟、差配人的人物卡片與請託清單，冷卻中時寫「請託冷卻中：還要 N 旬」；沒冷卻不寫。官員不列。 */
const DEAL_CD_ROLES=['guest','broker','rival','smuggler','manager'];
const dealCdLeft=cid=>{const r=G.rel[cid];if(!r||r.dealT===undefined)return 0;return Math.max(0,DEAL_CD-(G.turn-r.dealT))};
function brokerBuyLot(cid){
  rivalLot(cid);const S=G.rvLot,o=S&&S.t===G.turn&&S.m[cid];if(!o||!COMM_MAP[o.n])return null;
  const n=o.n,c=COMM_MAP[n],unit=rivalUnit(n)*ODDS.brokerLot.mult;
  const q=Math.max(0,Math.min(o.q0,Math.floor(o.cap/unit),itemRoom(n),Math.floor(G.silver/unit)));
  return q>0?{c,n,q,unit,cost:Math.round(unit*q),short:o.short}:null;
}
{const _d=dealerReqs;dealerReqs=function(cid){
  let L=_d.apply(this,arguments);const n=npc(cid);if(!n||n.pos)return L;
  if(n.role==='broker'&&dealReady(cid)&&guildShunned()){
    if(typeof dpStop==='function'&&dpStop())L=[{k:'bl_off',info:true,name:UT('deal.blOff'),desc:UT('deal.blOff.d')}].concat(L);
    else{const B=brokerBuyLot(cid);if(B)L=[{k:'bl_'+B.n,name:UT('deal.dealerReqs',{a:B.c.short,b:B.q}),desc:(B.short?UT('deal.rvShort',{a:B.c.short}):'')+UT('deal.blDesc',{a:fmt(B.cost),l:TX('brokerLot.say')})}].concat(L)}
  }
  if(!L.length&&DEAL_CD_ROLES.includes(n.role)&&!dealReady(cid))L=[{k:'deal_cd',info:true,name:UT('deal.cd',{n:dealCdLeft(cid)}),desc:''}];
  return L;
}}
{const _do=dealerDo;dealerDo=function(cid,k){
  if(k==='deal_cd'||k==='bl_off')return UT('deal.cd',{n:dealCdLeft(cid)});
  if(k&&k.startsWith('bl_')){
    const B=brokerBuyLot(cid);if(!B||B.n!==k.slice(3)||!guildShunned())return UT('deal.dealerDo');
    const r=R(cid),nm=nameOf(cid);
    G.silver-=B.cost;addStock(B.n,B.q,B.unit);stockAdd(B.n,B.q,false);notePublicSpend('spend.brokerLot|'+B.n,B.cost);
    setAff(r,Math.max(0,r.aff-REQ_AFF.normal));r.dealT=G.turn;logRel(cid,UT('deal.dealerDo.2',{a:B.c.short,b:B.q,c:REQ_AFF.normal}));
    coinFx();return UT('deal.blDone',{a:nm,b:B.c.short,c:B.q,d:fmt(B.cost),e:REQ_AFF.normal});
  }
  return _do.apply(this,arguments);
}}
{const _pb=personBlock;personBlock=function(cid,ctx){
  const h=_pb.apply(this,arguments),n=npc(cid);
  if(!n||n.pos||!DEAL_CD_ROLES.includes(n.role)||h.indexOf('class="card locked"')>=0)return h;
  const left=dealCdLeft(cid);if(left<=0)return h;
  return h.slice(0,h.lastIndexOf('</div>'))+'<div class="tiny muted" style="margin-top:3px">⏳ '+UT('deal.cd',{n:left})+'</div></div>';
}}

/* ═════ [shipord] ═════ */
'use strict';
/* ★外地船手頭的官船注文（DESIGN_NOTES 第四百二十節）
 * - 請託：向外地的遠國奉行所四階船手頭（reg_05）開口，寫信或當面都可以；好感 ≥60、好感 −10、冷卻 12 旬（一般請託）。全行業都有；同時只能有一張。
 * - 單子：挑一樣你能交易、那個地區不產的本業必需品或一般品；送到那個地區的一座港口（主城是港口就送主城，要有那裡的入津御免，還要有空閒的船長）。
 *   數量＝那座港口這項貨 3～5 旬的需求，最少 10 件，不超過一趟海運運量，總值約 3,000～6,000 兩；價錢＝接單當旬牌價加三成。
 * - 送貨照外城友人注文（31_trips.js〔outfriend〕 的 chumonList、chumonCard、ACT.cmGo、outboundSettle）：商路頁的注文卡選船長、回程委託金，
 *   六旬內整批一趟出發；去程遇險損失七成，送到多少照價付現款；委託金大於 0 時回程在那座港口照一般委託採買採買。
 * - 結果：整批送到＝好感 +5、知名度 +0.5；送不齊（遇險）或六旬內沒出發＝失約，好感 −15，不扣知名度。官員不在了也照樣付錢。
 * - 數值 ODDS.shipOrd；文字 fav.rshipord*、cm.card.tShip、so.*。單子記在 G.chumon（kind:'ship'）。 */
const SO=()=>ODDS.shipOrd;
function shipOrdOffer(n){
  if(!n||!farReg(n)||chumonList().some(o=>o.kind==='ship')||chumonRoom('sea')<=0)return null;
  const rid=regOfNpc(n),okSea=new Set(destList('sea').map(x=>x.ct.id));
  const ports=CITIES.filter(c=>c.region_id===rid&&canSea(c)&&okSea.has(c.id));if(!ports.length)return null;
  const cap=capitalOf(rid),port=ports.includes(cap)?cap:ports[0];
  const regProd=new Set();CITIES.filter(c=>c.region_id===rid).forEach(c=>cityProdsBase(c).forEach(x=>regProd.add(x)));
  const L=tradeComms().filter(c=>!c.luxury&&!regProd.has(c.name));if(!L.length)return null;
  const S=SO(),rd=seeded(n.cid+'|shipord|'+G.turn),c=L[Math.floor(rd()*L.length)];
  const unit=Math.round(marketQuote(c.name)*(1+S.up)*10)/10;
  const dem=Math.round(cityD(port,c)*(S.demT[0]+(S.demT[1]-S.demT[0])*rd())),capV=S.val[0]+(S.val[1]-S.val[0])*rd();
  const qty=Math.max(1,Math.min(capOf(c.name,'sea'),Math.max(S.min,Math.min(dem,Math.floor(capV/Math.max(0.1,unit))))));
  return {cid:n.cid,city:port.id,name:c.name,qty,unit,mode:'sea',kind:'ship'};
}
/** 交貨結果：整批送到加好感與知名度，送不齊算失約。 */
function shipOrdResult(o,got){
  const S=SO(),r=R(o.cid);
  if(got>=o.qty){setAff(r,clamp(r.aff+S.doneAff,0,100));addFame(0.5);logRel(o.cid,UT('so.log.done',{q:got,g:S.doneAff}))}
  else{setAff(r,Math.max(0,r.aff-S.failAff));logRel(o.cid,UT('so.log.short',{q:got,n:o.qty,g:S.failAff}));pushNews(NEWS('so.short',{m:nameOf(o.cid),g:COMM_MAP[o.name].short,q:got,n:o.qty,a:S.failAff}))}
}
REG_FAVORS.push({k:'rshipord',rank:4,cd:12,pos:['reg_05'],shipord:true,name:UT('fav.rshipord'),desc:UT('fav.rshipord.d'),avail:n=>!!shipOrdOffer(n)});
{const _res=regFavorResolve;regFavorResolve=function(f,n){
  if(f.shipord){const o=shipOrdOffer(n);if(!o)return Object.assign({},f,{off:true});const c=COMM_MAP[o.name];
    return Object.assign({},f,{name:UT('fav.rshipord.n',{g:c.short,q:o.qty}),desc:UT('fav.rshipord.dd',{c:CITY(o.city).name,u:fmt1(o.unit),a:fmt(Math.round(o.unit*o.qty)),t:OF().chumonTurns})})}
  return _res(f,n);
}}
{const _chk=regFavorCheck;regFavorCheck=function(f,n){
  if(f.shipord){if(!farReg(n))return MSG('r4.unloadForeign');if(chumonList().some(o=>o.kind==='ship'))return UT('so.busy');if(!shipOrdOffer(n))return UT('so.none')}
  return _chk(f,n);
}}
REG_FAVOR.rshipord=n=>{
  const o=shipOrdOffer(n);if(!o)return UT('so.none');const c=COMM_MAP[o.name];
  chumonList().push(Object.assign({id:G.turn+'_'+Math.floor(rnd()*1e5),until:G.turn+OF().chumonTurns-1,sent:false},o));
  logRel(o.cid,UT('so.log.take',{g:c.short,q:o.qty}));
  return UT('so.taken',{g:c.short,q:o.qty,c:CITY(o.city).name,t:OF().chumonTurns});
};
