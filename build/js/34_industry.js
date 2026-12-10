/* ═════ [sake] ═════ */
'use strict';
/* ★檔案總覽：酒問屋（DESIGN_NOTES 第三百零一節）
 * - 本業三樣：清酒（prod_0801，西道產）、燒酎（prod_0802，東海道產，易燃）、珍陀酒（prod_0803，奢侈品，全國沒有產地）。
 *   清酒、燒酎帶 normal 標籤：單價過百仍算一般品（01_core.js 的 COMM）。三項以下只鎖最貴的一項（24_visit.js〔permits〕 的 lockedTrade）。
 * - 私運珍陀酒上架：有珍陀酒的交易許可後，走私平安入港的私運珍陀酒直接進本業庫存成為珍陀酒（入港被扣照舊）；密庫裡現有的私運珍陀酒每旬自動搬上架（放得下的部分）。
 *   沒有許可時照舊進密庫；酒問屋平常不能把酒賣給闇商人（含私運珍陀酒），只有禁酒令期間可以。
 * - 跟闇商人收私運珍陀酒：好感 60 以上、打勝後的請託，每次 1～2 箱，照牌價五成付現款，三旬一次（G.sake.buyT）。
 * - 禁酒令（G.sakeBan={from,until}）：秋天凶作事件後一定機率頒布，十八旬。期間本城清酒不准在市面賣（你和同業都不能出、相場不能進），
 *   行情凍結、不算穩定供貨、不算人口的滿足比例；掛賣、注文、貴人訂貨照常。好感 60 以上的闇商人收各種酒，付私房錢（牌價一倍半），加風聲，算違禁交易（私梟落網可能供出你）。
 * - 掛點：11_market.js（quotaOf、rivalSupply、snapMarket、refreshMarket、buyLimit、sellGoods、advanceTurn 的 sakeTick）、14_ui.js（supplyLine、planOf、停賣鈕位置的禁令說明）。
 * - 數值 ODDS.sake；文字 sake.*（04_ui_text、05_messages、06_news）。 */
const SK=()=>ODDS.sake;
const SAKE_SEI='prod_0801',SAKE_WINE='prod_0803';
const SAKE_ALL=['prod_0801','prod_0802','prod_0803'];
/** 是不是酒問屋。 */
const sakeOn=()=>!!(G&&G.sysKey==='sake');
/** 禁酒令期間。 */
const sakeBanNow=()=>!!(G&&G.sakeBan&&G.sakeBan.until>=G.turn);
/** 這項貨正被禁酒令禁售（只有酒問屋的清酒）。 */
const sakeBanned=name=>name===SAKE_SEI&&sakeOn()&&sakeBanNow();
/** 禁酒令還剩幾旬。 */
const sakeBanLeft=()=>sakeBanNow()?G.sakeBan.until-G.turn+1:0;
/** 私運珍陀酒算不算正貨：酒問屋、已取得珍陀酒的交易許可。 */
const wineLegal=()=>(sakeOn()&&tradeOK(SAKE_WINE))||goyoHas(SAKE_WINE);   // 選上珍陀酒當御用品也算（第三百三十四節）
const sakeState=()=>G.sake||(G.sake={});

/** 密庫裡的私運珍陀酒搬上架（放得下的部分）；回傳搬了幾箱。 */
function wineShelve(log){
  if(!wineLegal())return 0;
  const C=contra(),have=C.wine||0;if(have<=0)return 0;
  const q=Math.min(have,itemRoom(SAKE_WINE));if(q<=0)return 0;
  C.wine=have-q;if(C.wine<=0)delete C.wine;
  addStock(SAKE_WINE,q,SMUG_BY.wine.cost);stockAdd(SAKE_WINE,q,false);
  const t=NEWS('sake.shelve',{q});pushNews(t);if(log)log.push(t);
  return q;
}
/** 每旬：禁酒令的頒布消息與解除、私運珍陀酒上架。 */
function sakeTick(log){
  if(!sakeOn())return;
  const S=sakeState();
  if(G.sakeBan&&G.sakeBan.news){delete G.sakeBan.news;const t=NEWS('sake.banStart',{c:homeCity().name,t:G.sakeBan.until-G.turn+1});pushNews(t);log.push(t)}
  if(G.sakeBan&&G.sakeBan.until<G.turn){G.sakeBan=null;const t=NEWS('sake.banEnd',{c:homeCity().name});pushNews(t);log.push(t)}
  wineShelve(log);
}
/* ---------- 凶作後頒布禁酒令 ---------- */
{const E=EVENTS.find(e=>e.k==='famine');if(E){const f0=E.f;E.f=function(){
  const t=f0.apply(this,arguments);
  if(sakeOn()&&!sakeBanNow()&&chance(SK().banP))G.sakeBan={from:G.turn,until:G.turn+SK().banTurns-1,news:true};   // 頒布消息在 sakeTick 出（同一旬）
  return t;
}}}
/* ---------- 走私私運珍陀酒入港後上架 ---------- */
{const _s=smugTick;smugTick=function(log){const r=_s.apply(this,arguments);wineShelve(log);return r}}

