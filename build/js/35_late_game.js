/* ═════ [kenjo] ═════ */
'use strict';
/* =====================================================================
 * 帝都獻上（DESIGN_NOTES 第三百一十九節、第三百三十三節；第一期，御用品另做）
 *  - 知名度第一次到 150（ODDS.kenjo.fame）記下；之後本城普請方六階官員來城時上門發佈（旬報後來訪）。永久有效、不限時、不會失敗。
 *  - 清單：這一局存在的每個行業一組（互斥的只算本局有的那一行），每組＝那一行的全部奢侈品，每項 1 件。
 *    算數的貨：本業庫存（扣掉合約保留）、他行貨、密庫裡的珍陀酒。
 *  - 交付：普請方六階官員在城的月份，有湊齊的組就上門收貨（一個月一次），按「獻上」交出全部湊齊的組，每組一段帝都回信、旬報、城史。
 *  - 交滿四組：每年正月，在一座港口城（不含本城）新增一項「本局沒有產地、還沒獻上的組」的奢侈品產地（G.devProd）。
 *  - 交滿五組：可以遷居京畿；已有京畿外城友人的，好感拉到 100，沒有就送一位京畿商人當外城友人（好感 100）。
 *  - 進度頁：筆記「紀錄」多一個分頁「帝都獻上」。遷居後進度照舊（跟著人走），交付對象換成新城的普請方六階。
 *  狀態 G.kenjo{reach,on,done{行業:{y,t}},vm,newY}。數值 ODDS.kenjo；文字 kj.*、rec.tab.kenjo。
 * ===================================================================== */
const KJO=()=>ODDS.kenjo;
const kjS=()=>G.kenjo||(G.kenjo={reach:false,on:null,done:{},vm:null,newY:null});
const KJ_WINE='prod_0803';                         // 珍陀酒：密庫的走私貨（wine）也算
/** 這一局的各組：[{k 行業, items 奢侈品}]。 */
function kjGroups(){const ab=absentSys();return SYS.filter(s=>s.key!==ab).map(s=>({k:s.key,items:commsOfSys(s.key).filter(c=>c.luxury)})).filter(g=>g.items.length)}
const kjCount=()=>Object.keys((G.kenjo&&G.kenjo.done)||{}).length;
/** 某項貨手上有幾件（本業扣合約保留、他行貨、密庫的珍陀酒）。 */
function kjHave(name){const c=COMM_MAP[name];let n=(G.xinv&&G.xinv[name])||0;if(c&&c.sys===G.sysKey)n+=kakeFree(name);if(name===KJ_WINE)n+=(G.contra&&G.contra.wine)||0;return n}
function kjTake(name){
  if(G.xinv&&G.xinv[name]>0){G.xinv[name]--;if(!G.xinv[name])delete G.xinv[name];return}
  if(name===KJ_WINE&&G.contra&&G.contra.wine>0){G.contra.wine--;return}
  stockTake(name,1,false);
}
const kjReady=()=>kjGroups().filter(g=>!kjS().done[g.k]&&g.items.every(c=>kjHave(c.name)>=1));
const kjSysName=k=>(NAMES.sys[k]||{}).name||k;
const kjItems=g=>g.items.map(c=>c.short).join(NAMES_SEP);
/** 本城在城的普請方六階官員。 */
function kjOfficial(){return officialsOf(G.cityId).find(n=>n.pos&&n.pos.court==='administration'&&n.pos.rank===6&&alive(n.cid)&&!jailed(n)&&!awayNow(n))||null}
/** 每旬（日期前進之後）。 */
function kenjoTick(log){
  if(!G||G.ended)return;
  const K=kjS(),O=KJO(),put=t=>{pushNews(t);log.push(t)};
  if(!K.reach&&(G.fame||0)>=O.fame)K.reach=true;
  if(!K.reach)return;
  // 交滿四組：每年正月新增一處珍品產地
  if(kjCount()>=O.newOrigin&&G.month===1&&G.cycle===1&&K.newY!==G.year){
    K.newY=G.year;
    const done=K.done,cands=[];
    kjGroups().filter(g=>!done[g.k]).forEach(g=>g.items.forEach(c=>{if(!CITIES.some(ct=>cityProds(ct).includes(c.name)))cands.push(c)}));
    const ports=CITIES.filter(ct=>ct.id!==G.cityId&&canSea(ct));
    if(cands.length&&ports.length){
      const c=pick(cands),ct=pick(ports);G.devProd=G.devProd||[];G.devProd.push({cityId:ct.id,name:c.name,year:G.year,kenjo:true});
      G.cityHist=G.cityHist||{};(G.cityHist[ct.id]=G.cityHist[ct.id]||[]).push({year:G.year,title:NEWS('cityHist.newProd',{n:c.short})});
      put(NEWS('kj.newProd',{c:ct.name,a:c.short}));
    }
  }
  const off=kjOfficial();if(!off)return;
  if(!K.on){K.on=G.turn;K.vm=G.year*100+G.month;queueFaceEvent({type:'kenjoOpen',cid:off.cid,turn:G.turn});put(NEWS('kj.openN',{n:nameOf(off.cid)}));return}
  const vm=G.year*100+G.month;
  if(K.vm!==vm&&kjReady().length){K.vm=vm;queueFaceEvent({type:'kenjoGet',cid:off.cid,turn:G.turn})}
}
FACE_TITLE.kenjoOpen='kj.title';FACE_TITLE.kenjoGet='kj.title';
FACE_EXT.kenjoOpen=()=>({line:UT('kj.open.line'),effect:UT('kj.open.eff')});
FACE_EXT.kenjoGet=e=>{
  const L=kjReady();if(!L.length||!G.kenjo||!G.kenjo.on)return null;
  return {line:UT('kj.get.line'),effect:UT('kj.get.eff',{a:L.map(g=>kjSysName(g.k)+'（'+kjItems(g)+'）').join(NAMES_SEP)}),
    buttons:'<div class="grid2"><button class="pixel-btn btn-sm btn-gold" data-act="kjGive" data-cid="'+e.cid+'">'+UT('btn.kjGive')+'</button><button class="pixel-btn btn-sm" data-act="faceNext">'+UT('btn.kjWait')+'</button></div>'};
};
/** 獻上：交出全部湊齊的組，每組一段帝都回信。 */
ACT.kjGive=el=>{
  const K=kjS(),O=KJO(),L=kjReady();if(!L.length){UI.hideInfo();return}
  const c0=kjCount(),parts=[],ct=homeCity();
  L.forEach(g=>{
    g.items.forEach(c=>kjTake(c.name));K.done[g.k]={y:G.year,t:G.turn};
    const a=kjItems(g),s=kjSysName(g.k),key=UI_TXT['kj.story.'+g.k]!==undefined?'kj.story.'+g.k:'kj.story.any';
    parts.push('<div class="card" style="margin:4px 0"><b class="small">'+esc(s)+'</b><div class="small" style="margin-top:2px">'+esc(UT(key,{a}))+'</div></div>');
    pushNews(NEWS('kj.giveN',{s,a}));
    G.cityHist=G.cityHist||{};(G.cityHist[ct.id]=G.cityHist[ct.id]||[]).push({year:G.year,title:NEWS('kj.hist',{f:G.firm,s})});
  });
  const c1=kjCount(),tot=kjGroups().length;
  if(c0<O.newOrigin&&c1>=O.newOrigin)parts.push('<div class="notice tiny">'+esc(UT('kj.m4'))+'</div>');
  if(c0<O.kinki&&c1>=O.kinki){
    parts.push('<div class="notice tiny">'+esc(UT('kj.m5'))+'</div>');pushNews(NEWS('kj.m5N'));
    if(!G.kyoTitle){G.kyoTitle=true;titleGain('kyo')}   // 京商名號（第三百五十六節）
    const own=outFriends().filter(cid=>{const n=npc(cid);return n&&CITY(n.cityId)&&CITY(n.cityId).region_id==='reg_central'});
    if(own.length)own.forEach(cid=>setAff(R(cid),100));
    else{
      const L2=CITIES.filter(c=>c.region_id==='reg_central').flatMap(c=>outCands(c.id));
      if(L2.length){const n=pick(L2);outMake(n.cid,UT('kj.bond'),100);logRel(n.cid,UT('kj.bond'));parts.push('<div class="notice tiny">'+esc(UT('kj.m5friend',{n:nameOf(n.cid)}))+'</div>')}
    }
  }
  if(c1>=tot&&c0<tot){parts.push('<div class="notice tiny">'+esc(UT('kj.m8'))+'</div>');pushNews(NEWS('kj.m8N'))}
  sfx.coin();save();UI.render();
  UI.showInfo(UT('kj.letter'),parts.join(''));
};
/* 交滿五組取得京商名號：京畿可以遷入。舊存檔已交滿五組的視同有名號。 */
const kyoOn=()=>!!G&&(!!G.kyoTitle||kjCount()>=KJO().kinki);
{const _m=moveAskBlock;moveAskBlock=function(cid){
  const r=_m.apply(this,arguments);if(r!=='mv.b.central'||!kyoOn())return r;
  const ct=outCity(cid);
  if(G.moveLast!==undefined&&G.turn<G.moveLast+MVO().cool)return 'mv.b.cool';
  if(!moveSysList(ct).length)return 'mv.b.prod';
  return '';
}}
/* ---------- 筆記「紀錄」頁的「帝都獻上」分頁 ---------- */
REC_TABS.push('kenjo');
function kenjoHtml(){
  const K=G.kenjo;
  if(!K||!K.reach)return '<div class="notice tiny">'+UT('kj.page.none')+'</div>';
  if(!K.on)return '<div class="notice tiny">'+UT('kj.page.wait')+'</div>';
  const Gs=kjGroups(),n=kjCount();
  let h='<div class="card"><b>'+UT('kj.page.head',{a:n,b:Gs.length})+'</b><div class="tiny muted" style="margin-top:2px">'+UT('kj.page.note')+'</div>'
    +(n<KJO().newOrigin?'<div class="tiny" style="margin-top:2px">'+UT('kj.page.next4')+'</div>':'')+(n<KJO().kinki?'<div class="tiny">'+UT('kj.page.next5')+'</div>':'')+'</div>';
  Gs.forEach(g=>{
    const d=K.done[g.k],ready=!d&&g.items.every(c=>kjHave(c.name)>=1);
    h+='<div class="card" style="margin-top:4px"><div class="row"><b class="small">'+esc(kjSysName(g.k))+'</b><span class="tag '+(d?'gold':ready?'green':'gray')+'">'+(d?UT('kj.page.done',{y:yearStr(d.y)}):ready?UT('kj.page.ready'):UT('kj.page.lack',{a:g.items.filter(c=>kjHave(c.name)<1).map(c=>c.short).join(NAMES_SEP)}))+'</span></div>';
    if(!d)g.items.forEach(c=>{
      const og=CITIES.filter(ct=>cityProds(ct).includes(c.name)).map(ct=>ct.name);
      h+='<div class="row tiny" style="margin-top:2px"><span>'+esc(c.short)+' <span class="'+(kjHave(c.name)>=1?'up':'muted')+'">'+(kjHave(c.name)>=1?UT('kj.page.have'):UT('kj.page.miss'))+'</span></span><span class="muted">'+(og.length?esc(UT('kj.page.orig',{a:og.join(NAMES_SEP)})):UT('kj.page.noOrig'))+'</span></div>';
    });
    h+='</div>';
  });
  return h;
}
{const _w=wikiRecord;wikiRecord=function(){
  if(UI.s.recTab!=='kenjo')return _w.apply(this,arguments);
  return '<div style="margin:4px 0">'+REC_TABS.map(k=>'<span class="pill '+(k==='kenjo'?'on':'')+'" data-act="recTab" data-k="'+k+'">'+UT('rec.tab.'+k)+'</span>').join('')+'</div>'+kenjoHtml();
}}
{const _f=setFame;setFame=function(){const r=_f.apply(this,arguments);if(G&&(G.fame||0)>=KJO().fame)kjS().reach=true;return r}}   // 知名度一碰到 150 就記下（之後掉下來也不收回）


/* ═════ [goyo] ═════ */
'use strict';
/* =====================================================================
 * 帝都御用品（DESIGN_NOTES 第三百一十九節第六段、第三百三十四節；帝都獻上第二期）
 *  - 從已獻上的各組奢侈品裡最多選 2 項（ODDS.goyo.max，本業的不能選）：上交當下（帝都回信下方）與遷居抵達時（旬報後）選或換。
 *  - 選上的貨進相場（mkComms／mkTrade）：向大盤照牌價進貨（上限＝本城需求一成乘番頭加成）、在相場出貨；冷熱、大單、地板照奢侈品；
 *    預設停賣；不算穩定供貨、市佔、協議配額（配額 0、evalCartel 只看本業）；同業出貨照需求的五成八基準、不超賣；開放貴人訂貨。
 *  - 他行貨裡的選上的貨每旬搬進相場庫存；換掉的貨，庫存變回他行貨、行情清掉。還有貴人訂單沒交的不能換掉。
 *  - 選上珍陀酒：比照酒問屋的洋酒上架，密庫的私運珍陀酒搬上架成正貨（34_industry.js〔sake〕 的 wineLegal）。
 *  - 轉行後重疊：選上的貨成了新本業，自動退出御用名額；新本業那一組交過的話，開業就給那一組全部奢侈品的交易許可。
 *  狀態 G.goyo{sel[]}。數值 ODDS.goyo；文字 gy.*。
 * ===================================================================== */
const goyoSel=()=>(G&&G.goyo&&G.goyo.sel)||[];
function goyoComms(){if(!G)return [];return goyoSel().map(n=>COMM_MAP[n]).filter(c=>c&&c.sys!==G.sysKey)}
const isGoyo=name=>!!G&&goyoSel().includes(name)&&!!COMM_MAP[name]&&COMM_MAP[name].sys!==G.sysKey;
const goyoHas=isGoyo;
/** 可以選的貨：已獻上各組的奢侈品（本業的除外）。 */
function goyoCands(){const D=(G.kenjo&&G.kenjo.done)||{};return kjGroups().filter(g=>D[g.k]).flatMap(g=>g.items)}
/** 替一項御用品建立相場行情（照開局的方式：上旬收市＝目前行情）。 */
function goyoMkInit(n){
  const c=COMM_MAP[n],city=homeCity();
  const m=G.mk[n]={D:cityD(city,c),so:0,ev:1,shipped:0,hist:[],price:0,quote:0,quoteBase:0,quoteRelief:0,lastClose:0,close:null,closeBase:null,closeRelief:null,press:1,depPast:[],depTotal:0,depKnown:0,depDapan:0,past:[]};
  luxTick(c,m,true);m.so=rivalSupply(c,m,true);m.wcap=itemCap(n);
  const floor=marketFloor(n),q=marketIndex(n),qb=marketIndex(n,true),qr=reliefIndex(n,0);
  m.quoteFloor=q<=floor;m.quote=Math.max(q,floor);m.quoteBase=Math.max(qb,floor);m.quoteRelief=Math.max(qr,floor);m.price=m.quote;m.lastClose=q;m.prevQuote=m.quote;m.hist.push(Math.round(m.quote*10)/10);
}
/** 他行貨裡的御用品搬進相場庫存。 */
function goyoSweep(){goyoComms().forEach(c=>{const n=c.name,q=(G.xinv&&G.xinv[n])||0;if(q>0){delete G.xinv[n];stockAdd(n,q,false)}if(!G.mk[n])goyoMkInit(n)})}
const goyoPtBusy=n=>(G.patron&&ptOrders().some(o=>o.name===n));
/** 改選：換掉的變回他行貨、行情清掉；新選的建行情、預設停賣、他行貨搬上來。 */
function goyoSet(list){
  const old=goyoSel().slice(),nw=list.filter(n=>COMM_MAP[n]&&COMM_MAP[n].sys!==G.sysKey).slice(0,ODDS.goyo.max);
  old.filter(n=>!nw.includes(n)).forEach(n=>{
    const c=COMM_MAP[n];if(!c||c.sys===G.sysKey)return;
    const q=G.inv[n]||0;if(q>0){stockTake(n,q,false);G.xinv=G.xinv||{};G.xinv[n]=(G.xinv[n]||0)+q}
    delete G.mk[n];if(G.avgCost)delete G.avgCost[n];if(G.plan)delete G.plan[n];if(G.buyPlan)delete G.buyPlan[n];if(G.shipLock)delete G.shipLock[n];
  });
  G.goyo={sel:nw};
  nw.filter(n=>!old.includes(n)).forEach(n=>{G.shipLock=G.shipLock||{};G.shipLock[n]=true});
  goyoSweep();
}
/** 選貨畫面（上交時接在帝都回信下方、遷居抵達時單獨跳出）。 */
function goyoPickHtml(lead){
  const L=goyoCands(),T=UI.s.gyTmp||(UI.s.gyTmp=goyoSel().filter(n=>COMM_MAP[n]&&COMM_MAP[n].sys!==G.sysKey));
  if(!L.length)return '<div class="notice tiny">'+UT('gy.none')+'</div>';
  let h='<div class="card" style="margin-top:6px;background:#fff8eb"><b class="small">👑 '+UT('gy.title')+'</b><div class="tiny muted" style="margin-top:2px">'+UT(lead||'gy.lead',{n:ODDS.goyo.max})+'</div>';
  h+='<div style="margin-top:4px">'+L.map(c=>{const own=c.sys===G.sysKey,on=T.includes(c.name),lock=on&&goyoPtBusy(c.name)&&goyoSel().includes(c.name);
    return '<span class="pill '+(on?'on':'')+'" '+(own?'style="opacity:.45"':'data-act="goyoTog" data-n="'+esc(c.name)+'"')+'>'+esc(c.short)+(own?'·'+UT('gy.own'):lock?'·'+UT('gy.pt'):'')+'</span>'}).join(' ')+'</div>';
  h+='<div class="tiny muted" style="margin-top:4px">'+UT('gy.note')+'</div><button class="pixel-btn btn-sm btn-gold" style="width:100%;margin-top:4px" data-act="goyoOk">'+UT('btn.gyOk')+'</button></div>';
  return h;
}
let GY_VIEW=null;                                   // 目前的選貨視窗：{t 標題, pre 前面的內容, lead}
function goyoShow(){if(GY_VIEW)UI.showInfo(GY_VIEW.t,GY_VIEW.pre+goyoPickHtml(GY_VIEW.lead))}
ACT.goyoTog=el=>{
  const n=el.dataset.n,T=UI.s.gyTmp||(UI.s.gyTmp=goyoSel().slice());
  if(T.includes(n)){if(goyoSel().includes(n)&&goyoPtBusy(n)){toast(MSG('gy.ptLock'));return}T.splice(T.indexOf(n),1)}
  else{if(T.length>=ODDS.goyo.max){toast(MSG('gy.full',{n:ODDS.goyo.max}));return}T.push(n)}
  sfx.tap();goyoShow();
};
ACT.goyoOk=()=>{
  const T=(UI.s.gyTmp||goyoSel()).slice();UI.s.gyTmp=null;GY_VIEW=null;
  goyoSet(T);toast(MSG('gy.ok',{a:goyoComms().map(c=>c.short).join(NAMES_SEP)||'—'}),3600);save();UI.hideInfo();UI.render();
};
/* 上交時：帝都回信下方接選貨 */
{const _g=ACT.kjGive;ACT.kjGive=function(el){
  const n0=kjCount();_g.apply(this,arguments);
  if(kjCount()>n0&&goyoCands().length){const body=$('#info-body');UI.s.gyTmp=null;GY_VIEW={t:UT('kj.letter'),pre:body?body.innerHTML:'',lead:'gy.lead'};goyoShow()}
}}
/* 遷居：轉行重疊退出名額、新本業那一組交過就給許可、新城重建行情，抵達後旬報後選貨 */
{const _m=moveDepart;moveDepart=function(){
  const r=_m.apply(this,arguments);
  if(G.goyo)G.goyo.sel=goyoSel().filter(n=>COMM_MAP[n]&&COMM_MAP[n].sys!==G.sysKey);
  if(G.kenjo&&G.kenjo.done&&G.kenjo.done[G.sysKey]){G.trade=G.trade||[];commsOfSys(G.sysKey).filter(c=>c.luxury).forEach(c=>{if(!G.trade.includes(c.name))G.trade.push(c.name)})}
  goyoComms().forEach(c=>{goyoMkInit(c.name);G.shipLock=G.shipLock||{};G.shipLock[c.name]=true});
  if(goyoCands().length)queueFaceEvent({type:'goyoPick',turn:G.turn});
  return r;
}}
FACE_TITLE.goyoPick='gy.title';
{const _f=faceEventCard;faceEventCard=function(e){
  if(!e||e.type!=='goyoPick')return _f.apply(this,arguments);
  if(!goyoCands().length)return null;UI.s.gyTmp=null;GY_VIEW={t:UT('gy.title'),pre:'',lead:'gy.leadMove'};
  return goyoPickHtml('gy.leadMove');
}}
/* 每旬：他行貨裡的御用品搬上來 */
{const _k=kenjoTick;kenjoTick=function(){goyoSweep();return _k.apply(this,arguments)}}
/* 進度頁多一行：目前的御用品 */
{const _h=kenjoHtml;kenjoHtml=function(){
  const h=_h.apply(this,arguments);if(!G.kenjo||!G.kenjo.on||!kjCount())return h;
  const L=goyoComms().map(c=>c.short);
  return h.replace('</div>','</div><div class="tiny" style="margin-top:3px">👑 '+esc(L.length?UT('gy.page',{a:L.join(NAMES_SEP)}):UT('gy.pageNone'))+'</div>');
}}

/* ═════ [retail] ═════ */
'use strict';
/* ★零售商上門抱怨貨色（DESIGN_NOTES 第三百四十九節）
 * - 每旬推進時，上一旬（這次推進）有出日常貨（必需品、一般品）才擲，機率 ODDS.retail.p，各行業一樣。
 * - 零售商不是名冊人物：屋號（LINES.retail.shop）與人名（LINES.retail.given）隨機，頭像照商人外貌隨機生成，只出現這一次。
 * - 來訪視窗（旬報後）：賠他＝付現款 50～200 兩，市佔成長倍率加 1～3 個百分點（同一次穩定供貨）；
 *   不理（或直接關掉）＝市佔成長倍率減 1～3 個百分點，知名度 −1～3（同一次供貨不足）。
 * - 事件資料只在 G.faceEvents 裡，處理完就消失；不另存欄位。 */
const RTO=()=>ODDS.retail;
/** 貨的毛病：易壞的發臭、陶磁雅玩破損、礦產生鏽，其餘受潮。 */
const rtKind=c=>c.sys==='luxury'?'brk':c.sys==='mining'?'rust':c.decay>=0.015?'rot':'damp';
function retailTick(){
  const rep=TURNRP;if(!rep||!rep.ship||!rep.ship.length||G.ended)return;
  const shipped=new Set(rep.ship.filter(x=>x.q>0).map(x=>x.n));
  const L=mkTrade().filter(c=>!c.luxury&&shipped.has(c.short));if(!L.length)return;
  if(!chance(RTO().p))return;
  const c=pick(L),A=RTO().amt,amt=Math.round(rint(A[0],A[1])/10)*10;
  const shop=pick(Ls('retail.shop.'+G.sysKey)||Ls('retail.shop.grain')),gv=Ls('retail.given'),gi=Math.floor(rnd()*gv.length);
  queueFaceEvent({type:'retail',name:c.name,amt,shop,given:gv[gi],f:gi>=gv.length-2,seed:rint(1,1e9),line:pick(Ls('retail.line.'+rtKind(c))),turn:G.turn});
}
{const _k=kenjoTick;kenjoTick=function(log){const r=_k.apply(this,arguments);retailTick();return r}}   // 排在每旬推進的後段（出貨已結算）
let RT_CUR=null;
const rtWho=e=>UT('rt.who',{s:e.shop,n:e.given});
/** 零售商頭像：商人外貌，依事件種子固定。 */
function rtPortrait(e,px){
  const st={commerce_skill:40+e.seed%40,integrity_loyalty:30+(e.seed>>3)%50,greed_index:30+(e.seed>>5)%50,audacity_courage:30+(e.seed>>7)%50,diplomacy_charm:30+(e.seed>>9)%50,betrayal_risk:20+(e.seed>>11)%40};
  const age=25+(e.seed>>13)%35,key='edo3rt|'+e.seed;
  const url=PT_CACHE[key]||(PT_CACHE[key]=ptDraw({seed:'rt'+e.seed,gender:e.f?'f':'m',age,role:'guest',rank:0,st}));
  return '<img class="pt" src="'+url+'" width="'+(px||56)+'" height="'+(px||56)+'" alt="" aria-hidden="true" style="float:left;margin-right:6px">';
}
FACE_TITLE.retail='rt.t';
{const _f=faceEventCard;faceEventCard=function(e){
  if(!e||e.type!=='retail')return _f.apply(this,arguments);
  const c=COMM_MAP[e.name];if(!c)return null;
  RT_CUR=e;e.done=false;
  const poor=G.silver<e.amt;
  const buttons='<div class="grid2"><button class="pixel-btn btn-sm btn-gold" data-act="rtPay" '+(poor?'disabled':'')+'>'+UT('btn.rtPay',{a:fmt(e.amt)})+'</button><button class="pixel-btn btn-sm" data-act="rtRefuse">'+UT('btn.rtRefuse')+'</button></div>';
  return '<div class="card warn" id="rt-card" style="display:flow-root">'+rtPortrait(e,56)+'<div><b style="font-size:17px">'+esc(rtWho(e))+'</b> <span class="tag gray">'+UT('face.faceEventCard.12',{a:esc(UT('rt.tag')),b:esc(e.line.replace(/\{g\}/g,c.short)),c:esc(UT('rt.eff',{a:fmt(e.amt)}))})+'</div>'+buttons+'</div>';
}}
/** 市佔成長倍率增減（百分點，1～3）。 */
function rtShare(sign){const S=RTO().share,x=rint(S[0],S[1]);if(G.mybias===undefined)G.share=marketShares();G.mybias=clamp((G.mybias||1)*(1+sign*0.01*x),0.2,4);G.share=null}
function rtResolve(pay){
  const e=RT_CUR;if(!e||e.done)return;
  const c=COMM_MAP[e.name],w=rtWho(e);
  if(pay){
    if(G.silver<e.amt){toast(MSG('rt.short'));return false}
    e.done=true;payPublic('spend.retail',e.amt);rtShare(1);
    pushNews(NEWS('rt.paidN',{w,g:c.short,a:fmt(e.amt)}));toast(MSG('rt.paid',{a:fmt(e.amt),w}),3600);sfx.coin();
  }else{
    e.done=true;rtShare(-1);const F=RTO().fame;setFame((G.fame||0)-rint(F[0],F[1]));
    pushNews(NEWS('rt.refusedN',{w,g:c.short}));toast(MSG('rt.refused',{w}),3600);sfx.bad();
  }
  RT_CUR=null;save();UI.render();return true;
}
ACT.rtPay=()=>{if(rtResolve(true)!==false)UI.hideInfo()};
ACT.rtRefuse=()=>{rtResolve(false);UI.hideInfo()};
/* 直接關掉視窗＝不理 */
{const _h=UI.hideInfo;UI.hideInfo=function(){if(RT_CUR&&!RT_CUR.done&&document.getElementById('rt-card'))rtResolve(false);return _h.apply(this,arguments)}}

/* ═════ [title] ═════ */
/* ======================= 取得名號的演出（第三百五十六節） =======================
 *  - 名號：大商、豪商（大盤，34_industry.js〔dapan〕）、京商（帝都獻上交滿五組，35_late_game.js〔kenjo〕）；職務：公會長（25_guild.js〔gm〕，新就任才演，連任不演）。
 *  - titleGain(k) 記進 G.titleQ；下一次關閉說明視窗（旬報、獻上回信、拉票戰鬥）時先演名號，演完再接原本的後續（人物事件等）。
 *  - 演出：畫面轉黑 → 中央浮出大字名號（京商金、大商豪商紅、公會長綠）→ 取得原因 → 效果說明 → 關閉按鈕。不能略過，沒有音效。
 *  狀態 G.titleQ=[k,…]。文字 tt.*。 */
function titleGain(k){if(!G)return;(G.titleQ=G.titleQ||[]).push(k)}
{const _g=gmInstall;gmInstall=function(k){const was=typeof gmIsMe==='function'&&gmIsMe();const r=_g.apply(this,arguments);if(k==='me'&&!was)titleGain('gm');return r}}
const TITLE_KIND={kyo:'kyo',big:'red',gou:'red',gm:'green'};
var TITLE_ON=false;
/** 演一個名號；done＝關閉後接著做的事。 */
function titlePlay(k,done){
  TITLE_ON=true;
  const col=TITLE_COL[TITLE_KIND[k]]||TITLE_COL.red,yago=typeof moveYago==='function'?moveYago():'';
  let el=$('#title-fx');if(!el){el=document.createElement('div');el.id='title-fx';document.body.appendChild(el)}
  el.innerHTML='<div class="tf-name" style="color:'+col+';text-shadow:0 0 14px '+col+'99,0 0 2px #000">'+esc(UT('tt.'+k))+'</div>'
    +'<div class="tf-why">'+esc(UT('tt.'+k+'.why',{f:yago}))+'</div>'
    +'<div class="tf-eff">'+esc(UT('tt.'+k+'.eff'))+'</div>'
    +'<button class="pixel-btn btn-sm tf-btn" data-act="titleClose">'+UT('btn.titleClose')+'</button>';
  el.classList.remove('on','ready');el.style.display='flex';void el.offsetWidth;el.classList.add('on');
  clearTimeout(TITLE_T);TITLE_T=setTimeout(()=>el.classList.add('ready'),4600);   // 按鈕淡入後才能按
  TITLE_DONE=done||null;
}
var TITLE_DONE=null,TITLE_T=0;
ACT.titleClose=()=>{
  const el=$('#title-fx');if(el&&!el.classList.contains('ready'))return;   // 不能略過
  if(el){el.classList.remove('on','ready');el.style.display='none';el.innerHTML=''}
  TITLE_ON=false;const f=TITLE_DONE;TITLE_DONE=null;
  if(!titleNext(f)&&f)setTimeout(f,0);
};
/** 有待演的名號就演一個（演完再看下一個），回傳是否有演。 */
function titleNext(after){
  const Q=G&&G.titleQ;if(!Q||!Q.length||TITLE_ON)return false;
  const k=Q.shift();save();titlePlay(k,after);return true;
}
{const _h=UI.hideInfo;UI.hideInfo=function(){
  if(!G||!G.titleQ||!G.titleQ.length||TITLE_ON)return _h.apply(this,arguments);
  const f=INFO_AFTER;INFO_AFTER=null;_h.apply(this,arguments);   // 先關視窗，名號演完再接原本的後續
  titleNext(f);
}}

/* ═════ [villa] ═════ */
/* ======================= 別邸（店頂庭園）與店舖改建（第三百六十節） =======================
 *  - 現款第一次達到 10 萬兩：大番頭上門建議興建（旬報後來訪）；不答應時私宅頁「設宴」上方常駐別邸卡。沒有大番頭也照樣出現卡。
 *  - 興建與三次改建各 8,000 兩（現款）；門檻看按下時的現款：10 萬、15 萬、20 萬、25 萬。施工一旬，下一次推進落成，落成那一旬屋頂撒年糕。
 *  - 別邸設宴：一旬一次、扣 1 行動；費用 500／750／1,000／1,250；本城四階以上官員隨機 1～4 位（不認識的當場結識），
 *    約一成多來一位外地遠國奉行所官員（不佔名額）。好感每位 +4～8 乘倍數 1／1.3／1.6／1.9；整場風聲 +0.1。
 *  - 遷居：別邸不能帶走，新城從頭來（大番頭會再建議）。
 *  狀態 G.villa{lv,asked,seen,work:{lv,t},joto,feastT,feastAp}；數值 ODDS.villa；文字 villa.*。畫面在 13_scene.js〔villa_scene〕。 */
const VLO=()=>ODDS.villa;
const villaS=()=>G.villa||(G.villa={lv:0,asked:false,seen:false,work:null,joto:-1,feastT:-1});
const villaLv=()=>(G&&G.villa&&G.villa.lv)||0;
const villaChief=()=>(G.emps||[]).find(e=>e.rank==='chief'&&!jailedEmp(e)&&!empLent(e));
/** 下一階的門檻與費用；已到頂回傳 null。 */
function villaNext(){const V=villaS(),O=VLO(),k=V.lv;if(k>=O.need.length)return null;return {lv:k+1,need:O.need[k],cost:O.cost}}
const villaFeastCost=()=>VLO().feast[Math.max(0,villaLv()-1)];
function villaTick(log){
  if(!G||G.ended)return;
  const V=villaS();
  if(V.work&&G.turn>V.work.t){                     // 施工一旬後落成
    V.lv=V.work.lv;V.work=null;V.joto=G.turn;delete V.jotoAp;   // jotoAp 在本旬壓力結算之後才記（stressTick 外層）
    const t=NEWS(V.lv===1?'villa.doneN':'villa.reN',{f:moveYago(),a:UT('villa.lv.'+V.lv)});pushNews(t);log.push(t);
    const ct=homeCity();G.cityHist=G.cityHist||{};(G.cityHist[ct.id]=G.cityHist[ct.id]||[]).push({year:G.year,title:NEWS(V.lv===1?'villa.histN':'villa.reHistN',{f:moveYago()})});
  }
  if(G.silver>=VLO().need[0])V.seen=true;
  if(!V.asked&&V.lv===0&&!V.work&&G.silver>=VLO().need[0]){const b=villaChief();if(b){V.asked=true;queueFaceEvent({type:'villaAsk',empId:b.id,turn:G.turn})}}
}
{const _k=kenjoTick;kenjoTick=function(log){const r=_k.apply(this,arguments);villaTick(log);return r}}
/* 撒年糕只維持到下一次扣行動（第三百九十二節）：落成那一旬，等壓力把本旬行動點數壓好之後記下 jotoAp；
   之後行動點數一少於它，撒年糕就結束（比照晚宴的 feastAp）。 */
{const _s=stressTick;stressTick=function(log){const r=_s.apply(this,arguments);const V=G&&G.villa;if(V&&V.joto===G.turn&&V.jotoAp===undefined)V.jotoAp=G.ap;return r}}
FACE_TITLE.villaAsk='villa.ask.t';
FACE_EXT.villaAsk=()=>{
  const V=villaS();if(V.lv>0||V.work)return null;
  return {line:TX('villa.ask'),effect:UT('villa.ask.eff',{c:fmt(VLO().cost)}),
    buttons:'<div class="grid2"><button class="pixel-btn btn-sm btn-gold" data-act="villaBuild" data-face="1">'+UT('btn.villaBuild',{c:fmt(VLO().cost)})+'</button><button class="pixel-btn btn-sm" data-act="faceNext">'+UT('btn.villaLater')+'</button></div>'};
};
ACT.villaBuild=el=>{
  const V=villaS(),N=villaNext();if(!N||V.work)return;
  if(G.silver<N.need){toast(MSG('villa.need',{a:fmt(N.need)}));return}
  payPublic('spend.villa',N.cost);V.work={lv:N.lv,t:G.turn};V.seen=true;
  pushNews(NEWS(N.lv===1?'villa.startN':'villa.reStartN',{f:moveYago()}));
  sfx.coin();toast(MSG(N.lv===1?'villa.start':'villa.reStart'),4200);save();
  if(el&&el.dataset.face)UI.hideInfo();
  UI.render();sceneSync&&sceneSync(true);
};
/** 私宅頁「設宴」上方的別邸卡。 */
function villaCard(){
  const V=G&&G.villa;if(!V||(!V.seen&&!V.lv&&!V.work))return '';
  const N=villaNext(),lv=V.lv;
  let h='<div class="card"><b>'+UT('villa.card.t')+'</b>';
  if(V.work)h+='<div class="tiny muted" style="margin-top:2px">'+UT(V.work.lv===1?'villa.card.work':'villa.card.reWork')+'</div>';
  else if(!lv)h+='<div class="tiny muted" style="margin-top:2px">'+UT('villa.card.none')+'</div>';
  else h+='<div class="tiny muted" style="margin-top:2px">'+UT('villa.card.lv',{a:UT('villa.lv.'+lv),n:lv,c:fmt(villaFeastCost())})+'</div>';
  if(lv&&!V.work){
    const done=V.feastT===G.turn;
    h+='<button class="pixel-btn btn-sm btn-gold" style="margin-top:4px;width:100%" data-act="villaFeast"'+(done?' disabled':'')+'>'+(done?UT('btn.feastDone'):UT('btn.villaFeast',{c:fmt(villaFeastCost())}))+'</button>';
  }
  if(N&&!V.work){
    const ok=G.silver>=N.need;
    h+='<div class="tiny" style="margin-top:6px">'+UT(N.lv===1?'villa.card.build':'villa.card.re',{a:UT('villa.lv.'+N.lv),need:fmt(N.need),c:fmt(N.cost)})+'</div>'
      +'<button class="pixel-btn btn-sm" style="margin-top:3px;width:100%" data-act="villaBuild"'+(ok?'':' disabled')+'>'+(ok?UT(N.lv===1?'btn.villaBuild':'btn.villaRe',{c:fmt(N.cost)}):UT('btn.villaNeed',{a:fmt(N.need)}))+'</button>';
  }
  return h+'</div>';
}
{const _b=banquetCard;banquetCard=function(){return villaCard()+_b.apply(this,arguments)}}
/** 別邸設宴。 */
ACT.villaFeast=()=>{
  const V=villaS(),lv=V.lv;if(!lv||V.work)return;
  if(V.feastT===G.turn){toast(MSG('villa.feastDone'));return}
  const cost=villaFeastCost();if(G.silver<cost){toast(MSG('villa.short',{a:fmt(cost)}));return}
  const pool=cityNpcs(G.cityId).filter(n=>n.role==='official'&&n.pos&&n.pos.court!=='region'&&n.pos.rank>=VLO().rank&&alive(n.cid)&&!jailed(n)&&!awayNow(n)&&!isEnemy(n.cid));
  if(!pool.length){toast(MSG('villa.none'));return}
  if(!spendAP())return;
  V.feastT=G.turn;V.feastAp=G.ap;payPublic('spend.villaFeast',cost);   // feastAp：設宴後剩的行動點數；再扣行動，晚宴畫面就結束（第三百七十一節）addHeat(VLO().heat);
  const guests=shuffle(pool.slice()).slice(0,lv);
  if(chance(VLO().far)){const F=Object.values(G.world.npcs).filter(n=>foreignReg(n)&&n.pos.rank>=VLO().rank&&alive(n.cid)&&!jailed(n)&&!isEnemy(n.cid));if(F.length)guests.push(pick(F))}
  const mult=VLO().mult[lv-1];
  playFx('walk',MSG('villa.fx'),MSG('villa.fxTitle'),()=>{
    let h='<div class="notice tiny">'+esc(TX('villa.open'))+'</div>';
    const lines=shuffle(Ls('villa.thank').slice());
    guests.forEach((n,k)=>{
      const r=R(n.cid),far=foreignReg(n),gain=Math.max(1,Math.round(rint(ERRAND_GAIN[0],ERRAND_GAIN[1])*mult)),fresh=!r.bond;
      if(fresh){r.bond={mult:0.8,label:UT('villa.bond'),introId:null};r.met=true;r.seen=true;if(!r.fameGot){r.fameGot=true;addFame(0.8)}}
      addKnown(n.cid);setAff(r,clamp(r.aff+gain,0,100));logRel(n.cid,UT('villa.log',{a:gain}));
      h+='<div class="card" style="display:flow-root">'+portraitHtml(n.cid,40)+'<b>'+esc(nameOf(n.cid))+'</b> <span class="tag gray">'+esc(posTitle(n))+'</span> <span class="tag red">'+UT('villa.gain',{a:gain})+'</span>'
        +(fresh?' <span class="tag gold">'+UT('villa.fresh')+'</span>':'')+(far?' <span class="tag navy">'+UT('villa.far')+'</span>':'')
        +'<div class="small" style="margin-top:3px">'+esc(lines[k%lines.length])+'</div></div>';
    });
    sfx.gift();save();UI.showInfo(UT('villa.result',{a:guests.length}),h);UI.render();sceneSync&&sceneSync(true);
  },1000);
};
/* 遷居：別邸不能帶走，新城從頭來 */
{const _m=moveClearCity;moveClearCity=function(){const r=_m.apply(this,arguments);G.villa=null;return r}}

