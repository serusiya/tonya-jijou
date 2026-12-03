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
 *  - 價錢：當旬產地價加一成運費，到貨時付現款；付不出那一旬不收，連兩旬付不出就斷線。倉位不夠只收放得下的。奢侈品不送。
 *  - 遇險約為委託採買的三分之一（看船長、飛腳的膽識），出事那一旬的貨沒了、不付錢。產地地區的大口買付月份只送一半；凶作減半，豐產便宜。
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
  pushNews(NEWS('dl.buildN',{f:moveYago(),c:ct.name}));
  save();return {ok:true,msg:MSG('dl.built',{c:ct.name,n:O.wait})};
}
/** 這一旬送貨。 */
function dlDeliver(log){
  const D=dlS(),O=DLO(),ct=CITY(D.city);if(!ct)return;
  const cap=G.emps.find(e=>e.id===D.capt),cour=G.emps.find(e=>e.id===D.cour),R0=dlRoute(ct);
  if(!cap||!cour)return;
  const goods=dlGoods(ct);
  if(!goods.length){const t=NEWS('dl.noGoods',{c:ct.name});pushNews(t);log.push(t);return}
  const cs=statsOfEmp(cour).commerce_skill;
  const its=goods.map(n=>{const c=COMM_MAP[n],si=originSupplyIndex(ct.id,n,G.year,G.month),pf=clamp(0.80-0.30*cs/100,0.5,0.95)*originSupplyPrice(si);return {n,c,si,pf,unit:c.base*pf*(1+O.freight)}});
  makeVoyageMix(its);
  let load=O.load;if(buyoutActive(ct.region_id,G.year,G.month,G.cycle))load*=O.buyout;   // 產地地區的大口買付：只送一半
  let room=Math.max(0,invCap()-invUsed()-pendingQty());
  its.sort((a,b)=>b.w-a.w).forEach(x=>{const av=originStockAvail(ct,x.n);x.q=Math.max(0,Math.min(room,av,Math.floor(load*x.w*CAP_SEA*(x.si<0.75?O.famine:1))));room-=x.q});   // 凶作份量減半；從共用產地存貨扣（第三百八十三、四百零五節）
  const L=its.filter(x=>x.q>0);if(!L.length){const t=NEWS('dl.full',{c:ct.name});pushNews(t);log.push(t);return}
  L.forEach(x=>originStockTake(ct,x.n,x.q));
  const risk=clamp((voyRisk(cap,R0.d,'sea')+(R0.inland?voyRisk(cour,1,'land'):0))*O.risk*mtyRiskMul(),0,0.5);
  const what=L.map(x=>UT('dl.item',{g:x.c.short,q:x.q})).join(NAMES_SEP);
  if(chance(risk)){
    D.last={t:G.turn,lost:true,what};const t=NEWS('dl.wreck',{c:ct.name,w:what});pushNews(t);log.push(t);
    lossNote('cargo',L.reduce((a,x)=>a+x.q*marketQuote(x.n),0));return;
  }
  const cost=Math.round(L.reduce((a,x)=>a+x.q*x.unit,0));
  if(G.silver<cost){
    D.miss=(D.miss||0)+1;D.last={t:G.turn,unpaid:true,what,cost};
    if(D.miss>=O.failMax){dlEnd('unpaid',log);return}
    const t=NEWS('dl.unpaid',{c:ct.name,a:fmt(cost)});pushNews(t);log.push(t);return;
  }
  payPublic('spend.dlineGoods',cost);D.miss=0;
  L.forEach(x=>{addStock(x.n,x.q,x.unit);stockAdd(x.n,x.q,false)});
  D.last={t:G.turn,what,cost};D.lastT=G.turn;
  const t=NEWS('dl.arrive',{c:ct.name,w:what,a:fmt(cost)});log.push(t);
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
    h+=M.seats.length?M.seats.map((c,i)=>mtyPerson(c,UT('mty.seatTag',{a:Math.round(R(c).aff)}),mtyLine(M,'seat'+i,'mty.seat'))).join(''):'<div class="notice tiny">'+UT('mty.noSeats')+'</div>';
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