/* ---------- 闇商人：收私運珍陀酒、禁酒令期間的黑市 ---------- */
const sakeBuyReady=()=>{const S=sakeState();return S.buyT===undefined||G.turn-S.buyT>=SK().buyCd};
{const _r=dealerReqs;dealerReqs=function(cid){
  let L=_r.apply(this,arguments);const n=npc(cid);
  if(!sakeOn()||!n||n.role!=='smuggler'||!dealReady(cid))return L;
  const ban=sakeBanNow(),C=contra(),others=Object.keys(C).filter(k=>k!=='wine'&&C[k]>0);
  if(!ban){                                         // 平常：酒不賣給闇商人
    L=L.filter(x=>x.k!=='cs_wine'&&x.k!=='cf_wine');
    if(L.some(x=>x.k==='cs_wait')&&!others.length)L=L.filter(x=>x.k!=='cs_wait').concat([{k:'sk_no',info:true,name:UT('sake.noSell'),desc:UT('sake.noSell.d')}]);
  }else{                                            // 禁酒令：密庫的私運珍陀酒照收，不必等節慶災情
    if(!others.length)L=L.filter(x=>x.k!=='cs_wait');
    if((C.wine||0)>0&&!L.some(x=>x.k==='cs_wine'))L.push(...smugSellReqs('wine',C.wine,smugFree(cid),'sk_cw'));   // 全賣／少賣（第四百四十六節）
  }
  const aff=R(cid).aff||0;if(aff<SK().buyAff)return L;
  if(wineLegal()&&sakeBuyReady())L.push({k:'sk_buy',name:UT('sake.buy'),desc:UT('sake.buy.d',{a:SK().buyQty[0],b:SK().buyQty[1],p:fmt1(marketQuote(SAKE_WINE,true)*SK().buyPrice)})});
  if(ban)SAKE_ALL.forEach(nm=>{const q=kakeFree(nm);if(q>0&&tradeOK(nm))L.push({k:'sk_bm_'+nm,name:UT('sake.bm',{g:COMM_MAP[nm].short}),desc:UT('sake.bm.d',{a:Math.min(q,SK().bmQty[0]),b:Math.min(q,SK().bmQty[1]),p:fmt1(marketQuote(nm)*SK().bmPrice)})})});
  return L;
}}
{const _d=dealerDo;dealerDo=function(cid,k){
  if(!k||!String(k).startsWith('sk_')||!sakeOn())return _d.apply(this,arguments);
  const r=R(cid),nm=nameOf(cid),P=SK();
  const done=log=>{setAff(r,Math.max(0,r.aff-REQ_AFF.normal));r.dealT=G.turn;logRel(cid,log)};
  if(k==='sk_no')return UT('sake.noSell.d');
  if(k==='sk_buy'){
    if(!wineLegal()||!sakeBuyReady())return UT('sake.buy.no');
    const room=itemRoom(SAKE_WINE),q=Math.min(room,rint(P.buyQty[0],P.buyQty[1]));if(q<=0)return UT('sake.buy.room');
    const unit=Math.round(marketQuote(SAKE_WINE,true)*P.buyPrice*10)/10,cost=Math.round(unit*q);
    if(G.silver<cost)return MSG('buyGoods.5',{cost:fmt(cost)});
    payPublic('spend.buy|'+SAKE_WINE,cost);addStock(SAKE_WINE,q,unit);stockAdd(SAKE_WINE,q,false);sakeState().buyT=G.turn;
    done(UT('sake.buy.log',{q,c:REQ_AFF.normal}));coinFx();
    return UT('sake.buy.ok',{n:nm,q,a:fmt(cost),c:REQ_AFF.normal});
  }
  if(k==='sk_cw'||k==='sk_cwf'){
    if(!sakeBanNow())return UT('sake.noSell.d');
    const F=smugFree(cid),have=contra().wine||0,q=k==='sk_cwf'?Math.min(have,F):have;if(q<=0)return UT('deal.dealerDo.12');
    const net=Math.round(smugPrice('wine',q,F)*q);contra().wine=have-q;if(contra().wine<=0)delete contra().wine;G.gold+=net;G.life.smuggled=(G.life.smuggled||0)+net;r.smugT=G.turn;bmDealt('wine',net);
    done(UT('deal.dealerDo.13',{a:SMUG_BY.wine.name,b:q,c:REQ_AFF.normal}));coinFx();
    return UT('deal.dealerDo.14',{a:nm,b:SMUG_BY.wine.name,c:q,d:fmt(net),e:REQ_AFF.normal});
  }
  if(k.startsWith('sk_bm_')){
    const g=k.slice(6);if(!sakeBanNow()||!SAKE_ALL.includes(g))return UT('sake.noSell.d');
    const q=Math.min(kakeFree(g),rint(P.bmQty[0],P.bmQty[1]));if(q<=0)return UT('deal.dealerDo.12');
    const gold=Math.round(q*marketQuote(g)*P.bmPrice);stockTake(g,q,false);G.gold+=gold;G.life.smuggled=(G.life.smuggled||0)+gold;
    addHeat(P.bmHeat);r.smugT=G.turn;                // 算違禁交易：私梟落網時可能供出你（25_guild.js〔dealers〕 的 dealerTick）
    done(UT('sake.bm.log',{g:COMM_MAP[g].short,q,c:REQ_AFF.normal}));coinFx();
    return UT('sake.bm.ok',{n:nm,g:COMM_MAP[g].short,q,a:fmt(gold),c:REQ_AFF.normal});
  }
  return _d.apply(this,arguments);
}}

/* ═════ [pickle] ═════ */
'use strict';
/* ★檔案總覽：醬漬問屋與齋戒（DESIGN_NOTES 第三百零二節）
 * - 醬漬問屋（pickle，野田屋）與魚屋共用開局牌上的一個位子；選了醬漬問屋，這一局全國的魚貨產地一對一換成醬漬貨（G.prodSwap，10_world.js 的 cityRaw），沒有魚屋的貨；
 *   其餘行業的局照舊有魚貨、沒有醬漬貨。打毀指標：醬漬問屋的局是白米與味噌（11_market.js 的 riotKeys）。
 * - 齋戒（G.fast={y,start,told,on}）：只在醬漬問屋的局。每年三成機率，挑一個月（至少兩個月後）；開始前三旬旬報先有風聲；為期一個月（三旬）。
 *   期間味噌、醃菜、梅干需求兩倍，醬油、味醂一倍半（fastMult，接在 demandEff）；同業照平常出貨，所以市面缺貨。季度人口只看平常需求，不受影響。
 *   風聲傳出時，加開一段只訂八丁味噌的貴人訂貨（ptState().seasons 的 k:'fast'，交貨在齋戒第一旬）。
 * - 每旬 pickleTick（advanceTurn 的 kokushoTick 之後）。數值 ODDS.fast；文字 fast.*（06_news）、mk.fast、pt.when.fast（04_ui_text）。 */
const FS=()=>ODDS.fast;
const HATCHO='prod_0907';
/** 齋戒進行中。 */
const fastNow=()=>!!(G&&G.fast&&G.fast.start<=G.turn&&G.turn<G.fast.start+FS().turns);
/** 齋戒的需求倍數（只有醬漬貨）。 */
const fastMult=c=>c&&c.sys==='pickle'&&fastNow()?(FS().mult[c.name]||1):1;
/** 每旬：排今年的齋戒、放風聲、開始與結束。 */
function pickleTick(log){
  if(!G||G.sysKey!=='pickle')return;
  const P=FS(),put=k=>{const t=NEWS(k);pushNews(t);log.push(t)};
  if(G.fastY!==G.year){                            // 每年一次：今年要不要齋戒、哪個月（至少兩個月後，風聲才來得及）
    G.fastY=G.year;
    const from=G.month+2,months=[];for(let m=from;m<=12;m++)months.push(m);
    if(!(G.fast&&G.fast.start+P.turns>G.turn)&&months.length&&chance(P.p)){const m=pick(months);G.fast={y:G.year,start:ptTurnOf(G.year,m,1),told:false,on:false}}
  }
  const F=G.fast;if(!F)return;
  if(!F.told&&G.turn>=F.start-P.lead){
    F.told=true;put('fast.rumor');
    const S=ptState();if(!S.seasons.some(x=>x.k==='fast'&&x.due===F.start+1))S.seasons.push({k:'fast',y:G.year,due:F.start+1,from:G.turn,to:F.start-1,big:false,asked:{}});   // 齋戒前的八丁味噌訂單
  }
  if(!F.on&&fastNow()){F.on=true;put('fast.start')}
  if(G.turn>=F.start+P.turns){G.fast=null;put('fast.end')}
}
/* ---------- 齋戒前的貴人訂貨：只訂八丁味噌 ---------- */
{const _o=ptOffer;ptOffer=function(cid,S){
  if(!S||S.k!=='fast')return _o.apply(this,arguments);
  const P=PT();if(!ptGoods().some(c=>c.name===HATCHO))return null;
  const c=COMM_MAP[HATCHO],t=ptTier(cid),r=P.qty[t];if(!r)return null;
  const q=rint(r[0],r[1]),unit=Math.round(c.base*(P.price[0]+rnd()*(P.price[1]-P.price[0]))*10)/10;
  return {cid,name:c.name,qty:q,unit,due:S.due,k:'fast',big:false};
}}