/* ═════ [hanabi] ═════ */
/* ======================= 川開大花火（第三百五十九節第三段、第三百六十四節） =======================
 *  - 每年七月上旬，現款 ≥ 5 萬兩、有大番頭時，大番頭在旬報後上門提議出資：小 1,000／中 3,000／大 5,000 兩，或不辦。沒有大番頭那一年不辦。
 *  - 七月中旬放花火：知名度 +1／+2／+3（大事件），全城買氣 +10%／+20%／+30%（只那一旬，`sumoMult` 外層），瓦版、城史各一則。
 *  - 畫面在 13_scene.js〔hanabi_scene〕：那一旬轉成夜晚；小＝主屋右側小花火，中＝兩側，大＝兩側加從左邊發射、拋物線到右邊炸開的大玉。
 *  狀態 G.hanabi{y,lv,done}；數值 ODDS.hanabi；文字 hb.*。 */
const HBO=()=>ODDS.hanabi;
/** 本旬是放花火的那一旬：回傳檔次 1～3，沒有就 0。 */
const hanabiLv=()=>{const H=G&&G.hanabi;return H&&H.y===G.year&&H.lv>0&&G.month===7&&G.cycle===2?H.lv:0};
function hanabiTick(log){
  if(!G||G.ended)return;
  const H=G.hanabi;
  if(G.month===7&&G.cycle===1&&G.silver>=HBO().need&&(!H||H.y!==G.year)){
    const b=villaChief();G.hanabi={y:G.year,lv:0,done:false};
    if(b)queueFaceEvent({type:'hanabiAsk',empId:b.id,turn:G.turn});
  }
  const lv=hanabiLv();
  if(lv&&!G.hanabi.done){
    G.hanabi.done=true;const ct=homeCity(),f=addFame(HBO().fame[lv-1],'major');
    const t=NEWS('hb.showN',{f:moveYago(),c:ct.name,a:fmt(HBO().cost[lv-1]),b:f});pushNews(t);log.push(t);
    G.cityHist=G.cityHist||{};(G.cityHist[ct.id]=G.cityHist[ct.id]||[]).push({year:G.year,title:NEWS('hb.histN',{f:moveYago(),a:fmt(HBO().cost[lv-1])})});
  }
}
{const _k=kenjoTick;kenjoTick=function(log){const r=_k.apply(this,arguments);hanabiTick(log);return r}}
{const _s=sumoMult;sumoMult=function(c){const lv=hanabiLv();return _s.apply(this,arguments)*(lv?1+HBO().demand[lv-1]:1)}}   // 放花火那一旬全城買氣
FACE_TITLE.hanabiAsk='hb.ask.t';
FACE_EXT.hanabiAsk=()=>{
  const H=G.hanabi;if(!H||H.y!==G.year||H.lv>0)return null;
  const O=HBO(),btn=i=>{const ok=G.silver>=O.cost[i];return '<button class="pixel-btn btn-sm'+(i===2?' btn-gold':'')+'" data-act="hanabiPick" data-lv="'+(i+1)+'"'+(ok?'':' disabled')+'>'+UT('btn.hanabi.'+(i+1),{a:fmt(O.cost[i])})+'</button>'};
  return {line:TX('hanabi.ask'),effect:UT('hb.ask.eff'),
    buttons:'<div class="grid2">'+btn(0)+btn(1)+'</div><div class="grid2" style="margin-top:4px">'+btn(2)+'<button class="pixel-btn btn-sm" data-act="faceNext">'+UT('btn.hanabiNo')+'</button></div>'};
};
ACT.hanabiPick=el=>{
  const H=G.hanabi,lv=+el.dataset.lv,O=HBO();if(!H||H.y!==G.year||H.lv>0||!(lv>=1&&lv<=3))return;
  const amt=O.cost[lv-1];if(G.silver<amt){toast(MSG('hb.short',{a:fmt(amt)}));return}
  payPublic('spend.hanabi',amt);H.lv=lv;
  pushNews(NEWS('hb.payN',{f:moveYago(),a:fmt(amt)}));
  sfx.coin();toast(MSG('hb.paid',{a:fmt(amt)}),4200);save();UI.hideInfo();UI.render();
};

/* ═════ [dline] ═════ */
/* ======================= 產地直達線（第三百五十九節第一段、第三百六十三節；上線見第三百六十八節） =======================
 *  - 外地某個地區的入津御免與陸運通行手形都拿到、店裡有船長也有飛腳時，大番頭在旬報後上門建議一次（第三百九十六節）；
 *    之後商路頁（委託採買上方）常駐直達線卡。要有大番頭；大番頭不在了線就停。
 *  - 只能選本店所在地區以外的產地（港口、內陸都可以），要有那個地區的入津御免與陸運通行手形（書狀可求）；
 *    原本另要的兩張專線御免（船手頭、道中奉行）已取消（第三百九十六節）。
 *  - 建立 5,000 兩，佔一名船長與一名飛腳（大番頭挑膽識高的），一個月後開始送，每旬一次約半船；為期一年，期滿大番頭來問續約（不另付錢）。
 *  - 價錢：當旬產地價加一成運費，到貨時付現款。每次金額（第四百一十五節）：卡上隨時調整（每格 500 兩），照金額能買多少收多少；
 *    現款不到金額時能付多少收多少，連一件都付不起才算付不出，連兩旬付不出就斷線。倉位不夠只收放得下的。奢侈品不送。
 *  - 遇險約為委託採買的三分之一（看船長、飛腳的膽識），出事那一旬的貨沒了、不付錢。產地地區的大口買付月份只送一半（不從共用產地存貨扣，第四百一十四節）；凶作減半，豐產便宜。
 *  - 一件都沒收到時，旬報分開寫：倉庫放不下（dl.full）、產地貨源被買空（dl.noStock）、其他（dl.none）。
 *  - 不算向大盤進貨，大盤停貨照送。同一時間一條線。遷居時結束，新城條件符合時大番頭再建議。
 *  狀態 G.dline{asked,city,t0,start,until,capt,cour,miss,renew,last,lastT}；數值 ODDS.dline；文字 dl.*。 */
const DLO=()=>ODDS.dline;
const dlS=()=>G.dline||(G.dline={asked:false,city:null});
const dlOn=()=>!!(G&&G.dline&&G.dline.city);
const dlChief=()=>(G.emps||[]).find(e=>e.rank==='chief')||null;
/** 店裡有船長也有飛腳（各至少一名，大番頭才想得到把兩者搭起來）。 */
const dlCrewHas=()=>G.emps.some(e=>e.rank==='captain')&&G.emps.some(e=>e.rank==='courier');
/** 某地區的兩張許可：[入津御免, 陸運通行手形]（第三百九十六節起不再要專線御免）。 */
function dlPermits(rid){const P=permitsOf();return [!!(P.sea.all||P.sea[rid]),!!(P.land.all||P.land[rid])]}
/** 第一個兩張許可都齊的外地地區（大番頭建議時提到；沒有回 null）。 */
const dlReadyRegion=()=>(REG_LIST.map(r=>r.id).find(rid=>rid!==homeRegion()&&dlPermits(rid).every(Boolean)&&CITIES.some(c=>c.region_id===rid&&dlGoods(c).length)))||null;
/** 某城直達線會送的貨：本業可交易的必需品、一般品。 */
const dlGoods=ct=>cityProds(ct).filter(n=>COMM_MAP[n]&&COMM_MAP[n].sys===G.sysKey&&!COMM_MAP[n].luxury&&tradeOK(n));
/** 一個地區裡的港口（首府優先）。 */
function dlPortOf(rid,near){const L=CITIES.filter(c=>c.region_id===rid&&canSea(c));if(!L.length)return null;if(near)return L.slice().sort((a,b)=>distKm(a,near)-distKm(b,near))[0];const cap=capitalOf(rid);return L.includes(cap)?cap:L[0]}
/** 路線：產地的出海港、本店這頭的上岸港、海上旬數、產地是不是內陸。 */
function dlRoute(ct){
  const home=homeCity(),inland=!canSea(ct),from=inland?dlPortOf(ct.region_id,ct):ct,to=canSea(home)?home:dlPortOf(home.region_id,home);
  return {inland,from,to,d:from&&to?distTurns(from,to,'sea'):4};
}
/** 可選的產地：本地區以外、這一局啟用、有本業日常貨的城。 */
const dlCands=()=>CITIES.filter(c=>c.region_id!==homeRegion()&&c.id!==G.cityId&&dlGoods(c).length).sort((a,b)=>dlPermits(b.region_id).filter(Boolean).length-dlPermits(a.region_id).filter(Boolean).length||a.region_id.localeCompare(b.region_id)||dlGoods(b).length-dlGoods(a).length);
/** 大番頭挑的人：空閒、沒排自動排程，膽識高的優先。 */
const dlPick=mode=>idleCaptains(mode).slice().sort((a,b)=>statsOfEmp(b).audacity_courage-statsOfEmp(a).audacity_courage)[0]||null;
/** 建立時的阻擋理由（可以時回空字串）。 */
function dlBlock(ct){
  if(!dlChief())return UT('dl.no.chief');
  if(!ct)return UT('dl.no.city');
  if(!dlPermits(ct.region_id).every(Boolean))return UT('dl.no.permit',{r:REG_NAME(ct.region_id)});
  const D=dlS(),keepC=D.city?D.capt:null,keepF=D.city?D.cour:null;   // 換產地：原本那兩位接著跑
  if(!keepC&&!dlPick('sea'))return UT('dl.no.capt');
  if(!keepF&&!dlPick('land'))return UT('dl.no.cour');
  if(G.silver<DLO().fee)return UT('dl.no.silver',{a:fmt(DLO().fee)});
  return '';
}
/** 結束直達線（船長、飛腳放回）。why：寫進旬報的原因鍵（沒有就不寫）。 */
function dlEnd(why,log,v){
  const D=dlS(),ct=CITY(D.city);D.city=null;D.capt=D.cour=null;D.renew=false;D.miss=0;
  if(why){const t=NEWS('dl.end.'+why,Object.assign({c:ct?ct.name:''},v||{}));pushNews(t);if(log)log.push(t)}
}
/** 建立（或換產地）。 */
function dlBuild(cid,prev){
  const ct=CITY(cid),why=dlBlock(ct);if(why)return {ok:false,msg:why};
  const D=dlS(),O=DLO();
  const ok=(id,rk)=>id&&G.emps.some(e=>e.id===id&&e.rank===rk)?id:null;
  let capt=ok(prev&&prev.capt,'captain'),cour=ok(prev&&prev.cour,'courier');
  if(!capt)capt=dlPick('sea').id;if(!cour)cour=dlPick('land').id;
  payPublic('spend.dline',O.fee);
  Object.assign(D,{city:ct.id,t0:G.turn,start:G.turn+O.wait,until:G.turn+O.wait+O.turns,capt,cour,miss:0,renew:false,last:null,lastT:null,asked:true});
  if(!(D.amt>0)){const e=dlEstimate(ct);D.amt=Math.max(O.amtStep,Math.round((e?e.cost:O.amtStep)/O.amtStep)*O.amtStep)}   // 新建時預設＝當下估算的半船金額（換產地沿用原設定）
  pushNews(NEWS('dl.buildN',{f:moveYago(),c:ct.name}));
  save();return {ok:true,msg:MSG('dl.built',{c:ct.name,n:O.wait})};
}
/** 每次金額（第四百一十五節）：玩家在直達線卡上隨時調整，每格 500 兩；舊存檔沒設定的當 500 兩。 */
const dlAmt=()=>{const D=dlS();return D.amt>0?D.amt:DLO().amtStep};
/** 這條線各貨的單價（當旬產地價、飛腳商才、加運費）。 */
function dlItems(ct){
  const O=DLO(),cour=G.emps.find(e=>e.id===dlS().cour),cs=cour?statsOfEmp(cour).commerce_skill:50;
  return dlGoods(ct).map(n=>{const c=COMM_MAP[n],si=originSupplyIndex(ct.id,n,G.year,G.month),pf=clamp(0.80-0.30*cs/100,0.5,0.95)*originSupplyPrice(si);return {n,c,si,pf,unit:c.base*pf*(1+O.freight)}});
}
/** 估算下一趟：照當旬行情、各貨平均分配的半船全收件數與金額，以及照每次金額大約能收幾件（卡片顯示用，實際配貨照舊有隨機）。 */
function dlEstimate(ct){
  const O=DLO(),its=dlItems(ct);if(!its.length)return null;
  const bo=buyoutActive(ct.region_id,G.year,G.month,G.cycle),load=O.load*(bo?O.buyout:1);
  let q=0,cost=0;its.forEach(x=>{const k=Math.floor(load/its.length*CAP_SEA*(x.si<0.75?O.famine:1));q+=k;cost+=k*x.unit});
  const avg=q>0?cost/q:0,budQ=avg>0?Math.min(q,Math.floor(dlAmt()/avg)):0;
  return {q,cost:Math.round(cost),budQ,budCost:Math.round(budQ*avg),names:its.map(x=>x.c.short).join(NAMES_SEP)};
}
/** 每次金額可調的上限：半船全收估算的一倍半，取到 500 兩的倍數（至少一格）。 */
function dlAmtMax(ct){const O=DLO(),e=ct&&dlEstimate(ct);return Math.max(O.amtStep,Math.ceil((e?e.cost*1.5:O.amtStep)/O.amtStep)*O.amtStep)}
/** 這一旬送貨。 */
function dlDeliver(log){
  const D=dlS(),O=DLO(),ct=CITY(D.city);if(!ct)return;
  const cap=G.emps.find(e=>e.id===D.capt),cour=G.emps.find(e=>e.id===D.cour),R0=dlRoute(ct);
  if(!cap||!cour)return;
  const goods=dlGoods(ct);
  if(!goods.length){const t=NEWS('dl.noGoods',{c:ct.name});pushNews(t);log.push(t);return}
  const its=dlItems(ct);
  makeVoyageMix(its);
  /* 產地地區的大口買付：只送一半，而且不從共用產地存貨扣（關係已經打通，大盤買空市面也留了這條線的份；第四百一十四節）。
     平常月份照舊從共用產地存貨扣（第三百八十三、四百零五節）。凶作份量減半。 */
  const bo=buyoutActive(ct.region_id,G.year,G.month,G.cycle);
  let load=O.load;if(bo)load*=O.buyout;
  const room0=Math.max(0,invCap()-invUsed()-pendingQty());let room=room0,noStock=0;
  its.sort((a,b)=>b.w-a.w).forEach(x=>{
    const want=Math.floor(load*x.w*CAP_SEA*(x.si<0.75?O.famine:1)),av=bo?want:originStockAvail(ct,x.n);
    if(!bo&&want>0&&av<=0)noStock++;
    x.q=Math.max(0,Math.min(room,av,want));room-=x.q;
  });
  let L=its.filter(x=>x.q>0);
  if(!L.length){   // 一件都沒收到：分開寫原因（第四百一十四節）
    const t=NEWS(room0<=0?'dl.full':noStock?'dl.noStock':'dl.none',{c:ct.name});pushNews(t);log.push(t);return;
  }
  /* 每次金額（第四百一十五節）：照設定金額能買多少收多少；現款不到設定金額時，能付多少收多少。
     只有連一件都付不起才算「付不出」（連兩旬斷線）；設定金額太少、連一件都買不到時只寫旬報，不算付不出。 */
  const amt=dlAmt(),budget=Math.min(amt,Math.max(0,G.silver)),minUnit=Math.min(...L.map(x=>x.unit));
  let left=budget;L.forEach(x=>{const k=Math.max(0,Math.min(x.q,Math.floor(left/x.unit+1e-9)));x.q=k;left-=k*x.unit});
  L=L.filter(x=>x.q>0);
  if(!L.length){
    if(amt<minUnit){const t=NEWS('dl.budget',{c:ct.name,a:fmt(amt)});pushNews(t);log.push(t);return}
    D.miss=(D.miss||0)+1;D.last={t:G.turn,unpaid:true,what:'',cost:amt};
    if(D.miss>=O.failMax){dlEnd('unpaid',log);return}
    const t=NEWS('dl.unpaid',{c:ct.name,a:fmt(Math.min(amt,Math.ceil(minUnit)))});pushNews(t);log.push(t);return;
  }
  const part=G.silver<amt;
  if(!bo)L.forEach(x=>originStockTake(ct,x.n,x.q));
  const risk=clamp((voyRisk(cap,R0.d,'sea')+(R0.inland?voyRisk(cour,1,'land'):0))*O.risk*mtyRiskMul(),0,0.5);
  const what=L.map(x=>UT('dl.item',{g:x.c.short,q:x.q})).join(NAMES_SEP);
  if(chance(risk)){
    D.last={t:G.turn,lost:true,what};const t=NEWS('dl.wreck',{c:ct.name,w:what});pushNews(t);log.push(t);
    lossNote('cargo',L.reduce((a,x)=>a+x.q*marketQuote(x.n),0));return;
  }
  const cost=Math.min(Math.round(L.reduce((a,x)=>a+x.q*x.unit,0)),Math.floor(Math.max(0,G.silver)));
  payPublic('spend.dlineGoods',cost);D.miss=0;
  L.forEach(x=>{addStock(x.n,x.q,x.unit);stockAdd(x.n,x.q,false)});
  D.last={t:G.turn,what,cost};D.lastT=G.turn;
  const t=NEWS(part?'dl.arrivePart':'dl.arrive',{c:ct.name,w:what,a:fmt(cost)});log.push(t);
}
/** 每旬：大番頭的建議、送貨、期滿續約、人手檢查。 */
function dlTick(log){
  if(!G||G.ended)return;
  const D=dlS();
  if(!D.city){
    if(!D.asked&&dlChief()&&dlCrewHas()&&dlReadyRegion()){const b=dlChief();if(!jailedEmp(b)&&!empLent(b)){D.asked=true;queueFaceEvent({type:'dlAsk',empId:b.id,turn:G.turn})}}
    return;
  }
  if(!dlChief()){dlEnd('chief',log);return}
  ['capt','cour'].forEach(k=>{                     // 佔線的人離職、改派：大番頭改派空閒的人頂上，沒人就斷線
    const want=k==='capt'?'captain':'courier';if(!D.city)return;
    if(G.emps.some(e=>e.id===D[k]&&e.rank===want))return;
    const p=dlPick(k==='capt'?'sea':'land');if(p)D[k]=p.id;else dlEnd('crew',log,{r:rankName(want)});
  });
  if(!D.city)return;
  if(G.turn>=D.until){
    if(!D.renew){D.renew=true;const b=dlChief();queueFaceEvent({type:'dlRenew',empId:b.id,turn:G.turn});return}
    dlEnd('expire',log);return;                    // 問過了卻沒續約
  }
  if(G.turn>=D.start)dlDeliver(log);
}
{const _k=kenjoTick;kenjoTick=function(log){const r=_k.apply(this,arguments);dlTick(log);return r}}
/* 大番頭的建議與續約（旅報後來訪） */
FACE_TITLE.dlAsk='dl.ask.t';FACE_TITLE.dlRenew='dl.renew.t';
FACE_EXT.dlAsk=()=>{if(dlOn())return null;const rid=dlReadyRegion();return {line:TX('dline.ask',{r:rid?REG_NAME(rid):''}),effect:UT('dl.ask.eff',{a:fmt(DLO().fee)}),buttons:'<div class="grid2"><button class="pixel-btn btn-sm btn-gold" data-act="dlGoRoutes">'+UT('btn.dlLook')+'</button><button class="pixel-btn btn-sm" data-act="faceNext">'+UT('btn.dlLater')+'</button></div>'}};
FACE_EXT.dlRenew=()=>{const D=dlS();if(!D.city||!D.renew)return null;const ct=CITY(D.city);
  return {line:TX('dline.renew',{c:ct.name}),effect:UT('dl.renew.eff',{c:ct.name,n:DLO().turns}),buttons:'<div class="grid2"><button class="pixel-btn btn-sm btn-gold" data-act="dlRenew" data-v="1">'+UT('btn.dlRenew')+'</button><button class="pixel-btn btn-sm" data-act="dlRenew" data-v="0">'+UT('btn.dlStop')+'</button></div>'}};
ACT.dlGoRoutes=()=>{UI.hideInfo();setTimeout(()=>{if(!$('#info-bd').classList.contains('hidden'))return;UI.go('routes')},0)};
ACT.dlRenew=el=>{
  const D=dlS();if(!D.city||!D.renew)return UI.hideInfo();
  if(el.dataset.v==='1'){D.until=G.turn+DLO().turns;D.renew=false;toast(MSG('dl.renewed',{c:CITY(D.city).name}),4200);sfx.coin()}
  else{dlEnd('stop');toast(MSG('dl.stopped'),3600)}
  save();UI.hideInfo();UI.render();
};
/** 商路頁：直達線卡（建議過、或已有線時才出現）。 */
function dlCard(){
  if(!G)return '';const D=dlS();if(!D.asked&&!D.city)return '';
  const O=DLO(),b=dlChief();let h='<div class="card" style="background:#f6efe2"><b class="small">'+UT('dl.title')+'</b>';
  if(D.city){
    const ct=CITY(D.city),R0=dlRoute(ct),cap=G.emps.find(e=>e.id===D.capt),cour=G.emps.find(e=>e.id===D.cour);
    h+='<div class="small" style="margin-top:3px">'+UT('dl.route',{c:esc(ct.name),p:esc(R0.to?R0.to.name:homeCity().name),v:R0.inland?UT('dl.via',{p:esc(R0.from?R0.from.name:'')}):''})+'</div>';
    h+='<div class="tiny muted">'+UT('dl.crew',{a:esc(cap?cap.name:'？'),b:esc(cour?cour.name:'？')})+'</div>';
    h+='<div class="tiny">'+(G.turn<D.start?UT('dl.wait',{n:D.start-G.turn}):UT('dl.left',{n:Math.max(0,D.until-G.turn)}))+'</div>';
    { const e=dlEstimate(ct),a=dlAmt();
      h+='<div class="row" style="justify-content:flex-start;align-items:center;gap:6px;margin-top:4px"><span class="small">'+UT('dl.amt',{a:fmt(a)})+'</span>'
        +'<button class="pixel-btn btn-sm" data-act="dlAmt" data-d="-1"'+(a<=O.amtStep?' disabled':'')+'>－</button><button class="pixel-btn btn-sm" data-act="dlAmt" data-d="1"'+(a>=dlAmtMax(ct)?' disabled':'')+'>＋</button></div>';
      if(e)h+='<div class="tiny muted">'+UT('dl.est',{g:esc(e.names),q:e.budQ,a:fmt(e.budCost),fq:e.q,fa:fmt(e.cost)})+'</div>';
      if(G.silver<a)h+='<div class="tiny" style="color:#b3261e">'+UT('dl.short',{a:fmt(a)})+'</div>'; }
    if(D.last)h+='<div class="tiny" style="margin-top:2px">'+(D.last.lost?UT('dl.lastLost',{w:esc(D.last.what)}):D.last.unpaid?UT('dl.lastUnpaid',{a:fmt(D.last.cost)}):UT('dl.last',{w:esc(D.last.what),a:fmt(D.last.cost)}))+'</div>';
  }else h+='<div class="tiny muted" style="margin-top:2px">'+UT('dl.lead',{a:fmt(O.fee),n:O.wait})+'</div>';
  if(!b){h+='<div class="notice tiny">'+UT('dl.no.chief')+'</div></div>';return h}
  const open=!!UI.s.dlOpen;
  h+='<div class="row" style="justify-content:flex-start;gap:4px;margin-top:4px">'
    +'<button class="pixel-btn btn-sm'+(D.city?'':' btn-gold')+'" data-act="dlToggle">'+UT(open?'btn.dlHide':D.city?'btn.dlChange':'btn.dlPick')+'</button>'
    +(D.city?'<button class="pixel-btn btn-sm btn-red" data-act="dlCancel">'+UT('btn.dlCancel')+'</button>':'')+'</div>';
  if(D.city&&UI.s.dlCancelArm)h+='<div class="notice tiny">'+UT('dl.cancelAsk')+'</div><div class="grid2"><button class="pixel-btn btn-sm btn-red" data-act="dlCancelYes">'+UT('btn.dlCancelYes')+'</button><button class="pixel-btn btn-sm" data-act="dlCancelNo">'+UT('btn.dlCancelNo')+'</button></div>';
  if(open){
    const L=dlCands(),sel=UI.s.dlSel&&L.some(c=>c.id===UI.s.dlSel)?UI.s.dlSel:null;
    h+='<div class="tiny muted" style="margin-top:4px">'+UT('dl.pickLead')+'</div>';
    h+=L.slice(0,14).map(ct=>{
      const P=dlPermits(ct.region_id),R0=dlRoute(ct),ok=P.every(Boolean);
      return '<div class="mkt-row '+(ct.id===sel?'on':'')+'" data-act="dlSel" data-id="'+ct.id+'"'+(ok?'':' style="opacity:.6"')+'><div><b class="small">'+esc(ct.name)+'</b> <span class="tag green">'+esc(ct.region_name)+'</span>'+(R0.inland?' <span class="tag gray">'+UT('dl.inland')+'</span>':'')
        +'<div class="tiny muted">'+dlGoods(ct).map(n=>esc(COMM_MAP[n].short)).join(NAMES_SEP)+'</div></div><div class="tiny" style="text-align:right">'+P.map((x,i)=>(x?'✅':'⬜')+UT('dl.pm.'+i)).join('<br>')+'</div></div>';
    }).join('')||'<div class="notice tiny">'+UT('dl.noCand')+'</div>';
    if(sel){const why=dlBlock(CITY(sel));h+='<button class="pixel-btn'+(why?'':' btn-gold')+'" style="width:100%;margin-top:6px;padding:8px"'+(why?' disabled':'')+' data-act="dlBuild" data-id="'+sel+'">'+(why?esc(why):UT(D.city?'btn.dlRebuild':'btn.dlBuild',{c:esc(CITY(sel).name),a:fmt(O.fee)}))+'</button>'}
  }
  return h+'</div>';
}
ACT.dlAmt=el=>{   // 每次金額：隨時調整、不扣行動、不必重新訂約（第四百一十五節）
  const D=dlS(),ct=CITY(D.city);if(!ct)return;
  const O=DLO(),d=Number(el.dataset.d)||0;D.amt=clamp(dlAmt()+d*O.amtStep,O.amtStep,dlAmtMax(ct));sfx.tap();save();renderRoutes();
};
ACT.dlToggle=()=>{UI.s.dlOpen=!UI.s.dlOpen;UI.s.dlCancelArm=false;renderRoutes()};
ACT.dlSel=el=>{UI.s.dlSel=el.dataset.id;renderRoutes()};
ACT.dlBuild=el=>{
  const D=dlS(),was=D.city;
  if(was&&was===el.dataset.id){toast(MSG('dl.same'));return}
  const why=dlBlock(CITY(el.dataset.id));if(why){toast(why,3600);renderRoutes();return}
  const prev=was?{capt:D.capt,cour:D.cour}:null;
  if(was)dlEnd(null);                              // 換產地：舊線當場結束，新線重付建立費（原本那兩位接著跑）
  const r=dlBuild(el.dataset.id,prev);
  if(!r.ok){toast(r.msg,3600);renderRoutes();return}
  UI.s.dlOpen=false;UI.s.dlSel=null;sfx.coin();toast(r.msg,4200);UI.render();
};
ACT.dlCancel=()=>{UI.s.dlCancelArm=true;renderRoutes()};
ACT.dlCancelNo=()=>{UI.s.dlCancelArm=false;renderRoutes()};
ACT.dlCancelYes=()=>{UI.s.dlCancelArm=false;if(!dlOn())return;dlEnd('cancel');toast(MSG('dl.stopped'),3600);sfx.tap();UI.render()};
/* 遷居：直達線結束，新城條件符合時大番頭再建議 */
{const _m=moveClearCity;moveClearCity=function(){const r=_m.apply(this,arguments);G.dline=null;return r}}
/* 專線御免（外地船手頭、道中奉行的當面請託）已於第三百九十六節取消；舊存檔的 G.permits.lineS／lineL 留著不再使用。 */

/* ═════ [mty] ═════ */
/* ======================= 年行司寄合（第三百六十二、三百六十三節；上線見第三百六十八節） =======================
 *  - 任命：名望四階、資產（淨資產）十萬兩以上，由町奉行所任命（名號演出，頂部欄綠色「年行司」）。公會長任內不任命；當選公會長就自動辭去。
 *    連續三次缺席寄合就卸任（知名度 −3），一年內不再任命。
 *  - 三席：你，加上本城身代最高的兩位旅商人（每次寄合照當下的身代排名）。
 *  - 寄合：每季一次，2、5、8、11 月上旬；進場扣 1 行動（比照公會例會）。決定下一季（下個月上旬起九旬）：
 *    一、運輸：加強海路或加強陸路（運量 +20%）；二、治安：打擊海賊山賊（委託採買、外運、直達線遇險減半）或防火防盜（你的倉庫不失火、不遭竊、盜賊不上門）；
 *    三、引見：兩位列席的外地遠國奉行所官員，你當場結識，那一旬留在城裡可以照一般拜訪登門。
 *  - 表決：三人每題一票；旅商人海運多投海路、陸運多投陸路（內陸城一律投陸路）；上一季船貨遇險多投打擊海賊山賊，失火失竊多投防火防盜。
 *    好感 60 以上的旅商人有機會改投你那一邊。缺席：照兩位旅商人的票，不同就抽籤；引見也錯過。
 *  - 擔任期間每季有一位外地遠國奉行所四、五階官員路過本城上門（季內隨機一旬），那一旬可以當面拜訪他一次。
 *  狀態 G.mty{on,t,miss,off,mt,eff,next,here,vq,evq}；數值 ODDS.mty；文字 mty.*。 */