/* ═════ [dapan] ═════ */
'use strict';
/* =====================================================================
 * 大盤制裁（DESIGN_NOTES 第三百二十八節；取代第一百八十六節）
 *  - 判定（開局滿兩年起，ODDS.dapan.after）：市佔 ≥ 25%、連續九旬穩定出貨（協議成員那一旬還要有貨超過配額）
 *    → 大盤問屋上門「敲打」（旬報後來訪，答應或婉拒）。奢侈品、許可緩衝、禁酒令的清酒不判；專賣株期間這一旬跳過。
 *  - 敲打一季：答應＝每旬出貨收在穩定供貨線八成以內（成員取配額與八成較低者），這一季不判供貨不穩，守住季末送謝禮、冷卻一年；
 *    婉拒或沒守住：季末條件仍成立（市佔 ≥ 25% 且各旬穩定）進入停貨一，否則冷卻一年。
 *  - 停貨一、停貨二各一季：大盤不賣你貨（相場進貨 0），同業調貨不開，菓子折不能出價，不接新合約；
 *    停貨二另封本地區委託採買一季、相鄰地區一個月。季末條件仍成立：停貨一→大商（名望至少三階）→停貨二→豪商（至少四階）→永久停貨。
 *    季末不成立：制裁結束、冷卻一年。停貨一律滿九旬才判定；中途只有例會加入協議付和解金、公儀調停能解除（豪商之後不能；收手解除已於第三百七十三節取消）。
 *  - 永久停貨：每季例會旬旬報勸你搬走；遷居到新城一切重來。名號跟著人走，木戶黃門查抄時拿掉。
 *  狀態：G.dapan{st,n,acc,kept,gift,all,calm,streak,cool,blk,pen}；名號 G.dpTitle（1 大商、2 豪商）。數值 ODDS.dapan、COSTS.dapan*；文字 dp.*。
 * ===================================================================== */
const DPO=()=>ODDS.dapan;
/** 答應大盤敲打期間，單項本業貨每旬的出貨上限（穩定供貨線的八成，在協議裡取配額與八成較低者）；不適用時回傳 Infinity（第三百九十節：比照協議配額顯示在出貨拉霸）。季末判定仍照全部貨值合計。 */
function dpKnockCap(name){
  const D=G&&G.dapan;if(!D||D.st!=='knock'||!D.acc)return Infinity;
  const c=COMM_MAP[name];if(!c||c.luxury||c.sys!==G.sysKey||(typeof isGoyo==='function'&&isGoyo(name))||tradeGrace(name))return Infinity;
  const l=supplyLine(name);if(!(l>0))return Infinity;
  const v=DPO().cap*l;return Math.floor(guildMember()?Math.min(quotaOf(name),v):v);
}
const dpS=()=>G.dapan||(G.dapan={st:null,n:0,streak:0,cool:0});
const dpSt=()=>(G&&G.dapan&&G.dapan.st)||null;
/** 大盤不賣你貨（停貨一、停貨二、永久停貨）。 */
const dpStop=()=>{const s=dpSt();return s==='stop1'||s==='stop2'||s==='perm'};
/** 能和解、能公儀調停的停貨（豪商之後不能）。 */
const dpSettleable=()=>{const s=dpSt();return s==='stop1'||s==='stop2'};
/** 大盤制裁期間（敲打起到永久停貨）：不能參選公會長（25_guild.js〔gm〕 的 gmBarred）。 */
function dapanSanctioned(){return !!dpSt()}
const dpLeft=()=>Math.max(0,DPO().turns-((G.dapan&&G.dapan.n)||0));
/** 停貨二的大口買付：這個地區此刻被封住。 */
function dpBlocked(rid){const B=G&&G.dapan&&G.dapan.blk;if(!B)return false;return (rid===B.home&&G.turn<=B.until)||(B.adj.includes(rid)&&G.turn<=B.adjUntil)}
const dpSettleKey=()=>dpSt()==='stop2'?'dapanSettle2':'dapanSettle1';
const dpKogiKey=()=>dpSt()==='stop2'?'dapanKogi2':'dapanKogi1';
/** 制裁結束：冷卻一年，之後從敲打重新判定。 */
function dpEnd(){const D=dpS(),P=DPO();
  if(D.st==='stop1'||D.st==='stop2'){const p=P.pen[D.st];D.pen={st:D.st,up:p.up,down:1,until:G.turn+P.cool}}   // 停貨沒撐過（季末不成立、和解、公儀調停）：冷卻期間市佔漲得慢（第三百七十四、四百五十二節）
  D.st=null;D.n=0;D.calm=0;D.streak=0;D.blk=null;D.cool=G.turn+P.cool}
/** 市佔增跌幅倍數（第三百七十四節）：停貨一、二期間增幅減半跌幅加倍；沒撐過的冷卻期照 ODDS.dapan.pen；開了別家或沒有制裁時回 null。 */
function dpShareMul(){
  const D=G&&G.dapan;if(!D||(typeof bekkeOn==='function'&&bekkeOn()))return null;
  if(D.st==='stop1'||D.st==='stop2')return {k:'during',up:1,down:1};   // 停貨期間改為流失（dpGapNow）
  if(D.pen&&G.turn<D.pen.until)return {k:D.pen.st,up:D.pen.up,down:D.pen.down,left:D.pen.until-G.turn};
  return null;
}
function dpStart(st,log){
  const D=dpS(),P=DPO(),put=t=>{pushNews(t);log.push(t)};
  if(st==='stop1'||!D.drift)D.drift={base:dpDriftBase(),gap:0,lastT:null};   // 停貨一記基準；停貨二接著扣
  D.st=st;D.n=0;D.all=true;D.calm=0;
  if(st==='stop1')put(NEWS('dp.stop1',{a:fmt(costOf('dapanSettle1'))}));
  else{
    const home=homeCity().region_id,adj=(P.adj[home]||[]).filter(r=>REG_LIST.some(x=>x.id===r));
    const t1=G.turn+1,c1=G.cycle%3+1;                 // 停貨從下一旬開始；相鄰地區封到那一旬所在的月底
    D.blk={home,until:G.turn+P.turns,adj,adjUntil:t1+(3-c1)};
    put(NEWS('dp.stop2',{r:REG_NAME(home),adj:adj.map(r=>'【'+REG_NAME(r)+'】').join(''),a:fmt(costOf('dapanSettle2'))}));
  }
}
function dpHist(key){const ct=homeCity();G.cityHist=G.cityHist||{};(G.cityHist[ct.id]=G.cityHist[ct.id]||[]).push({year:G.year,title:NEWS(key,{f:G.firm})})}
/** 每次推進的出貨之後（autoShip 外層）：累計判定、各段計數與季末結算。 */
function dpEval(log){
  if(!G||G.ended)return;
  const D=dpS(),P=DPO(),put=t=>{pushNews(t);log.push(t)};
  if(D.st==='perm')return;
  const mem=guildMember(),sv=n=>(G.mk[n]&&G.mk[n].shipped)||0;
  const L=tradeComms().filter(c=>!c.luxury&&!tradeGrace(c.name)&&supplyLine(c.name)>0);
  const judged=L.length>0&&!monoNow();             // 專賣株期間這一旬不算（不累計也不歸零）
  const R_=TURNRP||{},stable=judged&&!(R_.short&&R_.short.length)&&!(R_.squeeze&&R_.squeeze.length);
  let lineV=0,shipV=0,capV=0;L.forEach(c=>{const l=supplyLine(c.name);lineV+=c.base*l;shipV+=c.base*sv(c.name);capV+=c.base*(mem?Math.min(quotaOf(c.name),P.cap*l):P.cap*l)});
  const sh=(G.share&&G.share.me)||0;
  if(!D.st){
    if(G.turn<P.after||G.turn<(D.cool||0)){D.streak=0;return}
    if(!judged)return;
    const over=!mem||L.some(c=>sv(c.name)>quotaOf(c.name));
    D.streak=sh>=P.share&&stable&&over?(D.streak||0)+1:0;
    if(D.streak>=P.streak){
      Object.assign(D,{st:'knock',n:0,acc:false,kept:true,gift:0,all:true,streak:0});
      queueFaceEvent({type:'dapanKnock',turn:G.turn});put(NEWS('dp.knock'));
    }
    return;
  }
  D.n++;
  if(judged&&!stable)D.all=false;
  if(D.st==='knock'){
    if(D.acc&&judged){
      if(shipV>capV+1e-6)D.kept=false;
      if(D.kept)D.gift+=P.gift*L.reduce((a,c)=>a+P.cut*supplyLine(c.name)*marketQuote(c.name),0);
      if(R_.fame<0){setFame((G.fame||0)-R_.fame);R_.fame=0}   // 答應了：這一季不算供貨不穩
      delete R_.short;delete R_.squeeze;R_.supplyStable=true;
    }
    if(D.n<P.turns)return;
    if(D.acc&&D.kept){const g=Math.round(D.gift);G.silver+=g;put(NEWS('dp.knockOk',{a:fmt(g)}));sfx.coin();dpEnd();return}
    if(sh>=P.share&&D.all){dpStart('stop1',log);return}
    put(NEWS('dp.knockEnd'));dpEnd();return;
  }
  // 停貨一、停貨二
  /* 停貨一、二一律滿九旬才判定；中途收斂出貨不再提早解除，要提早結束只能例會和解或公儀調停（第三百七十三節） */
  if(D.n<P.turns)return;
  if(!(sh>=P.share&&D.all)){put(NEWS('dp.fail'));dpEnd();return}
  if(D.st==='stop1'){
    if((G.dpTitle||0)<1){G.dpTitle=1;dpHist('dp.bigHist');titleGain('big')}
    put(NEWS('dp.big',{f:G.firm}));dpStart('stop2',log);
  }else{
    if((G.dpTitle||0)<2){G.dpTitle=2;dpHist('dp.gouHist');titleGain('gou')}
    D.st='perm';D.n=0;put(NEWS('dp.gou',{f:G.firm}));
  }
}
/* ---------- 停貨期間市佔流失（第四百五十二節） ---------- */
const DPX=()=>ODDS.dapan.drift;
/** 判定用的本業一般貨（同 dpEval）。 */
const dpJudgeComms=()=>tradeComms().filter(c=>!c.luxury&&!tradeGrace(c.name)&&supplyLine(c.name)>0);
/** 基準：此刻的穩定供貨線（照基準價合計）。 */
function dpDriftBase(){return dpJudgeComms().reduce((a,c)=>a+c.base*supplyLine(c.name),0)}
/** 這一旬有沒有推力：上貢、專賣株、本城同業出事（出事那一旬），或出貨（不含退貨）達門檻。 */
function dpDriftPush(){
  if(G.tribute||monoNow())return true;
  if(rivalsHere().some(n=>{const m=msOf(n);return m.ev<1&&m.evT>=3}))return true;   // 本城同業失火、遭竊、船難：只算出事那一旬（事件持續 3 旬，五家同業若每旬都算會近六成時間不流失）
  const D=G.dapan,X=DPX(),L=dpJudgeComms();
  const shipV=L.reduce((a,c)=>a+c.base*((G.mk[c.name]&&G.mk[c.name].shipped)||0),0);
  const capV=L.reduce((a,c)=>{const k=shipCap(c.name);return a+c.base*(isFinite(k)?k:0)},0);
  const thr=Math.min(X.push*((D.drift&&D.drift.base)||0),X.capFrac*capV);
  return thr>0&&shipV>=thr;
}
/** 每旬出貨後：停貨期間沒推力就流失（停貨一最多 cap1，兩段合計 cap）。 */
function dpDriftStep(){
  const D=G.dapan;if(!D||(D.st!=='stop1'&&D.st!=='stop2')||(typeof bekkeOn==='function'&&bekkeOn()))return;
  const X=DPX(),Dr=D.drift||(D.drift={base:dpDriftBase(),gap:0,lastT:null});
  if(Dr.lastT===G.turn)return;Dr.lastT=G.turn;
  Dr.push=dpDriftPush();
  if(Dr.push)return;
  Dr.gap=Math.min(D.st==='stop1'?X.cap1:X.cap,(Dr.gap||0)+X.per);G.share=null;shareFactor();
}
/** 目前的流失量：停貨中看 D.drift.gap，停貨結束後看收回中的 D.dheal；開了別家就沒有。 */
function dpGapNow(){
  const D=G&&G.dapan;if(!D||(typeof bekkeOn==='function'&&bekkeOn()))return 0;
  if((D.st==='stop1'||D.st==='stop2')&&D.drift)return D.drift.gap||0;
  return D.dheal||0;
}
/** 換旬時：停貨已結束（沒撐過、和解、調停、成了豪商）就把流失轉成收回中，每旬收回一成。 */
function dpGapTurn(){
  const D=G&&G.dapan;if(!D)return;
  if(D.drift&&D.st!=='stop1'&&D.st!=='stop2'){D.dheal=(D.dheal||0)+(D.drift.gap||0);delete D.drift}
  if(D.dheal>0){D.dheal*=1-DPO().pen.heal;if(D.dheal<0.0005)D.dheal=0}
  if(typeof bekkeOn==='function'&&bekkeOn()){D.dheal=0;if(D.drift)D.drift.gap=0}
}
{const _a=autoShip;autoShip=function(log){const r=_a.apply(this,arguments);try{dpDriftStep()}catch(e){console.error(e)}dpEval(log);return r}}
/* 栽贓、闕所本城同業成功：停貨期間收回 1 個百分點 */
{const _e=evilAdd;evilAdd=function(kind,cid,half){const r=_e.apply(this,arguments);try{
  const D=G.dapan;if(!half&&D&&D.drift&&(D.st==='stop1'||D.st==='stop2')&&['frame','kessho'].includes(kind)){const n=npc(cid);
    if(n&&n.role==='rival'&&(n.cityId===G.cityId||kind==='kessho')){D.drift.gap=Math.max(0,(D.drift.gap||0)-DPX().back);G.share=null}}
}catch(e){console.error(e)}return r}}
/** 日期前進之後（advanceTurn）：永久停貨時，每季例會旬勸你搬走。 */
function dapanTick(log){if(dpSt()==='perm'&&isMeetingTurn()){const t=NEWS('dp.nudge');pushNews(t);log.push(t)}}