const MTYO=()=>ODDS.mty;
const mtyS=()=>G.mty||(G.mty={on:false,miss:0});
function mtyOn(){return !!(G&&G.mty&&G.mty.on)}
/** 這位外地官員這一旬在城裡（寄合引見、路過來訪）。 */
function mtyHere(cid){const H=G&&G.mty&&G.mty.here;return !!(H&&H.t===G.turn&&H.cids.includes(cid))}
/** 本季寄合決議（沒有或不在期間回 null）。 */
/** 生效中的寄合決議。下季已議定的決議放 next，到了開始那一旬才換上來（第三百八十九節：新決議不再蓋掉還在生效的上一季）。 */
function mtyEffNow(){const S=G&&G.mty;if(!S)return null;if(S.next&&G.turn>=S.next.from){S.eff=S.next;S.next=null}const E=S.eff;return E&&G.turn>=E.from&&G.turn<E.until?E:null}
/** 已議定、還沒開始的下季決議。 */
function mtyNextEff(){mtyEffNow();const N=G&&G.mty&&G.mty.next;return N&&G.turn<N.from?N:null}
/** 運量倍數（加強海路／陸路）。 */
function mtyCapMul(mode){if(typeof VOY_S!=='undefined'&&VOY_S&&VOY_S.mtyCap!==undefined)return VOY_S.mode===mode?VOY_S.mtyCap:1;const E=mtyEffNow();return E&&E.trans===mode?ODDS.mty.cap:1}   // 歸來結算時照出發時記下的（第三百七十六節）
/** 遇險倍數（打擊海賊山賊）。 */
function mtyRiskMul(){if(typeof VOY_S!=='undefined'&&VOY_S&&VOY_S.mtyRisk!==undefined)return VOY_S.mtyRisk;const E=mtyEffNow();return E&&E.sec==='pirate'?ODDS.mty.riskCut:1}
/** 防火防盜：只作用在你自己的倉庫與店舖。 */
function mtyGuard(){const E=mtyEffNow();return !!(E&&E.sec==='fire')}
/** 本旬的寄合（沒有回 null）。 */
const mtyNow=()=>{const M=G&&G.mty;return M&&M.on&&M.mt&&M.mt.t===G.turn?M.mt:null};
/** 兩位旅商人席次：本城身代最高的兩位。 */
const mtySeats=()=>cityNpcs(G.cityId).filter(n=>n.role==='guest'&&alive(n.cid)&&!n.hired&&!jailed(n)).sort((a,b)=>bzWorth(b.cid)-bzWorth(a.cid)).slice(0,2).map(n=>n.cid);
/** 遠國奉行所四到六階官員。 */
const mtyOffs=(local,rank)=>Object.values(G.world.npcs).filter(n=>n.pos&&n.pos.court==='region'&&alive(n.cid)&&!jailed(n)&&(local?regOfNpc(n)===homeRegion():regOfNpc(n)!==homeRegion())&&(rank?n.pos.rank===rank:n.pos.rank>=4&&n.pos.rank<=6));   // 四到六階（第三百七十二節起含六階）
/** 建立本旬寄合：本地區一位、外地同階兩位（不同地區）。 */
function mtyNew(log){
  const M=mtyS(),R0=shuffle([4,5,6]);let local=null,far=[];
  for(const rk of R0){
    const L=mtyOffs(true,rk),F=shuffle(mtyOffs(false,rk)),seen=new Set(),F2=F.filter(n=>{const r=regOfNpc(n);if(seen.has(r))return false;seen.add(r);return true});
    if(L.length&&F2.length>=2){local=pick(L).cid;far=F2.slice(0,2).map(n=>n.cid);break}
  }
  if(!local){const L=mtyOffs(true),F=shuffle(mtyOffs(false));local=L.length?pick(L).cid:null;far=F.slice(0,2).map(n=>n.cid)}
  M.mt={t:G.turn,att:false,step:0,local,far,seats:mtySeats(),res:{},done:false,talk:{}};
  const t=NEWS('mty.meetN');pushNews(t);log.push(t);
}
/** 旅商人怎麼投。k：trans（sea／land）、sec（pirate／fire）。 */
function mtySeatVote(cid,k){
  if(k==='trans'){if(!canSea(homeCity()))return 'land';return seeded('mtyT'+cid)()<0.5?'sea':'land'}
  const E=mtyS().evq||{},w=E.wreck||0,f=E.fire||0;
  if(w>f)return 'pirate';if(f>w)return 'fire';
  return seeded('mtyS'+cid+G.turn)()<0.5?'pirate':'fire';
}
/** 一題表決：me＝你的票（缺席為 null）。好感 60 以上的旅商人有機會改投你那一邊。 */
function mtyDecide(M,k,me){
  const O=MTYO(),votes=M.seats.map(cid=>{let v=mtySeatVote(cid,k),sw=false;if(me&&v!==me&&R(cid).aff>=O.swayAff&&chance(O.sway)){v=me;sw=true}return {cid,v,sw}});
  const all=votes.map(x=>x.v).concat(me?[me]:[]),opts=k==='trans'?['sea','land']:['pirate','fire'],n0=all.filter(v=>v===opts[0]).length,n1=all.length-n0;
  const tie=n0===n1,win=n0>n1?opts[0]:n1>n0?opts[1]:(chance(0.5)?opts[0]:opts[1]);
  M.res[k]={me,votes,win,tie};return M.res[k];
}
/** 兩題都決定了：下一季生效（下個月上旬起九旬），旬報、瓦版各一則。 */
function mtyFinalize(M,log){
  if(M.fin||!M.res.trans||!M.res.sec)return;M.fin=true;
  const S=mtyS(),O=MTYO();mtyEffNow();S.next={from:M.t+3,until:M.t+3+O.turns,trans:M.res.trans.win,sec:M.res.sec.win};S.evq={};   // 放進下季，不蓋掉生效中的上一季
  const t=NEWS('mty.resN',{a:UT('mty.opt.'+S.next.trans),b:UT('mty.opt.'+S.next.sec)});pushNews(t);if(log)log.push(t);
}
/** 引見：兩位外地官員當場結識，這一旬留在城裡。 */
function mtyIntro(M){
  if(M.introDone)return;M.introDone=true;
  M.far.forEach(cid=>{
    const r=R(cid);addKnown(cid);r.met=true;r.seen=true;
    if(!r.bond){r.bond={mult:0.8,label:UT('mty.bond'),introId:null};setAff(r,Math.max(r.aff,MTYO().introAff));if(!r.fameGot){r.fameGot=true;addFame(0.8)}}
    logRel(cid,UT('mty.log.intro'));
  });
  mtyHereAdd(M.far);
}
function mtyHereAdd(L){const S=mtyS();if(!S.here||S.here.t!==G.turn)S.here={t:G.turn,cids:[]};L.forEach(c=>{if(!S.here.cids.includes(c))S.here.cids.push(c)})}
/** 卸任。 */
function mtyQuit(why,log){
  const S=mtyS();S.on=false;S.mt=null;S.off=G.turn;
  if(why==='miss')setFame((G.fame||0)-MTYO().missFame);
  const t=NEWS('mty.quit.'+why,{a:MTYO().missFame});pushNews(t);if(log)log.push(t);
}
/** 每旬（日期前進後）：任命、建立寄合、每季的外地官員來訪。 */
function mtyTick(log){
  if(!G||G.ended)return;
  const O=MTYO(),gm=typeof gmIsMe==='function'&&gmIsMe();
  if(!mtyOn()){
    const S=G.mty;if(gm||(S&&S.off!=null&&G.turn-S.off<O.cool))return;
    if(fameTier()>=O.tier&&netWorth()>=O.worth){
      const N=mtyS();N.on=true;N.t=G.turn;N.miss=0;N.mt=null;N.vq=null;titleGain('mty');
      const t=NEWS('mty.appointN',{f:moveYago(),c:homeCity().name});pushNews(t);log.push(t);sfx.fanfare();
    }else return;
  }
  if(gm){mtyQuit('gm',log);return}
  const S=mtyS();
  if(O.months.includes(G.month)&&G.cycle===1&&!(S.mt&&S.mt.t===G.turn))mtyNew(log);
  let V=S.vq;
  if(!V||G.turn>=V.end){const rem=(3-((G.month-1)%3))*3-(G.cycle-1);V=S.vq={end:G.turn+rem,at:G.turn+rint(0,Math.max(0,rem-1)),done:false}}
  if(!V.done&&G.turn>=V.at){
    V.done=true;const L=mtyOffs(false).filter(n=>!isEnemy(n.cid)&&!mtyHere(n.cid));
    if(L.length){const n=pick(L);mtyHereAdd([n.cid]);addKnown(n.cid);queueFaceEvent({type:'mtyVisit',cid:n.cid,turn:G.turn});
      const t=NEWS('mty.visitN',{n:nameOf(n.cid),p:posTitle(n),r:REG_NAME(regOfNpc(n))});pushNews(t);log.push(t)}
  }
}
{const _k=kenjoTick;kenjoTick=function(log){const r=_k.apply(this,arguments);mtyTick(log);return r}}
/* 推進一旬、出貨之前：本旬寄合沒走完就照旅商人的票自動決議；缺席記一次 */
{const _m=meetingAuto;meetingAuto=function(log){
  const M=mtyNow();
  if(M&&!M.done){
    const S=mtyS();
    if(!M.res.trans)mtyDecide(M,'trans',null);if(!M.res.sec)mtyDecide(M,'sec',null);
    mtyFinalize(M,log);M.done=true;
    if(!M.att){S.miss=(S.miss||0)+1;const t=NEWS('mty.absentN',{n:S.miss,m:MTYO().miss});pushNews(t);log.push(t);if(S.miss>=MTYO().miss)mtyQuit('miss',log)}
  }
  return _m.apply(this,arguments);
}}
/* 公會長就任：自動辭去年行司 */
{const _g=gmInstall;gmInstall=function(k){if(k==='me'&&mtyOn())mtyQuit('gm');return _g.apply(this,arguments)}}
/* 記下上一季城裡的船貨遇險與失火失竊（旅商人投票用） */
function mtyEv(k){if(mtyOn()){const E=mtyS().evq||(mtyS().evq={});E[k]=(E[k]||0)+1}}
{const _l=lossNote;lossNote=function(kind){if(kind==='cargo')mtyEv('wreck');else if(kind==='fire'||kind==='theft')mtyEv('fire');return _l.apply(this,arguments)}}
{const _h=rivalEventHook;rivalEventHook=function(n,good,bad){if(!good&&bad==='wreck')mtyEv('wreck');else if(!good&&(bad==='fire'||bad==='theft'))mtyEv('fire');return _h.apply(this,arguments)}}
/* 名號與頂部欄 */
TITLE_KIND.mty='green';
/* ---------- 畫面 ---------- */
GO_INFO.yoriai=[UT('mty.go'),UT('mty.go2')];
/** 主畫面的寄合按鈕（排在例會按鈕之上）。 */
function mtyHomeHtml(){
  const M=mtyNow();if(!M)return '';
  if(M.done)return '<button class="pixel-btn" style="width:100%;margin-top:6px" disabled>'+UT('mty.home.done')+'</button>';
  return '<button class="pixel-btn btn-gold" style="width:100%;margin-top:6px" data-act="mtyGo">'+UT('mty.home')+'<div class="tiny">'+UT(M.att?'mty.home.att':'mty.home.sub')+'</div></button>';
}
{const _m=meetHomeHtml;meetHomeHtml=function(){return mtyHomeHtml()+_m.apply(this,arguments)}}
ACT.mtyGo=()=>{
  const M=mtyNow();if(!M||M.done)return;
  if(M.att){UI.openSheet('yoriai');return}
  if(apLeft()<=0){toast(MSG('go.2'));return}
  if(injuredBlock())return;
  const amb=rollAmbush();if(amb&&amb.abort)return;
  const enc=amb?null:rollEncounter();
  const go=()=>{if(!spendAP())return;M.att=true;mtyS().miss=0;goTo('yoriai')};
  if(enc){showEncounter(enc,go);return}
  go();
};
/** 一位與會者的小卡。 */
function mtyPerson(cid,tag,line){const n=npc(cid);return '<div class="card" style="display:flow-root;margin:3px 0">'+portraitHtml(cid,40)+'<b>'+esc(nameOf(cid))+'</b> <span class="tag gray">'+esc(tag)+'</span>'+(line?'<div class="small" style="margin-top:3px">'+esc(line)+'</div>':'')+'</div>'}
const mtyOffTag=cid=>{const n=npc(cid);return n&&n.pos?UT('mty.offTag',{r:REG_NAME(regOfNpc(n)),p:posTitle(n)}):''};
/** 台詞存在本場（關掉再開不重抽）。 */
function mtyLine(M,key,path,vars){M.talk=M.talk||{};if(M.talk[key]===undefined)M.talk[key]=TX(path,vars);return M.talk[key]}
SHEETS.yoriai=()=>{
  const M=mtyNow();
  if(!M||!M.att)return {title:UT('mty.sheet'),html:UT('mty.notNow')};
  const steps=[UT('mty.step.0'),UT('mty.step.1'),UT('mty.step.2'),UT('mty.step.3'),UT('mty.step.4')],cur=M.step;
  let h='<div class="chevs">'+steps.map((s,i)=>'<span class="chev '+(cur===i?'on':cur>i?'done':'todo')+(i===0?' first':'')+'"><i>'+s+'</i></span>').join('')+'</div>';
  const next=k=>'<button class="pixel-btn btn-gold" style="width:100%;margin-top:6px" data-act="mtyStep">'+UT(k)+'</button>';
  const vbtn=(k,v)=>'<button class="pixel-btn btn-sm" style="flex:1" data-act="mtyVote" data-k="'+k+'" data-v="'+v+'">'+UT('mty.opt.'+v)+'<div class="tiny">'+UT('mty.optd.'+v)+'</div></button>';
  const tally=k=>{const X=M.res[k];return '<div class="card tiny">'+(X.me?UT('mty.youVote',{a:UT('mty.opt.'+X.me)})+'<br>':'')+X.votes.map(x=>UT(x.sw?'mty.seatSway':'mty.seatVote',{n:esc(nameOf(x.cid)),a:UT('mty.opt.'+x.v)})).join('<br>')+'<div class="small" style="margin-top:4px"><b>'+UT(X.tie?'mty.winTie':'mty.win',{a:UT('mty.opt.'+X.win)})+'</b></div></div>'};
  if(cur===0){
    h+='<div class="notice tiny">'+UT('mty.s0')+'</div>';
    if(M.local)h+=mtyPerson(M.local,mtyOffTag(M.local),mtyLine(M,'open','mty.open'));
    M.far.forEach(c=>h+=mtyPerson(c,mtyOffTag(c)));
    h+='<div class="tiny muted bold" style="margin:6px 0 2px;text-align:center">'+UT('mty.seatsHead')+'</div>';
    h+=M.seats.length?M.seats.map((c,i)=>mtyPerson(c,UT('mty.seatTag',{a:Math.round(R(c).aff),b:npcRoleLabel(npc(c))}),mtyLine(M,'seat'+i,'mty.seat'))).join(''):'<div class="notice tiny">'+UT('mty.noSeats')+'</div>';
    h+=next('btn.mtyOpen');
  }else if(cur===1||cur===2){
    const k=cur===1?'trans':'sec',opts=k==='trans'?['sea','land']:['pirate','fire'];
    h+='<div class="notice tiny">'+UT('mty.s'+cur)+'</div>';
    if(!M.res[k])h+='<div class="row" style="gap:6px;margin-top:4px">'+opts.map(v=>vbtn(k,v)).join('')+'</div>'+(M.seats.length?'<div class="tiny muted" style="margin-top:4px">'+UT('mty.swayNote',{a:MTYO().swayAff})+'</div>':'');
    else h+=tally(k)+next('btn.mtyNext');
  }else if(cur===3){
    mtyIntro(M);
    h+='<div class="notice tiny">'+UT('mty.s3')+'</div>';
    if(M.local&&M.far.length)h+='<div class="small" style="margin:4px 0">'+esc(mtyLine(M,'intro','mty.intro'))+'</div>';
    h+=M.far.map(c=>personBlock(c,'yamen')).join('')||'<div class="notice tiny">'+UT('mty.noFar')+'</div>';
    h+=next('btn.mtyNext');
  }else{
    const E=mtyS().next||mtyS().eff;
    h+='<div class="notice tiny">'+UT('mty.s4',{a:UT('mty.opt.'+E.trans),b:UT('mty.opt.'+E.sec)})+'</div>';
    h+='<button class="pixel-btn btn-gold" style="width:100%;margin-top:6px" data-act="mtyEnd">'+UT('btn.mtyEnd')+'</button>';
  }
  return {title:UT('mty.sheet'),html:h};
};
ACT.mtyStep=()=>{const M=mtyNow();if(!M)return;if((M.step===1&&!M.res.trans)||(M.step===2&&!M.res.sec))return;M.step=Math.min(4,M.step+1);sfx.step();refreshSheet();UI.render()};
ACT.mtyVote=el=>{const M=mtyNow();if(!M||M.res[el.dataset.k])return;mtyDecide(M,el.dataset.k,el.dataset.v);mtyFinalize(M,null);sfx.step();save();refreshSheet()};
ACT.mtyEnd=()=>{const M=mtyNow();if(!M)return;M.done=true;save();UI.closeSheet();UI.render()};
/* 外地官員路過來訪（旅報後） */
FACE_TITLE.mtyVisit='mty.visit.t';
FACE_EXT.mtyVisit=e=>{if(!mtyHere(e.cid))return null;return {line:TX('mty.visit'),effect:UT('mty.visit.eff')}};
/** 遠國奉行所面板頂端：年行司的席次與本季決議、這一旬在城裡的外地官員。 */
function mtyCard(){
  if(!G)return '';const S=G.mty;let h='';
  if(mtyOn()){
    const E=mtyEffNow(),nx=MTYO().months.map(m=>m).find(m=>m>G.month||(m===G.month&&G.cycle===1))||MTYO().months[0];
    h+='<div class="card" style="background:#eef5ee"><b class="small">'+UT('mty.card.t')+'</b><div class="tiny muted">'+UT('mty.card.seats',{a:mtySeats().map(c=>esc(nameOf(c))).join(NAMES_SEP)||UT('mty.card.none')})+'</div>'
      +'<div class="tiny">'+(E?UT('mty.card.eff',{a:UT('mty.opt.'+E.trans),b:UT('mty.opt.'+E.sec),n:E.until-G.turn}):UT('mty.card.noEff'))+(mtyNextEff()?UT('mty.card.nextEff',{a:UT('mty.opt.'+mtyNextEff().trans),b:UT('mty.opt.'+mtyNextEff().sec),m:((G.month)%12)+1}):'')+'</div>'
      +'<div class="tiny muted">'+UT('mty.card.next',{m:nx})+((S.miss||0)>0?UT('mty.card.miss',{n:S.miss,m:MTYO().miss}):'')+'</div></div>';
  }
  const H=S&&S.here;
  if(H&&H.t===G.turn&&H.cids.length)h+='<div class="card" style="background:#fff8eb"><b class="small">'+UT('mty.here.t')+'</b><div class="tiny muted">'+UT('mty.here.d')+'</div></div>'+H.cids.filter(c=>alive(c)).map(c=>personBlock(c,'yamen')).join('');
  return h;
}
{const _r=SHEETS.regional;SHEETS.regional=function(){const o=_r.apply(this,arguments);o.html=mtyCard()+o.html;return o}}

/* ═════ [buyrelief] ═════ */
/* ======================= 買付苦情（第三百七十二節） =======================
 *  - 巡見使（六階）的一般請託：好感 60、打勝、只能當面開口（外地巡見使要靠年行司寄合引見或路過來訪），好感 −10，不收錢、不加風聲；同一位巡見使冷卻十八旬。
 *  - 效果：巡見使所在的地區十八旬內，大口買付不能買斷：已知正逢買付照樣能派人，本業貨的可買量是平常的三分之一（21_trade.js〔voyage〕 的 resolveVoyage）。
 *  - 不管大盤制裁的封鎖（停貨二），也不影響直達線（逢買付照舊送一半）。
 *  狀態 G.buyRelief={地區:到期的旬}；數值 ODDS.buyRelief；文字 fav.rbuyRelief、br.*。 */
REG_FAVORS.push({k:'rbuyRelief',rank:6,cd:ODDS.buyRelief.cd,faceOnly:true,pos:['reg_10']});
REG_FAVORS.filter(f=>f.k==='rbuyRelief').forEach(f=>{f.name=UT('fav.rbuyRelief');f.desc=UT('fav.rbuyRelief.d',{n:ODDS.buyRelief.turns})});
REG_FAVOR.rbuyRelief=n=>{
  const rid=regOfNpc(n);G.buyRelief=G.buyRelief||{};G.buyRelief[rid]=Math.max(G.buyRelief[rid]||0,G.turn+ODDS.buyRelief.turns);
  const t=NEWS('br.grantN',{r:REG_NAME(rid),n:ODDS.buyRelief.turns});pushNews(t);
  return MSG('br.grant',{r:REG_NAME(rid),n:ODDS.buyRelief.turns});
};
/** 遠國奉行所面板頂端：還在期限內的買付苦情。 */
function buyReliefCard(){
  const B=G&&G.buyRelief;if(!B)return '';
  const L=Object.entries(B).filter(([r,t])=>t>G.turn);if(!L.length)return '';
  return '<div class="card" style="background:#eef2f8"><b class="small">'+UT('br.card.t')+'</b>'+L.map(([r,t])=>'<div class="tiny">'+UT('br.card.row',{r:esc(REG_NAME(r)),n:t-G.turn})+'</div>').join('')+'</div>';
}
{const _r=SHEETS.regional;SHEETS.regional=function(){const o=_r.apply(this,arguments);o.html=buyReliefCard()+o.html;return o}}

/* ═════ [kanbune] ═════ */
/* ======================= 御船年寄借（第三百八十四節，2026-11-30 修訂並實作） =======================
 *  - 本地五階船奉行（reg_08）當面請託，一般商號即可申請（不限豪商），好感 60、打勝、−10，同一位官員冷卻 12 旬。
 *  - 費用：一年（36 旬）4,000 兩（ODDS.kanbune.fee），成功時付清；不加風聲、惡德；最多同時 3 艘。官員調職、撤職不影響已借合約。
 *  - 官船不是店員、不佔船長名額、不必海運番頭；運量為海運七成、只買本業貨與御用品（不帶他行貨與私貨），遇險減半且船不會沒。
 *  - 會受大口買付與大盤停貨二封鎖影響；賊亂時照常航行不停船。
 *  - 商路頁一艘一張「⛵ 官船」卡，可改目的地、以拉霸調每趟委託金、暫停／恢復；到期前三旬提醒、到期交還船奉行。
 *  狀態 G.kanbune=[{id,no,dest,budget,until,pause,warn}]；數值 ODDS.kanbune；文字 fav.rkanbune*、kb.*。 */
const KBO=()=>ODDS.kanbune;
const kbList=()=>G.kanbune||(G.kanbune=[]);
const kbName=k=>UT('kb.shipName',{n:k.no||1});
/** 可選目的地：已取得海運許可（入津御免）的港口城（有本業貨者排前）。 */
function kbPortCands(){
  const a=homeCity();if(!canSea(a))return [];
  const own=voyNameSet();
  return CITIES.filter(ct=>ct.id!==a.id&&canSea(ct)&&permitOf('sea',ct))
    .map(ct=>({ct,d:distTurns(a,ct,'sea'),own:cityProds(ct).filter(n=>own.has(n))}))
    .sort((x,y)=>(y.own.length?1:0)-(x.own.length?1:0)||y.own.length-x.own.length||x.d-y.d);
}
REG_FAVORS.push({k:'rkanbune',rank:5,local:true,faceOnly:true,cd:KBO().cd,pos:['reg_08'],avail:n=>localReg(n)&&kbList().length<KBO().max&&kbPortCands().length>0});
REG_FAVORS.filter(f=>f.k==='rkanbune').forEach(f=>{f.name=UT('fav.rkanbune');f.desc=UT('fav.rkanbune.d',{n:KBO().turns,a:fmt(KBO().fee)})});
{const _chk=regFavorCheck;regFavorCheck=function(f,n){
  if(f&&f.k==='rkanbune'){
    if(kbList().length>=KBO().max)return MSG('kb.max');
    if(!kbPortCands().length)return MSG('kb.noPort');
    if(G.silver<KBO().fee)return MSG('rfav.short',{a:fmt(KBO().fee)});
  }
  return _chk(f,n);
}}
REG_FAVOR.rkanbune=n=>{
  const O=KBO(),L=kbList(),cands=kbPortCands();
  const def=cands[0].ct;
  const used=new Set(L.map(x=>x.no));let no=1;while(used.has(no))no++;
  payPublic('spend.kanbune',O.fee);
  const k={id:'kb'+G.turn+'_'+Math.floor(rnd()*1e4),no,dest:def.id,budget:O.defBudget,until:G.turn+O.turns,pause:false,warn:false};
  L.push(k);
  const s=kbName(k),t=NEWS('kb.grantN',{s,n:O.turns,c:def.name});pushNews(t);
  return MSG('kb.grant',{s,n:O.turns,a:fmt(O.fee),c:def.name});
};
/** 官船出海風險：比照海運基本公式（固定膽識）再乘官船減半倍數。 */
function kbRisk(d){
  const R=ODDS.voyageRisk,O=KBO();
  const base=clamp((R.seaBase+d*R.seaPerTurn)*(1-O.ca/R.courageDiv),R.min,R.max);
  return base*O.riskMul*(G.flags.escort>0?R.escortMul:1);
}
/** 每旬（接在 autoVoyTick 之後）：處理到期提醒、到期交還、以及在港官船自動出發。 */
function kbTick(log){
  const L=G&&G.kanbune;if(!L||!L.length)return;
  const O=KBO(),a=homeCity();
  const say=(k,v,news)=>{const t=NEWS(k,v);if(news)pushNews(t);if(log)log.push(t)};
  // 到期交還（在途的船照常跑完回港）與到期前提醒
  for(let i=L.length-1;i>=0;i--){
    const k=L[i],s=kbName(k),left=k.until-G.turn;
    if(left<=0){L.splice(i,1);say('kb.expire',{s},true);continue}
    if(left<=O.warnAt&&!k.warn){k.warn=true;say('kb.warn',{s,n:left},true)}
  }
  L.forEach(k=>{
    if(k.pause)return;
    if((G.ships||[]).some(x=>x.kanbune===k.id))return;   // 還在海上
    const ct=CITY(k.dest),s=kbName(k);
    if(!ct||!canSea(a)||!canSea(ct)||!permitOf('sea',ct)){say('kb.skip',{s,c:ct?ct.name:'？',w:UT('kb.noCand')});return}
    if(typeof dpBlocked==='function'&&dpBlocked(ct)){say('kb.skip',{s,c:ct.name,w:MSG('dp.voyBlock',{r:REG_NAME(ct.region_id)}).replace(/[。！]$/,'')},true);return}
    if(buyoutDepartureBlocked(ct)){say('kb.wait',{s,c:ct.name});return}
    const budget=Math.max(100,Math.floor(k.budget||O.defBudget));
    if(G.silver<budget){say('kb.broke',{s,c:ct.name,b:fmt(budget)},true);return}
    const d=distTurns(a,ct,'sea'),bo=buyoutSnapshot(ct),unl=unloadProds(ct.id);
    payPublic('spend.voyage|'+ct.id,budget);
    G.ships.push({
      id:G.turn+'_'+Math.floor(rnd()*1e5),entrust:true,kanbune:k.id,origId:ct.id,mode:'sea',eta:d,eta0:d,
      risk:kbRisk(d),feeMul:(G.flags.taxfree>0?0.5:1)*(1-Math.min(0.3,0.1*(G.flags.charter||0))),cheap:G.flags.cheap>0,
      cost:budget,budget,start:G.turn,capt:'kb_'+k.id,captName:s,cs:O.cs,ca:O.ca,capMul:O.capMul,noCross:true,
      buyout:bo.hit,buyRelief:!!bo.relief,mtyCap:mtyCapMul('sea'),mtyRisk:mtyRiskMul(),
      buyoutY:bo.y,buyoutM:bo.m,buyoutRegion:bo.rid,supplyY:G.year,supplyM:G.month,supplyRank:0,rankLate:false,unl,stockRes:originReserveShip(ct,'sea',O.capMul,true,unl)
    });
    say('kb.go',{s,b:fmt(budget),c:ct.name});
  });
}
{const _av=autoVoyTick;autoVoyTick=function(log){const r=_av.apply(this,arguments);kbTick(log);return r}}
{const _mc=moveClearCity;moveClearCity=function(){const r=_mc.apply(this,arguments);if(G)G.kanbune=[];return r}}
/** 商路頁：官船卡（有借官船時才出現，一艘一張操作區）。 */
function kbCard(){
  const L=G&&G.kanbune;if(!L||!L.length)return '';
  const O=KBO(),a=homeCity(),cands=kbPortCands();
  let h='<div class="card" style="background:#eef4f8"><b class="small">'+UT('kb.title')+'</b><div class="tiny muted">'+UT('kb.lead')+'</div>';
  h+=L.map((k,i)=>{
    const ct=CITY(k.dest),ship=(G.ships||[]).find(x=>x.kanbune===k.id),left=Math.max(0,k.until-G.turn);
    const st=ship?UT('kb.st.out',{n:ship.eta}):k.pause?UT('kb.st.pause'):UT('kb.st.home');
    const open=UI.s.kbOpen===k.id,bid='kb-b-'+k.id,lid='kb-bl-'+k.id;
    let r='<div style="margin-top:6px;padding-top:6px'+(i?';border-top:1px dashed #a7b8c6':'')+'">';
    r+='<div class="row small" style="gap:6px;align-items:center"><span>'+UT('kb.row',{n:esc(kbName(k)),c:esc(ct?ct.name:'？'),d:ct&&canSea(a)&&canSea(ct)?distTurns(a,ct,'sea'):'?'})+'</span><div style="display:flex;gap:4px;flex:none">'
      +'<button class="pixel-btn btn-sm" data-act="kbDestToggle" data-id="'+k.id+'">'+UT(open?'btn.kbHide':'btn.kbDest')+'</button>'
      +'<button class="pixel-btn btn-sm'+(k.pause?' btn-gold':'')+'" data-act="kbPause" data-id="'+k.id+'">'+UT(k.pause?'btn.kbResume':'btn.kbPause')+'</button></div></div>';
    r+='<div class="tiny muted">'+UT('kb.rowSub',{l:left,s:st})+'</div>';
    r+='<div class="tiny" style="margin-top:3px" id="'+lid+'">'+UT('kb.budget',{a:fmt(k.budget)})+'</div>';
    r+=stepRow('<input id="'+bid+'" type="range" min="100" max="'+O.maxBudget+'" step="100" value="'+k.budget+'" data-chg="kbBudget" data-id="'+k.id+'" data-lbl="'+lid+'">',bid,k.budget<=100,k.budget>=O.maxBudget);
    if(open){
      r+='<div class="tiny muted" style="margin-top:4px">'+UT('kb.pickLead')+'</div>';
      r+=cands.map(x=>'<div class="mkt-row '+(x.ct.id===k.dest?'on':'')+'" data-act="kbDestSet" data-id="'+k.id+'" data-dest="'+x.ct.id+'"><div><b class="small">'+esc(x.ct.name)+'</b> <span class="tag green">'+esc(x.ct.region_name)+'</span><div class="tiny muted">'+(x.own.length?x.own.map(n=>esc(COMM_MAP[n].short)).join(NAMES_SEP):UT('kb.noOwn'))+'</div></div><div class="tiny muted">'+UT('kb.turns',{d:x.d})+'</div></div>').join('')||'<div class="notice tiny">'+UT('kb.noCand')+'</div>';
    }
    return r+'</div>';
  }).join('');
  return h+'</div>';
}
ACT.kbDestToggle=el=>{UI.s.kbOpen=UI.s.kbOpen===el.dataset.id?null:el.dataset.id;renderRoutes()};
ACT.kbDestSet=el=>{
  const k=kbList().find(x=>x.id===el.dataset.id),ct=CITY(el.dataset.dest);if(!k||!ct)return;
  k.dest=ct.id;UI.s.kbOpen=null;sfx.tap();save();toast(MSG('kb.destOk',{s:kbName(k),c:ct.name}));renderRoutes();
};
ACT.kbPause=el=>{
  const k=kbList().find(x=>x.id===el.dataset.id);if(!k)return;
  k.pause=!k.pause;sfx.tap();save();toast(MSG(k.pause?'kb.pauseOk':'kb.resumeOk',{s:kbName(k)}));renderRoutes();
};
CHG.kbBudget=el=>{
  const k=kbList().find(x=>x.id===el.dataset.id);if(!k)return;
  k.budget=clamp(Math.floor(Number(el.value)||100),100,KBO().maxBudget);
  const lb=document.getElementById(el.dataset.lbl);if(lb)lb.innerHTML=UT('kb.budget',{a:fmt(k.budget)});
  stepSync(el);save();
};



/* ═════ [workshop] ═════ */
'use strict';
/* =====================================================================
 * 35_late_game.js〔workshop〕 — 工房與店頭小賣（DESIGN_NOTES 第四百二十三節，第一部分）
 *  - 開端：成親滿 ODDS.ws.propose 旬，回府時夫人提議開工房（type wsPropose）；答應就建，婉拒或現款不夠時私宅夫人欄留按鈕。
 *    遷居後不再提議，私宅直接有按鈕（G.wsOK）。沒娶妻就沒有工房。
 *  - 工房 G.ws={lv,type,lines:[{r,st,fame,tier,sold,made,short,cf,need}],raw,nb,disp,wk,halt,last,revQ,stand}。
 *    一級 1 條產線（本業配方），二級多 2 條、三級再多 2 條（跨行業配方池）；產品都由夫人挑，玩家不能指定。
 *  - 每旬（自動出貨之後，autoShip 外層）：照人手平均分給各產線生產（照原料貨值），缺料的少做；本業原料照相場「工房備料」的填貨／停供
 *    從河岸藏搬，他行原料只用工房倉裡的；接著店頭零售（客流照人口、人緣、店頭、名聲、祭典、售價檔、站店頭），錢直接進現款。
 *  - 人手：街坊（夫人找，每條產線 2 人，缺料連兩旬請走）、子女（年幼 0.3、少年 0.6，上船或侍童不在家）、派來的手代（0.6，手代不算店裡）。
 *  - 夫人離家：工房停擺（不生產、不零售、存貨照樣變質）；再娶滿 ODDS.ws.remarry 旬由新夫人接手，名聲減半。遷居：工房清空。
 *  數值 ODDS.ws、配方 WS_RECIPES／WS_BASE／WS_POOL（02_numbers.js）；名稱 NAMES.ws*（00_names.js）；文字 04_ui_text（ws.*）、06_news（ws.*）。
 * ===================================================================== */