/* ---------- 停貨：相場進不了貨、同業不肯調貨、菓子折標不得、不接新合約 ---------- */
{const _m=maxBuy;maxBuy=function(){return dpStop()?0:_m.apply(this,arguments)}}
{const _b=buyGoods;buyGoods=function(){if(dpStop())return {ok:false,msg:MSG('dp.noBuy')};return _b.apply(this,arguments)}}
{const _d=dealerReqs;dealerReqs=function(cid){const n=npc(cid);if(n&&n.role==='rival'&&dpStop()&&dealReady(cid))return [{k:'rv_dapan',info:true,name:UT('dp.rvOff'),desc:UT('dp.rvOff.d')}];return _d.apply(this,arguments)}}
{const _d=dealerDo;dealerDo=function(cid,k){if(dpStop()&&typeof k==='string'&&k.startsWith('rv_'))return MSG('dp.noDeal');return _d.apply(this,arguments)}}
{const _b=meetBidBlock;meetBidBlock=function(){return dpStop()?UT('dp.noBid'):_b.apply(this,arguments)}}
{const _k=kakeOffer;kakeOffer=function(){return dpStop()?null:_k.apply(this,arguments)}}
{const _k=kakeTick;kakeTick=function(){const r=_k.apply(this,arguments);if(dpStop()&&G.kakeMarks)G.kakeMarks.ids=[];return r}}
{const _p=ptOffer;ptOffer=function(){return dpStop()?null:_p.apply(this,arguments)}}
{const _g=govSmallOffer;govSmallOffer=function(){return dpStop()?null:_g.apply(this,arguments)}}
{const _g=govWarOffer;govWarOffer=function(){return dpStop()?null:_g.apply(this,arguments)}}
{const f=REG_FAVORS.find(x=>x.k==='rhonjin');if(f){const _a=f.avail;f.avail=n=>!dpStop()&&(!_a||_a(n))}}
{const _s=specialList;specialList=function(){const L=_s.apply(this,arguments);return dpStop()?L.filter(x=>x.special!=='tribute'):L}}

/* ---------- 停貨二：委託採買封住本地區與相鄰地區 ---------- */
{const _d=destList;destList=function(){const L=_d.apply(this,arguments);return Array.isArray(L)?L.map(x=>x&&x.ct&&dpBlocked(x.ct.region_id)?Object.assign({},x,{blocked:true}):x):L}}
{const _s=sendVoyage;sendVoyage=function(captId,budget,destId){const ct=CITY(destId);if(ct&&dpBlocked(ct.region_id))return {ok:false,msg:MSG('dp.voyBlock',{r:REG_NAME(ct.region_id)})};return _s.apply(this,arguments)}}
{const _v=ACT.vAdd;ACT.vAdd=function(){const R_=UI.s.route,ct=R_&&CITY(R_.dest);if(ct&&dpBlocked(ct.region_id)){toast(MSG('dp.voyBlock',{r:REG_NAME(ct.region_id)}),4200);return}return _v.apply(this,arguments)}}
{const _v=ACT.vDest;ACT.vDest=function(el){const ct=CITY(el.dataset.id);if(ct&&dpBlocked(ct.region_id))return;return _v.apply(this,arguments)}}

/* ---------- 名號：大商至少三階、豪商至少四階 ---------- */
{const _f=fameTier;fameTier=function(){const t=_f();const T=G?G.dpTitle||0:0;return T>=2?Math.max(t,4):T>=1?Math.max(t,3):t}}
{const _k=komonPunish;komonPunish=function(){const r=_k.apply(this,arguments);G.dpTitle=0;return r}}   // 木戶黃門拿掉名號（永久停貨照舊）
{const _m=moveDepart;moveDepart=function(){const r=_m.apply(this,arguments);G.dapan=null;return r}}   // 遷居：新城的大盤從頭判定

/* ---------- 敲打：大盤問屋來訪（旬報後） ---------- */
FACE_TITLE.dapanKnock='dp.knock.t';
{const _f=faceEventCard;faceEventCard=function(e){
  if(!e||e.type!=='dapanKnock')return _f.apply(this,arguments);
  const D=G.dapan;if(!D||D.st!=='knock'||D.n>0||D.acc)return null;
  const pt='<div style="float:left;width:56px;height:56px;font-size:40px;line-height:56px;text-align:center;margin-right:6px">🏯</div>';
  const buttons='<div class="grid2"><button class="pixel-btn btn-sm btn-gold" data-act="dpAccept">'+UT('btn.dpAccept')+'</button><button class="pixel-btn btn-sm" data-act="faceNext">'+UT('btn.dpRefuse')+'</button></div>';
  return '<div class="card warn" style="display:flow-root">'+pt+'<div><b style="font-size:17px">'+esc(UT('dp.who'))+'</b> <span class="tag gray">'+UT('face.faceEventCard.12',{a:esc(UT('dp.tag')),b:esc(UT('dp.knock.line')),c:esc(UT('dp.knock.eff'))})+'</div>'+buttons+'</div>';
}}
ACT.dpAccept=()=>{const D=G.dapan;if(D&&D.st==='knock'&&D.n===0){D.acc=true;toast(MSG('dp.accept'),4200);save()}UI.hideInfo()};

/* ---------- 和解：例會加入協議（或重申守約）付和解金 ---------- */
function dpSettle(join){
  const C=G.cartel,k=dpSettleKey(),a=costOf(k);
  if(!afford(k)){toast(MSG('dp.short',{a:fmt(a)}));return false}
  if(!C.paid){if(!spendAP())return false;C.paid=true}
  spend(k);
  if(join){C.state='pledged';C.bond=a;C.comp=Math.min(90,(C.comp||0)+3)}else C.bond=(C.bond||0)+a;   // 和解金全額記為訂約金：之後違約被查獲整筆沒收
  dpEnd();const t=NEWS('dp.settleN');pushNews(t);
  toast(MSG('dp.settle',{a:fmt(a)}),4200);sfx.coin();UI.render();refreshSheet();return true;
}
{const _c=ACT.cartel;ACT.cartel=function(el){
  if(el&&el.dataset.s==='pledged'&&dpSettleable()&&!guildMember()){UI.s.quitArm=false;dpSettle(true);return}
  return _c.apply(this,arguments);
}}
ACT.dpSettle=()=>{const M=meetNow();if(!M||!M.att||!dpSettleable()||!guildMember())return;dpSettle(false)};
{const _g=SHEETS.guild;SHEETS.guild=function(){
  const o=_g.apply(this,arguments),M=meetNow();
  if(o&&M&&M.att&&M.step===1&&dpSettleable()){
    const c=costTxt(dpSettleKey());
    const add=guildMember()?'<div class="notice tiny">'+UT('dp.settleNoteMem',{c})+'</div><button class="pixel-btn btn-gold" style="width:100%;margin-bottom:4px" data-act="dpSettle">'+UT('btn.dpSettle')+'</button>'
      :'<div class="notice tiny">'+UT('dp.settleNote',{c})+'</div>';
    o.html=o.html.replace('</div>',"</div>"+add);   // 放在步驟列之後
  }
  return o;
}}

/* ---------- 公儀調停：吟味方六階 御目付（第二百零四節），停貨一、二期間 ---------- */
FAVORS.judiciary.push(favorText({k:'kogi',rank:6,exactRank:true,cd:12,drop:20,avail:()=>dpSettleable()}));
{const _chk=regFavorCheck;regFavorCheck=function(f,n){if(f&&f.k==='kogi'){if(!dpSettleable())return MSG('dp.noDeal');if(!afford(dpKogiKey()))return MSG('dp.short',{a:fmt(costOf(dpKogiKey()))})}return _chk.apply(this,arguments)}}
REG_FAVOR.kogi=()=>{const k=dpKogiKey(),a=costOf(k);spend(k);dpEnd();pushNews(NEWS('dp.kogiN'));return MSG('dp.kogi',{a:fmt(a)})};

/* ---------- 相場頂端的提示 ---------- */
{const _r=renderMarket;renderMarket=function(){
  _r.apply(this,arguments);
  const s=dpSt();if(!s)return;const D=G.dapan;
  const t=s==='perm'?UT('dp.mk.perm'):s==='knock'?UT(D.acc?'dp.mk.knockAcc':'dp.mk.knock',{n:dpLeft()}):UT('dp.mk.stop',{n:dpLeft()});
  const v=$('#view-market');if(v)v.insertAdjacentHTML('afterbegin','<div class="notice" style="margin-bottom:6px">'+esc(t)+'</div>');
}}

/* ═════ [bekke] ═════ */
'use strict';
/* =====================================================================
 * 別家（DESIGN_NOTES 第三百二十節、第三百二十八節第十段、第三百三十一節）
 *  - 開店：好感 100 的大番頭「吩咐差事」裡的「出去開別家」。要先有大商名號（沒有就不出現）；市佔 30%、大番頭任職滿一年、現款三萬兩，
 *    名冊出身的大番頭才行；開店資金一萬兩。大番頭離開，成為本城同業「本家屋號·別家」，好感鎖 100（繼承人也是）。
 *  - 市佔：你和別家合起來照原本的算法算（別家不算一般同業），再分成你三分之二、別家三分之一；穩定供貨線與相場進貨上限照合起來的算。
 *    別家是空殼：不進貨、不出貨（rivalSupply 跳過），你出不夠全城就缺。
 *  - 協議身份永遠跟你相反（G.bekke.inG）：你在協議內，超過配額算別家的、不判違約；你在協議外，別家在協議裡，你向大盤進貨九六折（聯合斷貨時沒有），
 *    例會旬別家來問這期怎麼投。換邊：開張時、你在例會上加入或退出時立刻換；被查獲違約後要等下一次例會。
 *  - 公會長改選：別家是投票人時來問要投給誰（你是候選人就預設投你）。菓子折別家不出價。
 *  - 往來：拜訪跳過交涉直接開請託；調貨（不看協議，加一成）、收他行貨（照最好的成數抽一成）；不扣好感，冷卻照一般三旬。
 *  - 名單排除：闕所、暗殺、放火、栽贓打壓、株札暫扣、同業事件、挖角、御用金攤派、督促分攤（他那一份算你）。
 *  - 開了別家，大盤停止一切制裁、不再判定。遷居後一切重來（舊別家留在舊城）。
 *  狀態 G.bekke{cid,city,inG,t,vote,elect}。數值 ODDS.bekke、COSTS.bekkeOpen；文字 bk.*。
 * ===================================================================== */
const BKO=()=>ODDS.bekke;
function isBekke(x){const B=G&&G.bekke;if(!B||B.city!==G.cityId)return false;const c=typeof x==='string'?x:x&&x.cid;return !!c&&c===B.cid}
const bekkeOn=()=>!!(G&&G.bekke&&G.bekke.city===G.cityId&&npc(G.bekke.cid)&&alive(G.bekke.cid));
/** 別家的市佔＝你的一半（你與別家合起來的三分之一）。 */
const bekkeShare=()=>bekkeOn()?((G.share&&G.share.me)||0)/2:0;
const bekkeFirm=()=>UT('bk.firm',{f:(SYS_BY_KEY[G.sysKey]||{}).firm||G.firm});

/* ---------- 市佔：別家不當一般同業算，合起來再分 ---------- */
let BK_HIDE=false;
{const _r=rivalsHere;rivalsHere=function(){const L=_r.apply(this,arguments);return BK_HIDE?L.filter(n=>!isBekke(n)):L}}
{const _m=marketShares;marketShares=function(){
  if(!bekkeOn())return _m.apply(this,arguments);
  BK_HIDE=true;let S;try{S=_m.apply(this,arguments)}finally{BK_HIDE=false}
  const tot=S.me||0,me=tot*2/3;
  S.me=me;if(S.mine)S.mine.share=me;
  S.rows.push({cid:G.bekke.cid,name:bekkeFirm(),stock:1,fame:0,ev:1,raided:false,score:0,share:tot/3,prev:null,bekke:true});
  S.factor=clamp(1+3*(me-0.05),0.85,1.5);
  return S;
}}
{const _s=suspBonus;suspBonus=function(){return _s.apply(this,arguments)+bekkeShare()}}   // 穩定供貨線、相場進貨上限都加上別家那一份

/* ---------- 協議：一進一出 ---------- */
{const _u=unitBuyCost;unitBuyCost=function(name){const p=_u.apply(this,arguments);return bekkeOn()&&G.bekke.inG&&!guildMember()&&!(G.cartel.sanction>0)?Math.max(p*BKO().disc,marketFloor(name)):p}}
{const _e=evalCartel;evalCartel=function(log){
  if(bekkeOn()&&!G.bekke.inG&&guildMember()){const Q=G.shipQuota||(G.shipQuota={});ownComms().forEach(c=>{Q[c.name]=1e9})}   // 超過配額的算別家名下出的
  return _e.apply(this,arguments);
}}
{const _c=ACT.cartel;ACT.cartel=function(el){const r=_c.apply(this,arguments);if(bekkeOn())G.bekke.inG=!guildMember();return r}}
{const _t=meetingTick;meetingTick=function(log){
  const r=_t.apply(this,arguments);
  const M=meetNow(),B=G.bekke;
  if(bekkeOn()&&M&&M.mt===G.turn&&!M.bkAsked){
    M.bkAsked=true;B.inG=!guildMember();B.vote=null;B.elect=null;
    if(B.inG&&!meetEasyYear())queueFaceEvent({type:'bekkeVote',cid:B.cid,turn:G.turn});
    const E=M.el;
    if(E&&!E.done&&(E.voters||[]).includes(B.cid)){if(E.cands.includes('me'))E.votes[B.cid]='me';queueFaceEvent({type:'bekkeElect',cid:B.cid,turn:G.turn})}
  }
  return r;
}}
FACE_TITLE.bekkeVote='bk.vote.t';FACE_TITLE.bekkeElect='bk.vote.t';
FACE_EXT.bekkeVote=e=>{
  if(!bekkeOn()||!G.bekke.inG||e.cid!==G.bekke.cid)return null;const M=meetNow();if(!M||M.voted)return null;
  return {line:UT('bk.vote.line'),effect:UT('bk.vote.eff'),buttons:'<div class="grid2"><button class="pixel-btn btn-sm btn-green" data-act="bkVote" data-v="normal">'+UT('btn.bkVoteN')+'</button><button class="pixel-btn btn-sm btn-red" data-act="bkVote" data-v="restrict">'+UT('btn.bkVoteR')+'</button></div>'};
};
ACT.bkVote=el=>{if(bekkeOn()){G.bekke.vote=el.dataset.v==='restrict'?'restrict':'normal';toast(MSG('bk.voteOk',{v:policyName(G.bekke.vote)}))}UI.hideInfo()};
FACE_EXT.bekkeElect=e=>{
  const M=meetNow(),E=M&&M.el;if(!bekkeOn()||!E||E.done||e.cid!==G.bekke.cid)return null;
  return {line:UT('bk.elect.line'),effect:UT('bk.elect.eff'),buttons:'<div class="grid2">'+E.cands.map(k=>'<button class="pixel-btn btn-sm btn-gold" data-act="bkElect" data-k="'+esc(k)+'">'+esc(UT('btn.bkElect',{n:gmName(k)}))+'</button>').join('')+'</div>'};
};
ACT.bkElect=el=>{
  const M=meetNow(),E=M&&M.el,k=el.dataset.k;
  if(bekkeOn()&&E&&!E.done&&E.cands.includes(k)){G.bekke.elect=k;E.votes[G.bekke.cid]=k;toast(MSG('bk.electOk',{n:gmName(k)}))}
  UI.hideInfo();
};
{const _p=gmRivalPick;gmRivalPick=function(v,A,B){
  if(isBekke(v)){const k=G.bekke.elect;if(k&&(k===A||k===B))return k;if(A==='me'||B==='me')return 'me'}
  return _p.apply(this,arguments);
}}