const WSO=()=>ODDS.ws;
const wsOn=()=>!!(G&&G.ws);
const wsName=r=>NM('wsProd',r);
const wsRec=r=>WS_RECIPES[r];
/** 一批原料的基準價值。 */
const wsBatchVal=r=>{const R=wsRec(r);return COMM_MAP[R.a].base*R.qa+COMM_MAP[R.b].base*R.qb};
/** 成品牌價（中檔）。 */
const wsPrice=r=>Math.max(1,Math.round(wsBatchVal(r)*WSO().markup/wsRec(r).y));
const wsTierPrice=(r,t)=>Math.max(1,Math.round(wsPrice(r)*WSO().tier[t||'mid'].p));
const wsLineN=lv=>WSO().lines[Math.max(0,(lv||1)-1)];
/** 店頭名額：一、二、三級各 1、2、3 人（沒工房 0）。 */
/** 工房手代、工房番頭的名額（ODDS.ws.staffCap，照工房等級；工房人手最多三人）。 */
const wsStaffCap=rk=>wsOn()?((WSO().staffCap[rk]||[])[G.ws.lv-1]||0):0;
const wsShopCap=()=>wsStaffCap(WSHAND);
/** 在名額內、這旬在場的工房手代或番頭（能力高的先算）。 */
function wsStaffOn(rk,stat){return G.emps.filter(e=>e.rank===rk&&!jailedEmp(e)&&!sevAway(e)).sort((a,b)=>statsOfEmp(b)[stat]-statsOfEmp(a)[stat]).slice(0,wsStaffCap(rk))}
/** 一位工房手代或番頭的加成（每人 base＋能力×per）。 */
const wsOneBonus=(e,k,stat)=>{const C=WSO()[k];return C.base+C.per*statsOfEmp(e)[stat]/100};
/** 工房手代：店頭賣價提高（合計上限 hand.cap）。 */
const wsHandBonus=()=>wsOn()?Math.min(WSO().hand.cap,wsStaffOn(WSHAND,'diplomacy_charm').reduce((a,e)=>a+wsOneBonus(e,'hand','diplomacy_charm'),0)):0;
/** 工房番頭：省料、加工費與求批單價壓低（合計上限 banto.cap）。 */
const wsBantoBonus=()=>wsOn()?Math.min(WSO().banto.cap,wsStaffOn(WSBANTO,'commerce_skill').reduce((a,e)=>a+wsOneBonus(e,'banto','commerce_skill'),0)):0;
/** 店員卡上的加成標籤（名額外的不算）。 */
function wsStaffTag(e){
  if(e.rank===WSHAND){const on=wsStaffOn(WSHAND,'diplomacy_charm').includes(e);return ' <span class="tag '+(on?'gold':'gray')+'">'+(on?UT('ws.tagHand',{a:Math.round(wsOneBonus(e,'hand','diplomacy_charm')*100)}):UT('ws.tagOver'))+'</span>'}
  if(e.rank===WSBANTO){const on=wsStaffOn(WSBANTO,'commerce_skill').includes(e);return ' <span class="tag '+(on?'gold':'gray')+'">'+(on?UT('ws.tagBanto',{a:Math.round(wsOneBonus(e,'banto','commerce_skill')*100)}):UT('ws.tagOver'))+'</span>'}
  return '';
}
const wsCapacity=()=>wsOn()?WSO().cellCap*G.ws.lines.length:0;
const wsUsed=()=>wsOn()?Object.values(G.ws.raw||{}).reduce((a,b)=>a+b,0)+G.ws.lines.reduce((a,l)=>a+(l.st||0),0):0;
/** 工房倉的貨值（番付身代用）：成品照牌價、原料照基準價。 */
const wsStockVal=()=>wsOn()?G.ws.lines.reduce((a,l)=>a+(l.st||0)*wsPrice(l.r),0)+Object.entries(G.ws.raw||{}).reduce((a,[k,q])=>a+q*((COMM_MAP[k]||{}).base||0),0):0;
/** 夫人的手藝、人緣（出身決定範圍，範圍內隨機；第一次用到時決定）。 */
function wsTalent(sp){
  if(!sp)return {craft:40,charm:50};
  if(sp.craft===undefined){const T=WSO().talent[sp.kind]||WSO().talent.commoner;sp.craft=rint(T.craft[0],T.craft[1]);sp.charm=rint(T.charm[0],T.charm[1])}
  return {craft:sp.craft,charm:sp.charm};
}
const wsTalentLv=v=>v>=70?2:v>=50?1:0;
/** 成親滿幾旬（開局就有的夫人當作第 0 旬成親）。 */
const wsWed=sp=>sp?G.turn-(sp.since||0):-1;
/** 名聲階：normal／talk／famous。 */
const wsFameTier=l=>l.fame>=WSO().fameAt.famous?'famous':l.fame>=WSO().fameAt.talk?'talk':'normal';
/** 某配方原料所屬行業是否本局都有。 */
const wsSysOK=r=>{const R=wsRec(r),ab=absentSys();return COMM_MAP[R.a].sys!==ab&&COMM_MAP[R.b].sys!==ab};
const wsIsOwn=k=>COMM_MAP[k]&&COMM_MAP[k].sys===G.sysKey;
/** 夫人挑產品：照出身偏好加權（町人偏便宜、官家偏貴、同行偏本業貨多）。 */
function wsPick(list,sp){
  const L=list.filter(r=>wsRec(r)&&wsSysOK(r));if(!L.length)return null;
  const bias=(WSO().pick||{})[sp&&sp.kind]||0;
  const w=L.map(r=>{const p=wsPrice(r),R=wsRec(r);let v=bias<0?1/p:bias>0?p:1;if(sp&&sp.kind==='rival')v*=1+(wsIsOwn(R.a)?1:0)+(wsIsOwn(R.b)?1:0);return v});
  let t=rnd()*w.reduce((a,b)=>a+b,0);for(let i=0;i<L.length;i++){t-=w[i];if(t<=0)return L[i]}return L[L.length-1];
}
const wsNewLine=r=>({r,st:0,fame:0,tier:'mid',sold:0,made:0,short:0,cf:0,need:'',nb:0});
/** 街坊總數（各產線自己的街坊加起來）。 */
const wsNb=()=>wsOn()?G.ws.lines.reduce((a,l)=>a+(l.nb||0),0):0;
/** 升級時夫人從配方池挑的候選（至少一樣他行原料、原料行業本局都有、還沒做）。 */
function wsPoolFor(){
  const have=new Set(G.ws.lines.map(l=>l.r));
  return (WS_POOL[G.ws.type]||[]).filter(r=>!have.has(r)&&wsSysOK(r)&&!(wsIsOwn(wsRec(r).a)&&wsIsOwn(wsRec(r).b)));
}
/** 開工房（一級）。 */
function wsBuild(){
  const sp=G.family.spouse;if(!sp)return {ok:false,msg:MSG('ws.noWife')};
  if(wsOn())return {ok:false,msg:MSG('ws.already')};
  const cost=WSO().buildCost[0];if(G.silver<cost)return {ok:false,msg:MSG('ws.short',{a:fmt(cost)})};
  const r=wsPick(WS_BASE[G.sysKey]||[],sp);if(!r)return {ok:false,msg:MSG('ws.noRecipe')};
  spendAmt('wsBuild',cost);wsTalent(sp);
  G.ws={lv:1,type:wsRec(r).t,lines:[wsNewLine(r)],raw:{},nb:0,disp:0,wk:wifeKey(sp),halt:false,last:null,revQ:0,stand:-1,feed:{}};
  G.wsOK=true;
  pushNews(NEWS('ws.built',{w:sp.name,p:wsName(r),t:NM('wsType',G.ws.type)}));
  return {ok:true,msg:MSG('ws.builtMsg',{p:wsName(r)})};
}
/** 升級的阻擋理由；可以升回傳 ''。 */
function wsUpBlock(){
  if(!wsOn())return MSG('ws.noWs');
  const W=G.ws,O=WSO();if(W.lv>=3)return MSG('ws.maxLv');
  if(W.halt)return MSG('ws.halted');
  if(W.lv===1&&wsFameTier(W.lines[0])==='normal')return MSG('ws.upNeedTalk',{p:wsName(W.lines[0].r)});
  if(W.lv===2&&!W.lines.some(l=>wsFameTier(l)==='famous'))return MSG('ws.upNeedFamous');
  if(wsPoolFor().length<2)return MSG('ws.noRecipe');
  if(G.silver<O.buildCost[W.lv])return MSG('ws.short',{a:fmt(O.buildCost[W.lv])});
  return '';
}
function wsUpgrade(){
  const why=wsUpBlock();if(why)return {ok:false,msg:why};
  const W=G.ws,sp=G.family.spouse;spendAmt('wsBuild',WSO().buildCost[W.lv]);W.lv++;
  const picks=[];for(let i=0;i<2;i++){const r=wsPick(wsPoolFor(),sp);if(r){W.lines.push(wsNewLine(r));picks.push(wsName(r))}}
  pushNews(NEWS('ws.up',{lv:W.lv,p:picks.join(NAMES_SEP)}));
  return {ok:true,msg:MSG('ws.upMsg',{lv:W.lv,p:picks.join(NAMES_SEP)})};
}
/** 子女人手：年幼（ODDS.ws.kidYoungAge 歲起）與少年在家的算製作人手；成年且不是敗家子的算販售幫手。 */
function wsKids(){
  const O=WSO(),out={make:[],sell:[]};
  (G.family.kids||[]).forEach(k=>{const a=kidAge(k);
    if(a>=16)return;   // 成年子女要改派成工房手代才幫忙（第四百三十二節）
    if(a>=8){if(k.path!=='sea'&&k.path!=='court')out.make.push({k,h:O.kidTeen});return}
    if(a>=O.kidYoungAge)out.make.push({k,h:O.kidYoung});
  });
  return out;
}
/** 場地上限（家人與派來的手代共用）。 */
const wsField=()=>wsOn()?WSO().fieldPer*G.ws.lines.length:0;
/** 能派去趕工的手代上限。 */
function wsDispMax(){
  if(!wsOn())return 0;
  const fam=Math.min(wsKids().make.length,wsField());
  return Math.max(0,Math.min(wsField()-fam,G.emps.filter(e=>e.rank==='clerk'&&!jailedEmp(e)&&!sevAway(e)).length));
}
/** 本旬人手：固定（街坊＋家人）與派來的。 */
function wsHands(){
  const O=WSO(),W=G.ws,K=wsKids().make.slice(0,wsField()),disp=Math.min(W.disp||0,wsDispMax());
  const nb=wsNb(),fam=K.reduce((a,x)=>a+x.h,0),fixed=nb+fam,extra=disp*O.dispHand;
  return {nb,fam,famN:K.length,disp,extra,fixed,total:fixed+extra};
}
/** 派手代：挑商才最低的幾位，這一旬不算店裡的手代（21_trade.js 的 nEmp、empsOf）。 */
function wsMarkDispatch(){
  if(!wsOn()||G.ws.halt)return;
  const n=Math.min(G.ws.disp||0,wsDispMax());if(n<=0)return;
  G.emps.filter(e=>e.rank==='clerk'&&!jailedEmp(e)&&!sevAway(e)).sort((a,b)=>statsOfEmp(a).commerce_skill-statsOfEmp(b).commerce_skill).slice(0,n).forEach(e=>{e.wsAway=G.turn});
}
/** 從河岸藏（本業、填貨）或工房倉（他行）取原料；回傳實際取到的量。 */
function wsAvail(k){
  const W=G.ws;let n=(W.raw[k]||0);
  if(wsIsOwn(k)&&!W.feed[k])n+=(G.inv[k]||0);
  return n;
}
function wsTake(k,q){
  const W=G.ws;let need=q;
  const r=Math.min(W.raw[k]||0,need);if(r>0){W.raw[k]-=r;need-=r;if(W.raw[k]<=0)delete W.raw[k]}
  if(need>0&&wsIsOwn(k)&&!W.feed[k]){const t=Math.min(G.inv[k]||0,need);if(t>0){G.inv[k]-=t;need-=t;if(G.inv[k]<=0)delete G.inv[k]}}
  return q-need;
}
/** 本業原料清單（相場工房備料區塊用）。 */
function wsOwnMaterials(){
  if(!wsOn())return [];
  const S=new Set();G.ws.lines.forEach(l=>{const R=wsRec(l.r);[R.a,R.b].forEach(k=>{if(wsIsOwn(k))S.add(k)})});
  return [...S];
}
/** 客流倍數（不含售價檔）。 */
function wsFlowMul(l){
  const O=WSO(),sp=G.family.spouse,T=wsTalent(sp);
  const pop=clamp(Math.sqrt((G.cityPopulation||O.popRef)/O.popRef),O.popMin,O.popMax);
  const ch=O.charm[0]+(O.charm[1]-O.charm[0])*clamp((T.charm-30)/60,0,1);
  const shop=1;   // 工房手代改為加賣價；成年子女改派成工房手代才算（第四百三十二節）
  const fest=festActive()?(wsRec(l.r).hot?O.festHot:O.fest):1;
  const stand=G.ws.stand===G.turn?O.stand:1;
  return pop*ch*shop*fest*stand*O.fameMul[wsFameTier(l)];
}
/** 每旬：生產與零售（自動出貨之後）。 */
function wsTurn(log){
  if(!wsOn())return;
  const O=WSO(),W=G.ws,sp=G.family.spouse;
  // 夫人在不在：離家停擺；再娶滿旬接手
  if(!sp){if(!W.halt){W.halt=true;const t=NEWS('ws.halt');pushNews(t);log.push(t)}}
  else if(W.wk!==wifeKey(sp)){
    if(!W.halt){W.halt=true}
    if(wsWed(sp)>=O.remarry){W.halt=false;W.wk=wifeKey(sp);delete sp.craft;wsTalent(sp);W.lines.forEach(l=>{l.fame=Math.floor(l.fame*O.fameKeep)});const t=NEWS('ws.takeover',{w:sp.name});pushNews(t);log.push(t)}
  }
  let rev=0,raw=0,run=0,made=0,sold=0;
  // 變質
  W.lines.forEach(l=>{const R=wsRec(l.r),d=R.fast?O.decay.fast:O.decay[R.t]||0;if(d>0&&l.st>0){const lost=Math.min(l.st,Math.round(l.st*d*(0.6+rnd()*0.8)));l.st-=lost}});
  if(W.halt){
    {const L=W.lines.filter(l=>(l.nb||0)>0);if(L.length&&chance(0.4)){pick(L).nb--;W.nb=wsNb()}}   // 沒人顧：街坊陸續散去
    W.lines.forEach(l=>{l.made=0;l.sold=0;l.need=''});
    W.last={rev:0,raw:0,run:0,net:0,made:0,sold:0,halt:true};if(TURNRP)TURNRP.wsRev=0;W.disp=0;return;
  }
  // 生產
  const H=wsHands(),T=wsTalent(sp),rough=H.extra>H.fixed*0.5,q=(T.craft/100)*(rough?O.rough:1),lines=W.lines.length,share=(H.fam+H.extra)/lines;
  let free=Math.max(0,wsCapacity()-wsUsed()),idle=0;const bb=wsBantoBonus(),hb=wsHandBonus();
  W.lines.forEach(l=>{
    const R=wsRec(l.r),sv=1-bb,qa=R.qa*sv,qb=R.qb*sv,bv=wsBatchVal(l.r)*sv,capVal=((l.nb||0)+share+(typeof wsTmpHands==='function'?wsTmpHands(l.r):0))*O.perHand*(typeof wsGloomMul==='function'?wsGloomMul():1);   // 這條線自己的街坊，加上平分的家人與派來的手代；工房番頭省料（每批用料少一點）
    let want=capVal/bv+(l.cf||0),nb=Math.floor(want);l.cf=want-nb;
    const ra=wsAvail(R.a),rb=wsAvail(R.b),byMat=Math.min(Math.floor(ra/qa),Math.floor(rb/qb)),grow=R.y-((W.raw[R.a]?qa:0)+(W.raw[R.b]?qb:0)),bySpace=grow>0?Math.floor(free/grow):1e9;   // 用掉工房倉裡的原料會空出位子
    const n=Math.max(0,Math.min(nb,byMat,bySpace));
    const nb1=Math.max(1,nb);l.need=byMat<nb1?(Math.floor(ra/qa)<nb1?R.a:R.b):'';   // 連一批都湊不出也算缺料（沒人的線不會先找人）
    if(n>0){wsTake(R.a,Math.round(n*qa));wsTake(R.b,Math.round(n*qb));l.st+=n*R.y;free=Math.max(0,wsCapacity()-wsUsed());raw+=n*bv;made+=n*R.y}
    l.made=n*R.y;
    if(l.need&&n<nb1*0.5){l.short=(l.short||0)+1;idle+=1}else l.short=0;
  });
  // 街坊：各產線自己的人；缺料連兩旬請走那條線的人，原料回來夫人慢慢找人（一旬一到兩人）
  const gone=W.lines.filter(l=>l.short>=O.shortFire&&(l.nb||0)>0);
  gone.forEach(l=>{l.nb--});
  if(gone.length&&gone.some(l=>l.short===O.shortFire)){const t=NEWS('ws.nbGone',{p:gone.map(l=>wsName(l.r)).join(NAMES_SEP)});pushNews(t);log.push(t)}
  let hire=1+(T.charm>=O.hire.charmFast&&chance(0.5)?1:0);
  W.lines.forEach(l=>{if(hire>0&&!l.short&&(l.nb||0)<O.nbPer){l.nb=(l.nb||0)+1;hire--}});
  W.nb=wsNb();
  // 店頭零售
  W.lines.forEach(l=>{
    const p=wsTierPrice(l.r,l.tier)*(1+hb),flow=O.lineDemand*wsFlowMul(l)*O.tier[l.tier||'mid'].f/wsPrice(l.r);
    let d=Math.floor(flow);if(rnd()<flow-d)d++;
    const s=Math.min(l.st,d);l.st-=s;l.sold=s;sold+=s;rev+=s*p;l.fame+=s*p*q;
  });
  // 開銷
  const wage=W.lines.reduce((a,l)=>a+(l.nb||0)*(l.short?1-O.idleWage:1),0)*(sp.kind==='commoner'?O.wageCommoner:O.wage);   // 缺料那條線的街坊閒著，工錢付一半
  run=Math.round(raw*O.fee*(1-bb)+wage+H.disp*O.overtime+(typeof wsTmpWage==='function'?wsTmpWage():0));   // 短工工錢（第四百五十七節）   // 工房番頭也壓低加工費
  // 敗家子從店頭拿錢
  (G.family.kids||[]).filter(k=>kidAge(k)>=16&&k.prodigal).forEach(k=>{if(rev>0&&chance(O.prodigalP)){const a=Math.round(rev*(O.prodigalCut[0]+rnd()*(O.prodigalCut[1]-O.prodigalCut[0])));rev-=a;const t=NEWS('ws.prodigal',{n:k.name,a:fmt(a)});pushNews(t);log.push(t)}});
  rev=Math.round(rev);G.silver+=rev;if(run>0)payPublic('cost:wsRun',run);
  W.revQ=(W.revQ||0)+rev;
  W.last={rev,raw:Math.round(raw),run,net:Math.round(rev-raw-run),made,sold,rough};
  if(TURNRP)TURNRP.wsRev=rev;
  if(rough&&made>0){const t=NEWS('ws.rough');pushNews(t);log.push(t)}
  // 失火
  const fr=O.fire*(O.fireMul[W.type]||1)*(season()==='winter'?ODDS.fire.winter:1);
  if(wsUsed()>0&&chance(fr)&&!(typeof wsWard==='function'&&wsWard('wsfire',log))){W.fireT=G.turn+1;const f=O.fireLoss[0]+rnd()*(O.fireLoss[1]-O.fireLoss[0]);W.lines.forEach(l=>{l.st=Math.floor(l.st*(1-f))});Object.keys(W.raw).forEach(k=>{W.raw[k]=Math.floor(W.raw[k]*(1-f));if(!W.raw[k])delete W.raw[k]});const t=NEWS('ws.fire',{a:Math.round(f*100)});pushNews(t);log.push(t)}
  W.disp=0;
}
{const _a=autoShip;autoShip=function(log){const r=_a.apply(this,arguments);try{wsTurn(log)}catch(e){console.error(e)}return r}}
{const _t=advanceTurn;advanceTurn=function(){if(G&&!G.ended)wsMarkDispatch();return _t.apply(this,arguments)}}
/* 〔wsbuzz〕工房買氣：自身起伏、當季、城市事件與災難（第四百三十四節）
 *  W.mood：買氣（0.8～1.2 慢慢漂動）；W.fx：事件衝擊 [{k,i}]，i＝已過幾旬；ODDS.ws.buzz。 */
const WS_SEASON_OF={};Object.entries(WS_SEASON).forEach(([s,a])=>a.forEach(r=>{WS_SEASON_OF[r]=s}));
const WS_OPP={spring:'autumn',autumn:'spring',summer:'winter',winter:'summer'};
const WSB=()=>ODDS.ws.buzz;
/** 這項產品此季：1 當季、-1 反季、0 平常。 */
function wsSeasonOf(r){const s=WS_SEASON_OF[r];if(!s)return 0;const n=season();return n===s?1:n===WS_OPP[s]?-1:0}
const wsSeasonMul=r=>{const v=wsSeasonOf(r);return v>0?WSB().on:v<0?WSB().off:1};
/** 記下一筆事件衝擊（同種事件重來就從頭算）。 */
function wsFxPush(k){if(!wsOn()||!WSB().ev[k])return;const W=G.ws;W.fx=(W.fx||[]).filter(f=>f.k!==k);W.fx.push({k,i:0})}
/** 某筆衝擊對某條產線這旬的倍數：當旬最重，之後每旬回復三分之一。 */
function wsFxMul(f,l){
  const B=WSB(),E=B.ev[f.k];if(!E)return 1;
  if(E.seq)return f.i<E.seq.length?E.seq[f.i]:1;
  const t=wsRec(l.r).t,m=E[t]!=null?E[t]:(E.hi!=null?((l.tier||'mid')==='hi'?E.hi:1):(E.all!=null?E.all:1)),n=E.once?1:B.fade;
  return f.i>=n?1:1+(m-1)*(1-f.i/n);
}
const wsFxLive=f=>{const E=WSB().ev[f.k];return !!E&&f.i<(E.seq?E.seq.length:E.once?1:WSB().fade)};
/** 這條產線本旬的買氣總倍數。 */
function wsBuzzMul(l){
  const B=WSB(),W=G.ws;let m=(W.mood||1)*wsSeasonMul(l.r);
  (W.fx||[]).forEach(f=>{m*=wsFxMul(f,l)});
  if(sumoActive())m*=B.sumo;
  if(daimyoActive())m*=B.daimyo;
  if(banditHome())m*=B.bandit;
  if((G.staple&&G.staple.idx||1)>B.riskIdx)m*=B.risk;
  return m;
}
/** 本旬買氣的原因（畫面用）：[鍵, 漲或跌]。 */
function wsBuzzWhy(){
  const B=WSB(),W=G.ws,out=[];
  (W.fx||[]).filter(f=>wsFxLive(f)&&W.lines.some(l=>Math.abs(wsFxMul(f,l)-1)>0.001)).forEach(f=>out.push([f.k,['boom','sword'].includes(f.k)]));   // 只寫真的影響到產線的事（例如沒有定高價的貨，就不寫高價貨好賣）
  if(sumoActive())out.push(['sumo',true]);
  if(daimyoActive())out.push(['daimyo',true]);
  if(banditHome())out.push(['bandit',false]);
  if((G.staple&&G.staple.idx||1)>B.riskIdx)out.push(['risk',false]);
  const md=W.mood||1;if(md>=1.1)out.push(['moodUp',true]);else if(md<=0.9)out.push(['moodDn',false]);
  return out;
}
const wsRiotNow=()=>!!(wsOn()&&(G.ws.fx||[]).some(f=>f.k==='riot'&&f.i<=0));
{const _f=wsFlowMul;wsFlowMul=function(l){return _f.apply(this,arguments)*wsBuzzMul(l)}}
{const _w=wsTurn;wsTurn=function(log){
  if(!wsOn())return _w.apply(this,arguments);
  const B=WSB(),W=G.ws;
  W.mood=clamp(1+((W.mood||1)-1)*(1-B.pull)+(rnd()*2-1)*B.noise,B.mood[0],B.mood[1]);   // 買氣慢慢漂動、往一倍拉回
  const why=wsBuzzWhy();
  const r=_w.apply(this,arguments);
  if(G.ws){if(G.ws.last)G.ws.last.why=why;G.ws.fx=(G.ws.fx||[]).map(f=>({k:f.k,i:f.i+1})).filter(wsFxLive)}
  return r}}
/** 城裡的事件與災難記進工房。 */
EVENTS.forEach(e=>{if(e.k&&WSB().ev[e.k]){const _f=e.f;e.f=function(){const t=_f.apply(this,arguments);try{wsFxPush(e.k)}catch(x){console.error(x)}return t}}});
/** 打毀：工房店頭的成品也被搶（原料不動），之後幾旬沒客人上門。 */
{const _r=riot;riot=function(log){const out=_r.apply(this,arguments);try{
  if(wsOn()){const W=G.ws,gf=1-Math.min(0.4,0.12*guardCount());let n=0;
    W.lines.forEach(l=>{const q=Math.floor(l.st*WSB().loot*gf);l.st-=q;n+=q});
    wsFxPush('riot');const t=NEWS(n>0?'ws.riot':'ws.riotSafe',{n});pushNews(t);if(log)log.push(t)}
}catch(e){console.error(e)}return out}}
/** 季末番付：記工房這一季的營業額（商號紀錄的走勢）。 */
{const _p=bzPublish;bzPublish=function(log){const out=_p.apply(this,arguments);if(wsOn()){const R=recOf(),c=recCode(),row=R.t.find(x=>x[0]===c);if(row)row[3]=Math.round(G.ws.revQ||0);G.ws.revQ=0}return out}}
{const _w=bzWorth;bzWorth=function(k){const v=_w.apply(this,arguments);return k==='me'?v+Math.round(wsStockVal()):v}}
/** 遷居：工房清空，新城私宅直接有按鈕。 */
{const _m=moveClearCity;moveClearCity=function(){if(G.ws||G.wsOK)G.wsOK=true;G.ws=null;G.wsProp=null;return _m.apply(this,arguments)}}

/* ---------- 夫人提議（回府時） ---------- */
/** 夫人事件排程之後：成親滿旬、還沒提過，就排進這一旬的回府事件（沒輪到的下一旬再排）。 */
function wsProposeQueue(){
  const sp=G.family.spouse;if(!sp||wsOn()||G.wsOK||(G.exile||0)>0||G.ended)return;
  if(G.wsProp&&G.wsProp.done)return;
  if(wsWed(sp)>=WSO().propose)queueHomeEvent({type:'wsPropose'});
}
{const _w=wifeTick;wifeTick=function(log){const r=_w.apply(this,arguments);wsProposeQueue();return r}}
function wsProposeCard(e){
  const sp=G.family.spouse;if(!sp||wsOn()||(G.wsProp&&G.wsProp.done))return null;
  G.wsProp={done:true};G.wsOK=true;
  const T=wsTalent(sp),line=UT('ws.propose.line'),eff=UT('ws.propose.eff',{a:fmt(WSO().buildCost[0]),c:UT('ws.craft.'+wsTalentLv(T.craft))});
  return '<div class="card warn" style="display:flow-root">'+portraitWife(sp,56)+'<div><b style="font-size:17px">'+esc(sp.name)+'</b> <span class="tag gray">'+UT('face.faceEventCard.12',{a:esc(UT('wife.tag')),b:esc(line),c:esc(eff)})+'</div>'
    +'<div class="grid2"><button class="pixel-btn btn-sm btn-gold" data-act="wsAgree">'+UT('btn.wsAgree')+'</button><button class="pixel-btn btn-sm" data-act="wsDecline">'+UT('btn.wsDecline')+'</button></div></div>';
}
FACE_TITLE.wsPropose='ws.propose.title';
{const _s=showHomeEvent;showHomeEvent=function(lead){const e=homeQ().find(x=>x.turn===G.turn);return _s(e&&e.type==='wsPropose'?'wife.lead':lead)}}
{const _f=faceEventCard;faceEventCard=function(e){return e&&e.type==='wsPropose'?wsProposeCard(e):_f(e)}}
ACT.wsAgree=()=>{const r=wsBuild();UI.hideInfo();toast(r.ok?r.msg:r.msg+MSG('ws.laterEstate'),4600);if(r.ok)sfx.coin();UI.render()};
ACT.wsDecline=()=>{UI.hideInfo();toast(MSG('ws.declined'),4200);UI.render()};
ACT.wsBuild=()=>{const r=wsBuild();toast(r.msg,4200);if(r.ok)sfx.coin();UI.render();refreshSheet()};

/* ---------- 夫人好事接上工房 ---------- */
{const _g=wifeGoodPick;wifeGoodPick=function(){
  if(wsOn()&&!G.ws.halt&&G.ws.lines.length&&chance(0.5))return pick(G.ws.lines.some(l=>l.st>0)?['wsFlavor','wsBulk']:['wsFlavor']);
  return _g.apply(this,arguments)}}
{const _a=wifeGoodApply;wifeGoodApply=function(kind){
  const O=WSO();
  if(kind==='wsFlavor'&&wsOn()){const l=pick(G.ws.lines),next=l.fame<O.fameAt.talk?O.fameAt.talk:O.fameAt.famous;l.fame+=Math.max(0,(next-l.fame)*O.good.flavor);return UT('wife.good.wsFlavor.eff',{p:wsName(l.r)})}
  if(kind==='wsBulk'&&wsOn()){const L=G.ws.lines.filter(x=>x.st>0);if(!L.length)return '';const l=pick(L),f=O.good.bulk[0]+rnd()*(O.good.bulk[1]-O.good.bulk[0]),q=Math.max(1,Math.round(l.st*f)),a=q*wsPrice(l.r);
    l.st-=q;G.silver+=a;G.carryIn=G.carryIn||{};G.carryIn.windfall=(G.carryIn.windfall||0)+a;sfx.coin();return UT('wife.good.wsBulk.eff',{p:wsName(l.r),q,a:fmt(a)})}
  return _a.apply(this,arguments)}}

/* ---------- 子女歷練：跟娘學手藝（有工房才能選） ---------- */
PATHS.home={cost:0,stat:{commerce_skill:1,diplomacy_charm:1},name:NM('path','home')};

/* ---------- 畫面 ---------- */
GO_INFO.workshop=[UT('ws.go'),UT('ws.go.2')];
const wsNet=v=>'<b style="color:'+(v>=0?'#b3261e':'#1e7e34')+'">'+(v>=0?'+':'−')+fmt(Math.abs(v))+'</b>';
SHEETS.workshop=()=>{
  if(!wsOn())return {title:UT('ws.title'),html:'<div class="notice">'+UT('ws.none')+'</div>'};
  const W=G.ws,O=WSO(),sp=G.family.spouse,H=wsHands(),L=W.last;
  let h='<div class="card" style="display:flow-root">';
  if(sp){const T=wsTalent(sp);h+=portraitWife(sp,56)+'<div><b style="font-size:17px">'+esc(sp.name)+'</b> <span class="tag gray">'+UT('ws.boss')+'</span></div><div class="tiny muted">'+UT('ws.craft.'+wsTalentLv(T.craft))+UT('ws.charm.'+wsTalentLv(T.charm))+'</div>'}
  else h+='<div class="notice tiny">'+UT('ws.noWifeHalt')+'</div>';
  h+='<div class="small" style="margin-top:4px">'+UT('ws.scale',{t:NM('wsType',W.type),lv:W.lv,n:wsNb(),u:wsUsed(),c:wsCapacity()})+'</div>';
  h+='<div class="small">'+UT('ws.lastNet')+(L?(L.halt?UT('ws.haltShort'):wsNet(L.net)+UT('ws.lastDetail',{r:fmt(L.rev),m:fmt(L.raw),o:fmt(L.run)})):UT('ws.noLast'))+'</div>';
  if(L&&!L.halt&&L.why&&L.why.length)h+='<div class="tiny">'+L.why.map(([k,up])=>'<span style="color:'+(up?'#b3261e':'#1e7e34')+'">'+UT('ws.why.'+k)+'</span>').join(UT('ws.whySep'))+'</div>';   // 上旬買氣的原因（第四百三十四節）
  if(W.halt)h+='<div class="notice tiny">'+UT('ws.haltNote')+'</div>';
  else if(W.ward&&G.family.spouse)h+='<div class="tiny muted">'+UT('ws.wardNote')+'</div>';
  if(!W.halt&&typeof wsGloomMul==='function'&&wsGloomMul()<1)h+='<div class="notice tiny">'+UT('wsbad.gloomNote',{w:(G.family.spouse||{}).name||''})+'</div>';   // 夫人悶悶不樂（第四百四十二節）
  if(W.copy&&G.turn<=W.copy.until)h+='<div class="notice tiny">'+UT('wsbad.copyNote',{p:wsName(W.copy.r)})+'</div>';   // 夫人留心門戶（第四百四十一節）
  if(W.lv<3){const why=wsUpBlock();h+='<div style="margin-top:4px"><button class="pixel-btn btn-sm'+(why?'':' btn-gold')+'" data-act="wsUp"'+(why?' disabled':'')+'>'+UT('btn.wsUp',{lv:W.lv+1,a:fmt(O.buildCost[W.lv])})+'</button>'+(why?'<div class="tiny muted">'+why+'</div>':'')+'</div>'}
  h+='</div>';
  // 販售
  h+='<div class="card"><b class="small">'+UT('ws.sec.sell')+'</b>';
  if(wsHandBonus()>0)h+='<div class="tiny muted">'+UT('ws.handNow',{a:Math.round(wsHandBonus()*100)})+'</div>';
  W.lines.forEach((l,i)=>{
    const ft=wsFameTier(l),wait=typeof wsFameWait==='function'&&wsFameWait(l);
    const fBadge=wait?'<span class="tag" style="background:#f5e6cc;color:#7a4b14">'+UT('ws.fameWait')+'</span>'
      :ft==='famous'?'<span class="tag gold">⭐ '+NM('wsFame',ft)+'</span>'
      :ft==='talk'?'<span class="tag green">'+NM('wsFame',ft)+'</span>'
      :'<span class="tiny muted">'+NM('wsFame',ft)+'</span>';
    h+='<div style="border-top:1px dashed #d8ccb2;margin-top:5px;padding-top:5px"><div style="display:flex;align-items:center;gap:4px;white-space:nowrap"><b style="flex:0 0 auto">'+esc(wsName(l.r))+'</b><span style="flex:0 1 auto;overflow:hidden;font-size:12px">'+fBadge+'</span><span class="tiny muted" style="margin-left:auto;flex:0 0 auto">'+UT('ws.lineStock',{s:l.st,sold:l.sold||0})+'</span></div>'
      +(typeof wsSeasonOf==='function'&&wsSeasonOf(l.r)?'<div class="tiny"><span style="color:'+(wsSeasonOf(l.r)>0?'#b3261e':'#1e7e34')+'">'+UT(wsSeasonOf(l.r)>0?'ws.season.on':'ws.season.off')+'</span></div>':'')
      +'<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin-top:3px">'+['hi','mid','lo'].map(t=>'<span class="pill '+((l.tier||'mid')===t?'on':'')+'" style="margin:0;text-align:center" data-act="wsTier" data-i="'+i+'" data-t="'+t+'">'+UT('ws.tierPill',{t:NM('wsTier',t),p:fmt(wsTierPrice(l.r,t))})+'</span>').join('')+'</div></div>';
  });
  const stood=W.stand===G.turn;
  h+='<button class="pixel-btn btn-gold" style="width:100%;margin-top:6px" data-act="wsStand"'+(stood||W.halt?' disabled':'')+'>'+UT('btn.wsStand')+'</button></div>';   // 幫忙看店：按過就變暗
  // 產線與原料
  h+='<div class="card"><b class="small">'+UT('ws.sec.line')+'</b>';
  W.lines.forEach(l=>{const R=wsRec(l.r);
    h+='<div class="tiny" style="margin-top:3px"><b>'+esc(wsName(l.r))+'</b>：'+UT('ws.recipe',{a:xName(R.a),qa:R.qa,b:xName(R.b),qb:R.qb,y:R.y})+'　'+(l.need?'<span style="color:#b3261e">'+UT('ws.lack',{g:xName(l.need)})+'</span>':UT('ws.enough'))+'　'+UT('ws.made',{n:l.made||0})+'</div>'});
  const raws=Object.entries(W.raw||{}).filter(([k,q])=>q>0);
  h+='<div class="tiny muted" style="margin-top:4px">'+UT('ws.rawStock')+(raws.length?raws.map(([k,q])=>UT('ws.rawItem',{g:xName(k),q})).join(NAMES_SEP):UT('ws.rawNone'))+'</div>';
  if(raws.length)h+='<div style="margin-top:3px">'+raws.map(([k,q])=>'<button class="pixel-btn btn-sm" data-act="wsBack" data-k="'+k+'">'+UT('btn.wsBack',{g:xName(k)})+'</button>').join(' ')+'</div>';   // 用不完的原料搬回河岸藏（變成他行貨）
  const need=new Set();W.lines.forEach(l=>{const R=wsRec(l.r);[R.a,R.b].forEach(k=>{if(!wsIsOwn(k))need.add(k)})});
  const mv=[...need].filter(k=>(G.xinv||{})[k]>0);
  if(mv.length)h+='<div style="margin-top:4px">'+mv.map(k=>'<button class="pixel-btn btn-sm" data-act="wsMove" data-k="'+k+'">'+UT('btn.wsMove',{g:xName(k),q:G.xinv[k]})+'</button>').join(' ')+'</div>';
  h+='<div class="tiny muted" style="margin-top:4px">'+UT('ws.feedNote')+'</div></div>';
  // 員工
  h+='<div class="card"><b class="small">'+UT('ws.sec.staff')+'</b>';
  h+='<div class="tiny" style="margin-top:3px">'+UT('ws.make',{n:wsNb(),m:O.nbPer*W.lines.length})+(H.famN?UT('ws.kidsMake',{n:H.famN}):'')+'</div>';
  const dm=wsDispMax();
  h+='<div class="tiny" style="margin-top:3px">'+UT('ws.disp',{m:dm})+'</div>';
  if(dm>0)h+='<div class="row" style="gap:8px;margin-top:2px"><input type="range" min="0" max="'+dm+'" step="1" value="'+Math.min(W.disp||0,dm)+'" data-chg="wsDisp" style="flex:1"><b class="small" id="ws-disp-v">'+UT('ws.dispN',{n:Math.min(W.disp||0,dm)})+'</b></div><div class="tiny muted">'+UT('ws.dispNote',{o:O.overtime})+'</div>';   // 派手代人數：拉桿
  h+='</div>';
  // 工房手代、工房番頭：跟私宅店員一樣的卡片（私宅不列這兩個職位）
  const hands=G.emps.filter(e=>e.rank===WSHAND),bantos=G.emps.filter(e=>e.rank===WSBANTO);
  h+='<div class="card"><b class="small">'+UT('ws.sec.hand',{n:hands.length,m:wsStaffCap(WSHAND)})+'</b><div class="tiny muted">'+UT('ws.handHow')+'</div>'+'</div>';
  h+=hands.map(e=>empCardHtml(e)).join('');
  if(wsStaffCap(WSBANTO)>0||bantos.length){h+='<div class="card"><b class="small">'+UT('ws.sec.banto',{n:bantos.length,m:wsStaffCap(WSBANTO)})+'</b><div class="tiny muted">'+UT('ws.bantoHow')+(wsBantoBonus()>0?UT('ws.bantoNow',{a:Math.round(wsBantoBonus()*100)}):'')+'</div></div>';h+=bantos.map(e=>empCardHtml(e)).join('')}
  else h+='<div class="tiny muted" style="margin:4px 2px">'+UT('ws.bantoLater')+'</div>';
  const vac=WSRANKS.some(rk=>slotFree(rk));
  h+='<button class="pixel-btn'+(vac?' btn-gold':'')+'" style="width:100%;margin-top:4px" data-act="wsRecruit"'+(vac?'':' disabled')+'>'+UT('btn.wsRecruit',{a:costTxt('recruitIntro')})+'</button><div class="tiny muted" style="margin:3px 2px 6px">'+UT('ws.recruitHow')+'</div>';
  return {title:UT('ws.title'),html:h};
};
ACT.wsTier=el=>{const l=G.ws&&G.ws.lines[+el.dataset.i];if(!l)return;l.tier=el.dataset.t;sfx.tap();refreshSheet()};
CHG.wsDisp=el=>{if(!wsOn())return;G.ws.disp=Math.min(+el.value||0,wsDispMax());const v=$('#ws-disp-v');if(v)v.textContent=UT('ws.dispN',{n:G.ws.disp});save()};   // 拉的時候只改數字，不重畫視窗
ACT.wsStand=()=>{
  if(!wsOn()||G.ws.halt)return;
  if(G.ws.stand===G.turn){toast(MSG('ws.stoodAlready'));return}
  const sp=G.family.spouse;
  if(!spendAP())return;
  G.ws.stand=G.turn;sfx.tap();toast(MSG(sp&&sp.kind==='official'?'ws.standOfficial':'ws.stand'),3600);   // 官家之女嫌站店頭有失身分，由你自己站
  UI.render();refreshSheet();
};
ACT.wsUp=()=>{const r=wsUpgrade();toast(r.msg,4600);if(r.ok)sfx.coin();UI.render();refreshSheet()};
ACT.wsMove=el=>{
  const k=el.dataset.k,W=G.ws;if(!W||!(G.xinv||{})[k])return;
  const room=Math.max(0,wsCapacity()-wsUsed()),q=Math.min(G.xinv[k],room);if(q<=0){toast(MSG('ws.full'));return}
  G.xinv[k]-=q;if(G.xinv[k]<=0)delete G.xinv[k];W.raw[k]=(W.raw[k]||0)+q;sfx.tap();toast(MSG('ws.moved',{g:xName(k),q}));UI.render();refreshSheet();
};
/** 工房倉的原料搬回河岸藏：本業貨回庫存，他行貨變成他行貨物（可請旅商代售）；只搬河岸藏放得下的量。 */
ACT.wsBack=el=>{
  const k=el.dataset.k,W=G.ws;if(!W||!(W.raw[k]>0))return;
  const room=Math.max(0,invCap()-invUsed()),q=Math.min(W.raw[k],room);if(q<=0){toast(MSG('ws.whFull'));return}
  W.raw[k]-=q;if(W.raw[k]<=0)delete W.raw[k];
  if(wsIsOwn(k))G.inv[k]=(G.inv[k]||0)+q;else{G.xinv=G.xinv||{};G.xinv[k]=(G.xinv[k]||0)+q}
  sfx.tap();toast(MSG('ws.backed',{g:xName(k),q}));UI.render();refreshSheet();
};
/** 相場頁「工房備料」：本業原料逐項填貨／停供。 */
function wsFeedCard(){
  if(!wsOn())return '';
  const L=wsOwnMaterials();if(!L.length)return '';
  let h='<div class="card" style="background:#f6f1e3"><b class="small">'+UT('ws.feed.t')+'</b><div class="tiny muted">'+UT('ws.feed.lead')+'</div>';
  h+=L.map(k=>{const off=!!G.ws.feed[k];return '<div class="row" style="margin-top:3px"><span class="small">'+esc(xName(k))+' <span class="tiny muted">'+UT('ws.feed.inv',{q:G.inv[k]||0})+'</span></span><span><span class="pill '+(off?'':'on')+'" data-act="wsFeed" data-k="'+k+'" data-v="0">'+UT('ws.feed.on')+'</span><span class="pill '+(off?'on':'')+'" data-act="wsFeed" data-k="'+k+'" data-v="1">'+UT('ws.feed.off')+'</span></span></div>'}).join('');
  return h+'</div>';
}
ACT.wsFeed=el=>{if(!wsOn())return;const k=el.dataset.k;if(el.dataset.v==='1')G.ws.feed[k]=true;else delete G.ws.feed[k];sfx.tap();UI.render()};
{const _k=kakeCard;kakeCard=function(){return wsFeedCard()+_k.apply(this,arguments)}}
/** 私宅夫人欄：開工房按鈕或工房概況。 */
function wsEstateHtml(){
  const sp=G.family.spouse;if(!sp)return '';
  if(wsOn())return '<div class="tiny" style="margin-top:3px">'+UT('ws.estateOn',{t:NM('wsType',G.ws.type),lv:G.ws.lv})+'</div>';
  if(!G.wsOK)return '';
  return '<div style="margin-top:4px"><button class="pixel-btn btn-sm btn-gold" data-act="wsBuild">'+UT('btn.wsBuild',{a:fmt(WSO().buildCost[0])})+'</button><div class="tiny muted">'+UT('ws.estateHow')+'</div></div>';
}
/** 主畫面：工房大按鈕（河岸藏下方；建成後才顯示）。 */
{const _r=UI.render;UI.render=function(){_r.apply(this,arguments);try{const b=$('#home-ws');if(!b||!G)return;b.classList.toggle('hidden',!wsOn());if(wsOn()){const W=G.ws;$('#ws-line').textContent=UT('home.ws',{t:NM('wsType',W.type),lv:W.lv,n:W.lines.length});$('#ws-state').textContent=W.halt?UT('home.ws.halt'):UT('home.ws.open')}}catch(e){}}}

/* ---------- 旅商求批（第四百二十三、四百二十六節；0.9 第二部分） ----------
 *  拜訪打勝、好感 ≥ ODDS.ws.qAff 的旅商，請託清單多一項「工房求批」：從他那一組（GTRADE_SYS）裡、工房產線用到的他行原料，
 *  每個行業挑一樣（最多兩樣；你本業那一邊不能批）。三個方案（低價多量／中間／高價少量），量照一條產線滿產用量的一倍半、一倍、一半，
 *  單價照基準價打九折到原價，好感越高再便宜一點。九旬、每旬送一次，貨到才付款；工房倉放不下的退回不付錢；
 *  他那一季行商被搶，偶爾少送。旅商過世、搬走、被延攬、成了仇家或下獄，單子就此結束。一位旅商同時一張。 */
const wsqList=()=>wsOn()?(G.ws.orders||(G.ws.orders=[])):[];
const wsqOf=cid=>wsqList().find(o=>o.cid===cid);
/** 產線用到的他行原料 → 一條產線滿產時每旬的用量。 */
function wsNeedGoods(){
  const O=WSO(),M={};if(!wsOn())return M;
  G.ws.lines.forEach(l=>{const R=wsRec(l.r),bt=O.nbPer*O.perHand/wsBatchVal(l.r);[[R.a,R.qa],[R.b,R.qb]].forEach(([k,q])=>{if(!wsIsOwn(k))M[k]=(M[k]||0)+bt*q})});
  return M;
}
function wsqOffer(cid){
  const n=npc(cid);if(!wsOn()||!n||n.role!=='guest')return null;
  const O=WSO(),ts=GTRADE_SYS[guestTrade(n)]||[],need=wsNeedGoods(),bySys={};
  Object.keys(need).forEach(k=>{const s=COMM_MAP[k].sys;if(ts.includes(s)&&s!==G.sysKey)(bySys[s]=bySys[s]||[]).push(k)});
  const have=new Set();wsqList().forEach(o=>o.goods.forEach(g=>have.add(g.k)));   // 已經有人在送的料排後面，同行業的其他料才批得到
  const goods=Object.values(bySys).map(L=>L.sort((a,b)=>(have.has(a)-have.has(b))||(need[b]*COMM_MAP[b].base-need[a]*COMM_MAP[a].base))[0]).slice(0,2);
  if(!goods.length)return null;
  const disc=1-clamp((R(cid).aff-O.qAff)/40,0,1)*O.qAffCut;
  const plans=O.qPlans.map(P=>{const g=goods.map(k=>({k,q:Math.max(1,Math.round(need[k]*P.q)),u:Math.round(COMM_MAP[k].base*P.p*disc*10)/10}));return {k:P.k,goods:g,per:Math.round(g.reduce((a,x)=>a+x.q*x.u,0))}});
  return {cid,goods,plans};
}
/** 本城旅商涵蓋的行業（夫人升級挑配方用）。 */
function wsTradeSys(){
  const S=new Set();cityNpcs(G.cityId,'guest').filter(n=>alive(n.cid)&&!n.hired).forEach(n=>(GTRADE_SYS[guestTrade(n)]||[]).forEach(s=>S.add(s)));
  return S;
}
/** 夫人升級時只挑他行原料在本城有對應旅商的配方。 */
{const _p=wsPoolFor;wsPoolFor=function(){const S=wsTradeSys();return _p.apply(this,arguments).filter(r=>{const R=wsRec(r);return [R.a,R.b].every(k=>wsIsOwn(k)||S.has(COMM_MAP[k].sys))})}}
/** 拜訪請託：工房開著、交情夠、他手上沒有你的單、他那一組有你要的料。 */
function wsqReq(cid){
  if(!wsOn()||G.ws.halt||wsqOf(cid)||R(cid).aff<WSO().qAff)return null;
  const O=wsqOffer(cid);if(!O)return null;
  return {k:'wsq',name:UT('wsq.req'),desc:UT('wsq.req.d',{g:O.goods.map(k=>xName(k)).join(NAMES_SEP)})};
}
{const _d=dealerReqs;dealerReqs=function(cid){const L=_d.apply(this,arguments),n=npc(cid);if(n&&n.role==='guest'&&dealReady(cid)){const r=wsqReq(cid);if(r)return [r].concat(L)}return L}}
function wsqPickHtml(cid){
  const O=wsqOffer(cid);if(!O)return '<div class="notice">'+UT('wsq.none')+'</div>';
  UI.s.wsqOffer=O;const T=WSO().qTurns;
  let h='<div class="card" style="display:flow-root">'+portraitHtml(cid,56)+'<div><b>'+esc(nameOf(cid))+'</b> <span class="tag gray">'+esc(npcRoleLabel(npc(cid)))+'</span></div><div class="small" style="margin:5px 0">「'+esc(UT('wsq.pitch'))+'」</div></div>';
  h+='<div class="tiny muted" style="margin:4px 0">'+UT('wsq.lead',{t:T})+'</div>';
  O.plans.forEach(p=>{
    h+='<div class="card" style="margin-top:4px"><div class="row"><b class="small">'+UT('wsq.plan.'+p.k)+'</b><b style="color:#9b2c3a">'+UT('wsq.per',{a:fmt(p.per)})+'</b></div>'
      +'<div class="tiny" style="margin:3px 0">'+p.goods.map(g=>UT('wsq.item',{g:esc(xName(g.k)),q:g.q,u:fmt1(g.u)})).join('<br>')+'</div>'
      +'<button class="pixel-btn btn-sm btn-gold" data-act="wsqTake" data-cid="'+cid+'" data-k="'+p.k+'">'+UT('btn.wsqTake')+'</button></div>';
  });
  return h+'<div style="margin-top:6px"><button class="pixel-btn btn-sm" data-act="kakePass">'+UT('btn.wsqPass')+'</button></div>';
}
{const _r=ACT.reqAsk;ACT.reqAsk=function(el){
  if(el.dataset.k==='wsq'){BT=null;UI.showInfo(UT('wsq.pick.t',{a:nameOf(el.dataset.cid)}),wsqPickHtml(el.dataset.cid));return}
  return _r.apply(this,arguments)}}
ACT.wsqTake=el=>{
  const O=UI.s.wsqOffer,cid=el.dataset.cid;if(!O||O.cid!==cid||!wsOn()||wsqOf(cid))return;
  const p=O.plans.find(x=>x.k===el.dataset.k);if(!p)return;
  const T=WSO().qTurns;UI.s.wsqOffer=null;
  wsqList().push({cid,goods:p.goods.map(g=>({k:g.k,q:g.q,u:g.u})),left:T,start:G.turn+1,plan:p.k});
  R(cid).dealT=G.turn;const r=R(cid);r.met=true;addKnown(cid);
  const gs=p.goods.map(g=>UT('wsq.item.short',{g:xName(g.k),q:g.q})).join(NAMES_SEP);
  logRel(cid,UT('wsq.log',{g:gs,t:T}));pushNews(NEWS('wsq.sign',{n:nameOf(cid),g:gs}));
  UI.showInfo(UT('wsq.pick.t',{a:nameOf(cid)}),portraitHtml(cid,56)+'<div class="notice" style="margin-top:6px">'+esc(UT('wsq.signed',{n:nameOf(cid),g:gs,t:T}))+'</div><button class="pixel-btn btn-sm" data-act="reqDone" style="margin-top:6px">'+UT('cm.ok')+'</button>');
  sfx.coin();UI.render();refreshSheet();
};
/** 每旬交貨（生產之前）。 */
function wsqTick(log){
  if(!wsOn())return;
  const O=WSO(),W=G.ws,bb=wsBantoBonus();let pay=0;
  W.orders=wsqList().filter(o=>{
    const n=npc(o.cid),ok=n&&alive(o.cid)&&n.cityId===G.cityId&&!n.hired&&!jailed(n)&&!isEnemy(o.cid);
    if(!ok){const t=NEWS('wsq.broken',{n:nameOf(o.cid)});pushNews(t);log.push(t);return false}
    if(G.turn<o.start)return true;
    let back=0,robbed=false;
    o.goods.forEach(g=>{
      let q=g.q;if(n.bzTrip==='rob'&&chance(O.qRobP)){q=Math.ceil(q/2);if(q<g.q)robbed=true}
      const room=Math.max(0,wsCapacity()-wsUsed()),take=Math.min(q,room);back+=q-take;
      if(take>0){W.raw[g.k]=(W.raw[g.k]||0)+take;pay+=take*g.u*(1-bb)}   // 工房番頭壓低求批單價
    });
    if(robbed){const t=NEWS('wsq.rob',{n:nameOf(o.cid)});pushNews(t);log.push(t)}
    if(back>0){const t=NEWS('wsq.back',{n:nameOf(o.cid),q:back});pushNews(t);log.push(t)}
    o.left--;
    if(o.left<=0){const t=NEWS('wsq.end',{n:nameOf(o.cid)});pushNews(t);log.push(t);return false}
    return true;
  });
  pay=Math.round(pay);if(pay>0){payPublic('cost:wsBuy',pay);W.qPaid=pay}else W.qPaid=0;
}
{const _t=wsTurn;wsTurn=function(log){try{wsqTick(log)}catch(e){console.error(e)}return _t.apply(this,arguments)}}
/** 工房視窗：產線與原料區塊下加「求批」清單與缺料提示。 */
function wsqHtml(){
  const L=wsqList(),need=Object.keys(wsNeedGoods());
  let h='<div class="card"><b class="small">'+UT('wsq.sec')+'</b>';
  h+=L.length?L.map(o=>'<div class="tiny" style="margin-top:3px">'+UT('wsq.row',{n:esc(nameOf(o.cid)),r:esc(npcRoleLabel(npc(o.cid))),g:o.goods.map(g=>UT('wsq.item.short',{g:xName(g.k),q:g.q})).join(NAMES_SEP),t:o.left})+'</div>').join(''):'<div class="tiny muted" style="margin-top:3px">'+UT('wsq.noneYet')+'</div>';
  const S=new Map();need.forEach(k=>{const tr=GTRADES.find(x=>GTRADE_SYS[x].includes(COMM_MAP[k].sys));if(tr)S.set(tr,(S.get(tr)||[]).concat([xName(k)]))});
  if(S.size)h+='<div class="tiny muted" style="margin-top:4px">'+UT('wsq.who')+[...S].map(([tr,gs])=>UT('wsq.whoItem',{r:UT('role.guestTrade',{a:NM('gtrade',tr)}),g:gs.join(NAMES_SEP)})).join('；')+'</div>';
  return h+'</div>';
}
{const _s=SHEETS.workshop;SHEETS.workshop=function(){const d=_s.apply(this,arguments);if(wsOn()&&G.ws.lv>1){const i=d.html.indexOf('<div class="card"><b class="small">'+UT('ws.sec.staff'));if(i>=0)d.html=d.html.slice(0,i)+wsqHtml()+d.html.slice(i)}return d}}

/* ---------- 工房手代、工房番頭（第四百三十一節） ---------- */
/** 從工房物色：只看工房的兩個職位（12_people.js candidateHireRanks 看 G.recruit.ws）。 */
ACT.wsRecruit=()=>{if(!WSRANKS.some(rk=>slotFree(rk))){toast(MSG('recruit.full'));return}UI.s.wsRecruit=true;ACT.recruit()};
{const _r=recruitVia;recruitVia=function(){const out=_r.apply(this,arguments);if(G.recruit)G.recruit.ws=!!UI.s.wsRecruit;UI.s.wsRecruit=false;return out}}
{const _a=ACT.recruit;ACT.recruit=function(){const ws=UI.s.wsRecruit;const r=_a.apply(this,arguments);if(!ws)UI.s.wsRecruit=false;return r}}
/** 工房視窗開著時，店員卡上的按鈕（零用錢、閒聊、改派、解僱等）按完也重畫工房視窗。 */
{const _r=UI.render;UI.render=function(){const out=_r.apply(this,arguments);if(UI.s.sheet&&UI.s.sheet.type==='workshop'&&!UI.s.wsRefreshing){UI.s.wsRefreshing=true;try{refreshSheet()}finally{UI.s.wsRefreshing=false}}return out}}

/* ═════ [kidstaff] ═════ */
'use strict';
/* =====================================================================
 * 35_late_game.js〔kidstaff〕 — 成年子女進店做事（DESIGN_NOTES 第四百三十二節）
 *  - 私宅最下方「成年子女」：16 歲以上的孩子各一張卡，可「改派」為手代或工房手代（要有空缺，不另開名額）。
 *  - 派任後是店員 e.kidId，標「自家子女」，照一般規則晉升（手代→番頭→大番頭；工房手代→工房番頭）。
 *  - 不同於一般店員：工錢照職位減半；不會捲款潛逃、不會被挖角；私吞機率減半（查帳照常）；好感固定 100，沒有零用錢；
 *    「辭退」改為「讓他回家」：回到成年子女欄，沒有遣散、不扣好感。敗家子不能改派。
 * ===================================================================== */
const KS_RANKS=['clerk',WSHAND];
const kidById=id=>(G.family.kids||[]).find(k=>k.id===id);
const kidEmp=k=>G.emps.find(e=>e.kidId===k.id);
const kidWage=rk=>Math.max(1,Math.round((RANK_WAGE[rk]||RANK_WAGE.clerk)*ODDS.kidStaff.wage));
/** 改派成年子女進店；回傳 {ok,msg}。 */
function kidAssign(kidId,rank){
  const k=kidById(kidId);if(!k||kidAge(k)<16)return {ok:false,msg:MSG('kidStaff.notAdult')};
  if(k.prodigal)return {ok:false,msg:MSG('kidStaff.prodigal',{n:k.name})};
  if(kidEmp(k))return {ok:false,msg:MSG('kidStaff.already',{n:k.name})};
  if(!KS_RANKS.includes(rank)||slotCap(rank)<=0||!slotFree(rank))return {ok:false,msg:MSG('slotFull',{rank:rankName(rank)})};
  const e={id:'k'+G.turn+'_'+Math.floor(rnd()*1e6),cid:null,kidId:k.id,name:k.name,rank,rank0:rank,since:G.turn,skim:0,audited:G.turn,wage:kidWage(rank),aff:100,stats:Object.assign({},k.stats)};
  G.emps.push(e);
  return {ok:true,msg:MSG('kidStaff.assigned',{n:k.name,r:rankName(rank)})};
}
ACT.kidAssign=el=>{const r=kidAssign(el.dataset.k,el.dataset.r);toast(r.msg,3600);if(r.ok)sfx.coin();UI.render()};
/** 私宅最下方的成年子女欄。 */
function kidStaffHtml(){
  const L=(G.family.kids||[]).filter(k=>kidAge(k)>=16);if(!L.length)return '';
  let h='<h3 class="sec-h">'+UT('kidStaff.h')+'</h3><div class="notice tiny">'+UT('kidStaff.lead')+'</div>';
  L.forEach(k=>{
    const e=kidEmp(k),s=k.stats,pt=kidPortrait(k,56);
    h+='<div class="card" style="display:flow-root">'+pt+'<div><b>'+esc(k.name)+'</b> <span class="tag green">'+UT('kidStaff.tag')+'</span>'+(k.path?' <span class="tag gray">'+esc(NM('path',k.path))+'</span>':'')+'</div>'
      +'<div class="tiny muted">'+UT('kidStaff.info',{a:kidAge(k),c:Math.round(s.commerce_skill),d:Math.round(s.diplomacy_charm),i:Math.round(s.integrity_loyalty)})+'</div>';
    if(e)h+='<div class="small" style="margin-top:4px">'+UT('kidStaff.working',{r:rankName(e.rank)})+'</div>';
    else if(k.prodigal)h+='<div class="small" style="margin-top:4px;color:#b3261e">'+UT('kidStaff.idle')+'</div>';
    else h+='<div class="row" style="margin-top:4px;justify-content:flex-start;gap:4px;flex-wrap:wrap">'+KS_RANKS.filter(rk=>slotCap(rk)>0).map(rk=>{const ok=slotFree(rk);return '<button class="pixel-btn btn-sm'+(ok?' btn-gold':'')+'" data-act="kidAssign" data-k="'+k.id+'" data-r="'+rk+'"'+(ok?'':' disabled')+'>'+UT('btn.kidAssign',{r:rankName(rk)})+(ok?'':UT('kidStaff.full'))+'</button>'}).join('')+'</div>';
    h+='</div>';
  });
  return h;
}
/** 子女頭像（跟店員卡同一種畫法；同一個孩子外貌固定）。 */
function kidPortrait(k,px){
  const age=kidAge(k),key='edo3|kid|'+k.id+'|'+Math.floor(age/8),o={seed:'kid'+k.id,gender:k.gender==='f'?'f':'m',age,role:'guest',st:k.stats,cloth:k.gender==='f'?'#8a5a6a':'#5a6a7a'};
  const size=px||48;
  return '<img class="pt" src="'+(PT_CACHE[key]||(PT_CACHE[key]=ptDraw(o)))+'" width="'+size+'" height="'+size+'" alt="" aria-hidden="true">';
}
/** 店員資料接上子女：能力看孩子本人、頭像用孩子的。 */
{const _s=statsOfEmp;statsOfEmp=function(e){if(e&&e.kidId){const k=kidById(e.kidId);if(k){const b=k.stats;if(!e.grow)return b;const o=Object.assign({},b);Object.entries(e.grow).forEach(([kk,v])=>{o[kk]=(o[kk]||0)+v});return o}}return _s.apply(this,arguments)}}
{const _p=portraitEmp;portraitEmp=function(e,px){const k=e&&e.kidId&&kidById(e.kidId);return k?kidPortrait(k,px):_p.apply(this,arguments)}}
/** 私吞減半；不被挖角。 */
{const _m=skimMul;skimMul=function(e){const v=_m.apply(this,arguments);return e&&e.kidId?v*ODDS.kidStaff.skim:v}}
{const _w=sevWeights;sevWeights=function(e){const W=_w.apply(this,arguments);if(e&&e.kidId)W.poach=0;return W}}
/** 卡片：「自家子女」標籤、沒有零用錢、辭退改為讓他回家。 */
{const _t=staffTags;staffTags=function(e){return (e&&e.kidId?UT('kidStaff.tagHtml'):'')+_t.apply(this,arguments)}}
{const _a=empAffHtml;empAffHtml=function(e){const h=_a.apply(this,arguments);return e&&e.kidId?h.replace(/<button class="pixel-btn btn-sm" data-act="allow"[^>]*>[\s\S]*?<\/button>/,''):h}}
{const _c=empCardHtml;empCardHtml=function(e){const h=_c.apply(this,arguments);return e&&e.kidId?h.replace('data-act="fire" data-id="'+e.id+'">'+UT('btn.fire')+'</button>','data-act="kidHome" data-id="'+e.id+'">'+UT('btn.kidHome')+'</button>'):h}}
ACT.kidHome=el=>{const e=G.emps.find(x=>x.id===el.dataset.id);if(!e||!e.kidId)return;G.emps=G.emps.filter(x=>x!==e);toast(MSG('kidStaff.home',{n:e.name}),3600);UI.render()};
/** 每旬：工錢照職位減半（升遷、改派後也跟著調）；好感固定。 */
function kidStaffSync(){G.emps.forEach(e=>{if(e.kidId){e.aff=100;e.wage=kidWage(e.rank);if(!kidById(e.kidId))e.kidGone=true}});G.emps=G.emps.filter(e=>!e.kidGone)}
{const _t=advanceTurn;advanceTurn=function(){if(G&&!G.ended)kidStaffSync();const r=_t.apply(this,arguments);if(G&&!G.ended)kidStaffSync();return r}}
{const _p=promoteEmp;promoteEmp=function(id){const r=_p.apply(this,arguments);if(r&&r.ok)kidStaffSync();return r}}
/* ═════ 〔wsstand〕 工房幫忙看店：名物要看店、看店的好處與事件、木戶黃門來買名物（第四百三十六、四百四十節） ═════
 *  l.standN：這條產線開工後東家看店幾次（看店一次，當時所有產線各 +1）；未滿 need 次，名聲停在名物門檻前。
 *  看店當旬：客流 ×1.5（ODDS.ws.stand）、名聲累積加倍、指定災難的減損減半；之後兩旬熟客回流。
 *  看店事件（一旬最多一件）：熟客牽線、官員管事採買、文人題字、街坊閒話；木戶黃門（前往工房或看店，一年一次）。
 *  狀態 G.wsEv（待答覆的熟客牽線）、G.evil.wsMet{wk,t,r}；數值 ODDS.wsStand。 */
const WSS=()=>ODDS.wsStand;
const wsStood=()=>!!(wsOn()&&G.ws.stand===G.turn);
/** 看店次數不夠，名聲停在名物門檻前。 */
function wsFameClamp(){if(!wsOn())return;const F=WSO().fameAt.famous;G.ws.lines.forEach(l=>{if((l.standN||0)<WSS().need&&l.fame>=F)l.fame=F-1})}
const wsFameWait=l=>(l.standN||0)<WSS().need&&l.fame>=WSO().fameAt.famous-1;
{const _w=wsTurn;wsTurn=function(log){
  const on=wsOn(),stood=on&&wsStood(),f0=on?G.ws.lines.map(l=>l.fame):[],t0=on?G.ws.lines.map(l=>wsFameTier(l)):[];
  const r=_w.apply(this,arguments);
  try{if(wsOn()){
    if(stood)G.ws.lines.forEach((l,i)=>{if(f0[i]!=null&&l.fame>f0[i])l.fame+=(l.fame-f0[i])*(WSS().fameMul-1)});
    wsFameClamp();
    G.ws.lines.forEach((l,i)=>{
      const was=t0[i],now=wsFameTier(l);
      if(!was||was===now)return;
      const k=now==='famous'?'ws.fameFamous':now==='talk'&&was==='normal'?'ws.fameTalk':null;
      if(k){const t=NEWS(k,{p:wsName(l.r)});pushNews(t);if(log)log.push(t)}
    });
  }}catch(e){console.error(e)}
  return r}}
{const _a=wifeGoodApply;wifeGoodApply=function(){const r=_a.apply(this,arguments);try{wsFameClamp()}catch(e){}return r}}
/** 熟客回流：看店後兩旬客流小增。 */
{const _f=wsFlowMul;wsFlowMul=function(l){const m=_f.apply(this,arguments),W=G.ws,d=G.turn-(W.stand==null?-99:W.stand);return d>0&&d<=WSS().after?m*WSS().afterMul:m}}
/** 東家出面安撫：看店那旬，大火、颱風、疫病、打毀造成的減損減半。 */
{const _x=wsFxMul;wsFxMul=function(f,l){const m=_x.apply(this,arguments);return m<1&&wsStood()&&WSS().calm.includes(f.k)?1-(1-m)/2:m}}
/* ---------- 夫人留心門戶（第四百四十一節）：總看店次數每滿 10 次存一次（最多一次），擋下下一件倉庫失火、盜賊、失竊、受潮蟲鼠或工房失火。遊戲說明不寫此事。 ---------- */
function wsWard(k,log){
  if(!wsOn()||!G.ws.ward)return false;
  if(!G.family.spouse){G.ws.ward=false;return false}
  G.ws.ward=false;const t=NEWS('ward.'+k);pushNews(t);if(log)log.push(t);sfx.good&&sfx.good();return true}
/* ---------- 看店事件 ---------- */
function wsEvPick(){
  const W=G.ws,L=[],tierOf=l=>wsFameTier(l);
  if(W.lines.some(l=>tierOf(l)!=='normal')){const g=mkTrade().filter(c=>!c.luxury&&(G.inv[c.name]||0)>=WSS().reg.min);if(g.length)L.push('reg')}
  if(officialsOf(G.cityId).some(n=>n.pos&&alive(n.cid))&&W.lines.some(l=>l.st>=5))L.push('steward');
  if(W.lines.some(l=>tierOf(l)==='talk'&&!wsFameWait(l)))L.push('poet');
  if(buyoutIntelNext())L.push('gossip');
  return L.length?pick(L):null;
}
function wsEvRun(k){
  const W=G.ws,O=WSS();
  if(k==='reg'){
    const g=mkTrade().filter(c=>!c.luxury&&(G.inv[c.name]||0)>=O.reg.min).sort((a,b)=>(G.inv[b.name]||0)*b.base-(G.inv[a.name]||0)*a.base)[0];
    const D=(G.mk[g.name]&&G.mk[g.name].D)||0,q=Math.max(O.reg.min,Math.round(Math.min((G.inv[g.name]||0)*O.reg.share,D*O.reg.dCap||1e9))),q2=Math.min(q,G.inv[g.name]||0),pr=Math.round(marketQuote(g.name)*O.reg.price);
    G.wsEv={k:'reg',name:g.name,q:q2,pr,turn:G.turn};
    return UI.showInfo(UT('wss.reg.t'),'<div class="small">'+UT('wss.reg',{g:g.short,q:q2,p:fmt(pr),a:fmt(pr*q2)})+'</div><div class="grid2" style="margin-top:8px"><button class="pixel-btn btn-gold" data-act="wssRegOk">'+UT('btn.wssRegOk')+'</button><button class="pixel-btn" data-act="wssRegNo">'+UT('btn.wssRegNo')+'</button></div>');
  }
  if(k==='steward'){
    const n=pick(officialsOf(G.cityId).filter(n=>n.pos&&alive(n.cid))),l=W.lines.filter(x=>x.st>=5).sort((a,b)=>b.st-a.st)[0],q=Math.min(l.st,rint(O.steward.q[0],O.steward.q[1])),a=Math.round(q*wsTierPrice(l.r,'mid'));
    l.st-=q;G.silver+=a;G.carryIn=G.carryIn||{};G.carryIn.windfall=(G.carryIn.windfall||0)+a;setAff(R(n.cid),R(n.cid).aff+O.steward.aff);sfx.coin();
    return UI.showInfo(UT('wss.steward.t'),portraitHtml(n.cid,48)+'<div class="small">'+UT('wss.steward',{n:nameOf(n.cid),p:wsName(l.r),q,a:fmt(a),f:O.steward.aff})+'</div>');
  }
  if(k==='poet'){
    const l=pick(W.lines.filter(x=>wsFameTier(x)==='talk'&&!wsFameWait(x))),F=WSO().fameAt.famous;l.fame+=Math.max(0,(F-l.fame)*O.poet);wsFameClamp();
    const ln=typeof litPickVisitors==='function'?(litEnsure(),litPickVisitors(1)[0]):null;   // 本城文人來題字：有頭像、稱讚兩句、好感 +5（第四百五十節）
    if(ln){
      const g=litGreet(ln,LTO().wsGain,'ws');
      return UI.showInfo(UT('wss.poet.t'),portraitHtml(ln.cid,48)+'<div class="small"><b>'+esc(nameOf(ln.cid))+'</b>（'+esc(litStyleName(ln))+'）「'+esc(TX('litSay.ws.'+(ln.litStyle||'writer'),{p:wsName(l.r)}))+'」</div><div class="tiny muted" style="margin-top:4px">'+UT(g>0?'wss.poet.lit':'wss.poet.litFull',{p:wsName(l.r),g})+'</div>');
    }
    return UI.showInfo(UT('wss.poet.t'),'<div class="small">'+UT('wss.poet',{p:wsName(l.r)})+'</div>');
  }
  if(k==='gossip'){
    const I=buyoutIntelNext();if(!I)return;buyoutDiscover(I.y,I.rid,I.m);
    return UI.showInfo(UT('wss.gossip.t'),'<div class="small">'+UT('wss.gossip',{r:REG_NAME(I.rid),m:buyoutMonth(I.m,I.rid)})+'</div>');
  }
}
ACT.wssRegOk=()=>{const E=G.wsEv;G.wsEv=null;UI.hideInfo();if(!E||E.turn!==G.turn)return;const q=Math.min(E.q,G.inv[E.name]||0);if(q<=0){toast(MSG('wss.regGone'));return}
  stockTake(E.name,q,false);const a=q*E.pr;G.silver+=a;G.carryIn=G.carryIn||{};G.carryIn.windfall=(G.carryIn.windfall||0)+a;sfx.coin();toast(MSG('wss.regDone',{g:COMM_MAP[E.name].short,q,a:fmt(a)}),4200);UI.render();refreshSheet()};
ACT.wssRegNo=()=>{G.wsEv=null;UI.hideInfo()};
/* ---------- 木戶黃門來買名物（第四百三十六節） ---------- */
function wsKomonRoll(){
  if(!wsOn()||G.ws.halt||!G.family.spouse||!G.ws.lines.some(l=>wsFameTier(l)==='famous'))return false;
  if(!tripYearOK('komonWs')||!chance(WSS().komon))return false;
  tripYearMark('komonWs');
  const K=ODDS.trip.komon,E=evilOf(),v=E.v||0,sp=G.family.spouse,l=pick(G.ws.lines.filter(x=>wsFameTier(x)==='famous'));
  E.wsMet={wk:wifeKey(sp),t:G.turn,r:l.r,w:sp.name};
  let mood='glance',foot='';
  if(!(v>0)){mood='clean';addStress('komon',-K.clean);foot=UT('trip.komon.eff.clean',{a:K.clean})}
  else if(v>=K.guiltyAt){mood='guilty';const x=rint(K.guilty[0],K.guilty[1]);addStress('komon',x);foot=UT('trip.komon.eff.guilty',{a:x})}
  UI.showInfo(UT('wss.km.t'),'<div class="small" style="margin:4px 0">'+UT('wss.km.lead',{w:sp.name,p:wsName(l.r)})+'</div>'+tripCard(portraitFigure('elder','komon',48),UT('trip.fig.elder'),UT('trip.figTag.elder'),UT('wss.km.'+mood,{w:sp.name}),foot));
  return true;
}
{const _s=ACT.wsStand;ACT.wsStand=function(){const was=wsOn()&&G.ws.stand===G.turn;const r=_s.apply(this,arguments);try{
  if(!was&&wsStood()){G.ws.lines.forEach(l=>{l.standN=(l.standN||0)+1});G.ws.standTot=(G.ws.standTot||0)+1;if(G.ws.standTot%WSS().wardEvery===0)G.ws.ward=true;
    if(!wsKomonRoll()&&chance(WSS().p)){const k=wsEvPick();if(k)wsEvRun(k)}
    refreshSheet()}
}catch(e){console.error(e)}return r}}
{const _g=goWalk;goWalk=function(k){const r=_g.apply(this,arguments);if(k==='workshop')setTimeout(()=>{try{if(G&&!G.ended)wsKomonRoll()}catch(e){console.error(e)}},1100);return r}}
/** 宣判：曾在工房碰過面，看夫人是不是同一位。 */
{const _p=komonPunish;komonPunish=function(log){
  const M=G.evil&&G.evil.wsMet,sp=G.family.spouse,O=ODDS.komon,keep=O.cashKeep;let ws=null;
  if(M){ws=sp&&wifeKey(sp)===M.wk?'same':'gone';O.cashKeep=ws==='same'?ODDS.komonWs.same:ODDS.komonWs.gone}
  let r;try{r=_p.apply(this,arguments)}finally{O.cashKeep=keep}
  if(ws&&G.komonShow){G.komonShow.ws=ws;G.komonShow.wsR=M.r;G.komonShow.wsW=M.w;
    if(ws==='gone'&&wsOn())G.ws.lines.forEach(l=>{l.st=0})}   // 夫人已不在：工房本來就停擺，店頭成品一併沒收（原料不動）
  return r}}
{const _t=komonStepText;komonStepText=function(S,i){let h=_t.apply(this,arguments);if(!S||!S.ws)return h;
  if(i===2){const v='<p><b>'+LINES.komon.verdict+'</b></p>',x='<p><b>'+UT('wss.km.judge.'+S.ws,{p:wsName(S.wsR),w:S.wsW})+'</b></p>';h=h.replace(v,x+v)}
  if(i===3){const k=h.indexOf('<div class="km-list">');if(k>=0){const j=h.indexOf('</div>',k+21)+6;h=h.slice(0,j)+'<div>· '+UT('wss.km.cash.'+S.ws)+'</div>'+h.slice(j)}}
  return h}}
/* ═════ 〔wsbad〕 工房的壞事：同業仿冒、町奉行查秤、夫人壞事的工房版（第四百四十二節） ═════
 *  仿冒：有名物時每旬小機率；那條產線客流壓低（最多五成）一到三個月，之後旬報說仿品品質不佳、三旬內回流；
 *        看店時「有人偷看配方」被你趕走，一年內不會有仿冒。狀態 G.ws.copy{r,until,depth,rec}、G.ws.copyBlock。
 *  查秤：每旬小機率；有忠誠高的工房番頭就過關，否則人物事件卡：照查（可能罰）或打點（花小錢、風聲上升）。
 *  夫人壞事：有工房時改成工房版（町人之女＝工房手代不服、同行之女＝跟大番頭爭用料、官家之女＝官員到工房店頭找她），
 *        效果沿用原本三種；町人之女的工房版視而不見時，夫人悶悶不樂，工房幾旬產量打折（G.ws.gloom）。
 *  數值 ODDS.wsBad。 */
const WSBD=()=>ODDS.wsBad;
const wsGloomMul=()=>wsOn()&&(G.ws.gloom||-1)>=G.turn?WSBD().gloomMul:1;
/** 仿冒對某條產線的客流倍數。 */
function wsCopyMul(l){const C=wsOn()&&G.ws.copy;if(!C||C.r!==l.r)return 1;if(G.turn<=C.until)return C.depth;const k=G.turn-C.until;return k>=WSBD().copyRec?1:C.depth+(1-C.depth)*k/WSBD().copyRec}
{const _f=wsFlowMul;wsFlowMul=function(l){return _f.apply(this,arguments)*wsCopyMul(l)}}
function wsCopyTick(log){
  const W=G.ws,O=WSBD();
  if(W.copy){if(G.turn===W.copy.until+1){const t=NEWS('wsbad.copyEnd',{p:wsName(W.copy.r)});pushNews(t);log.push(t)}
    if(G.turn>=W.copy.until+O.copyRec){W.copyBlock=Math.max(W.copyBlock||0,G.turn+O.copyCool);W.copy=null}return}
  if(W.halt||(W.copyBlock||0)>G.turn)return;
  const L=W.lines.filter(l=>wsFameTier(l)==='famous');if(!L.length||!chance(O.copyP))return;
  const l=pick(L);W.copy={r:l.r,until:G.turn+rint(O.copyTurns[0],O.copyTurns[1])-1,depth:O.copyDepth[0]+rnd()*(O.copyDepth[1]-O.copyDepth[0])};
  const t=NEWS('wsbad.copy',{p:wsName(l.r)});pushNews(t);log.push(t);
}
/** 查秤。 */
function wsScaleTick(log){
  const W=G.ws,O=WSBD();if(W.halt||!chance(O.scaleP))return;
  const b=(G.emps||[]).find(e=>e.rank===WSBANTO&&!jailedEmp(e)&&empAff(e)>=O.scaleAff);
  if(b){const t=NEWS('wsbad.scaleOk',{n:b.name});pushNews(t);log.push(t);return}
  const offs=officialsOf(G.cityId).filter(n=>n.pos&&!n.ronin&&alive(n.cid));if(!offs.length)return;
  const fine=Math.max(O.fineMin,Math.round(((W.last&&W.last.rev)||0)*O.fineRev));
  queueFaceEvent({type:'wsScale',cid:pick(offs).cid,fine,turn:G.turn});
}
FACE_TITLE.wsScale='wsbad.scale.t';
FACE_EXT.wsScale=(e,name)=>{if(e.done)return null;const O=WSBD();WSSCALE_EV=e;return {line:UT('wsbad.scale',{n:name}),effect:UT('wsbad.scale.ask'),
  buttons:'<div class="grid2"><button class="pixel-btn btn-sm" data-act="wsScaleCheck">'+UT('btn.wsScaleCheck')+'</button><button class="pixel-btn btn-sm btn-gold" data-act="wsScaleBribe">'+UT('btn.wsScaleBribe',{a:fmt(Math.round(e.fine*O.bribeCut))})+'</button></div>'}};
let WSSCALE_EV=null;
ACT.wsScaleCheck=()=>{const e=WSSCALE_EV;UI.hideInfo();if(!e||e.done)return;e.done=true;const O=WSBD();
  if(chance(O.fineP)){const a=Math.min(Math.max(0,G.silver),e.fine);payPublic('spend.wsScale',a);sfx.bad();toast(MSG('wsbad.scaleFine',{a:fmt(a)}),4600)}
  else toast(MSG('wsbad.scalePass'),4200);UI.render()};
ACT.wsScaleBribe=()=>{const e=WSSCALE_EV;UI.hideInfo();if(!e||e.done)return;e.done=true;const O=WSBD(),a=Math.min(Math.max(0,G.silver),Math.round(e.fine*O.bribeCut));
  payPublic('spend.wsScale',a);addHeat(O.bribeHeat);toast(MSG('wsbad.scaleBribe',{a:fmt(a)}),4600);UI.render()};
{const _w=wsTurn;wsTurn=function(log){const r=_w.apply(this,arguments);try{if(wsOn()){wsCopyTick(log);wsScaleTick(log)}}catch(e){console.error(e)}return r}}
/** 看店事件「有人偷看配方」：趕走後一年內不會有仿冒。 */
{const _p=wsEvPick;wsEvPick=function(){const k=_p.apply(this,arguments),W=G.ws;
  const spy=!W.copy&&(W.copyBlock||0)<=G.turn&&W.lines.some(l=>wsFameTier(l)==='famous');
  if(!spy)return k;if(!k||chance(0.5))return 'spy';return k}}
{const _r=wsEvRun;wsEvRun=function(k){if(k!=='spy')return _r.apply(this,arguments);
  G.ws.copyBlock=G.turn+WSBD().spyBlock;return UI.showInfo(UT('wsbad.spy.t'),'<div class="small">'+UT('wsbad.spy',{w:(G.family.spouse||{}).name||''})+'</div>')}}
/* ---------- 夫人壞事的工房版 ---------- */
const WS_WIFE_BAD={bully:'wsBully',quarrel:'wsQuarrel',flame:'wsFlame'};
{const _b=wifeBadPick;wifeBadPick=function(sp){
  if(!wsOn()||G.ws.halt)return _b.apply(this,arguments);
  const kind=WIFE_BAD[sp.kind]||'bully';
  if(kind==='bully'){const L=G.emps.filter(e=>(WSRANKS.includes(e.rank)||e.wsAway===G.turn)&&!e.kidId&&!jailedEmp(e)&&!sevAway(e));
    if(!L.length)return _b.apply(this,arguments);const sc=e=>{const s=statsOfEmp(e);return s.greed_index-s.integrity_loyalty};
    return {bad:true,kind:'wsBully',empId:L.slice().sort((a,b)=>sc(b)-sc(a))[0].id}}
  const c=_b.apply(this,arguments);if(c)c.kind=WS_WIFE_BAD[c.kind]||c.kind;return c}}
{const _r=wifeResolve;wifeResolve=function(help){const W=G.wifeEv,C=W&&W.cur;let ws=null;
  if(C&&C.bad&&!C.done){const base=Object.keys(WS_WIFE_BAD).find(k=>WS_WIFE_BAD[k]===C.kind);if(base){ws=C.kind;C.kind=base}}
  const m=_r.apply(this,arguments);
  if(ws==='wsBully'&&!help&&wsOn()&&G.family.spouse){G.ws.gloom=G.turn+WSBD().gloomTurns;const t=NEWS('wsbad.gloom',{w:G.family.spouse.name});pushNews(t)}
  return m}}