/* ---------- 往來：拜訪跳過交涉、調貨、收他行貨 ---------- */
let BK_VISIT=false;
{const _v=ACT.visit;ACT.visit=function(el){BK_VISIT=!!(el&&isBekke(el.dataset.cid)&&el.dataset.err!=='1');return _v.apply(this,arguments)}}
{const _b=battleStart;battleStart=function(cid){
  if(BK_VISIT&&isBekke(cid)){
    BK_VISIT=false;BT=null;musicWant('market');logRel(cid,UT('bk.greet'));
    if(reqList(cid).length)UI.showInfo(UT('bt.battleEnd.7',{a:nameOf(cid)}),requestHtml(cid,UT('bk.greet')));
    else toast(UT('bk.greet')+UT('bk.none'),3600);
    UI.render();refreshSheet();return;
  }
  BK_VISIT=false;return _b.apply(this,arguments);
}}
/** 別家收他行貨：照好感最高時的成數，量大照常打折，別家抽一成。 */
function bekkeXQuote(name,q){const c=COMM_MAP[name];if(!c)return 0;const m=clamp(0.42+0.30*trustFactor(100),0.35,0.9);return Math.round(c.base*m*(1-Math.min(0.25,0.002*q))*q*BKO().xCut)}
{const _d=dealerReqs;dealerReqs=function(cid){
  if(!isBekke(cid))return _d.apply(this,arguments);
  if(!dealReady(cid))return [];
  const out=[],L=rivalLot(cid);
  if(L)out.push({k:'bkv_'+L.n,name:UT('bk.rv',{a:L.c.short,b:L.q}),desc:UT('bk.rv.d',{c:fmt(Math.round(L.cost*BKO().rvMark))})});
  Object.keys(G.xinv||{}).filter(k=>G.xinv[k]>0&&COMM_MAP[k]).forEach(k=>{const q=G.xinv[k];out.push({k:'bkx_'+k,name:UT('bk.x',{a:xName(k),b:q}),desc:UT('bk.x.d',{c:fmt(bekkeXQuote(k,q))})})});
  return out;
}}
{const _d=dealerDo;dealerDo=function(cid,k){
  if(!isBekke(cid)||typeof k!=='string')return _d.apply(this,arguments);
  const r=R(cid);
  if(k.startsWith('bkv_')){
    const L=rivalLot(cid);if(!L||L.n!==k.slice(4))return UT('deal.dealerDo');
    const cost=Math.round(L.cost*BKO().rvMark);if(G.silver<cost)return MSG('dp.short',{a:fmt(cost)});
    G.silver-=cost;addStock(L.n,L.q,cost/L.q);stockAdd(L.n,L.q,false);r.dealT=G.turn;
    const m=MSG('bk.rvOk',{a:L.c.short,b:L.q,c:fmt(cost)});logRel(cid,m);coinFx();return m;
  }
  if(k.startsWith('bkx_')){
    const name=k.slice(4),q=(G.xinv||{})[name]||0;if(q<=0)return MSG('bk.gone');
    const v=bekkeXQuote(name,q);G.silver+=v;delete G.xinv[name];r.dealT=G.turn;
    const m=MSG('bk.xOk',{a:xName(name),b:q,c:fmt(v)});logRel(cid,m);coinFx();return m;
  }
  return _d.apply(this,arguments);
}}
{const _h=rivalEventHook;rivalEventHook=function(n){return isBekke(n)?null:_h.apply(this,arguments)}}
/** 別家過世：繼承人接手，好感照樣鎖 100。 */
{const _h=rivalHeirTick;rivalHeirTick=function(log){
  const B=G.bekke,old=B&&B.city===G.cityId?npc(B.cid):null;
  const r=_h.apply(this,arguments);
  if(old&&old.heir&&B.cid===old.cid&&npc(old.heir)){
    B.cid=old.heir;const rr=R(old.heir);rr.met=true;rr.seen=true;rr.bond=Object.assign({},rr.bond||{mult:1},{label:bekkeFirm(),introId:null});rr.lockAff=true;setAff(rr,100);addKnown(old.heir);
    const t=NEWS('bk.heir',{b:bekkeFirm(),n:nameOf(old.heir)});pushNews(t);log.push(t);
  }
  return r;
}}

/* ---------- 大盤：有了別家就不再過問 ---------- */
{const _e=dpEval;dpEval=function(){if(bekkeOn())return;return _e.apply(this,arguments)}}
{const _t=dapanTick;dapanTick=function(){if(bekkeOn())return;return _t.apply(this,arguments)}}
{const _m=moveDepart;moveDepart=function(){const r=_m.apply(this,arguments);G.bekke=null;return r}}   // 遷居：舊別家留在舊城（好感 100 照舊，照第二百六十四節成為外城友人），新城可以再開