/* ---------- 客人退貨（第四百四十三節）：吃食放久了，偶有客人拿回來退；夫人回府時說，選退錢、換新或不理（不理那樣貨名聲下降）。有工房番頭時少一半。 ---------- */
function wsReturnTick(log){
  const W=G.ws,O=WSBD();if(W.halt||G.wsRet||!G.family.spouse)return;
  const L=W.lines.filter(l=>{const R=wsRec(l.r);return (R.fast||R.t==='food')&&l.st>=O.retStock+(l.sold||0)*O.retTurns});
  if(!L.length)return;
  const p=O.retP*((G.emps||[]).some(e=>e.rank===WSBANTO&&!jailedEmp(e))?O.retBanto:1);if(!chance(p))return;
  const l=pick(L),q=rint(O.retQ[0],O.retQ[1]),pr=wsTierPrice(l.r,l.tier||'mid');
  G.wsRet={r:l.r,q,a:Math.max(1,Math.round(q*pr)),turn:G.turn+1};   // 日期前進後（wifeTick 外層）才排進回府事件
}
/** 日期前進後排進回府事件；見過卻沒選就關掉，下一旬當作不理。 */
{const _t=wifeTick;wifeTick=function(log){const r=_t.apply(this,arguments);try{const E=G.wsRet;
  if(E&&wsOn()){if(E.shown&&E.turn<G.turn){const l=G.ws.lines.find(x=>x.r===E.r);G.wsRet=null;if(l){l.fame=Math.max(0,l.fame-Math.round(l.fame*WSBD().retFame));const t=NEWS('wsbad.retAuto',{p:wsName(l.r)});pushNews(t);log.push(t)}}
    else{E.turn=G.turn;queueHomeEvent({type:'wsReturn'})}}
  else if(E)G.wsRet=null;
}catch(e){console.error(e)}return r}}
{const _w=wsTurn;wsTurn=function(log){const r=_w.apply(this,arguments);try{if(wsOn())wsReturnTick(log)}catch(e){console.error(e)}return r}}
function wsReturnCard(e){
  const sp=G.family.spouse,E=G.wsRet;if(!sp||!E||!wsOn()||!G.ws.lines.some(l=>l.r===E.r))return null;
  E.shown=true;  const v={w:sp.name,p:wsName(E.r),q:E.q,a:fmt(E.a)};
  return '<div class="card warn" style="display:flow-root">'+portraitWife(sp,56)+'<div><b style="font-size:17px">'+esc(sp.name)+'</b> <span class="tag gray">'+UT('face.faceEventCard.12',{a:esc(UT('wife.tag')),b:esc(UT('wsbad.ret',v)),c:esc(UT('wsbad.ret.ask',v))})+'</div>'
    +'<div class="grid3"><button class="pixel-btn btn-sm" data-act="wsRetPay">'+UT('btn.wsRetPay')+'</button><button class="pixel-btn btn-sm btn-gold" data-act="wsRetSwap">'+UT('btn.wsRetSwap')+'</button><button class="pixel-btn btn-sm" data-act="wsRetNo">'+UT('btn.wsRetNo')+'</button></div></div>';
}
FACE_TITLE.wsReturn='wsbad.ret.t';
{const _s=showHomeEvent;showHomeEvent=function(lead){const e=homeQ().find(x=>x.turn===G.turn);return _s(e&&e.type==='wsReturn'?'wife.lead':lead)}}
{const _f=faceEventCard;faceEventCard=function(e){return e&&e.type==='wsReturn'?wsReturnCard(e):_f(e)}}
function wsRetDone(k){const E=G.wsRet;G.wsRet=null;UI.hideInfo();if(!E||!wsOn())return;const l=G.ws.lines.find(x=>x.r===E.r);if(!l)return;const O=WSBD();
  if(k==='pay'){const a=Math.min(Math.max(0,G.silver),E.a);payPublic('spend.wsRet',a);toast(MSG('wsbad.retPay',{a:fmt(a)}),4200)}
  else if(k==='swap'){const n=Math.min(l.st,E.q);l.st-=n;const a=Math.min(Math.max(0,G.silver),Math.round(E.a*(E.q-n)/E.q));if(a>0)payPublic('spend.wsRet',a);toast(MSG(n<E.q?'wsbad.retSwapShort':'wsbad.retSwap',{q:n,a:fmt(a)}),4200)}
  else{const d=Math.round(l.fame*O.retFame);l.fame=Math.max(0,l.fame-d);sfx.bad();toast(MSG('wsbad.retNo',{p:wsName(l.r)}),4600)}
  UI.render();refreshSheet()}
ACT.wsRetPay=()=>wsRetDone('pay');ACT.wsRetSwap=()=>wsRetDone('swap');ACT.wsRetNo=()=>wsRetDone('no');
/* ═════ 〔sharegate〕 市佔關卡、公會長的份量、二成以上漲得慢（第四百三十七節） ═════
 *  三道關卡 30／40／50%：到頂（離關卡 3% 以內）時發生的契機才能打開一道；豪商名號不受關卡限制。
 *  契機：一次性事件 sgEvent(k)（到頂時發生才算，一件開一道）；資格（到頂當下有才算）每旬機率出轉單卡。
 *  公會長（不論是誰）市佔分數 ×1.25；玩家任公會長另有會長份（suspBonus 外層）與任內保底。
 *  狀態 G.sgate{city,open,warn}、G.sgMem{turn,prev,cur}；數值 ODDS.shareGate。 */
const SGO=()=>ODDS.shareGate;
function sgS(){if(!G.sgate||G.sgate.city!==G.cityId)G.sgate={city:G.cityId,open:0,warn:-1};return G.sgate}
const sgFree=()=>(G.dpTitle||0)>=2;                                      // 豪商：所有關卡都不擋
/** 目前的關卡（比例）；沒有關卡回傳 1。 */
function sgCap(){if(sgFree())return 1;const o=sgS().open,C=SGO().caps;return o<C.length?C[o]:1}
/** 市佔卡在關卡附近。 */
function sgAtCap(){const c=sgCap();if(c>=1)return false;if(!G.share)shareFactor();const s=(G.share&&G.share.me)||0;return s>=c-SGO().zone-1e-9}
/** 每道關卡認得的一次性事件（高的也能開低的）與資格。 */
const SG_EV=[['heir','famous','frame','suppress','assassin','kessho','kesshoTop'],['assassin','kessho','kesshoTop'],['kesshoTop']];
function sgQual(){const o=sgS().open,big=(G.dpTitle||0)>=1,kyo=!!G.kyoTitle;
  if(o===0)return gmIsMe()?'gm':mtyOn()?'mty':big?'big':kyo?'kyo':null;
  if(o===1)return big?'big':kyo?'kyo':null;
  return null}
function sgOpen(key,log){const S=sgS();S.open++;S.warn=-1;G.share=marketShares();const t=NEWS('sg.open.'+key);pushNews(t);if(log)log.push(t);return t}
/** 一次性事件：到頂時發生才算。 */
function sgEvent(k,log){try{if(!G||G.ended||sgFree()||!sgAtCap())return;const o=sgS().open;if(o>=SG_EV.length||!SG_EV[o].includes(k))return;sgOpen(k,log)}catch(e){console.error(e)}}
/** 市佔修正：公會長份量 → 二成以上漲得慢、到頂再慢 → 關卡 → 玩家公會長保底。 */
function sgAdjust(r){
  const O=SGO(),me=r.mine,others=r.others,gm=typeof gmCid==='function'?gmCid():null;
  const renorm=(s)=>{const a=1-others-me.share,b=1-others-s;r.rows.forEach(x=>{if(a>0)x.share=x.share*b/a});me.share=s};
  if(gm){   // 公會長的份量：分數 ×1.25，其餘照比例縮
    const tot=1-others;let gs=gm==='me'?me.share:((r.rows.find(x=>x.cid===gm)||{}).share||0);
    if(gs>0){const ng=Math.min(tot*0.95,gs*O.gm.mul),k=(tot-ng)/(tot-gs);
      r.rows.forEach(x=>{x.share=x.cid===gm?ng:x.share*k});me.share=gm==='me'?ng:me.share*k}}
  const M=G.sgMem||(G.sgMem={turn:G.turn,prev:null,cur:null});
  if(M.turn!==G.turn){M.prev=M.cur;M.turn=G.turn}
  let s=me.share;const cap=sgCap();
  if(M.prev!==null&&s>M.prev){
    let mul=1;O.grow.forEach(([at,m])=>{if(M.prev>=at)mul=m});
    if(cap<1&&M.prev>=cap-O.zone)mul*=O.wallMul;
    const dp=typeof dpShareMul==='function'?dpShareMul():null;   // 大盤懲罰期間不與市佔減速雙重疊乘，只取較嚴的倍率
    if(dp&&dp.up>0&&dp.up<1)mul=mul<dp.up?mul/dp.up:1;
    s=M.prev+(s-M.prev)*mul;
  }
  s=Math.min(s,cap);
  if(gm==='me')s=Math.max(s,Math.min(O.gm.floor,cap));
  M.cur=s;if(s!==me.share)renorm(s);
  r.me=me.share;r.factor=clamp(1+3*(me.share+(typeof dpGapAdd==='function'?dpGapAdd():0)-0.05),0.85,1.5);
  return r;
}
{const _m=marketShares;marketShares=function(){const r=_m.apply(this,arguments);try{if(G&&G.cityId)sgAdjust(r)}catch(e){console.error(e)}return r}}
/** 會長份：玩家任公會長時，穩定供貨線與相場進貨上限多算本城需求的一小份（不越過關卡）。 */
{const _s=suspBonus;suspBonus=function(){const b=_s.apply(this,arguments);try{if(G&&typeof gmIsMe==='function'&&gmIsMe()){const sh=(G.share&&G.share.me)||0;return b+Math.max(0,Math.min(SGO().gm.bonus,sgCap()-sh))}}catch(e){}return b}}
/** 惡德事件：本城同業身上的栽贓、打壓、暗殺、闕所。 */
{const _e=evilAdd;evilAdd=function(kind,cid,half){const r=_e.apply(this,arguments);try{
  if(!half&&cid&&['frame','suppress','assassin','kessho'].includes(kind)){const n=npc(cid);
    if(n&&n.role==='rival'&&(n.cityId===G.cityId||kind==='kessho')){
      let k=kind;if(kind==='kessho'){const rows=(G.share&&G.share.rows)||[];const top=rows.slice().sort((a,b)=>b.share-a.share)[0];if(top&&top.cid===cid)k='kesshoTop'}
      sgEvent(k)}}
}catch(e){console.error(e)}return r}}
/** 同業換了東家（不算你暗殺的那位，那件已算過）。 */
{const _h=rivalHeirTick;rivalHeirTick=function(log){
  const nat=Object.values(G.world.npcs).filter(n=>n.role==='rival'&&n.cityId===G.cityId&&!n.heir&&!alive(n.cid)&&!(G.slain||[]).includes(n.cid));   // 自己過世的同業（你暗殺的那位已算過）
  const r=_h.apply(this,arguments);try{if(nat.some(n=>n.heir))sgEvent('heir',log)}catch(e){console.error(e)}return r}}
/** 工房產品成為本城名物。 */
{const _w=wsTurn;wsTurn=function(log){const was=wsOn()?G.ws.lines.map(l=>wsFameTier(l)):[];const r=_w.apply(this,arguments);try{
  if(wsOn()&&G.ws.lines.some((l,i)=>wsFameTier(l)==='famous'&&was[i]&&was[i]!=='famous'))sgEvent('famous',log)}catch(e){console.error(e)}return r}}
/** 每旬：第一次碰到關卡時大番頭提醒；有資格時機率出轉單卡。 */
function sgTick(log){
  if(!G||G.ended||sgFree())return;
  G.share=marketShares();
  const S=sgS();if(!sgAtCap())return;
  if(S.warn!==S.open){S.warn=S.open;const t=NEWS('sg.wall.'+S.open);pushNews(t);log.push(t)}
  const q=sgQual();
  if(q&&chance(SGO().cardP)){sgOpen('q'+q,log);const b=(G.emps||[]).find(e=>e.rank==='chief'&&!jailedEmp(e))||(G.emps||[]).find(e=>e.rank==='banto'&&!jailedEmp(e));
    if(b)queueFaceEvent({type:'sgCard',empId:b.id,q,turn:G.turn})}
}
{const _k=kenjoTick;kenjoTick=function(log){const r=_k.apply(this,arguments);try{sgTick(log)}catch(e){console.error(e)}return r}}
FACE_TITLE.sgCard='sg.card.t';
FACE_EXT.sgCard=e=>({line:UT('sg.card.'+e.q),effect:UT('sg.card.eff')});
/** 相場頁市佔欄：到頂時一句。 */
function sgNote(){try{if(!G||sgFree()||!sgAtCap())return '';return '<div class="tiny" style="margin-top:2px;color:#9b2c3a">'+UT('mk.share.wall')+'</div>'}catch(e){return ''}}
/** 二成以上漲得慢：穩定供貨的加成也跟著打折。 */
function sgGrowMul(){const s=(G.share&&G.share.me)||0;let m=1;SGO().grow.forEach(([at,x])=>{if(s>=at)m=x});return m}
{const _m=moveClearCity;moveClearCity=function(){if(G){G.sgate=null;G.sgMem=null}return _m.apply(this,arguments)}}

/* ═════ [literati] ═════ */
'use strict';
/* =====================================================================
 * 吉原花街改版第一期：三分頁（遊廓／文人雅集／裡巷黑市）、遊廓奢侈品風潮、文人吹捧與詆毀
 *  - 本城配置 6～7 位文人（浮世繪師、戲作者、狂歌師、茶人書家），其中 1～2 位名家比照四階（`n.litRank`，12_people.js `npcRank`）。
 *    0～59 正常交涉；60 以上賄賂只 +1，改靠出遊、花金夜宴時同行（compP 機率 +5）、放花火與大相撲當旬上門、工房題字（各 +5）。
 *  - 好感 100 打贏拜訪後，請託清單照身分加權抽兩種（同一人同一旬固定；用不上的不抽），沒要的就下一旬再拜訪；
 *    成事好感 −35（不受生死之交鎖定免疫）：吹捧自家貨品或工房、討好官員（只限五六階、好感已到頂的一般官員與清官）、
 *    詆毀同業、詆毀官員（提高被調走機率，慎防筆禍）、撰文洗白（第四百五十節）。
 *  - 遊廓名伶可獲贈自家奢侈品／御用品，帶動貴人訂貨風潮並縮短冷清期；有熟識文人時偶發美人繪加持。
 * ===================================================================== */
const LTO=()=>ODDS.literati;
const LIT_STYLES=['painter','writer','poet','tea'];
const litBuf=()=>G.litBuff||(G.litBuff={good:null,ws:0,rv:{},off:{}});
const litAll=cid=>cityNpcs(cid||G.cityId,'literati');
const litStyleName=n=>NM(n&&n.litRank?'litMaster':'litStyle',(n&&n.litStyle)||'writer');
/** 本城文人的人數（6～7，照城市固定）與名家人數（1～2）。 */
const litCountOf=cid=>{const O=LTO(),c=O.count;return Array.isArray(c)?c[0]+(seeded('litN'+cid)()<0.5?0:c[1]-c[0]):c};
const litMastersOf=cid=>{const m=LTO().masters;return m[0]+(seeded('litM'+cid)()<0.5?0:m[1]-m[0])};
/** 確保本城有 6～7 位在世文人，其中 1～2 位名家（新局、舊存檔、遷居皆自動補齊）。 */
function litEnsure(){
  if(!G||!G.world||!G.world.npcs)return;
  const cur=litAll().filter(n=>alive(n.cid));
  let need=litCountOf(G.cityId)-cur.length;
  if(need>0){
    const used=new Set(Object.keys(G.world.npcs));
    const pool=shuffle(CHARS.filter(c=>!used.has(c.id)&&c.birth_year<=G.year-20&&c.death_year>G.year+2));
    for(let i=0;i<need&&i<pool.length;i++){
      const c=pool[i],st=LIT_STYLES[(cur.length+i)%LIT_STYLES.length],n={cid:c.id,cityId:G.cityId,role:'literati',litStyle:st};
      G.world.npcs[c.id]=n;cur.push(n);
    }
  }
  const mk=litMastersOf(G.cityId)-cur.filter(n=>n.litRank).length;
  if(mk>0)shuffle(cur.filter(n=>!n.litRank)).slice(0,mk).forEach(n=>{n.litRank=LTO().masterRank});
}
/** 遊廓奢侈品風潮是否生效中。 */
const luxTrendOn=()=>!!(G&&G.luxTrend&&G.luxTrend.until>=G.turn&&COMM_MAP[G.luxTrend.name]);
/** 目前風潮這一檔的數值：好感 60 以上送的用 hi 檔（第四百五十一節）。 */
const luxTrendO=()=>{const O=LTO().luxGift;return G&&G.luxTrend&&G.luxTrend.hi?Object.assign({},O,O.hi):O};
/** 偶遇文人（src: 'trip'|'fest'|'flower'|'feast'）。好感 60～99 的熟識文人只在出遊、花金夜宴同行（compP 機率，+5）；
 *  60 以下照原偶遇機率 +3～5；遊廓與夜宴偶爾結識新文人。回傳 {cid,n,gain,comp}。 */
function litEncounterRoll(src){
  if(!G||G.ended)return null;
  litEnsure();
  const O=LTO(),L=litAll().filter(n=>alive(n.cid)&&!jailed(n)&&!isEnemy(n.cid));
  if(!L.length)return null;
  const hi=L.filter(n=>{const r=G.rel[n.cid];return r&&r.bond&&r.aff>=O.slowAt&&r.aff<100});
  const known=L.filter(n=>{const r=G.rel[n.cid];return r&&r.bond&&r.aff<O.slowAt});
  let target=null,comp=false;
  if(hi.length&&O.compSrc.includes(src)&&chance(O.compP)){target=pick(hi);comp=true}
  else if(known.length&&chance(O.encP[src]||0.2))target=pick(known);
  else if((src==='flower'||src==='feast')&&chance(0.15)){
    const fresh=L.filter(n=>!(G.rel[n.cid]&&G.rel[n.cid].bond));
    if(fresh.length)target=pick(fresh);
  }
  if(!target)return null;
  const r=R(target.cid),gain=comp?O.compGain:rint(O.encGain[0],O.encGain[1]);
  if(!r.bond){r.bond={mult:0.8,label:UT('lit.enc.title'),introId:null};r.met=true;r.seen=true;addKnown(target.cid)}
  setAff(r,clamp(r.aff+gain,0,100));
  logRel(target.cid,UT(comp?'lit.comp.line':'lit.enc.line',{r:litStyleName(target),n:nameOf(target.cid),g:gain}));
  return {cid:target.cid,n:target,gain,comp};
}
/** 偶遇或同行的提示。 */
const litEncMsg=e=>MSG(e.comp?'lit.comp':'lit.enc',{n:nameOf(e.cid),r:litStyleName(e.n),g:e.gain});
/** 文人上門說兩句、加好感（放花火、大相撲、工房）：建立結識，回傳增加的好感。 */
function litGreet(n,gain,why){
  const r=R(n.cid);
  if(!r.bond){r.bond={mult:0.8,label:UT('lit.enc.title'),introId:null};r.met=true;r.seen=true;addKnown(n.cid)}
  const g=Math.max(0,Math.min(gain,100-(r.aff||0)));setAff(r,clamp((r.aff||0)+g,0,100));
  logRel(n.cid,UT('lit.greet.log.'+why,{g}));return g;
}
/** 挑 k 位上門的文人：優先熟識、好感高的（交情已滿百的不挑，除非沒別人）。 */
function litPickVisitors(k){
  const A=litAll().filter(n=>alive(n.cid)&&!jailed(n)&&!isEnemy(n.cid)),B=A.filter(n=>(R(n.cid).aff||0)<100),L=B.length?B:A;
  return shuffle(L).sort((a,b)=>((G.rel[b.cid]&&G.rel[b.cid].bond?1000:0)+(R(b.cid).aff||0))-((G.rel[a.cid]&&G.rel[a.cid].bond?1000:0)+(R(a.cid).aff||0))).slice(0,k);
}
/** 放花火、大相撲當旬：1～2 位文人上門說兩句（來訪卡，好感 +5）。 */
function litEventTick(){
  const why=typeof hanabiLv==='function'&&hanabiLv()?'hanabi':(typeof sumoActive==='function'&&sumoActive()?'sumo':null);
  if(!why)return;
  litEnsure();
  const O=LTO();
  litPickVisitors(rint(O.eventN[0],O.eventN[1])).forEach(n=>{
    const g=litGreet(n,O.eventGain,why);
    queueFaceEvent({type:'litGreet',cid:n.cid,turn:G.turn,why,g});
  });
}
FACE_TITLE.litGreet='lit.greet.title';
FACE_EXT.litGreet=(e,name)=>{
  const n=npc(e.cid);if(!n)return null;
  return {line:TX('litSay.'+e.why+'.'+(n.litStyle||'writer')),effect:UT(e.g>0?'lit.greet.eff':'lit.greet.full',{g:e.g}),buttons:UT('face.buttons')};
};
/** 遊廓可贈予花魁的自營奢侈品與御用品（倉中有餘量）。 */
function flLuxGoods(){
  return mkTrade().filter(c=>(c.luxury||(typeof isGoyo==='function'&&isGoyo(c.name)))&&kakeFree(c.name)>=1);
}
/* ---------- 花街三分頁（遊廓／文人雅集／裡巷黑市） ---------- */
ACT.flTab=el=>{UI.s.flTab=el.dataset.k||'courtesan';sfx.tap();refreshSheet()};
function litCardHtml(n){
  const cid=n.cid,c=CH(cid);
  if(jailed(n)){
    return '<div class="card locked" data-cid="'+cid+'">'+portraitBtn(cid,56)
      +'<div class="row"><div><b>'+esc(c.name)+'</b> <span class="tag gray">'+esc(npcRoleLabel(n))+'</span></div></div>'
      +'<div class="text-brief muted" style="margin:2px 0">'+esc((c.family_summary||'').slice(0,46))+'……</div>'
      +'<div class="tiny" style="color:#9b2c3a">'+UT('lit.jailed',{n:Math.max(1,(n.jailUntil||0)-G.turn)})+'</div></div>';
  }
  return personBlock(cid,'flower');
}
function litTabHtml(){
  litEnsure();
  const B=litBuf(),L=litAll().filter(n=>alive(n.cid));
  let h='<div class="notice tiny">'+UT('lit.lead')+'</div>';
  if(B.good&&B.good.until>=G.turn&&COMM_MAP[B.good.name])h+='<div class="card good tiny">'+UT('lit.act.active',{g:COMM_MAP[B.good.name].short,n:B.good.until-G.turn+1})+'</div>';
  if(B.ws&&B.ws>=G.turn)h+='<div class="card good tiny">'+UT('lit.act.active',{g:UT('lit.sel.ws'),n:B.ws-G.turn+1})+'</div>';
  h+=L.map(litCardHtml).join('')||'<div class="notice tiny">'+UT('lit.empty')+'</div>';
  return h;
}
/* 包住 SHEETS.flower：加入三分頁切換，遊廓頁加上奢侈品風潮狀態 */
{const _fl=SHEETS.flower;SHEETS.flower=function(){
  litEnsure();
  const tab=UI.s.flTab||'courtesan';
  const tabs='<div class="tabrow" style="margin-bottom:6px">'
    +['courtesan','literati','black'].map(k=>'<span class="pill '+(tab===k?'on':'')+'" data-act="flTab" data-k="'+k+'">'+UT('fl.tab.'+k)+'</span>').join('')+'</div>';
  if(tab==='literati')return {title:UT('flower.flower.4'),html:tabs+litTabHtml()};
  if(tab==='black')return {title:UT('flower.flower.4'),html:tabs+(typeof bmTabHtml==='function'?bmTabHtml():'<div class="notice">'+UT('fl.black.soon')+'</div>')};
  const o=_fl.apply(this,arguments);
  const tr=luxTrendOn()?'<div class="card good tiny">'+UT(G.luxTrend.hi?'fl.lux.active.hi':'fl.lux.active',{g:COMM_MAP[G.luxTrend.name].short,n:G.luxTrend.until-G.turn+1})+(G.luxTrend.boosted?UT('fl.lux.boost'):'')+'</div>':'';
  o.html=tabs+tr+o.html;
  return o;
}}
/* 包住 oiranBlock：已指名的花魁卡加入「贈自家奢侈品」 */
{const _ob=oiranBlock;oiranBlock=function(cid){
  let h=_ob.apply(this,arguments);
  const r=R(cid);if(!r||r.nomT!==G.turn||r.oLuxT===G.turn)return h;
  const gs=flLuxGoods();
  const box='<div style="margin-top:5px;padding-top:4px;border-top:1px dashed #b5a98f"><div class="tiny bold">'+UT('fl.lux.title')+'</div>'
    +(gs.length?'<div style="margin-top:3px;display:flex;flex-wrap:wrap;gap:4px">'+gs.map(c=>'<button class="pixel-btn btn-sm btn-gold" data-act="oLuxGift" data-cid="'+cid+'" data-n="'+esc(c.name)+'">'+UT('fl.lux.btn',{g:esc(c.short)})+'</button>').join('')+'</div>'
      :'<div class="tiny muted">'+UT('fl.lux.none')+'</div>')+'</div>';
  const idx=h.lastIndexOf('</div>');
  return idx>=0?h.slice(0,idx)+box+h.slice(idx):h+box;
}}
ACT.oLuxGift=el=>{
  const cid=el.dataset.cid,name=el.dataset.n,c=COMM_MAP[name],r=R(cid),O=LTO().luxGift;
  if(!c||kakeFree(name)<1){toast(MSG('fl.lux.noStock'));return}
  stockTake(name,1,false);
  const pre=r.aff||0,gain=rint(O.aff[0],O.aff[1]);                  // 風潮強弱看送禮前的好感（第四百五十一節）
  setAff(r,clamp(r.aff+gain,0,100));r.oLuxT=G.turn;r.gifts=(r.gifts||0)+1;G.life.gifts++;addFame(0.4);
  logRel(cid,UT('fl.lux.btn',{g:c.short}));
  if(pre<O.minAff){sfx.gift();toast(MSG('fl.lux.cold',{n:nameOf(cid),g:c.short,a:gain}),5200);save();UI.render();refreshSheet();return}
  const hi=pre>=O.hiAff;
  const cur=G.luxTrend&&G.luxTrend.name===name&&G.luxTrend.until>=G.turn?G.luxTrend:null;
  G.luxTrend={name,until:Math.max(cur?cur.until:G.turn,G.turn)+(hi?O.hi.turns:O.turns),by:cid,boosted:cur?cur.boosted:false,hi:hi||!!(cur&&cur.hi)};
  pushNews(NEWS(hi?'fl.luxN.hi':'fl.luxN',{n:nameOf(cid),g:c.short}));
  let extra='';
  const lits=litAll().filter(n=>alive(n.cid)&&!jailed(n)&&G.rel[n.cid]&&G.rel[n.cid].bond);
  if(lits.length&&chance(O.boostP)){
    const w=pick(lits),wr=R(w.cid),wg=rint(LTO().encGain[0],LTO().encGain[1]);
    setAff(wr,clamp(wr.aff+wg,0,100));G.luxTrend.until+=O.boostTurns;G.luxTrend.boosted=true;
    pushNews(NEWS('fl.luxBoostN',{w:nameOf(w.cid),n:nameOf(cid),g:c.short}));
    extra=MSG('fl.lux.boost',{w:nameOf(w.cid),wg});
  }
  sfx.gift();toast(MSG(hi?'fl.lux.done.hi':'fl.lux.done',{n:nameOf(cid),g:c.short,a:gain})+extra,5200);
  save();UI.render();refreshSheet();
};
/* ---------- 文人特殊請託（好感 100 打贏拜訪後出現；照身分加權每次抽兩種，同一人同一旬固定；成事扣 35） ---------- */
/** 討好官員的對象：五六階、好感已到頂（一般 ≥60、清官 ≥30）還沒滿 100 的官員（本城或已結識）。 */
function litPraiseOffTargets(){
  const H=ODDS.highOff;
  return Object.values(G.world.npcs).filter(n=>{
    if(n.role!=='official'||!n.pos||n.pos.rank<H.rank||!alive(n.cid)||jailed(n))return false;
    if(!(n.cityId===G.cityId||(G.rel[n.cid]&&G.rel[n.cid].bond)))return false;
    const k=officialKind(n),a=R(n.cid).aff||0;
    return a<100&&((k==='plain'&&a>=H.plainCap)||(k==='clean'&&a>=H.cleanCap));
  });
}
/** 這一種請託現在用得上嗎（用不上就不抽出來）。 */
function litReqUsable(k){
  if(k==='praiseGood')return true;
  if(k==='praiseOff')return litPraiseOffTargets().length>0;
  if(k==='slanderRival')return rivalsHere().some(n=>alive(n.cid)&&!(typeof isBekke==='function'&&isBekke(n)));
  if(k==='slanderOff')return officialsOf(G.cityId).some(n=>alive(n.cid)&&!jailed(n));
  if(k==='wash')return ((G.evil&&G.evil.v)||0)>0;
  return false;
}
/** 這一旬這位文人肯答應的兩種請託（照身分加權，同一人同一旬固定）。 */
function litReqDraw(cid){
  const n=npc(cid),O=LTO(),W=O.reqW[(n&&n.litStyle)||'writer']||O.reqW.writer,rd=seeded('litReq'+cid+'_'+G.turn);
  let pool=Object.keys(W).map(k=>({k,w:W[k]}));const out=[];
  while(out.length<O.reqDraw&&pool.length){
    const tot=pool.reduce((s,x)=>s+x.w,0);let x=rd()*tot,i=0;
    while(i<pool.length-1&&(x-=pool[i].w)>=0)i++;
    out.push(pool[i].k);pool.splice(i,1);
  }
  return out.filter(litReqUsable);
}
function litWriteReqs(cid){
  const n=npc(cid),r=R(cid);
  if(!n||n.role!=='literati'||jailed(n)||(r.aff||0)<LTO().needAff)return [];
  const ks=litReqDraw(cid);
  if(!ks.length)return [{k:'lit_none',info:true,name:UT('lit.req.none'),desc:UT('lit.req.none.d')}];
  return ks.map(k=>({k:'sp_lit_'+k,name:UT('lit.act.'+k),desc:UT('lit.act.'+k+'.d')}));
}
/** 從請託清單點了某一種：要挑對象的先挑，撰文洗白直接辦。 */
function litReqAsk(cid,k){
  const n=npc(cid),r=R(cid);
  if(!n||jailed(n)){toast(MSG('lit.jailed'));return}
  if((r.aff||0)<LTO().needAff){toast(MSG('lit.need100'));return}
  if(!litReqDraw(cid).includes(k)){toast(MSG('lit.req.gone'));return}
  if(k==='wash')return ACT.litDo({dataset:{cid,k,t:'wash'}});
  return ACT.litPick({dataset:{cid,k}});
}
ACT.litPick=el=>{
  const cid=el.dataset.cid,k=el.dataset.k;let title='',rows=[];
  if(k==='praiseGood'){
    title=UT('lit.sel.good');
    if(typeof wsOn==='function'&&wsOn())rows.push({t:'__ws__',label:UT('lit.sel.ws')});
    mkTrade().forEach(c=>rows.push({t:c.name,label:c.short}));
  }else if(k==='praiseOff'){
    title=UT('lit.sel.off');
    litPraiseOffTargets().sort((a,b)=>b.pos.rank-a.pos.rank).forEach(n=>{
        const ok=officialKind(n),tag=ok==='clean'?'清官':ok==='greedy'?'貪官':'';
        rows.push({t:n.cid,label:nameOf(n.cid)+'（'+posTitle(n)+(tag?'·'+tag:'')+'｜好感 '+Math.round(R(n.cid).aff)+'）'});
      });
  }else if(k==='slanderRival'){
    title=UT('lit.sel.rv');
    rivalsHere().filter(n=>alive(n.cid)&&!(typeof isBekke==='function'&&isBekke(n))).forEach(n=>rows.push({t:n.cid,label:nameOf(n.cid)}));
  }else if(k==='slanderOff'){
    title=UT('lit.sel.offBad');
    officialsOf(G.cityId).filter(n=>alive(n.cid)&&!jailed(n)).sort((a,b)=>b.pos.rank-a.pos.rank)
      .forEach(n=>rows.push({t:n.cid,label:nameOf(n.cid)+'（'+posTitle(n)+'）'}));
  }
  const body=rows.length?rows.map(x=>'<button class="pixel-btn btn-sm" style="width:100%;text-align:left;margin:3px 0" data-act="litDo" data-cid="'+cid+'" data-k="'+k+'" data-t="'+esc(x.t)+'">'+esc(x.label)+'</button>').join(''):'<div class="notice tiny">'+UT('lit.noneTarget')+'</div>';
  UI.showInfo(title,body);
};
ACT.litDo=el=>{
  const cid=el.dataset.cid,k=el.dataset.k,t=el.dataset.t,n=npc(cid),r=R(cid),O=LTO(),B=litBuf();
  if(!n||jailed(n)){toast(MSG('lit.jailed'));return}
  if((r.aff||0)<O.needAff){toast(MSG('lit.need100'));return}
  if(!litReqDraw(cid).includes(k)){toast(MSG('lit.req.gone'));return}
  if(k==='praiseOff'&&!litPraiseOffTargets().some(o=>o.cid===t)){toast(MSG('lit.req.gone'));return}
  if(k==='wash'){
    const ev=G.evil&&G.evil.v||0;if(ev<=0){toast(MSG('lit.washNone'));return}
    const wasLock=r.lockAff;r.lockAff=false;setAff(r,Math.max(0,r.aff-O.dropAff));if(wasLock)r.lockAff=false;
    const cut=Math.min(ev,O.washEvil||2);G.evil.v=Math.max(0,ev-cut);
    pushNews(NEWS('lit.washN',{n:nameOf(cid)}));
    sfx.gift();toast(MSG('lit.done.wash',{n:nameOf(cid),e:cut}),4500);
    save();UI.hideInfo();UI.render();refreshSheet();return;
  }
  // 扣好感 35（文人動筆不受生死之交恆鎖 100 免疫）
  const wasLock=r.lockAff;r.lockAff=false;setAff(r,Math.max(0,r.aff-O.dropAff));if(wasLock)r.lockAff=false;
  if(k==='praiseGood'){
    const f=addFame(O.praiseGood.fame,'major');
    if(t==='__ws__'){
      B.ws=G.turn+O.praiseGood.turns;
      pushNews(NEWS('lit.praiseGoodN',{n:nameOf(cid),g:UT('lit.sel.ws')}));
      toast(MSG('lit.done.good',{n:nameOf(cid),g:UT('lit.sel.ws'),f}),4500);
    }else{
      const c=COMM_MAP[t];if(!c)return;
      B.good={name:t,until:G.turn+O.praiseGood.turns};
      pushNews(NEWS('lit.praiseGoodN',{n:nameOf(cid),g:c.short}));
      toast(MSG('lit.done.good',{n:nameOf(cid),g:c.short,f}),4500);
    }
    sfx.coin();
  }else if(k==='praiseOff'){
    const o=npc(t);if(!o)return;
    const or=R(t),ok=officialKind(o),gain=O.praiseOff[ok]||O.praiseOff.plain;
    if(!or.bond){or.bond={mult:0.8,label:UT('lit.act.praiseOff'),introId:null};or.met=true;or.seen=true;addKnown(t)}
    setAff(or,clamp(or.aff+gain,0,100));
    logRel(t,UT('lit.act.praiseOff')+'（+'+gain+'）');
    pushNews(NEWS('lit.praiseOffN',{n:nameOf(cid),o:nameOf(t)}));
    sfx.gift();toast(MSG('lit.done.off',{n:nameOf(cid),o:nameOf(t),g:gain}),4500);
  }else if(k==='slanderRival'){
    const rv=npc(t);if(!rv)return;
    B.rv[t]=G.turn+O.slanderRival.turns;
    const m=msOf(rv);m.fame=Math.max(10,m.fame-O.slanderRival.fameDrop);G.share=null;
    if(typeof evilAdd==='function')evilAdd('suppress',t,true);
    pushNews(NEWS('lit.slanderRvN',{r:nameOf(t)}));
    sfx.tap();toast(MSG('lit.done.rv',{n:nameOf(cid),r:nameOf(t)}),4500);
  }else if(k==='slanderOff'){
    const o=npc(t);if(!o||!o.pos)return;
    const rk=clamp(o.pos.rank,1,6),bp=O.slanderOff.backfireP[rk]||0.15;
    if(chance(bp)){
      const or=R(t);setAff(or,Math.max(0,(or.aff||0)-50));addHeat(O.slanderOff.heat,true);
      n.jailUntil=G.turn+O.slanderOff.jail;
      if(typeof evilAdd==='function')evilAdd('frame',t,true);
      pushNews(NEWS('lit.backfireN',{o:nameOf(t),n:nameOf(cid)}));
      sfx.bad();toast(MSG('lit.backfire',{o:nameOf(t),n:nameOf(cid)}),5200);
    }else{
      B.off[t]={until:G.turn+O.slanderOff.turns,by:cid};
      if(typeof evilAdd==='function')evilAdd('suppress',t,true);
      pushNews(NEWS('lit.slanderOffN',{o:nameOf(t)}));
      sfx.tap();toast(MSG('lit.done.offBad',{n:nameOf(cid),o:nameOf(t)}),4500);
    }
  }
  save();UI.hideInfo();UI.render();refreshSheet();
};
/* ---------- 連動既有機制：買氣、貴人單、同業市佔、每旬調走與冷清縮短、偶遇掛點 ---------- */
/* 吹捧貨品／工房：當旬買氣提升（掛在 sumoMult 外層，比照川開花火） */
{const _s=sumoMult;sumoMult=function(c){
  let v=_s.apply(this,arguments);
  const B=G&&G.litBuff;if(B&&B.good&&B.good.until>=G.turn&&c&&c.name===B.good.name)v*=LTO().praiseGood.mult;
  return v;
}}
if(typeof wsBuzzMul==='function'){const _wb=wsBuzzMul;wsBuzzMul=function(){
  let v=_wb.apply(this,arguments);
  if(G&&G.litBuff&&G.litBuff.ws>=G.turn)v*=LTO().praiseGood.wsMul;
  return v;
}}
/* 遊廓花魁奢侈品風潮：貴人訂貨 75% 指定該貨且量價齊揚 */
{const _p=ptOffer;ptOffer=function(cid,S){
  const o=_p.apply(this,arguments);if(!o||!luxTrendOn())return o;
  const tn=G.luxTrend.name,O=luxTrendO();
  if(ptGoods().some(c=>c.name===tn)&&chance(O.patP)){
    const c=COMM_MAP[tn],baseP=Math.max(marketQuote(tn),marketFloor(tn));
    o.name=tn;o.qty=Math.max(1,Math.round(o.qty*O.patQty));
    o.unit=Math.round(baseP*1.25*O.patPrice);
  }
  return o;
}}
/* 詆毀同業：市佔分數壓低 */
{const _m=marketShares;marketShares=function(){
  const r=_m.apply(this,arguments),B=G&&G.litBuff&&G.litBuff.rv;
  if(B&&r&&r.rows){
    let chg=false;
    r.rows.forEach(x=>{if(B[x.cid]&&B[x.cid]>=G.turn){x.share*=LTO().slanderRival.shareMul;chg=true}});
    if(chg){
      const tot=r.rows.reduce((a,x)=>a+x.share,0)+r.mine.share,tgt=1-r.others;
      if(tot>0){const k=tgt/tot;r.rows.forEach(x=>x.share*=k);r.mine.share*=k;r.me=r.mine.share}
    }
  }
  return r;
}}
/* 每旬結算：花魁風潮縮短奢侈品冷清期、詆毀官員擲調走機率 */
function litTick(log){
  if(!G||G.ended)return;
  litEnsure();
  if(luxTrendOn()){
    const m=G.mk&&G.mk[G.luxTrend.name];
    if(m&&m.lux&&m.lux.ph==='dry'&&m.lux.t>1)m.lux.t=Math.max(1,m.lux.t-luxTrendO().dryCut);
  }
  const B=litBuf();
  Object.keys(B.rv||{}).forEach(k=>{if(B.rv[k]<G.turn)delete B.rv[k]});
  Object.keys(B.off||{}).forEach(cid=>{
    const rec=B.off[cid];if(!rec||rec.until<G.turn){delete B.off[cid];return}
    const o=npc(cid);if(!o||!o.pos||o.cityId!==G.cityId||!alive(cid)){delete B.off[cid];return}
    const mp=LTO().slanderOff.moveP[clamp(o.pos.rank,1,6)]||0.15;
    if(chance(mp)){
      const nm=nameOf(cid);
      const other=CITIES.filter(ct=>ct.id!==G.cityId);
      o.cityId=other.length?pick(other).id:'moved_out';
      delete B.off[cid];
      if(typeof replaceOfficial==='function')replaceOfficial(o);
      const t=NEWS('lit.offMovedN',{o:nm});pushNews(t);if(log)log.push(t);
    }
  });
}
{const _k=kenjoTick;kenjoTick=function(log){const r=_k.apply(this,arguments);try{litTick(log);litEventTick()}catch(e){console.error(e)}return r}}
/* 遊廓指名、花金夜宴、外城出遊、節慶逛街：偶遇文人 */
{const _n=ACT.nomOiran;ACT.nomOiran=function(el){
  const r=_n.apply(this,arguments);
  const e=litEncounterRoll('flower');if(e)toast(litEncMsg(e),4200);
  return r;
}}
{const _f=ACT.feast;ACT.feast=function(){
  const r=_f.apply(this,arguments);
  const e=litEncounterRoll('feast');if(e)setTimeout(()=>toast(litEncMsg(e),4500),1100);
  return r;
}}
{const _t=tripArrive;tripArrive=function(){
  const r=_t.apply(this,arguments);
  const e=litEncounterRoll('trip');if(e)toast(litEncMsg(e),4500);
  return r;
}}
{const _w=ACT.festWalk;ACT.festWalk=function(){
  const r=_w.apply(this,arguments);
  const e=litEncounterRoll('fest');if(e)setTimeout(()=>toast(litEncMsg(e),4500),1000);
  return r;
}}
/* 五六階官員人物卡提示（貪官 ≥30／一般 ≥60／清官 ≥30） */
{const _pb=personBlock;personBlock=function(cid){
  let h=_pb.apply(this,arguments);
  const n=npc(cid),ho=typeof highOffKind==='function'?highOffKind(n):null;
  if(!ho)return h;
  const aff=(G.rel[cid]&&G.rel[cid].aff)||0;
  let note='';
  if(ho==='clean'&&aff>=ODDS.highOff.cleanCap)note=UT('ho.cleanNoBribe');
  else if(ho==='plain'&&aff>=ODDS.highOff.plainCap)note=UT('ho.plainNoGain');
  else if(ho==='greedy'&&aff>=ODDS.highOff.greedyAt)note=UT('ho.greedyNote');
  if(!note)return h;
  const idx=h.lastIndexOf('</div>');
  const tag='<div class="tiny" style="color:#8a4a12;margin-top:3px">'+esc(note)+'</div>';
  return idx>=0?h.slice(0,idx)+tag+h.slice(idx):h+tag;
}}
/* 遷居清掉本城花街風潮與文人造勢 */
{const _m=moveClearCity;moveClearCity=function(){if(G){G.luxTrend=null;G.litBuff=null}return _m.apply(this,arguments)}}

/* ═════ [blackmarket] ═════ */
'use strict';
/* =====================================================================
 * 裡巷黑市（一～三層匿名訂單制，全走私房錢；第四層為黑市頭目）
 *  - 入會（第四百四十八節，〔bm_member〕）：只能由闇商人引薦；入會後才開一層，除名後全部關上。
 *  - 一～三層皆由不具名人士張貼求購訂單：每層 1～5 張，每張持續 3～5 旬。
 *  - 玩家只能依訂單指定品項與數量現貨一次交清（不可自由選貨調量），手上有貨可同旬連吃多單。
 *  - 一層（本業貨暗盤）：僅 1/3 進本城市場影響收市價，不算公會超賣。
 *  - 二層（低危違禁品：珍陀酒、珈琲豆、琉球黑糖）、三層（高危違禁品：火繩槍、鴉片）。
 *  - 全部貨款均入私房錢（G.gold），並累計黑市往來額（G.bm.vol）。
 * ===================================================================== */
const BMO=()=>ODDS.blackMarket;
function bmS(){
  const B=G.bm||(G.bm={smugVol:0,vol:0,turn:G.turn,opened:false});
  if(B.turn!==G.turn){B.turn=G.turn}
  if(!B.orders||typeof B.orders!=='object')B.orders={1:[],2:[],3:[]};
  if(!B.ordSeq)B.ordSeq=1;
  return B;
}
/** 商號總資產估值（現款＋私房錢＋本業與他行庫存＋密庫）。 */
function bmWorth(){
  if(!G)return 0;
  let w=Math.max(0,G.silver||0)+Math.max(0,G.gold||0);
  Object.entries(G.inv||{}).forEach(([n,q])=>{if(q>0&&COMM_MAP[n])w+=q*(G.mk&&G.mk[n]?marketQuote(n):COMM_MAP[n].base)});
  Object.entries(G.xinv||{}).forEach(([n,q])=>{if(q>0&&COMM_MAP[n])w+=q*COMM_MAP[n].base});
  if(typeof contraVal==='function')w+=contraVal();
  return Math.round(w);
}
/** 目前解鎖的黑市層級（0 未開、1 一層、2 二層、3 三層）。 */
function bmLevel(){
  const B=bmS(),O=BMO();
  if(!bmMember())return 0;                         // 沒入會（或被除名）就進不去（第四百四十八節）
  let lv=1;
  if((B.vol||0)>=O.t2Vol)lv=2;                     // 二三層只看黑市往來額
  if(lv>=2&&(B.vol||0)>=O.t3Vol)lv=3;
  return lv;
}
const bmT4Ready=()=>{const B=bmS(),O=BMO();return bmLevel()>=1&&(B.vol||0)>=O.t4Vol&&bmWorth()>=O.t4Worth};
/** 一層：這件貨算不算本業（本城有行情的本業貨）。 */
const bmOwnGood=n=>!!(G.mk&&G.mk[n]&&mkTrade().some(c=>c.name===n));
/** 一層的兩個貨池：本業一般貨、他行一般貨（都不含奢侈品，禁酒令期間不出清酒；第四百四十九節）。 */
function bmT1Pools(){
  const own=mkTrade().filter(c=>!c.luxury&&!sakeBanned(c.name)&&G.mk&&G.mk[c.name]);
  const ownSet=new Set(own.map(c=>c.name)),mine=new Set(mkTrade().map(c=>c.name));
  const other=COMM.filter(c=>!c.luxury&&!mine.has(c.name)&&!ownSet.has(c.name)&&!sakeBanned(c.name));
  return {own,other};
}
/** 一層手上可交的件數：本業看可動用庫存，他行看他行庫存。 */
const bmT1Have=o=>(o.own!==undefined?o.own:bmOwnGood(o.item))?kakeFree(o.item):((G.xinv&&G.xinv[o.item])||0);
/** 產生一張匿名黑市訂單（tier: 1 各業一般貨、2 低危違禁品、3 高危違禁品）。forceOwn：一層指定出本業單。 */
function bmMakeOrder(tier,forceOwn){
  const B=bmS(),O=BMO(),R=O.ord;
  const buyers=UT('bm.ord.buyers').split('|').filter(Boolean);
  const buyer=pick(buyers),dur=rint(R.dur[0],R.dur[1]),until=G.turn+dur-1;
  if(tier===1){
    const P=bmT1Pools(),useOwn=P.own.length&&(forceOwn||!P.other.length||chance(R.t1OwnP));
    if(!useOwn&&!P.other.length)return null;
    if(useOwn){
      const c=pick(P.own),m=G.mk[c.name];
      const qty=Math.max(5,Math.round((m.D||20)*(R.t1Qty[0]+rnd()*(R.t1Qty[1]-R.t1Qty[0]))));
      const mul=R.t1Mul[0]+rnd()*(R.t1Mul[1]-R.t1Mul[0]);
      const price=Math.max(1,Math.round(marketQuote(c.name)*mul*10)/10);
      return {id:B.ordSeq++,tier:1,own:true,buyer,item:c.name,qty,price,total:Math.round(qty*price),until};
    }
    const c=pick(P.other),qty=Math.max(5,Math.round(cityD(homeCity(),c)*(R.t1Qty[0]+rnd()*(R.t1Qty[1]-R.t1Qty[0]))));   // 他行單：同本業單的算法（本城對這件貨的需求、基準價；第四百五十四節）
    const price=Math.max(1,Math.round(c.base*(R.t1Mul[0]+rnd()*(R.t1Mul[1]-R.t1Mul[0]))*10)/10);
    return {id:B.ordSeq++,tier:1,own:false,buyer,item:c.name,qty,price,total:Math.round(qty*price),until};
  }
  const items=SMUG_ITEMS.filter(i=>tier===2?i.danger===1:i.danger>=2);
  if(!items.length)return null;
  const it=pick(items),qRng=tier===2?R.t2Qty:R.t3Qty,mRng=tier===2?R.t2Mul:R.t3Mul;
  const qty=rint(qRng[0],qRng[1]);
  const free=tier===3?O.t3Free:O.t2Free;
  const hot=typeof blackMarketOpen==='function'&&blackMarketOpen()?(tier===3?O.t3HotMul:O.t2HotMul):1;
  const mul=mRng[0]+rnd()*(mRng[1]-mRng[0]);
  const price=Math.max(1,Math.round(smugPrice(it.k,qty,free)*mul*hot*10)/10);
  return {id:B.ordSeq++,tier,buyer,item:it.k,qty,price,total:Math.round(qty*price),until};
}
/** 清理過期單並於換旬或首次開啟各層時補單（每層維持 1～5 張）。 */
function bmRefreshOrders(){
  const B=bmS(),O=BMO(),R=O.ord,lv=bmLevel();
  if(lv<=0)return;
  const newTurn=B.ordTurn!==G.turn;
  B.ordInit=B.ordInit||{};
  [1,2,3].forEach(t=>{
    let arr=Array.isArray(B.orders[t])?B.orders[t]:[];
    arr=arr.filter(o=>o&&o.until>=G.turn&&(t!==1||(COMM_MAP[o.item]&&!sakeBanned(o.item)&&(o.own===false||bmOwnGood(o.item)))));
    B.orders[t]=arr;
    if(t>lv)return;
    const mx=t===1?R.t1Max:R.max;                         // 一層最多 3 張（第四百五十四節）
    if(arr.length>mx)arr.length=mx;
    const first=!B.ordInit[t];
    if(first){
      B.ordInit[t]=true;
      const want=t===1?rint(1,mx):rint(Math.max(R.min,2),Math.min(mx,4));
      while(arr.length<want){const o=bmMakeOrder(t);if(!o)break;arr.push(o)}
    }else if(newTurn){
      const add=arr.length<R.min?rint(R.min,Math.min(mx,3)):rint(0,t===1?1:2);
      for(let i=0;i<add&&arr.length<mx;i++){const o=bmMakeOrder(t);if(o)arr.push(o)}
    }
    if(t===1&&!arr.some(o=>o.own!==false)){            // 一層至少一張本業單
      const o=bmMakeOrder(1,true);
      if(o&&o.own){if(arr.length>=mx)arr.splice(rint(0,arr.length-1),1);arr.push(o)}
    }
  });
  if(newTurn)B.ordTurn=G.turn;
}
/** 單一層級的匿名訂單區塊（tier 1～3）。 */
function bmOrderTierCard(tier){
  const B=bmS(),O=BMO(),lv=bmLevel(),hot=tier>=2&&typeof blackMarketOpen==='function'&&blackMarketOpen();
  let h='<div class="card"><div class="row"><b class="small">'+UT('bm.t'+tier+'.title')+'</b>'+(hot&&lv>=tier?'<span class="tag gold">'+UT('bm.hot')+'</span>':'')+'</div>';
  if(lv<tier){
    const needV=tier===2?O.t2Vol:O.t3Vol;
    return h+'<div class="tiny muted" style="margin-top:3px">'+UT('bm.t'+tier+'.lock',{v:fmt(needV)})+'</div></div>';
  }
  h+='<div class="tiny muted" style="margin-top:2px">'+UT('bm.t'+tier+'.desc')+'</div>';
  const arr=(B.orders&&B.orders[tier])||[];
  if(!arr.length)return h+'<div class="tiny muted" style="margin-top:4px">'+UT('bm.ord.empty')+'</div></div>';
  const C=contra();
  arr.forEach(o=>{
    const isT1=tier===1,c=isT1?COMM_MAP[o.item]:SMUG_BY[o.item];
    if(!c)return;
    const xo=isT1&&!(o.own!==undefined?o.own:bmOwnGood(o.item));
    const label=isT1?esc(c.short)+(xo?' <span class="tag">'+UT('bm.ord.xtag')+'</span>':''):(c.icon+' '+esc(c.name));
    const have=isT1?bmT1Have(o):(C[o.item]||0);
    const ok=have>=o.qty,left=Math.max(1,o.until-G.turn+1);
    h+='<div class="card" style="margin:4px 0;background:'+(ok?'#fff9ee':'#f7f3ea')+'">'
      +'<div class="row"><b class="small">'+label+' × '+o.qty+'</b><span class="tag '+(left<=1?'red':'gold')+'">'+UT('bm.ord.left',{n:left})+'</span></div>'
      +'<div class="tiny muted" style="margin-top:2px">'+esc(o.buyer)+'｜'+UT('bm.ord.meta',{q:o.qty,h:have,p:fmt1(o.price)})+'</div>'
      +(ok
        ?'<button class="pixel-btn btn-sm btn-gold" style="width:100%;margin-top:4px" data-act="bmTakeOrder" data-tier="'+tier+'" data-id="'+o.id+'">'+UT(isT1?'bm.ord.takePub':'bm.ord.take',{a:fmt(o.total)})+'</button>'
        :'<button class="pixel-btn btn-sm" style="width:100%;margin-top:4px" disabled>'+UT('bm.ord.short',{d:o.qty-have})+'</button>')
      +'</div>';
  });
  return h+'</div>';
}
/** 花街「裡巷黑市」分頁畫面。 */
function bmTabHtml(){
  const B=bmS(),O=BMO(),lv=bmLevel(),w=bmWorth();
  if(lv===0)return '<div class="notice">'+UT(bmS().mem&&bmS().mem.out?'bm.lockedOut':'bm.locked')+'</div>';
  bmRefreshOrders();
  let h='<div class="notice tiny">'+UT('bm.stat',{w:fmt(w),v:fmt(Math.round(B.vol||0))})+bmIdleNote()+'</div>';
  h+=bmOrderTierCard(1)+bmOrderTierCard(2)+bmOrderTierCard(3);
  // 四層：黑市頭目（第三期）
  h+=typeof bmT4Card==='function'?bmT4Card():'';
  return h;
}
ACT.bmTakeOrder=el=>{
  const tier=+el.dataset.tier,id=+el.dataset.id,B=bmS(),O=BMO();
  const arr=(B.orders&&B.orders[tier])||[],idx=arr.findIndex(o=>o.id===id);
  if(idx<0||arr[idx].until<G.turn){toast(MSG('bm.ord.gone'));bmRefreshOrders();refreshSheet();return}
  const o=arr[idx];
  if(tier===1){
    const c=COMM_MAP[o.item],own=o.own!==undefined?o.own:bmOwnGood(o.item);
    if(!c||bmT1Have(o)<o.qty){toast(MSG('bm.noStock'));return}
    if(!spendAP())return;                               // 交單要一點行動（第四百四十九節）
    if(own){
      stockTake(o.item,o.qty,false);
      const localAdd=Math.round(o.qty*O.t1Local);
      if(localAdd>0&&G.mk&&G.mk[o.item])G.mk[o.item].so=(G.mk[o.item].so||0)+localAdd;   // 僅 1/3 進入本城市場影響價格，不計入 m.shipped（不算超賣）
    }else{G.xinv[o.item]-=o.qty;if(G.xinv[o.item]<=0)delete G.xinv[o.item]}
    G.silver+=o.total;B.vol=(B.vol||0)+o.total;          // 一般貨進公款
    addHeat(O.t1Heat);arr.splice(idx,1);bmActive();coinFx();
    toast(MSG('bm.ord.donePub',{g:c.short,q:o.qty,a:fmt(o.total)}),5200);
  }else{
    const it=SMUG_BY[o.item],C=contra();
    if(!it||(C[o.item]||0)<o.qty){toast(MSG('bm.noStock'));return}
    if(!spendAP())return;
    C[o.item]-=o.qty;if(C[o.item]<=0)delete C[o.item];
    G.gold=(G.gold||0)+o.total;G.life.smuggled=(G.life.smuggled||0)+o.total;
    B.vol=(B.vol||0)+o.total;addHeat(tier===3?O.t3Heat:O.t2Heat);arr.splice(idx,1);bmActive();coinFx();
    bmEvilAcc(o.total);                                 // 二三層違禁品：累計每滿一萬兩惡德 +1（第四百五十四節）
    toast(MSG('bm.ord.doneGold',{g:it.name,q:o.qty,a:fmt(o.total)}),5200);
  }
  save();UI.render();refreshSheet();
};
/* 每旬刷新一～三層匿名訂單（入會、除名、被告在〔bm_member〕） */
{const _k=kenjoTick;kenjoTick=function(log){
  const r=_k.apply(this,arguments);
  try{
    if(bmLevel()>=1)bmRefreshOrders();
  }catch(e){}
  return r;
}}
/* 遷居換城時清空一層本地本業貨訂單，改依新城市重出 */
{const _m=moveClearCity;moveClearCity=function(){
  if(G&&G.bm&&G.bm.orders){G.bm.orders[1]=[];if(G.bm.ordInit)G.bm.ordInit[1]=false}
  return _m.apply(this,arguments);
}}

/* ═════ [bm_dapan] ═════ */
'use strict';
/* =====================================================================
 * 裡巷黑市第四層：黑市頭目實體（人物＋9 種投名狀差事＋6 項終局請託）
 *  - 門檻：黑市累積往來 ≥ 100,000 兩 且 商號總資產 ≥ 200,000 兩。
 *  - 初始好感 20，不吃普通賄賂；完成頭目交派的差事方增好感（每成一件 +30）；不合意可婉拒（冷卻 3 旬）。
 *  - 9 種差事：拉高官好感至 100、趕走指定官員、暗殺指定同業、上交高危違禁品、上交自家貨 1000、
 *    上交非自家貨 200、替內陸城開闢外港、推動本城人口成長、派人運貨至指定外城。
 *  - 好感 ≥ 60 即可開口請託（只扣好感，不另收私房錢）：
 *    催出奢侈品大單（−25）、幕後銷案惡德減半（−35）、某城永久無大口買付（−35）、
 *    調來帝都獻上珍品（−40）、斷供對手一年（−40）、大盤內部進貨價永久（−50）。
 * ===================================================================== */
function bmT4S(){
  const B=bmS();
  const T=B.t4||(B.t4={task:null,taskCd:0,noBuyout:[],vipBuy:false,stop:null});
  T.noBuyout=T.noBuyout||[];
  return T;
}
/** 本區的黑市頭目實體（初次見面好感 20）。 */
function bmDapanNpc(){
  if(!G||!G.world||!G.world.npcs)return null;
  const rid=homeRegion();
  let d=Object.values(G.world.npcs).find(n=>n.role==='dapan'&&n.regionId===rid&&alive(n.cid));
  if(d)return d;
  const used=new Set(Object.keys(G.world.npcs));
  const pool=CHARS.filter(c=>!used.has(c.id)&&c.birth_year<=G.year-35&&c.death_year>G.year+4);
  const c=pool.length?pick(pool):CHARS.find(x=>!used.has(x.id));
  if(!c)return null;
  d={cid:c.id,cityId:G.cityId,regionId:rid,role:'dapan'};
  G.world.npcs[c.id]=d;
  return d;
}
const bmNoBuyout=cid=>!!(G&&G.bm&&G.bm.t4&&Array.isArray(G.bm.t4.noBuyout)&&G.bm.t4.noBuyout.includes(cid));
const bmVipBuy=()=>!!(G&&G.bm&&G.bm.t4&&G.bm.t4.vipBuy);
const bmStopCid=()=>((G&&G.bm&&G.bm.t4&&G.bm.t4.stop&&G.bm.t4.stop.until>=G.turn)?G.bm.t4.stop.cid:null);
/** 差事說明文字。 */
function bmTaskDesc(tk){
  if(!tk)return '';
  const c=tk.good&&COMM_MAP[tk.good],ct=tk.cityId&&CITY(tk.cityId);
  if(tk.kind==='off100')return UT('bm.t4.tk.off100',{o:nameOf(tk.cid)});
  if(tk.kind==='offOut')return UT('bm.t4.tk.offOut',{o:nameOf(tk.cid)});
  if(tk.kind==='kill')return UT('bm.t4.tk.kill',{r:nameOf(tk.cid)});
  if(tk.kind==='contra')return UT('bm.t4.tk.contra',{g:(SMUG_BY[tk.key]||{}).name||tk.key,q:tk.qty});
  if(tk.kind==='own')return UT('bm.t4.tk.own',{g:c?c.short:tk.good,q:tk.qty});
  if(tk.kind==='xinv')return UT('bm.t4.tk.xinv',{g:c?c.short:tk.good,q:tk.qty});
  if(tk.kind==='port')return UT('bm.t4.tk.port',{c:ct?ct.name:'',r:ct?ct.region_name:''});
  if(tk.kind==='pop')return UT('bm.t4.tk.pop',{p:fmt(tk.target),cur:fmt(Math.round(G.cityPopulation||0))});
  if(tk.kind==='ship')return UT('bm.t4.tk.ship',{g:c?c.short:tk.good,q:tk.qty,c:ct?ct.name:''});
  return '';
}
/** 抽一件可達成的頭目差事（9 種候選自動過濾）。 */
function bmTaskRoll(){
  const O=BMO().t4Task,cands=[];
  // 1. 拉高官好感至 100
  const hiOffs=officialsOf(G.cityId).filter(n=>alive(n.cid)&&!jailed(n)&&n.pos&&n.pos.rank>=4&&!isEnemy(n.cid)&&(R(n.cid).aff||0)<90);
  if(hiOffs.length)cands.push(()=>{const n=pick(hiOffs);return {kind:'off100',cid:n.cid}});
  // 2. 趕走本城官員
  const moveOffs=officialsOf(G.cityId).filter(n=>alive(n.cid)&&!jailed(n)&&!(typeof roninOfficial==='function'&&roninOfficial(n.cid)));
  if(moveOffs.length)cands.push(()=>{const n=pick(moveOffs);return {kind:'offOut',cid:n.cid}});
  // 3. 暗殺同業
  const rvs=rivalsHere().filter(n=>alive(n.cid)&&!(typeof isBekke==='function'&&isBekke(n)));
  if(rvs.length)cands.push(()=>{const n=pick(rvs);return {kind:'kill',cid:n.cid}});
  // 4. 上交高危違禁品（火繩槍／鴉片）
  const hiContra=SMUG_ITEMS.filter(i=>i.danger>=2);
  if(hiContra.length)cands.push(()=>{const it=pick(hiContra);return {kind:'contra',key:it.k,qty:rint(O.contraQty[0],O.contraQty[1]),done:0}});
  // 5. 蒐集自家貨 1000 件
  const ownList=tradeComms().filter(c=>!c.luxury);
  if(ownList.length)cands.push(()=>{const c=pick(ownList);return {kind:'own',good:c.name,qty:O.ownQty,done:0}});
  // 6. 蒐集非自家貨 200 件（本局有產地的他行日常貨）
  const xList=COMM.filter(c=>c.sys!==G.sysKey&&!c.luxury&&CITIES.some(ct=>ct.id!==G.cityId&&cityProds(ct).includes(c.name)));
  if(xList.length)cands.push(()=>{const c=pick(xList);return {kind:'xinv',good:c.name,qty:O.xQty,done:0}});
  // 7. 替內陸城開闢外港
  if(typeof portCands==='function'&&typeof works==='function'){
    const pCities=REG_LIST.filter(r=>!works().port[r.id]).flatMap(r=>portCands(r.id));
    if(pCities.length)cands.push(()=>{const ct=pick(pCities);return {kind:'port',cityId:ct.id}});
  }
  // 8. 推動本城人口成長
  if((G.cityPopulation||0)>1000)cands.push(()=>({kind:'pop',target:Math.ceil(G.cityPopulation*O.popRate/100)*100}));
  // 9. 送貨到指定外城
  const dests=CITIES.filter(ct=>ct.id!==G.cityId&&(canSea(homeCity())&&canSea(ct)||canLand(homeCity(),ct)));
  if(ownList.length&&dests.length)cands.push(()=>{const c=pick(ownList),ct=pick(dests);return {kind:'ship',good:c.name,cityId:ct.id,qty:rint(O.shipQty[0],O.shipQty[1]),ship:null}});
  return cands.length?pick(cands)():null;
}
/** 結算完成一件頭目差事（好感 +30）。 */
function bmTaskComplete(log){
  const T=bmT4S(),d=bmDapanNpc(),O=BMO();
  T.task=null;
  if(!d)return;
  const r=R(d.cid),wasLock=r.lockAff;r.lockAff=false;
  setAff(r,clamp((r.aff||0)+O.t4TaskAff,0,100));if(wasLock)r.lockAff=true;
  const t=NEWS('bm.taskDoneN',{n:nameOf(d.cid)});pushNews(t);if(log)log.push(t);
  toast(MSG('bm.t4.taskDone',{n:nameOf(d.cid),g:O.t4TaskAff}),4800);sfx.coin();
}
/** 每旬或操作後檢查頭目差事進度。 */
function bmTaskCheck(log){
  const T=bmT4S(),tk=T.task;if(!tk)return;
  if(tk.kind==='off100'){
    const o=npc(tk.cid);
    if(!o||!alive(tk.cid)||o.cityId!==G.cityId){T.task=null;toast(MSG('bm.t4.taskCancel'),4000);return}
    if((R(tk.cid).aff||0)>=100)bmTaskComplete(log);
  }else if(tk.kind==='offOut'){
    const o=npc(tk.cid);
    if(!o||!alive(tk.cid)||o.cityId!==G.cityId)bmTaskComplete(log);
  }else if(tk.kind==='kill'){
    const rv=npc(tk.cid);
    if(!rv||!alive(tk.cid))bmTaskComplete(log);
  }else if(tk.kind==='port'){
    if(G.cityRoutes&&G.cityRoutes[tk.cityId]&&G.cityRoutes[tk.cityId].sea)bmTaskComplete(log);
  }else if(tk.kind==='pop'){
    if((G.cityPopulation||0)>=tk.target)bmTaskComplete(log);
  }else if(tk.kind==='ship'){
    if(tk.ship&&G.turn>=tk.ship.eta)bmTaskComplete(log);
  }
}
/** 四層黑市頭目卡片（人物＋投名狀差事＋好感 ≥60 請託入口）。 */
function bmT4Card(){
  const O=BMO(),T=bmT4S();
  let h='<div class="card"><b class="small">'+UT('bm.t4.title')+'</b>';
  if(!bmT4Ready())return h+'<div class="tiny muted" style="margin-top:3px">'+UT('bm.t4.lock',{v:fmt(O.t4Vol),w:fmt(O.t4Worth)})+'</div></div>';
  const d=bmDapanNpc();if(!d)return h+'</div>';
  const r=R(d.cid);
  if(!r.bond){r.bond={mult:0.8,label:UT('bm.t4.title'),introId:null};r.met=true;r.seen=true;setAff(r,Math.max(r.aff||0,O.t4InitAff));addKnown(d.cid)}
  bmTaskCheck();
  const aff=Math.round(r.aff||0),tk=T.task;
  h+='<div style="display:flow-root;margin-top:5px">'+portraitBtn(d.cid,48)
    +'<div class="row"><div><b>'+esc(nameOf(d.cid))+'</b> <span class="tag red">'+esc(roleName('dapan'))+'</span></div><span class="tag '+affCls(aff)+'">'+affWord(aff)+' '+aff+'</span></div>'
    +'<div style="margin:3px 0">'+bar(aff,100,'gold')+'</div>'
    +'<div class="tiny muted">'+UT('bm.t4.ready')+'</div></div>';
  // 已生效的永久／持續大盤特權狀態
  if(bmVipBuy())h+='<div class="card good tiny" style="margin-top:4px">'+UT('bm.t4.vipOn')+'</div>';
  if(T.noBuyout.length)h+='<div class="card good tiny" style="margin-top:4px">'+UT('bm.t4.nbOn',{c:T.noBuyout.map(id=>CITY(id)?CITY(id).name:id).join(NAMES_SEP)})+'</div>';
  const sc=bmStopCid();if(sc)h+='<div class="card warn tiny" style="margin-top:4px">'+UT('bm.t4.stop.on',{r:esc(nameOf(sc)),n:T.stop.until-G.turn+1})+'</div>';
  // 投名狀差事區
  h+='<div class="card" style="margin:5px 0;background:#fff9ee"><b class="small">'+UT('bm.t4.task.head')+'</b>';
  if(tk){
    h+='<div class="small" style="margin-top:3px">'+esc(bmTaskDesc(tk))+'</div>';
    if(['own','xinv','contra'].includes(tk.kind)){
      const have=tk.kind==='own'?kakeFree(tk.good):tk.kind==='xinv'?((G.xinv&&G.xinv[tk.good])||0):(contra()[tk.key]||0);
      h+='<div class="tiny muted" style="margin-top:2px">'+UT('bm.t4.task.prog',{a:tk.done||0,b:tk.qty})+'</div>';
      h+='<div class="grid2" style="margin-top:4px"><button class="pixel-btn btn-sm btn-gold" data-act="bmTaskGive"'+(have<=0?' disabled':'')+'>'+UT('bm.t4.task.give',{h:have})+'</button>'
        +'<button class="pixel-btn btn-sm" data-act="bmTaskRefuse">'+UT('bm.t4.task.refuse')+'</button></div>';
    }else if(tk.kind==='ship'){
      if(tk.ship){
        h+='<div class="tiny" style="margin-top:3px;color:#1e7e34">'+UT('bm.t4.task.shipOut',{n:esc(tk.ship.captName),c:esc(CITY(tk.cityId).name)})+'（'+Math.max(1,tk.ship.eta-G.turn)+' 旬後抵達）</div>';
      }else{
        const have=kakeFree(tk.good);
        h+='<div class="grid2" style="margin-top:4px"><button class="pixel-btn btn-sm btn-gold" data-act="bmTaskShip"'+(have<tk.qty?' disabled':'')+'>'+UT('bm.t4.task.ship',{c:esc(CITY(tk.cityId).name)})+'</button>'
          +'<button class="pixel-btn btn-sm" data-act="bmTaskRefuse">'+UT('bm.t4.task.refuse')+'</button></div>';
      }
    }else{
      h+='<button class="pixel-btn btn-sm" style="margin-top:4px;width:100%" data-act="bmTaskRefuse">'+UT('bm.t4.task.refuse')+'</button>';
    }
  }else{
    const cd=Math.max(0,(T.taskCd||0)-G.turn);
    if(cd>0)h+='<div class="tiny muted" style="margin-top:3px">'+UT('bm.t4.task.cd',{n:cd})+'</div>';
    else h+='<div class="tiny muted" style="margin-top:3px">'+UT('bm.t4.task.none')+'</div><button class="pixel-btn btn-sm btn-gold" style="width:100%;margin-top:4px" data-act="bmTaskAsk">'+UT('bm.t4.task.ask')+'</button>';
  }
  h+='</div>';
  // 請託入口（好感 ≥ 60）
  h+='<button class="pixel-btn btn-gold" style="width:100%;margin-top:4px;padding:7px" data-act="visit" data-cid="'+d.cid+'">'+UT('bm.t4.visitBtn')+'</button><div class="tiny muted" style="margin-top:2px">'+UT('bm.t4.visitNote',{a:O.t4ReqAff})+'</div>';   // 請託要登門（第四百六十二節）
  return h+'</div>';
}
/* ---------- 差事互動 ---------- */
ACT.bmTaskAsk=()=>{
  const T=bmT4S(),d=bmDapanNpc();if(!d||T.task||(T.taskCd||0)>G.turn)return;
  const tk=bmTaskRoll();if(!tk){toast(UT('lit.noneTarget'));return}
  T.task=tk;sfx.tap();toast(MSG('bm.t4.taskNew',{n:nameOf(d.cid),d:bmTaskDesc(tk)}),4500);
  save();refreshSheet();
};
ACT.bmTaskRefuse=()=>{
  const T=bmT4S();if(!T.task)return;
  T.task=null;T.taskCd=G.turn+BMO().t4RefuseCd;sfx.tap();toast(MSG('bm.t4.taskRefuse'),3600);
  save();refreshSheet();
};
ACT.bmTaskGive=()=>{
  const T=bmT4S(),tk=T.task;if(!tk)return;
  const need=Math.max(0,tk.qty-(tk.done||0));if(need<=0){bmTaskComplete();save();refreshSheet();return}
  let give=0,gName='';
  if(tk.kind==='own'){
    give=Math.min(need,kakeFree(tk.good));if(give<=0){toast(MSG('bm.noStock'));return}
    if(!spendAP())return;
    stockTake(tk.good,give,false);gName=COMM_MAP[tk.good].short;
  }else if(tk.kind==='xinv'){
    const have=(G.xinv&&G.xinv[tk.good])||0;give=Math.min(need,have);if(give<=0){toast(MSG('bm.noStock'));return}
    if(!spendAP())return;
    G.xinv[tk.good]-=give;if(!G.xinv[tk.good])delete G.xinv[tk.good];gName=COMM_MAP[tk.good].short;
  }else if(tk.kind==='contra'){
    const C=contra(),have=C[tk.key]||0;give=Math.min(need,have);if(give<=0){toast(MSG('bm.noStock'));return}
    if(!spendAP())return;
    C[tk.key]-=give;gName=(SMUG_BY[tk.key]||{}).name||tk.key;
  }
  tk.done=(tk.done||0)+give;bmActive();
  if(tk.done>=tk.qty)bmTaskComplete();
  else{sfx.tap();toast(MSG('bm.t4.givePart',{g:gName,q:give,a:tk.done,b:tk.qty}),3600)}
  save();UI.render();refreshSheet();
};
ACT.bmTaskShip=()=>{
  const T=bmT4S(),tk=T.task;if(!tk||tk.kind!=='ship'||tk.ship)return;
  const ct=CITY(tk.cityId);if(!ct)return;
  if(kakeFree(tk.good)<tk.qty){toast(MSG('bm.noStock'));return}
  const seaOK=canSea(homeCity())&&canSea(ct),landOK=canLand(homeCity(),ct);
  let capt=seaOK?idleCaptains('sea')[0]:null,mode='sea';
  if(!capt&&landOK){capt=idleCaptains('land')[0];mode='land'}
  if(!capt){toast(MSG('bm.t4.noCrew'));return}
  if(!spendAP())return;
  const d=Math.max(1,distTurns(homeCity(),ct,mode));
  stockTake(tk.good,tk.qty,false);
  tk.ship={captId:capt.id,captName:capt.name,eta:G.turn+d};bmActive();
  sfx.coin();toast(MSG('bm.t4.shipped',{p:capt.name,g:COMM_MAP[tk.good].short,q:tk.qty,c:ct.name}),4200);
  save();UI.render();refreshSheet();
};
/* ---------- 四層頭目 6 項終局請託（好感 ≥ 60，只扣好感） ---------- */
function bmDeductAff(drop){
  const d=bmDapanNpc();if(!d)return;
  const r=R(d.cid),wasLock=r.lockAff;r.lockAff=false;
  setAff(r,Math.max(0,(r.aff||0)-drop));if(wasLock)r.lockAff=false;
}
/** 登門見到頭目後的請託選單（20_sheets.js ACT.visit → 24_visit.js visitDirect；第四百六十二節）。 */
function bmT4ReqOpen(){
  const O=BMO(),T=bmT4S(),d=bmDapanNpc();if(!d)return;
  const aff=Math.round(R(d.cid).aff||0);
  if(aff<O.t4ReqAff){toast(MSG('bm.t4.noAff',{a:O.t4ReqAff}));return}
  const item=(k,direct,dis)=>{
    const drop=O.t4Drop[k];
    return '<div class="card" style="margin:4px 0"><div class="row"><b class="small">'+UT('bm.t4.f.'+k,{d:drop})+'</b>'
      +'<button class="pixel-btn btn-sm btn-gold" data-act="'+(direct?'bmT4Do':'bmT4Pick')+'" data-k="'+k+'" data-t="direct"'+(dis||aff<drop?' disabled':'')+'>'+UT('btn.litSelect')+'</button>'
      +'</div><div class="tiny muted" style="margin-top:2px">'+UT('bm.t4.f.'+k+'.d')+'</div></div>';
  };
  const h='<div style="display:flow-root;margin-bottom:4px">'+portraitHtml(d.cid,56,{blush:1})+'<div class="notice tiny">'+esc(UT('bm.t4.direct',{n:nameOf(d.cid)}))+'</div></div>'
    +'<div class="tiny muted" style="margin-bottom:4px">'+UT('bm.t4.reqLead',{a:aff})+'</div>'
    +item('luxBurst',false,false)+item('wash',true,false)+item('noBuyout',false,false)
    +item('kenjo',true,false)+item('stop',false,!!bmStopCid())+item('vipBuy',true,bmVipBuy());
  UI.showInfo(UT('bm.t4.reqTitle',{n:nameOf(d.cid)}),h);
}
ACT.bmT4Pick=el=>{
  const k=el.dataset.k,T=bmT4S();let title='',rows=[];
  if(k==='luxBurst'){
    title=UT('bm.t4.pickLux');
    mkTrade().filter(c=>c.luxury||(typeof isGoyo==='function'&&isGoyo(c.name))).forEach(c=>rows.push({t:c.name,label:c.short}));
  }else if(k==='noBuyout'){
    title=UT('bm.t4.pickNb');
    const ownSet=new Set(ownComms().map(c=>c.name));
    CITIES.filter(ct=>ct.id!==G.cityId&&!bmNoBuyout(ct.id)&&cityProds(ct).some(n=>ownSet.has(n)))
      .sort((a,b)=>a.region_id.localeCompare(b.region_id))
      .forEach(ct=>rows.push({t:ct.id,label:ct.name+'（'+ct.region_name+'｜'+cityProds(ct).filter(n=>ownSet.has(n)).map(n=>COMM_MAP[n].short).join(NAMES_SEP)+'）'}));
  }else if(k==='stop'){
    title=UT('bm.t4.pickStop');
    rivalsHere().filter(n=>alive(n.cid)&&!(typeof isBekke==='function'&&isBekke(n))).forEach(n=>rows.push({t:n.cid,label:nameOf(n.cid)}));
  }
  const body=rows.length?rows.map(x=>'<button class="pixel-btn btn-sm" style="width:100%;text-align:left;margin:3px 0" data-act="bmT4Do" data-k="'+k+'" data-t="'+esc(x.t)+'">'+esc(x.label)+'</button>').join(''):'<div class="notice tiny">'+UT('lit.noneTarget')+'</div>';
  UI.showInfo(title,body);
};
ACT.bmT4Do=el=>{
  const k=el.dataset.k,t=el.dataset.t,O=BMO(),T=bmT4S(),d=bmDapanNpc();if(!d)return;
  const aff=Math.round(R(d.cid).aff||0),drop=O.t4Drop[k]||30;
  if(aff<O.t4ReqAff||aff<drop){toast(MSG('bm.t4.noAff',{a:Math.max(O.t4ReqAff,drop)}));return}
  if(k==='luxBurst'){
    const m=G.mk&&G.mk[t],c=COMM_MAP[t],L=ODDS.lux;if(!m||!c)return;
    const len=Math.max((m.lux&&m.lux.L)||45,45);
    m.lux={ph:'burst',t:L.burstT,L:len,mul:clamp(len/L.mulDiv,L.mulMin,L.mulMax)};
    bmDeductAff(drop);pushNews(NEWS('bm.luxBurstN',{g:c.short}));
    sfx.coin();toast(MSG('bm.t4.luxOk',{g:c.short}),4800);
  }else if(k==='wash'){
    const ev=(G.evil&&G.evil.v)||0,ht=G.heat||0;
    if(ev<=0&&ht<=0){toast(MSG('bm.t4.washNone'));return}
    if(G.evil)G.evil.v=Math.floor(ev/2);
    G.heat=Math.max(0,ht-O.washHeatCut);
    bmDeductAff(drop);pushNews(NEWS('bm.washN'));
    sfx.gift();toast(MSG('bm.t4.washOk'),4800);
  }else if(k==='noBuyout'){
    const ct=CITY(t);if(!ct||bmNoBuyout(ct.id))return;
    T.noBuyout.push(ct.id);
    bmDeductAff(drop);pushNews(NEWS('bm.nbN',{c:ct.name}));
    sfx.coin();toast(MSG('bm.t4.nbOk',{c:ct.name}),4800);
  }else if(k==='kenjo'){
    const miss=[];
    if(typeof kjGroups==='function'){
      const done=(G.kenjo&&G.kenjo.done)||{};
      kjGroups().filter(g=>!done[g.k]).forEach(g=>g.items.forEach(c=>{if(kjHave(c.name)<1)miss.push(c)}));
    }
    if(!miss.length){toast(MSG('bm.t4.kenjoNone'));return}
    const c=pick(miss);
    if(c.sys===G.sysKey){addStock(c.name,1,c.base);stockAdd(c.name,1,false)}
    else{G.xinv=G.xinv||{};G.xinv[c.name]=(G.xinv[c.name]||0)+1}
    bmDeductAff(drop);pushNews(NEWS('bm.kenjoN',{g:c.short}));
    sfx.coin();toast(MSG('bm.t4.kenjoOk',{g:c.short}),4800);
  }else if(k==='stop'){
    const rv=npc(t);if(!rv)return;
    T.stop={cid:t,until:G.turn+O.stopTurns};
    const m=msOf(rv);m.fame=Math.max(10,m.fame-O.stopFameDrop);G.share=null;
    if(typeof evilAdd==='function')evilAdd('suppress',t,false);
    if(typeof sgEvent==='function')sgEvent('suppress');
    let extra='';
    if(chance(O.stopSuspectP)){const rr=R(t);setAff(rr,Math.max(0,(rr.aff||0)-45));extra=MSG('bm.t4.stopSuspect',{r:nameOf(t)})}
    bmDeductAff(drop);pushNews(NEWS('bm.stopN',{r:nameOf(t)}));
    sfx.coin();toast(MSG('bm.t4.stopOk',{r:nameOf(t)})+extra,5000);
  }else if(k==='vipBuy'){
    if(bmVipBuy()){toast(MSG('bm.t4.vipAlready'));return}
    T.vipBuy=true;bmDeductAff(drop);pushNews(NEWS('bm.vipN'));
    sfx.coin();toast(MSG('bm.t4.vipOk'),4800);
  }
  save();UI.hideInfo();UI.render();refreshSheet();
};
/* ---------- 連動：永久免買付、大盤內部進貨價、斷供對手一年、每旬檢核差事、黑市貴人訂貨 ---------- */
{const _bs=buyoutSnapshot;buyoutSnapshot=function(dest){
  if(dest&&bmNoBuyout(dest.id))return {hit:false,y:G.year,m:G.month,rid:dest.region_id,relief:false};
  return _bs.apply(this,arguments);
}}
{const _bo=buyoutActive;buyoutActive=function(rid,y,m,c){
  if(typeof dlOn==='function'&&dlOn()&&bmNoBuyout(dlS().city)&&CITY(dlS().city)&&CITY(dlS().city).region_id===rid)return false;
  return _bo.apply(this,arguments);
}}
{const _os=originStockAvail;originStockAvail=function(ct,name){
  const v=_os.apply(this,arguments);
  if(ct&&bmNoBuyout(ct.id)&&COMM_MAP[name]&&COMM_MAP[name].sys===G.sysKey)return Math.max(v,300);
  return v;
}}
{const _ub=unitBuyCost;unitBuyCost=function(name){
  let p=_ub.apply(this,arguments);
  if(bmVipBuy()){
    const cur=guildMember()?ODDS.rivalShip.buyMult:1;
    p=p*(BMO().vipBuyMult/cur);
  }
  return p;
}}
{const _ms=marketShares;marketShares=function(){
  const r=_ms.apply(this,arguments),sc=bmStopCid();
  if(sc&&r&&r.rows){
    let chg=false;
    r.rows.forEach(x=>{if(x.cid===sc){x.share*=BMO().stopShareMul;chg=true}});
    if(chg){
      const tot=r.rows.reduce((a,x)=>a+x.share,0)+r.mine.share,tgt=1-r.others;
      if(tot>0){const k=tgt/tot;r.rows.forEach(x=>x.share*=k);r.mine.share*=k;r.me=r.mine.share}
    }
  }
  return r;
}}
{const _k=kenjoTick;kenjoTick=function(log){const r=_k.apply(this,arguments);try{bmTaskCheck(log)}catch(e){console.error(e)}return r}}
/* 黑市高階貴人訂貨：二層以上闇商（4～5 階）與四層黑市頭目（6 階），貨款進私房錢 */
{const _pt=ptTier;ptTier=function(cid){
  const v=_pt.apply(this,arguments);if(v>0)return v;
  const n=npc(cid);if(!n||!alive(cid)||jailed(n))return 0;
  const lv=bmLevel();
  if(n.role==='dapan'&&bmT4Ready())return 6;
  if(n.role==='smuggler'&&n.cityId===G.cityId&&lv>=2&&G.rel[cid]&&G.rel[cid].bond)return lv>=3?5:4;
  return 0;
}}
{const _pb=ptBuyers;ptBuyers=function(){
  const list=_pb.apply(this,arguments),S=new Set(list),lv=bmLevel();
  if(lv>=2){
    cityNpcs(G.cityId,'smuggler').forEach(n=>{const r=G.rel[n.cid];if(r&&r.bond&&r.aff>=40&&!isEnemy(n.cid)&&!jailed(n))S.add(n.cid)});
  }
  if(bmT4Ready()){const d=bmDapanNpc();if(d&&alive(d.cid)&&(R(d.cid).aff||0)>=40)S.add(d.cid)}
  return [...S];
}}
{const _po=ptOffer;ptOffer=function(cid,S){
  const o=_po.apply(this,arguments),n=npc(cid);
  if(o&&n&&(n.role==='dapan'||n.role==='smuggler')){
    o.goldPay=true;
    o.unit=Math.round(o.unit*BMO().patPriceMul*10)/10;
  }
  return o;
}}
{const _mc=moveClearCity;moveClearCity=function(){if(G&&G.bm&&G.bm.t4){G.bm.t4.stop=null;G.bm.t4.task=null}return _mc.apply(this,arguments)}}