/* ---------- 開店：大番頭的心腹指令 ---------- */
function bekkeLack(e){
  const O=BKO(),L=[];
  if(((G.share&&G.share.me)||0)<O.share)L.push(UT('bk.need.share'));
  if(chiefTenure(e)<O.tenure)L.push(UT('bk.need.tenure'));
  if(G.silver<O.cash)L.push(UT('bk.need.cash',{a:fmt(O.cash)}));
  return L;
}
function bekkeHtml(e){
  if(!e||e.rank!=='chief'||!(G.dpTitle>=1)||bekkeOn())return '';   // 沒有大商名號：還沒想到這一招
  const L=bekkeLack(e);
  return UT('bk.cmd',{f:esc(bekkeFirm()),c:costTxt('bekkeOpen')})+(L.length?'<div class="tiny" style="color:#b3261e;margin-top:2px">'+esc(UT('bk.lack',{a:L.join(NAMES_SEP)}))+'</div>':'')
    +'<button class="pixel-btn btn-sm btn-gold" style="width:100%;margin-top:4px" data-act="bekkeOpen" data-id="'+e.id+'" '+(L.length?'disabled':'')+'>'+UT('btn.bekkeOpen')+'</button></div>';
}
{const _o=scOrders;scOrders=function(e){const h=_o.apply(this,arguments);return e&&e.rank==='chief'&&empAff(e)>=100?h+bekkeHtml(e):h}}
ACT.bekkeOpen=el=>{
  const e=G.emps.find(x=>x.id===el.dataset.id);if(!e||e.rank!=='chief'||empAff(e)<100||!(G.dpTitle>=1)||bekkeOn())return;
  if(bekkeLack(e).length){toast(MSG('bk.cant'));return}
  spend('bekkeOpen');
  if(!e.cid)kidLeave(e);                            // 自家栽培的大番頭：用他的人物紀錄（34_industry.js〔kidrec〕）
  const cid=e.cid||e.pid,n=npc(cid)||(G.world.npcs[cid]={cid,cityId:G.cityId,role:'rival',pos:null});
  G.emps=G.emps.filter(x=>x!==e);
  n.role='rival';n.cityId=G.cityId;n.hired=false;n.pos=null;delete n.raided;delete n.suspUntil;delete n.ms;delete n.heir;
  const r=R(cid);r.met=true;r.seen=true;r.bond=Object.assign({},r.bond||{mult:1},{label:bekkeFirm(),introId:null});r.lockAff=true;setAff(r,100);addKnown(cid);
  if(G.introId===cid)G.introId=null;
  G.bekke={cid,city:G.cityId,inG:!guildMember(),t:G.turn,vote:null,elect:null};
  if(G.dapan&&G.dapan.st){G.dapan.st=null;G.dapan.blk=null;pushNews(NEWS('bk.dapan'))}
  if(G.dapan)G.dapan.pen=null;                     // 開了別家：市佔的增跌幅懲罰一併取消（第三百七十四節）   // 大盤停止一切（第三百二十八節第十段）
  G.share=marketShares();
  const ct=homeCity();G.cityHist=G.cityHist||{};(G.cityHist[ct.id]=G.cityHist[ct.id]||[]).push({year:G.year,title:NEWS('bk.hist',{f:G.firm,b:bekkeFirm()})});
  pushNews(NEWS('bk.open',{n:e.name,f:bekkeFirm()}));
  toast(MSG('bk.open',{n:e.name,f:bekkeFirm()}),4200);sfx.coin();UI.hideInfo();UI.render();refreshSheet();
};


/* ═════ [kidrec] ═════ */
'use strict';
/* =====================================================================
 * 自家栽培店員的人物紀錄（DESIGN_NOTES 第三百三十二節）
 *  - 無名冊的店員（丁稚、三獻茶帶回的孩子）一進店就補一份人物紀錄 G.kidChars[pid]（pid＝'kid_'＋員工代號），員工記 e.pid。
 *    讀檔與開局後放進人物表 CHAR_MAP（名冊 CHARS 本身不動，不會被挑去補人；新開一局清掉上一局的）。
 *  - 只在開別家時用到：大番頭出去開別家，就用這份紀錄當他的人物身分（能力照他當下的數值寫進去）。
 *    其他規則不變：能力照舊讀員工紀錄、照舊成長；辭退、潛逃照舊消失。
 *  - 升遷時記一筆大事記；頭像沿用員工的外貌種子。
 * ===================================================================== */
const kidRecs=()=>G.kidChars||(G.kidChars={});
function kidMs(c,title,ev){c.milestones=c.milestones||[];c.milestones.push({year:yearStr(G.year),age:UT('kid.age',{a:Math.max(0,G.year-c.birth_year)}),title,event:ev})}
/** 取得（沒有就建立）某位無名冊店員的人物紀錄。 */
function kidRec(e){
  if(!G||!e||e.cid)return null;
  const R_=kidRecs();if(e.pid&&R_[e.pid])return R_[e.pid];
  const id='kid_'+e.id,rd=seeded(id),src=CHARS[Math.floor(rd()*CHARS.length)],b=e.age0!==undefined?e.age0:G.year-12,firm=(SYS_BY_KEY[G.sysKey]||{}).firm||G.firm;
  const c={id,kid:true,seed:e.id,name:e.name,gender:'m',primary_trait:src.primary_trait,secondary_trait:src.secondary_trait,weakness:src.weakness,native_region:homeCity().region_id,
    family_summary:UT('kid.summary',{a:Math.max(8,G.year-b),f:firm}),milestones:[],birth_year:b,death_year:b+55+Math.floor(rd()*25),derived_stats:Object.assign({},e.stats||{}),roles:[]};
  kidMs(c,UT('kid.ms.in'),UT('kid.ms.inEv',{f:firm}));
  R_[id]=c;CHAR_MAP[id]=c;e.pid=id;return c;
}
/** 人物表與存檔同步：清掉上一局留下的，補上這一局的；沒有紀錄的無名冊店員補上；已不在店也不在名冊上的刪掉。 */
function kidSync(){
  Object.keys(CHAR_MAP).forEach(k=>{if(k.startsWith('kid_'))delete CHAR_MAP[k]});
  if(!G)return;
  const R_=kidRecs(),keep=new Set();
  (G.emps||[]).forEach(e=>{if(!e.cid){const c=kidRec(e);if(c)keep.add(c.id)}});
  Object.keys(R_).forEach(k=>{if(G.world&&G.world.npcs&&G.world.npcs[k])keep.add(k)});
  Object.keys(R_).forEach(k=>{if(keep.has(k))CHAR_MAP[k]=R_[k];else delete R_[k]});
}
{const _h=hireEmp;hireEmp=function(cid){const e=_h.apply(this,arguments);if(e&&!e.cid)kidRec(e);return e}}
{const _n=newGame;newGame=function(){const r=_n.apply(this,arguments);kidSync();return r}}
{const _m=migrateSave;migrateSave=function(){const r=_m.apply(this,arguments);kidSync();return r}}
{const _p=promoteEmp;promoteEmp=function(id){const r=_p.apply(this,arguments);const e=r&&r.ok&&G.emps.find(x=>x.id===id);if(e&&!e.cid){const c=kidRec(e);if(c)kidMs(c,UT('kid.ms.up',{k:rankName(e.rank)}),UT('kid.ms.upEv',{f:(SYS_BY_KEY[G.sysKey]||{}).firm||G.firm,k:rankName(e.rank)}))}return r}}
/** 出去開別家：把當下的能力與年紀寫進紀錄，之後照名冊人物的規則走。 */
function kidLeave(e){
  const c=kidRec(e);if(!c)return null;
  c.derived_stats=Object.assign({},statsOfEmp(e));if(e.age0!==undefined)c.birth_year=e.age0;c.roles=['rival'];
  kidMs(c,UT('kid.ms.bk'),UT('kid.ms.bkEv',{b:bekkeFirm()}));CHAR_MAP[c.id]=c;return c;
}
/** 頭像：沿用店員時的外貌種子。 */
{const _p=portraitHtml;portraitHtml=function(cid,px,opt){
  const c=CH(cid);if(!c||!c.kid)return _p.apply(this,arguments);
  const blush=opt&&opt.blush||0,gray=opt&&opt.gray;
  const n=npc(cid),age=Math.max(14,ageOf(cid)),role=n?n.role:'guest',key=['edo3kid',cid,Math.floor(age/8),role].join('|')+(blush?'|b'+blush:'');
  const url=PT_CACHE[key]||(PT_CACHE[key]=ptDraw({seed:c.seed,gender:'m',age,role,rank:0,st:c.derived_stats,blush}));
  const size=px||48;return '<img class="pt" src="'+url+'" width="'+size+'" height="'+size+'" alt="" aria-hidden="true"'+(gray?' style="filter:grayscale(1);opacity:.7"':'')+'>';
}}