/* ═════ [bm_member] ═════ */
'use strict';
/* =====================================================================
 * 裡巷黑市入會制（第四百四十八節）：黑市是黑暗版的公會，背後是大盤。
 *  - 入會：闇商人往來額（G.bm.smugVol）滿 join.vol 兩，且賣過火繩槍或鴉片（G.bm.hiSold）；
 *    闇商人出現的旬（節慶、災情）上門邀請（來訪 bmInvite），入會費 join.fee 兩私房錢。
 *    婉拒或沒選：join.reInvite 旬後再來問；期間也可以自己找闇商人開口（請託 bm_join）。
 *  - 會籍：交清黑市單、交四層差事、黑市貴人單都算交易（bmActive）。warn 旬沒交易捎話，kick 旬除名，訂單清空。
 *  - 除名後：自己找闇商人繳 join.fee 重新入會（不用重新累積）；沒回去就被告：sueFirst 旬後第一次，
 *    之後每 sueGap 旬一次；罰銀照累計黑市往來額（G.bm.vol＋smugVol）與被告次數加重，最後一格起遠島。
 *    官員上門來訪 bmSue：認罰或私房錢打點（最後一格不能打點）；沒選＝認罰。重新入會就不再被告；被告次數不歸零。
 *  - 洗白：遷居後入會資格、往來額、除名與被告紀錄全部歸零（頭目的永久好處保留；惡德不動）。
 *  - 闇商人單次收購上限（ODDS.smugFree.cap）只在入會後才有（smugCap）。
 * ===================================================================== */
const BMJ=()=>ODDS.blackMarket.join;
function bmMem(){
  const B=bmS();
  return B.mem||(B.mem={on:false,lastT:null,warnT:null,inv:null,invited:false,declT:null,out:false,outT:null,sueN:0,sueT:null,sue:null});
}
const bmMember=()=>!!(G&&G.bm&&G.bm.mem&&G.bm.mem.on);
/** 闇商人單次收購上限：入會後才有。 */
const smugCap=()=>bmMember()?(ODDS.smugFree.cap||20):Infinity;
/** 交易一次：重設沒交易的旬數。 */
function bmActive(){if(!bmMember())return;const M=bmMem();M.lastT=G.turn;M.warnT=null}
/** 跟闇商人脫手一次：累計往來額，賣過高危違禁品記下。 */
function bmDealt(key,net){const B=bmS();B.smugVol=(B.smugVol||0)+net;const it=SMUG_BY[key];if(it&&it.danger>=2)B.hiSold=true}
/** 黑市二三層違禁品的惡德：累計 G.bm.evilAcc，每滿 ODDS.evil.bmPer 兩記一筆（一層貨物單、闇商人脫手都不算）。 */
function bmEvilAcc(amt){
  const B=bmS(),P=ODDS.evil.bmPer;B.evilAcc=(B.evilAcc||0)+amt;
  while(B.evilAcc>=P){B.evilAcc-=P;evilAdd('blackmarket',null)}
}
const bmEligible=()=>{const B=bmS();return (B.smugVol||0)>=BMJ().vol&&!!B.hiSold};
/** 黑市狀態旁的一句：快被除名時提醒（不寫旬數）。 */
function bmIdleNote(){
  const M=bmMem();if(!M.on||M.lastT==null)return '';
  return G.turn-M.lastT>=BMJ().warn?UT('bm.idleWarn'):'';
}
/** 闇商人請託：入會或重新入會（第一次要先等闇商人上門邀請）。 */
function bmJoinReq(){
  const M=bmMem();if(M.on||M.inv)return null;
  if(!(M.out||(M.invited&&bmEligible())))return null;
  return {k:'bm_join',name:UT(M.out?'deal.bmRejoin':'deal.bmJoin'),desc:UT('deal.bmJoin.d',{a:fmt(BMJ().fee)})};
}
/** 付會費入會；錢不夠回 false。 */
function bmJoin(){
  const M=bmMem(),fee=BMJ().fee;if((G.gold||0)<fee)return false;
  G.gold-=fee;const re=M.out;
  Object.assign(M,{on:true,out:false,outT:null,lastT:G.turn,warnT:null,inv:null,invited:true,declT:null,sueT:null,sue:null});
  const B=bmS();B.opened=true;B.orders={1:[],2:[],3:[]};B.ordInit={};
  pushNews(NEWS(re?'bm.rejoinN':'bm.joinN'));
  return true;
}
function bmJoinDo(cid){
  const M=bmMem(),fee=BMJ().fee;if(M.on)return UT('deal.bmJoin.already');
  if((G.gold||0)<fee)return UT('deal.bmJoin.poor',{a:fmt(fee)});
  bmJoin();R(cid).dealT=G.turn;logRel(cid,UT('deal.bmJoin.log',{a:fmt(fee)}));coinFx();
  return UT('deal.bmJoin.ok',{a:nameOf(cid)});
}
/** 邀請的闇商人：本城、活著、沒在牢裡，交情最深的那位。 */
function bmInviter(){
  const L=Object.values(G.world.npcs).filter(n=>n.role==='smuggler'&&n.cityId===G.cityId&&alive(n.cid)&&!jailed(n));
  if(!L.length)return null;
  return L.sort((a,b)=>(R(b.cid).aff||0)-(R(a.cid).aff||0))[0].cid;
}
/** 被告：排一次官員上門。 */
function bmSueStart(log){
  const M=bmMem(),J=BMJ(),B=bmS();
  const offs=officialsOf(G.cityId).filter(n=>n.pos&&!n.ronin&&alive(n.cid));
  M.sueT=G.turn+rint(J.sueGap[0],J.sueGap[1]);
  if(!offs.length)return;
  const i=Math.min(M.sueN,J.sueFine.length-1),base=(B.vol||0)+(B.smugVol||0);
  const fine=Math.max(J.sueMin[i],Math.round(base*J.sueFine[i]/10)*10);
  const n=pick(offs);M.sueN++;
  M.sue={cid:n.cid,t:G.turn,i,fine};
  queueFaceEvent({type:'bmSue',cid:n.cid,turn:G.turn});
  const t=NEWS('bm.sueN',{n:nameOf(n.cid)});pushNews(t);if(log)log.push(t);
}
/** 被告結算：bribe＝私房錢打點。回傳訊息。 */
function bmSueResolve(bribe,log){
  const M=bmMem(),S=M.sue,J=BMJ();if(!S)return '';
  const last=S.i>=J.sueFine.length-1,cost=Math.round(S.fine*J.bribe);
  let msg;
  if(bribe&&!last){
    if((G.gold||0)<cost)return null;
    G.gold-=cost;addHeat(1);msg=MSG('bm.sue.bribed',{a:fmt(cost)});
  }else{
    G.silver-=S.fine;if(J.sueHeat[S.i])addHeat(J.sueHeat[S.i]);
    if(J.sueOffAff[S.i])officialsOf(G.cityId).filter(n=>n.pos).forEach(n=>{const r=R(n.cid);setAff(r,Math.max(0,(r.aff||0)-J.sueOffAff[S.i]))});
    if(last){const T=rint(J.exileT[0],J.exileT[1]);G.exile=T;G.ap=0;loseFame('raid3');msg=MSG('bm.sue.exile',{a:fmt(S.fine),t:T})}
    else msg=MSG('bm.sue.fined.'+S.i,{a:fmt(S.fine)});
  }
  M.sue=null;
  const t=NEWS('bm.sueDoneN',{m:msg});pushNews(t);if(log)log.push(t);
  return msg;
}
/** 每旬：邀請、提醒、除名、被告。 */
function bmMemberTick(log){
  const M=bmMem(),J=BMJ(),B=bmS();
  const say=k=>{const t=NEWS(k);pushNews(t);if(log)log.push(t)};
  if(M.on){
    if(M.lastT==null)M.lastT=G.turn;
    const idle=G.turn-M.lastT;
    if(idle>=J.kick){
      Object.assign(M,{on:false,out:true,outT:G.turn,warnT:null,sueT:G.turn+rint(J.sueFirst[0],J.sueFirst[1])});
      B.orders={1:[],2:[],3:[]};B.ordInit={};if(B.t4)B.t4.task=null;
      say('bm.kickN');
    }else if(idle>=J.warn&&M.warnT==null){M.warnT=G.turn;say('bm.warnN')}
    return;
  }
  if(M.out){
    if(M.sue&&M.sue.t<G.turn)bmSueResolve(false,log);      // 上次沒選＝認罰
    if(!M.sue&&M.sueT!=null&&G.turn>=M.sueT)bmSueStart(log);
    return;
  }
  if(M.inv&&M.inv.t<G.turn){M.inv=null;M.declT=G.turn}      // 邀請沒回＝婉拒
  if(M.inv||!bmEligible()||!blackMarketOpen())return;
  if(M.invited&&M.declT!=null&&G.turn-M.declT<J.reInvite)return;
  const cid=bmInviter();if(!cid)return;
  M.invited=true;M.inv={cid,t:G.turn};
  queueFaceEvent({type:'bmInvite',cid,turn:G.turn});
  say('bm.inviteN');
}
{const _k=kenjoTick;kenjoTick=function(log){const r=_k.apply(this,arguments);try{bmMemberTick(log)}catch(e){console.error(e)}return r}}

FACE_TITLE.bmInvite='bm.invite.title';
FACE_EXT.bmInvite=(e,name)=>{
  const M=bmMem();if(M.on||!M.inv||M.inv.t!==e.turn)return null;
  return {line:TX('bm.invite'),effect:UT('bm.invite.eff',{a:fmt(BMJ().fee)}),
    buttons:'<div class="grid2"><button class="pixel-btn btn-sm btn-gold" data-act="bmInviteOk">'+UT('bm.invite.yes',{a:fmt(BMJ().fee)})+'</button><button class="pixel-btn btn-sm" data-act="bmInviteNo">'+UT('bm.invite.no')+'</button></div>'};
};
ACT.bmInviteOk=()=>{
  const M=bmMem(),cid=M.inv&&M.inv.cid;
  if(!bmJoin()){toast(MSG('bm.join.poor',{a:fmt(BMJ().fee)}));return}
  if(cid)logRel(cid,UT('deal.bmJoin.log',{a:fmt(BMJ().fee)}));
  coinFx();toast(MSG('bm.join.ok'),4200);UI.hideInfo();UI.render();
};
ACT.bmInviteNo=()=>{const M=bmMem();M.inv=null;M.declT=G.turn;sfx.tap();toast(MSG('bm.join.no'));UI.hideInfo()};

FACE_TITLE.bmSue='bm.sue.title';
FACE_EXT.bmSue=(e,name)=>{
  const M=bmMem(),S=M.sue;if(!S||S.cid!==e.cid||S.t!==e.turn)return null;
  const J=BMJ(),last=S.i>=J.sueFine.length-1,cost=Math.round(S.fine*J.bribe);
  return {line:TX('bm.sue'),effect:UT(last?'bm.sue.effLast':'bm.sue.eff',{a:fmt(S.fine)}),
    buttons:last?'<button class="pixel-btn btn-sm btn-red" style="width:100%" data-act="bmSueOk">'+UT('bm.sue.ok')+'</button>'
      :'<div class="grid2"><button class="pixel-btn btn-sm" data-act="bmSueOk">'+UT('bm.sue.ok')+'</button><button class="pixel-btn btn-sm btn-gold" data-act="bmSueBribe">'+UT('bm.sue.bribe',{c:coinHtml('gold',cost)})+'</button></div>'};
};
ACT.bmSueOk=()=>{const m=bmSueResolve(false);if(m)toast(m,4800);sfx.bad();UI.hideInfo();UI.render()};
ACT.bmSueBribe=()=>{const m=bmSueResolve(true);if(m===null){toast(MSG('bm.sue.poor'));return}toast(m,4800);sfx.coin();UI.hideInfo();UI.render()};

/* 遷居＝洗白：入會資格、往來額、除名與被告紀錄全部歸零（頭目給的永久好處保留） */
{const _m=moveClearCity;moveClearCity=function(){
  if(G&&G.bm){
    const B=G.bm,t4=B.t4;
    G.bm={smugVol:0,vol:0,turn:G.turn,opened:false,hiSold:false,orders:{1:[],2:[],3:[]},ordSeq:B.ordSeq||1};
    if(t4)G.bm.t4={task:null,taskCd:0,noBuyout:t4.noBuyout||[],vipBuy:!!t4.vipBuy,stop:null};
  }
  return _m.apply(this,arguments);
}}
/* 舊存檔：已經進得了黑市的視同已入會，從讀檔這一旬起算 */
{const _m=migrateSave;migrateSave=function(){
  const r=_m.apply(this,arguments);
  try{const B=G&&G.bm;if(B&&!B.mem){const M=bmMem();if(B.opened){M.on=true;M.invited=true;M.lastT=G.turn}}}catch(e){}
  return r;
}}

/* ═════ [wsbroker] ═════ */
'use strict';
/* =====================================================================
 * 仲買人與工房（第四百五十六節）：仲買人是工房的對外窗口。
 *  - 名物外銷：工房有名物、仲買人好感 ≥ ex.aff、打贏拜訪 → 請託「名物外銷」，三個方案（每旬件數不同，單價都是店頭中檔的 ex.price）；
 *    九旬內每旬在店頭零售之前先交貨（跟店頭搶同一批存貨），錢進公款、算進店頭帳；名物名聲照零售的算法再漲；交不足的那一旬他好感 −ex.shortAff。
 *    取代第四百二十三節的「外地零售商直接來求批」。G.ws.ex：[{cid,r,q,u,left,start}]，同一位仲買人同時一張。
 *  - 原料急售：工房二級以上，認識的仲買人（好感 ≥ lot.aff）偶爾上門（來訪 wsLot），帶一批工房用得到的他行原料，基準價七八折一次買斷；
 *    工房倉放不下的他帶回去、不收錢。冷卻 lot.cd 旬。
 * ===================================================================== */
const WSX=()=>WSO().ex,WSL=()=>WSO().lot;
const wsexList=()=>wsOn()?(G.ws.ex||(G.ws.ex=[])):[];
const wsexOf=cid=>wsexList().find(o=>o.cid===cid);
/** 一條產線滿產時每旬做得出幾件。 */
const wsLineFull=r=>WSO().nbPer*WSO().perHand/wsBatchVal(r)*wsRec(r).y;
/** 可以外銷的名物（還沒有別的仲買人在銷）。 */
const wsexLines=()=>wsOn()?G.ws.lines.filter(l=>wsFameTier(l)==='famous'&&!wsexList().some(o=>o.r===l.r)):[];
function wsexOffer(cid){
  const n=npc(cid);if(!wsOn()||!n||n.role!=='broker')return null;
  const L=wsexLines().sort((a,b)=>b.fame-a.fame);if(!L.length)return null;
  const l=L[0],X=WSX(),u=Math.max(1,Math.round(wsTierPrice(l.r,'mid')*X.price*10)/10),full=wsLineFull(l.r);
  const plans=X.plans.map(P=>{const q=Math.max(1,Math.round(full*P.q));return {k:P.k,q,u,per:Math.round(q*u)}});
  return {cid,r:l.r,plans};
}
function wsexReq(cid){
  if(!wsOn()||wsexOf(cid)||R(cid).aff<WSX().aff)return null;
  const O=wsexOffer(cid);if(!O)return null;
  return {k:'wsex',name:UT('wsex.req'),desc:UT('wsex.req.d',{p:wsName(O.r)})};
}
{const _d=dealerReqs;dealerReqs=function(cid){const L=_d.apply(this,arguments),n=npc(cid);if(n&&n.role==='broker'&&dealReady(cid)){const r=wsexReq(cid);if(r)return [r].concat(L)}return L}}
function wsexPickHtml(cid){
  const O=wsexOffer(cid);if(!O)return '<div class="notice">'+UT('wsex.none')+'</div>';
  UI.s.wsexOffer=O;const T=WSX().turns;
  let h='<div class="card" style="display:flow-root">'+portraitHtml(cid,56)+'<div><b>'+esc(nameOf(cid))+'</b> <span class="tag gray">'+esc(npcRoleLabel(npc(cid)))+'</span></div><div class="small" style="margin:5px 0">「'+esc(TX('wsex.pitch',{p:wsName(O.r)}))+'」</div></div>';
  h+='<div class="tiny muted" style="margin:4px 0">'+UT('wsex.lead',{t:T})+'</div>';
  O.plans.forEach(p=>{
    h+='<div class="card" style="margin-top:4px"><div class="row"><b class="small">'+UT('wsex.plan.'+p.k)+'</b><b style="color:#9b2c3a">'+UT('wsq.per',{a:fmt(p.per)})+'</b></div>'
      +'<div class="tiny" style="margin:3px 0">'+UT('wsq.item',{g:esc(wsName(O.r)),q:p.q,u:fmt1(p.u)})+'</div>'
      +'<button class="pixel-btn btn-sm btn-gold" data-act="wsexTake" data-cid="'+cid+'" data-k="'+p.k+'">'+UT('btn.wsexTake')+'</button></div>';
  });
  return h+'<div style="margin-top:6px"><button class="pixel-btn btn-sm" data-act="kakePass">'+UT('btn.wsqPass')+'</button></div>';
}
{const _r=ACT.reqAsk;ACT.reqAsk=function(el){
  if(el.dataset.k==='wsex'){BT=null;UI.showInfo(UT('wsex.pick.t',{a:nameOf(el.dataset.cid)}),wsexPickHtml(el.dataset.cid));return}
  return _r.apply(this,arguments)}}
ACT.wsexTake=el=>{
  const O=UI.s.wsexOffer,cid=el.dataset.cid;if(!O||O.cid!==cid||!wsOn()||wsexOf(cid))return;
  const p=O.plans.find(x=>x.k===el.dataset.k);if(!p)return;
  const T=WSX().turns;UI.s.wsexOffer=null;
  wsexList().push({cid,r:O.r,q:p.q,u:p.u,left:T,start:G.turn+1});
  const r=R(cid);r.dealT=G.turn;r.met=true;addKnown(cid);
  logRel(cid,UT('wsex.log',{p:wsName(O.r),q:p.q,t:T}));pushNews(NEWS('wsex.sign',{n:nameOf(cid),p:wsName(O.r)}));
  UI.showInfo(UT('wsex.pick.t',{a:nameOf(cid)}),portraitHtml(cid,56)+'<div class="notice" style="margin-top:6px">'+esc(UT('wsex.signed',{n:nameOf(cid),p:wsName(O.r),q:p.q,t:T}))+'</div><button class="pixel-btn btn-sm" data-act="reqDone" style="margin-top:6px">'+UT('cm.ok')+'</button>');
  sfx.coin();UI.render();refreshSheet();
};
/** 每旬在店頭零售之前交外銷的貨。回傳這一旬外銷的收入。 */
function wsexTick(log){
  if(!wsOn())return 0;
  const W=G.ws,X=WSX(),sp=G.family.spouse,q=sp?wsTalent(sp).craft/100:0.5;let rev=0;
  W.ex=wsexList().filter(o=>{
    const n=npc(o.cid),l=W.lines.find(x=>x.r===o.r),ok=n&&l&&alive(o.cid)&&n.cityId===G.cityId&&!n.hired&&!jailed(n)&&!isEnemy(o.cid);
    if(!ok){const t=NEWS('wsex.broken',{n:nameOf(o.cid)});pushNews(t);log.push(t);wsTmpGone(o,log);return false}
    if(G.turn<o.start)return true;
    const s=Math.min(l.st||0,o.q);l.st-=s;rev+=s*o.u;l.fame+=s*o.u*q;o.done=(o.done||0)+s;o.lastGive=s;o.lastShort=o.q-s;
    if(s<o.q){const r=R(o.cid);setAff(r,Math.max(0,(r.aff||0)-X.shortAff));const t=NEWS('wsex.short',{n:nameOf(o.cid),p:wsName(o.r),a:X.shortAff});pushNews(t);log.push(t)}
    o.left--;
    if(o.left<=0){const t=NEWS('wsex.end',{n:nameOf(o.cid),p:wsName(o.r)});pushNews(t);log.push(t);wsTmpGone(o,log);return false}
    return true;
  });
  rev=Math.round(rev);
  if(rev>0){G.silver+=rev;W.revQ=(W.revQ||0)+rev}
  W.exRev=rev;return rev;
}
{const _t=wsTurn;wsTurn=function(log){
  let ex=0;try{if(wsOn()&&!G.ws.halt)ex=wsexTick(log)}catch(e){console.error(e)}
  const r=_t.apply(this,arguments);
  try{if(wsOn()&&G.ws.last){G.ws.last.ex=ex;if(ex>0){G.ws.last.rev+=ex;G.ws.last.net+=ex;if(TURNRP)TURNRP.wsRev=(TURNRP.wsRev||0)+ex}}}catch(e){console.error(e)}
  return r}}
/** 工房視窗：外銷單列在求批單後面。 */
function wsexHtml(){
  const L=wsexList();if(!L.length&&!wsexLines().length)return '';
  let h='<div class="card"><b class="small">'+UT('wsex.sec')+'</b>';
  h+=L.length?L.map(o=>wsexRowHtml(o)).join(''):'<div class="tiny muted" style="margin-top:3px">'+UT('wsex.empty')+'</div>';
  return h+'</div>';
}
{const _s=SHEETS.workshop;SHEETS.workshop=function(){const d=_s.apply(this,arguments);if(wsOn()){const x=wsexHtml();if(x){const i=d.html.indexOf('<div class="card"><b class="small">'+UT('ws.sec.staff'));if(i>=0)d.html=d.html.slice(0,i)+x+d.html.slice(i)}}return d}}

/* ---------- 原料急售 ---------- */
function wsLotTick(log){
  if(!wsOn()||G.ws.halt||G.ws.lv<2||G.ws.lot)return;
  const W=G.ws,P=WSL();
  if(W.lotT!=null&&G.turn-W.lotT<P.cd)return;
  if(!chance(P.p))return;
  const B=cityNpcs(G.cityId,'broker').filter(n=>alive(n.cid)&&!n.hired&&!jailed(n)&&!isEnemy(n.cid)&&R(n.cid).met&&(R(n.cid).aff||0)>=P.aff);
  const need=wsNeedGoods(),ks=Object.keys(need);
  if(!B.length||!ks.length)return;
  const n=pick(B),k=pick(ks),q=Math.max(5,Math.round(need[k]*rint(P.turns[0],P.turns[1])));
  const u=Math.max(1,Math.round(COMM_MAP[k].base*(P.price[0]+rnd()*(P.price[1]-P.price[0]))*10)/10);
  W.lot={cid:n.cid,k,q,u,turn:G.turn};W.lotT=G.turn;
  queueFaceEvent({type:'wsLot',cid:n.cid,turn:G.turn});
}
{const _t=wsTurn;wsTurn=function(log){const r=_t.apply(this,arguments);try{wsLotTick(log)}catch(e){console.error(e)}return r}}
FACE_TITLE.wsLot='wsLot.title';
FACE_EXT.wsLot=(e,name)=>{
  const L=wsOn()&&G.ws.lot;if(!L||L.cid!==e.cid||L.turn!==e.turn)return null;
  const tot=Math.round(L.q*L.u);
  return {line:TX('wsLot.line',{g:xName(L.k)}),effect:UT('wsLot.eff',{g:xName(L.k),q:L.q,u:fmt1(L.u),a:fmt(tot)}),
    buttons:'<div class="grid2"><button class="pixel-btn btn-sm btn-gold" data-act="wsLotOk">'+UT('wsLot.yes',{a:fmt(tot)})+'</button><button class="pixel-btn btn-sm" data-act="wsLotNo">'+UT('wsLot.no')+'</button></div>'};
};
ACT.wsLotOk=()=>{
  const L=wsOn()&&G.ws.lot;if(!L){UI.hideInfo();return}
  const room=Math.max(0,wsCapacity()-wsUsed()),q=Math.min(L.q,room);
  if(q<=0){toast(MSG('wsLot.full'));return}
  const cost=Math.round(q*L.u);
  G.ws.raw[L.k]=(G.ws.raw[L.k]||0)+q;payPublic('cost:wsBuy',cost);G.ws.lot=null;
  logRel(L.cid,UT('wsLot.log',{g:xName(L.k),q}));
  toast(MSG(q<L.q?'wsLot.part':'wsLot.done',{g:xName(L.k),q,a:fmt(cost),b:L.q-q}),4800);sfx.coin();UI.hideInfo();UI.render();refreshSheet();
};
ACT.wsLotNo=()=>{if(wsOn())G.ws.lot=null;sfx.tap();UI.hideInfo()};
/* 沒回應的急售：下一旬作廢 */
{const _t=wsTurn;wsTurn=function(log){if(wsOn()&&G.ws.lot&&G.ws.lot.turn<G.turn)G.ws.lot=null;return _t.apply(this,arguments)}}

/* ---------- 外銷單的短工（第四百五十七節） ----------
 * 有名物外銷單才能雇，一張單對應那樣名物的產線，每張最多 tmp.max 人；每人產量 tmp.hand、每旬工錢 tmp.wage（工房開銷）。
 * 不算粗製、不佔場地、不扣店裡的手代；工房停擺時暫停、不收錢；單子期滿或中斷自動離開。o.tmp＝人數。 */
const WSTMP=()=>WSX().tmp;
/** 這條產線上的短工產量（人手數）。 */
function wsTmpHands(r){return wsexList().filter(o=>o.r===r).reduce((a,o)=>a+(o.tmp||0),0)*WSTMP().hand}
/** 這一旬短工的工錢（停擺時 wsTurn 不會走到開銷，自然不收錢）。 */
function wsTmpWage(){return wsexList().reduce((a,o)=>a+(o.tmp||0),0)*WSTMP().wage}
function wsTmpGone(o,log){if(!(o.tmp>0))return;const t=NEWS('wsex.tmpGone',{p:wsName(o.r),n:o.tmp});pushNews(t);if(log)log.push(t);o.tmp=0}
/** 工房視窗裡的一張外銷單：剩幾旬、上旬做了／交了幾件、短工增減。 */
function wsexRowHtml(o){
  const l=G.ws.lines.find(x=>x.r===o.r),M=WSTMP(),n=o.tmp||0,i=wsexList().indexOf(o);
  let h='<div style="border-top:1px dashed #d8ccb2;margin-top:4px;padding-top:4px"><div class="tiny">'+UT('wsex.row',{n:esc(nameOf(o.cid)),p:esc(wsName(o.r)),q:o.q,t:o.left})+'</div>';
  if(o.lastGive!=null)h+='<div class="tiny muted">'+UT('wsex.last',{m:l?l.made||0:0,g:o.lastGive})+(o.lastShort>0?' <b style="color:#b3261e">'+UT('wsex.lastShort',{s:o.lastShort})+'</b>':'')+'</div>';
  h+='<div class="row" style="margin-top:3px"><span class="tiny">'+UT('wsex.tmp',{n,a:fmt(n*M.wage)})+'</span><span>'
    +'<button class="pixel-btn btn-sm" data-act="wsexTmp" data-i="'+i+'" data-d="-1" '+(n<=0?'disabled':'')+'>－</button> '
    +'<button class="pixel-btn btn-sm btn-gold" data-act="wsexTmp" data-i="'+i+'" data-d="1" '+(n>=M.max?'disabled':'')+'>＋</button></span></div>';
  return h+'</div>';
}
ACT.wsexTmp=el=>{const o=wsexList()[+el.dataset.i];if(!o)return;o.tmp=clamp((o.tmp||0)+(+el.dataset.d),0,WSTMP().max);sfx.tap();refreshSheet()};

