'use strict';
/* ★檔案總覽：市場與時間推進
 * - 價格：priceNow＝基準價×城市係數×季節×(近 N 旬需求/近 N 旬總出貨)^α，N＝必需品 3、一般 6、奢侈品 9×事件；總出貨＝同業實際出貨（含隨機超賣）＋我方出貨。
 * - 買賣：buyGoods（下單、隔旬到貨、每旬上限）、sellGoods（出貨）、autoShip 在 14_ui.js。
 * - 公會：evalCartel（配額與偷跑）；riotTick（主食鹽價過高→打毀）；EVENTS 隨機事件。
 * - 同業：marketShares/msTick（本城同業市佔率）。
 * - 商路：只有委託採買（21_trade.js〔voyage〕）；這裡留距離 distTurns、陸海路判定 canSea/canLand、單趟運量 capOf 與歸來推進 shipsTick。
 * - advanceTurn：每旬推進的唯一入口（順序很重要，詳見該函式註解）。 */
/* ======================= 11_market 市場：以量控價、株仲間、打毀、損耗、商路、旬推進 ======================= */
/** 必需品的遊戲單位：一件的價值是原資料的 ODDS.staple.unit 倍（基準價放大；第二百七十四節）。只在載入時乘一次。 */
COMM.forEach(c=>{if(c.staple&&!c.unitMul){c.unitMul=ODDS.staple.unit;c.base*=c.unitMul}});
/** 打毀指標：白米與粗鹽（資料檔標籤 riot）。 */
const RIOT_ALL=COMM.filter(c=>commTag(c,'riot')).map(c=>c.name);
/** 本局的打毀指標：白米加粗鹽；醬漬問屋的局是白米加味噌（第三百零二節）。 */
const riotKeys=()=>RIOT_ALL.filter(n=>COMM_MAP[n].sys!==absentSys());
/** 節慶相關貨物，節慶當旬需求兩倍半（資料檔標籤 fest：菜籽油、米麴、鯨油、棉布、錦緞；ODDS.fest.hot）。 */
const festHot=c=>commTag(c,'fest');

/** 主角駐節城市。 */
const homeCity=()=>CITY(G.cityId);
/** 城市目前人口；本店駐節城採存檔中的動態人口，其他城市維持資料表人口。 */
const cityPop=city=>G&&city&&city.id===G.cityId&&Number.isFinite(G.cityPopulation)?G.cityPopulation:(parseInt(city&&city.population,10)||0);
/** 某城對某物品的每旬需求量（依人口，必需品權重高、奢侈品低）。 */
function cityD(city,c){
  const S=ODDS.staple,w=c.staple?S.demand/S.unit:c.luxury?0.06:0.25,mn=c.staple?S.min:c.luxury?6:20;   // 必需品：需求按原單位 0.75，換成新單位（一件 1.5 倍）的件數
  return Math.max(mn,Math.round(cityPop(city)/1000*w));
}
/** 城市物產：資料表原有物產＋本局新增的產地（G.devProd，存檔）。城市資料表不可直接改，以免同頁新局被上一局污染。所有讀物產的地方都用它（開局選城除外）。 */
function cityProdsBase(ct){const b=cityRaw(ct);const d=(G&&G.devProd||[]).filter(x=>x.cityId===ct.id&&!b.includes(x.name)).map(x=>x.name);return d.length?b.concat(d):b}
/** 加上國中物卸留期間臨時出產的貨（28_relations.js〔regfavor4〕）。 */
function cityProds(ct){const b=cityProdsBase(ct),u=(G&&G.unloads)?unloadProds(ct.id).filter(n=>!b.includes(n)):[];return u.length?b.concat(u):b}
/** 某城是否為某貨的新增產地。 */
const isDevProd=(ct,name)=>!!(G&&G.devProd||[]).some(x=>x.cityId===ct.id&&x.name===name);
/** 本局新增的城史（新產地等）。 */
const cityHistExtra=ct=>(G&&G.cityHist&&G.cityHist[ct.id])||[];
/** 每年一月上旬：一定機率在隨機城市新增一項本業貨的產地（產地越少的貨越容易抽中；不限到不到得了；排除本店所在城與已產者）。 */
function newProdTick(log){
  if(!roll('newProd'))return;
  const L=ownComms().map(c=>{const cs=CITIES.filter(ct=>ct.id!==G.cityId&&!cityProds(ct).includes(c.name));return {c,cs,w:1/(CITIES.filter(ct=>cityProds(ct).includes(c.name)).length+1)}}).filter(x=>x.cs.length);
  if(!L.length)return;
  let x=rnd()*L.reduce((a,o)=>a+o.w,0),o=L[0];for(const it of L){x-=it.w;if(x<=0){o=it;break}}
  const ct=pick(o.cs);G.devProd=G.devProd||[];G.devProd.push({cityId:ct.id,name:o.c.name,year:G.year});
  G.cityHist=G.cityHist||{};(G.cityHist[ct.id]=G.cityHist[ct.id]||[]).push({year:G.year,title:NEWS('cityHist.newProd',{n:o.c.short})});
  const t=NEWS('newProd',{city:ct.name,name:o.c.short});pushNews(t);log.push(t);
}
/** 京畿名產（第四百三十九節）：每兩年正月，在本局京畿物產最少的城新增一項京畿各城都還沒有的貨（奢侈品約六成、基準價 30 兩以上的一般品約四成，全國產地越少越容易抽中）；
 *  本店在京畿時不新增本業貨。拿到京商名號後停止，京畿什麼都有產了也停。狀態 G.kinaiP{next}；新增的產地記進 G.devProd（kinai:true）。數值 ODDS.kinaiProd。 */
function kinaiProdTick(log){
  if(G.kyoTitle)return;   // 拿到京商名號（帝都獻上交滿五組、可遷入京畿）後就不再新增；已新增的保留
  const O=ODDS.kinaiProd;G.kinaiP=G.kinaiP||{next:G.year+(G.year%O.every?O.every-G.year%O.every:O.every)};   // 逢偶數年
  if(G.year<G.kinaiP.next)return;G.kinaiP.next=G.year+O.every;
  const K=CITIES.filter(ct=>ct.region_id==='reg_central');if(!K.length)return;
  const inK=new Set();K.forEach(ct=>cityProds(ct).forEach(n=>inK.add(n)));
  const ab=absentSys(),pool=COMM.filter(c=>c.sys!==ab&&!inK.has(c.name)&&(c.luxury||c.base/(c.unitMul||1)>=O.minBase));   // 一般品看原資料的基準價（必需品已乘遊戲單位倍數）
  const lux=pool.filter(c=>c.luxury),gen=pool.filter(c=>!c.luxury),L=lux.length&&(!gen.length||chance(O.lux))?lux:gen;if(!L.length)return;
  const W=L.map(c=>({c,w:1/(CITIES.filter(ct=>cityProds(ct).includes(c.name)).length+1)}));
  let x=rnd()*W.reduce((a,o)=>a+o.w,0),c=W[0].c;for(const it of W){x-=it.w;if(x<=0){c=it.c;break}}
  const cs=K.filter(ct=>!(ct.id===G.cityId&&c.sys===G.sysKey));if(!cs.length)return;   // 本店城不產本業貨
  const lo=Math.min(...cs.map(ct=>cityProds(ct).length)),ct=pick(cs.filter(t=>cityProds(t).length===lo));
  G.devProd=G.devProd||[];G.devProd.push({cityId:ct.id,name:c.name,year:G.year,kinai:true});
  G.cityHist=G.cityHist||{};(G.cityHist[ct.id]=G.cityHist[ct.id]||[]).push({year:G.year,title:NEWS('cityHist.newProd',{n:c.short})});
  const t=NEWS('kinai.prod',{city:ct.name,name:c.short});pushNews(t);log.push(t);
}
{const _n=newProdTick;newProdTick=function(log){const r=_n.apply(this,arguments);try{kinaiProdTick(log)}catch(e){console.error(e)}return r}}
/** 城市價格係數：固定雜訊、產地便宜（×0.8）、大城偏貴（×1.08）。 */
function cityMod(city,c){
  const noise=0.92+0.16*seeded(city.id+c.id)();
  let m=noise;
  if(cityProds(city).includes(c.name))m*=0.8;                         // 產地便宜（含新增產地）
  else if(city.type==='admin')m*=1.08;               // 消費大城偏貴
  return m;
}
/** 物品目前季節係數。 */
function seasonCoef(c){return (SEASON_COEF[c.sys]||SEASON_COEF.timber)[season()]}
/** 本城今天是否正逢節慶。 */
function festActive(){
  const f=homeCity().special_festival;
  return !!(f&&f.month===G.month&&f.cycle===G.cycle);
}
/** 節慶需求倍率：本城節慶那一旬，所有貨物需求兩倍；酒、油、布料等節慶相關貨物兩倍半（ODDS.fest）。 */
const festMult=c=>festActive()?(festHot(c)?ODDS.fest.hot:ODDS.fest.all):1;
/** 本期供給比例：維持依難度為各家穩定供應量的 105%／100%／90%，減供為七成。 */
const policySupplyRatio=()=>cartelPolicy()==='normal'?normalRatioNow():ODDS.guildPolicy.restrictRatio;
/** 本局難度（easy／normal／hard；舊存檔沒有時為 hard，照原本的九成）。 */
const diffNow=()=>(G&&ODDS.guildPolicy.diffNormal[G.diff])?G.diff:'hard';
/** 維持期的比例：依難度（第二百八十二節）。 */
const normalRatioNow=()=>ODDS.guildPolicy.diffNormal[diffNow()];
/** 本期有效配額：協議會員依自己的穩定供貨線乘本期比例；未參加協議者沒有上限，預設仍照穩定供貨線出貨。 */
const quotaOf=name=>isGoyo(name)?0:sakeBanned(name)?0:monoItem(name)?supplyLine(name):guildMember()?Math.max(0,Math.round(supplyLine(name)*policySupplyRatio())):supplyLine(name);   // 專賣的貨不適用協議配額

/** 建立各物品市場資料（需求、供給、事件倍率、進貨壓力）與開局庫存。 */
function initMarket(){
  const city=homeCity();
  const names=new Set(commsOfSys(G.sysKey).map(c=>c.name));riotKeys().forEach(k=>names.add(k));
  names.forEach(n=>{G.mk[n]={D:cityD(city,COMM_MAP[n]),so:0,ev:1,shipped:0,hist:[],price:0,quote:0,quoteBase:0,quoteRelief:0,lastClose:0,close:null,closeBase:null,closeRelief:null,press:1,depPast:[],depTotal:0,depKnown:0,depDapan:0}});
  refreshMarket(true);
  // 開局庫存
  commsOfSys(G.sysKey).filter(c=>tradeOK(c.name)).forEach(c=>stockAdd(c.name,Math.max(2,Math.round(G.mk[c.name].D*0.18)),true));   // 未許可的貨沒有開局庫存；開局庫存視為向大盤取得
}
/** 本業物品清單。 */
const ownComms=()=>commsOfSys(G.sysKey);
/** 相場上買賣的貨：本業＋帝都御用品（35_late_game.js〔kenjo〕，第三百三十四節）。協議、市佔、穩定供貨仍只看本業（ownComms）。 */
const mkComms=()=>ownComms().concat(goyoComms());
const mkTrade=()=>tradeComms().concat(goyoComms());
/** 目前庫存總量。 */
const xinvQty=()=>Object.values(G.xinv||{}).reduce((a,b)=>a+b,0);
const invUsed=()=>Object.values(G.inv).reduce((a,b)=>a+b,0)+xinvQty()+lodgeQty();   // 朋友寄放的貨也佔倉位（28_relations.js〔friends〕）
/** 庫存來源帳：known 是來源已知的庫存，dapan 是其中由大盤進貨的庫存；舊存檔既有庫存保持來源不明。 */
function stockSource(name){
  G.stockSource=G.stockSource||{};const have=Math.max(0,G.inv[name]||0),s=G.stockSource[name]||(G.stockSource[name]={known:0,dapan:0});
  s.known=clamp(Number(s.known)||0,0,have);s.dapan=clamp(Number(s.dapan)||0,0,s.known);return s;
}
/** 已知來源的貨物入庫；fromDapan 只有向大盤下單到貨時為 true。 */
function stockAdd(name,qty,fromDapan){
  qty=Math.max(0,Number(qty)||0);if(!(qty>0))return 0;
  const s=stockSource(name);G.inv[name]=(G.inv[name]||0)+qty;s.known+=qty;if(fromDapan)s.dapan+=qty;return qty;
}
/** 按混合庫存比例扣貨；市場出貨時一併記錄其中可辨識與大盤來源的數量。 */
function stockTake(name,qty,asShipment){
  const have=Math.max(0,G.inv[name]||0);qty=Math.min(have,Math.max(0,Number(qty)||0));if(!(qty>0))return {qty:0,known:0,dapan:0};
  const s=stockSource(name),known=qty*s.known/have,dapan=qty*s.dapan/have;
  G.inv[name]=have-qty;s.known=Math.max(0,s.known-known);s.dapan=Math.max(0,s.dapan-dapan);
  if(asShipment&&G.mk[name]){const m=G.mk[name];m.depTotal=(m.depTotal||0)+qty;m.depKnown=(m.depKnown||0)+known;m.depDapan=(m.depDapan||0)+dapan}
  return {qty,known,dapan};
}
/** 單項近九旬出貨來源占比。來源不明的舊庫存出貨不進入比值，coverage 顯示可辨識比例。 */
function itemDapanDependency(name){
  const R=ODDS.dapanDependency,P=((G.mk[name]&&G.mk[name].depPast)||[]).slice(-R.win),total=P.reduce((a,x)=>a+(x.total||0),0),known=P.reduce((a,x)=>a+(x.known||0),0),dapan=P.reduce((a,x)=>a+(x.dapan||0),0);
  return {value:known>0?clamp(dapan/known,0,1):null,total,known,dapan,coverage:total>0?known/total:0,turns:P.length,ready:P.length>=R.win&&known>0&&(!total||known/total>=R.knownMin)};
}
/** 全品項大盤依賴度：各品近九旬的大盤來源出貨，以固定基準價額加權。 */
function dapanDependency(){
  const R=ODDS.dapanDependency;let total=0,known=0,dapan=0,turns=R.win;
  ownComms().forEach(c=>{const x=itemDapanDependency(c.name),p=c.base;total+=p*x.total;known+=p*x.known;dapan+=p*x.dapan;turns=Math.min(turns,x.turns)});
  const coverage=total>0?known/total:0;return {value:known>0?clamp(dapan/known,0,1):null,total,known,dapan,coverage,turns,ready:turns>=R.win&&known>0&&coverage>=R.knownMin};
}
/** 倉庫總容量。 */
const invCap=()=>G.wh.n*G.wh.cap;
/* 訂單上限（原「單項庫存上限」）：約為本城需求的 5～10 倍（越耐放倍數越高，易腐品 5 倍）。
   第三百五十一節起只用來決定一張訂單的件數（軍需大單、上貢、官府小單、掛賣、注文）與大盤進貨壓力；玩家倉庫不再限制每項貨的存量，只看倉庫總容量。 */
/** 單項庫存上限倍率（需求的 5～10 倍；易腐的更低）。 */
function capMult(name){return clamp(10-COMM_MAP[name].decay*200,5,10)}
/** 某物品庫存上限＝本城需求×倍率。 */
function itemCap(name){const m=G.mk[name];return Math.max(5,Math.round((m?m.D:cityD(homeCity(),COMM_MAP[name]))*capMult(name)))}
/** 某物品已向大盤下單、尚未到貨的數量。委任採買的品項與數量在歸來時才決定，不列入。 */
const itemOnOrder=name=>(G.orders||[]).filter(o=>o.name===name).reduce((a,o)=>a+o.qty,0);
/** 某物品還能再放多少（同時受單項上限與倉庫容量限制）。 */
const itemRoom=name=>Math.max(0,invCap()-invUsed()-pendingQty());   // 只看倉庫總容量（第三百五十一節）

/** 本旬有效需求（含節慶與市佔率係數）。 */
/** 奢侈品需求冷熱倍率：久無買家時極低，大單湧入時暴增；非奢侈品或舊存檔為 1。 */
const luxMult=(c,m)=>{if(!c.luxury||!m.lux)return 1;const L=ODDS.lux;return m.lux.ph==='dry'?L.dryMult:m.lux.ph==='burst'?m.lux.mul:1};
const demandEff=(c,m,noLux)=>m.D*festMult(c)*fastMult(c)*daimyoMult(c)*sumoMult(c)*wifeMult(c)*(c.sys===G.sysKey?shareFactor():1)*(noLux?1:luxMult(c,m));
/** 本旬同業有效供給；維持／減供的九成／七成目標已在 rivalSupply 計入，不再另外重複折減。 */
const supplyEff=(c,m)=>m.so;
/** 本旬可售上限（超量退貨）：max(穩定供貨線, 當旬有效需求 × ODDS.shipReturn.mult − 同業實際出貨)。 */
function shipCap(name){
  const c=COMM_MAP[name],m=G&&G.mk&&G.mk[name];
  if(!c||!m)return Infinity;
  const goyo=typeof isGoyo==='function'&&isGoyo(name);
  const floor=c.luxury||goyo?0:supplyLine(name);
  const room=Math.max(0,Math.round(demandEff(c,m)*ODDS.shipReturn.mult-supplyEff(c,m)));
  return Math.max(floor,room);
}
/** 收市價視窗旬數：必需品三旬、一般貨六旬、奢侈品九旬（ODDS.priceWin）。 */
const priceWin=c=>(c&&ODDS.priceWin[c.kind])||ODDS.priceWin.normal;
/** 前（視窗旬數−1）旬的需求/同業供給/我方出貨紀錄（舊存檔或開局缺資料時，以基準值補齊）。 */
function pastOf(m,c){
  if(m.past&&m.past.length)return m.past;
  return Array.from({length:priceWin(c)-1},()=>({d:m.D,d0:m.D,so:m.D*ODDS.rivalShip.base,my:0}));
}
/** 以指定的「本旬市場總出貨」試算收市價；視窗內前幾旬仍沿用真實紀錄。 */
function priceAtSupply(name,currentSupply,noLux){
  const c=COMM_MAP[name],m=G.mk[name],P=pastOf(m,c);
  const Dw=demandEff(c,m,noLux)+P.reduce((a,x)=>a+(noLux&&x.d0!==undefined?x.d0:x.d),0);
  const Sw=Math.max(0,currentSupply)+P.reduce((a,x)=>a+x.so+x.my,0);
  const ratio=Dw/Math.max(1,Sw);
  const p=c.base*cityMod(homeCity(),c)*seasonCoef(c)*Math.pow(ratio,c.alpha)*m.ev;
  return clamp(p,c.base*0.25,c.base*5);
}
/** 【核心定價】市價＝基準×城市係數×季節×(近 N 旬需求÷近 N 旬總出貨)^α（N 見 priceWin）×事件倍率；總出貨＝同業實際出貨＋我方出貨（含 ship）；限制在基準價 0.25～5 倍。 */
function priceNow(name,ship,noLux){return priceAtSupply(name,supplyEff(COMM_MAP[name],G.mk[name])+ship,noLux)}
/** 預估收市價範圍：你照拉霸出貨 ship；同業照本期方針的配額，只出到下限（七成，貨少價高）到出滿上限（維持十成、減供一點一倍，貨多價低）。不計超賣。回傳 [低, 高]。 */
function closeRange(name,ship){
  shareFactor();
  const m=G.mk[name],sh=(G.share&&G.share.me)||0,R=ODDS.rivalShip;
  const rivalQuota=m.D*(tradeOK(name)?Math.max(0,1-sh):1)*policySupplyRatio(),hi=cartelPolicy()==='normal'?1:R.hi;   // 跟 rivalSupply 一致：沒有交易許可的貨，同業照全城需求出（第二百四十九節）
  return [priceAtSupply(name,rivalQuota*hi+ship,false),priceAtSupply(name,rivalQuota*R.lo+ship,false)];
}
/** 參考出貨量（需求的 30%），用於打毀指數與行情指數。 */
const refShip=name=>G.mk[name].D*0.3;
/** 收市價試算：依本旬最終出貨量計算；只供旬末結算與內部風險判定，不是本旬公開牌價。 */
function marketIndex(name,noLux){return priceNow(name,0,noLux)}
/** 本旬公開牌價：由上一旬收市價決定，整旬固定。noLux＝不計奢侈品冷熱的進貨牌價。 */
function marketQuote(name,noLux){
  const m=G.mk[name],v=noLux?m.quoteBase:m.quote;
  return Number.isFinite(v)&&v>0?v:(Number.isFinite(m.price)&&m.price>0?m.price:marketIndex(name,noLux));
}
/** 大盤牌價地板：必需品／一般品／奢侈品分別按固定基準價計算。 */
function marketFloor(name){const c=COMM_MAP[name],f=ODDS.marketFloor;return c.base*(f[c.kind]||1)}
const floorQuote=(name,p)=>Math.max(marketFloor(name),p);
/** 剔除災情事件倍率的收市試算，供「緊急御免」沿用災前進貨基準。 */
function reliefIndex(name,ship){const m=G.mk[name],ev=m.ev;m.ev=1;try{return priceNow(name,ship,true)}finally{m.ev=ev}}
/** 本旬緊急御免基準：同樣在上一旬收市時鎖定，但不含災情事件倍率。 */
function reliefQuote(name){const m=G.mk[name];return m.quoteRelief>0?m.quoteRelief:marketQuote(name,true)}
/** 參考行情（非本業主食用於打毀指標）：假設視窗內我方每旬至少出貨參考量（需求的 30%）。 */
function refIndex(name){
  const m=G.mk[name],ref=refShip(name);
  return priceNow(name,ref+pastOf(m,COMM_MAP[name]).reduce((a,x)=>a+Math.max(0,ref-x.my),0));
}
/** 奢侈品冷熱循環：暖身期（行情正常）→久無買家（需求極低，可達數年）→大單湧入（約兩旬，倍數隨冷清長度而增）→再度冷清。 */
function luxTick(c,m,first){
  const L=ODDS.lux;
  if(!m.lux){m.lux={ph:'warm',t:L.warmMin+Math.floor(rnd()*(L.warmMax-L.warmMin+1)),L:0};return}
  if(first)return;
  const X=m.lux;X.t--;
  if(X.t>0)return;
  const own=c.sys===G.sysKey;
  if(X.ph==='burst'||X.ph==='warm'){
    X.ph='dry';X.L=L.dryMin+Math.floor(rnd()*(L.dryMax-L.dryMin+1));X.t=X.L;X.mul=1;
    if(own&&chance(L.news)){const t=NEWS('luxDry',{name:c.short});pushNews(t)}
  }else{
    X.ph='burst';X.t=L.burstT;X.mul=clamp(X.L/L.mulDiv,L.mulMin,L.mulMax);
    if(own&&chance(L.news)){const t=NEWS('luxBurst',{name:c.short});pushNews(t)}
  }
}
/** 本旬同業實際出貨量：
 *  - 本業：各家依自己的市占供應量，維持取九成、減供取七成；不會因玩家少出貨而自動補足。
 *  - 維持時出貨大多趨近九成目標；減供時沿用較寬的均勻波動。各家通常不超過目標，偶發超賣才越線。
 *  - 非本業參考行情仍沿用需求×0.58 的基準供給。 */
function rivalSupply(c,m,first){
  const R=ODDS.rivalShip,own=c.sys===G.sysKey,normal=own&&cartelPolicy()==='normal',rv=rivalsHere();
  if(own&&(monoItem(c.name)||sakeBanned(c.name)))return 0;
  if(isGoyo(c.name))return Math.round(m.D*R.base*(0.95+rnd()*0.1));   // 御用品：他行問屋的基準供給，不超賣、不參加協議   // 禁酒令：本城同業也不能出清酒（34_industry.js〔sake〕）                // 專賣株：本城同業與零星商家都不能出這項貨（29_favors.js〔favor8〕）
  if(own)shareFactor();
  const shares=own?G.share:marketShares(),sc=shares.rows;
  const rivalShare=own&&tradeOK(c.name)?Math.max(0,1-(shares.me||0)-dpGapAdd()):1;   // 停貨流失不讓同業多出貨（第四百五十二節）   // 你沒有交易許可的貨，同業補上你的份，照全城需求出貨（第二百四十九節）
  const base=own?m.D*rivalShare*policySupplyRatio():m.D*R.base;
  if(!rv.length)return Math.round(base*(normal?1:R.lo+rnd()*(R.hi-R.lo)));
  const tot=sc.reduce((a,r)=>a+r.score,0),frac=1-R.otherShare;
  const rivalPool=own?Math.max(0.000001,sc.reduce((a,r)=>a+(r.share||0),0)+(shares.others||0)):1;
  let sum=own?base*(shares.others||0)/rivalPool*(normal?0.95+rnd()*0.05:R.lo+rnd()*(R.hi-R.lo)):base*R.otherShare*(0.95+rnd()*0.1),big=null;
  sc.forEach(r=>{
    if(suspended(npc(r.cid)))return;                // 株札暫扣：停業，不出貨（他的份額轉給你，見 supplyLine）
    if(isBekke(r.cid))return;                       // 別家是空殼：他那一份由你出（34_industry.js〔bekke〕）
    const w=own?(r.share||0)/rivalPool:(tot>0?r.score/tot:0);
    // 「維持」時仍不超過配額，但大多數同業會趨近足額出貨；「減供」沿用原本的均勻波動。
    let f=normal?1-(1-R.lo)*Math.pow(rnd(),R.normalPow):R.lo+rnd()*(R.hi-R.lo);
    f*=clamp(r.stock/0.9,0.5,normal?1:1.3);if(r.raided)f*=0.4;
    if(own&&urgeForced(r.cid))f=1/Math.max(0.01,policySupplyRatio());   // 公會長推給他的督促差事：照自己的穩定供貨線足量出貨（32_works.js〔urge〕）
    let mul=0;
    if(c.sys===G.sysKey)mul=rivalOverMul(r,c,first);                       // 本業：每家每旬 5% 挑一項超賣（違反協議配額，見 25_guild.js〔guild〕）
    else if(!first&&!r.raided&&roll('rivalShip',R.overP))mul=R.mulMin+rnd()*(R.mulMax-R.mulMin);   // 非本業（打毀指標用的主食）：照舊逐項擲
    if(mul){f=normal?Math.max(1.01,f*mul):f*mul;if(!big||mul>big.mul)big={cid:r.cid,mul}}   // 正常供應的超賣事件必定越過該店配額
    sum+=base*(own?1:frac)*w*f;
  });
  if(big&&!first&&c.sys===G.sysKey&&chance(R.news)){const t=NEWS('rivalDump',{who:nameOf(big.cid),name:c.short});pushNews(t)}
  return Math.round(sum);
}
/** 公開牌價整旬固定；事件與同業變動只影響旬末收市。price 保留為舊程式與舊存檔的相容別名。 */
function syncPrices(){
  Object.entries(G.mk).forEach(([name,m])=>{const q=m.quote>0?m.quote:(m.price>0?m.price:marketIndex(name)),qb=m.quoteBase>0?m.quoteBase:marketIndex(name,true),qr=m.quoteRelief>0?m.quoteRelief:reliefIndex(name,0),f=marketFloor(name);m.quoteFloor=q<=f;m.quote=Math.max(q,f);m.quoteBase=Math.max(qb,f);m.quoteRelief=Math.max(qr,f);m.price=m.quote});
}
/** 推進一旬、日期前進之前：算出本旬收市價，並記下有效需求、同業供給與我方出貨，供 refreshMarket 寫入視窗紀錄。
 *  （若等日期前進後才算，節慶倍率會用到下一旬的日期：節慶前一旬被記成節慶、節慶當旬反而記成平常，節慶當旬的價格因此算了兩次。） */
function snapMarket(){
  Object.entries(G.mk).forEach(([name,m])=>{
    if(sakeBanned(name)){delete m.snap;return}       // 禁酒令期間市面停賣：不記收市，也不算進人口的滿足比例
    const c=COMM_MAP[name],close=priceNow(name,m.shipped),closeBase=priceNow(name,m.shipped,true),closeRelief=reliefIndex(name,m.shipped);
    m.close=close;m.closeBase=closeBase;m.closeRelief=closeRelief;m.snap={d:demandEff(c,m),d0:demandEff(c,m,true),dn:m.D*(c.sys===G.sysKey?shareFactor():1),so:supplyEff(c,m),my:m.shipped};   // dn：平常需求（不含節慶等加倍與奢侈品冷熱），季度人口用
    m.depPast=(Array.isArray(m.depPast)?m.depPast:[]).concat([{total:m.depTotal||0,known:m.depKnown||0,dapan:m.depDapan||0}]).slice(-ODDS.dapanDependency.win);
    if(TURNRP&&(c.sys===G.sysKey||isGoyo(name))){const floor=marketFloor(name),next=Math.max(close,floor);TURNRP.market=TURNRP.market||[];TURNRP.market.push({n:c.short,quote:marketQuote(name),close,next,floored:close<=floor})}
  });
}
/** 每旬換季刷新：上旬收市成為本旬牌價，再刷新需求、事件倍率、他家供給與進貨壓力；曲線只記收市價。 */
function refreshMarket(first){
  Object.entries(G.mk).forEach(([name,m])=>{
    const c=COMM_MAP[name];
    let close=null,closeBase=null,closeRelief=null;
    const frozen=!first&&sakeBanned(name);           // 禁酒令：行情凍結在頒布前，解除後接著算
    if(!first&&!frozen){
      close=Number.isFinite(m.close)?m.close:priceNow(name,m.shipped);closeBase=Number.isFinite(m.closeBase)?m.closeBase:priceNow(name,m.shipped,true);closeRelief=Number.isFinite(m.closeRelief)?m.closeRelief:reliefIndex(name,m.shipped);
      const rec=m.snap||{d:demandEff(c,m),d0:demandEff(c,m,true),so:supplyEff(c,m),my:m.shipped};m.past=(m.past||pastOf(m,c)).concat([rec]).slice(-(priceWin(c)-1));
      const floor=marketFloor(name);m.prevQuote=marketQuote(name);m.lastClose=close;m.quoteFloor=close<=floor;m.quote=Math.max(close,floor);m.quoteBase=Math.max(closeBase,floor);m.quoteRelief=Math.max(closeRelief,floor);m.price=m.quote;
      m.hist.push(Math.round(m.quote*10)/10);if(m.hist.length>12)m.hist.shift();
    }   // 用日期前進前記下的本旬需求（snapMarket），節慶、買氣才不會錯記到前一旬
    else if(first)m.past=[];
    delete m.snap;m.close=null;m.closeBase=null;m.closeRelief=null;
    m.D=cityD(homeCity(),c);
    if(c.luxury)luxTick(c,m,first);
    m.ev=1+(m.ev-1)*(first?0:0.75);if(Math.abs(m.ev-1)<0.03)m.ev=1;
    m.so=rivalSupply(c,m,first);
    m.shipped=0;m.depTotal=0;m.depKnown=0;m.depDapan=0;
    m.press=1+((m.press||1)-1)*0.7;if(m.press<1.003)m.press=1;
    m.wcap=itemCap(name);                                         // 進貨壓力以庫存上限為基準
    if(first){const floor=marketFloor(name),q=marketIndex(name),qb=marketIndex(name,true),qr=reliefIndex(name,0);m.quoteFloor=q<=floor;m.quote=Math.max(q,floor);m.quoteBase=Math.max(qb,floor);m.quoteRelief=Math.max(qr,floor);m.price=m.quote;m.lastClose=q;m.prevQuote=m.quote;m.hist.push(Math.round(m.quote*10)/10)}
  });
}
/** 進貨價係數（相對市價）：ODDS.rivalShip.buyMult（產地直採已取消）。 */
const empBuyMult=()=>ODDS.rivalShip.buyMult*(1-bantoBonus());   // 番頭（含大番頭、臨時打工）壓低進貨價，最多 4%（第三百六十五節）
/** 大盤進貨單價＝本旬固定牌價（不計奢侈品冷熱）×進貨係數（參加協議 0.93、未參加 1），遇公會斷貨×1.4，再乘進貨壓力。 */
function unitBuyCost(name){
  const m=G.mk[name];
  let p=(reliefImportOn()&&reliefPrice(name)||marketQuote(name,true))*empBuyMult();   // 緊急御免：漲價的貨照災前價格（27_staff.js〔relief〕）
  if(G.cartel.sanction>0)p*=1.4;                                       // 聯合斷貨
  if(!guildMember())p/=ODDS.rivalShip.buyMult;                          // 未參加協議：照市價（參加者享聯合採購價）
  p*=(m.press||1);                                                     // 進貨推高大盤價
  return Math.max(p,marketFloor(name));
}
/** 畫面試算：只按本旬固定牌價估算；真正收市價與入帳在旬末出貨完畢後才揭曉。 */
function quoteSale(name,qty){
  const m=G.mk[name];const tot=m.shipped+qty;
  const p=marketQuote(name);const mult=empMult();
  return {price:p,tot,mult,revenue:Math.round(qty*p*mult),perUnit:p*mult,estimate:true};
}
/** 旬末實際結算：以本旬全部同業與我方出貨計算收市價。 */
function settleSaleQuote(name,qty){
  const m=G.mk[name],tot=m.shipped+qty,p=priceNow(name,tot),mult=empMult();
  return {price:p,tot,mult,revenue:Math.round(qty*p*mult),perUnit:p*mult};
}
/** 每旬向大盤進貨上限：參加協議者＝（本城需求×你的市佔率＋協議配額）×人手倍數；未參加者只有（本城需求×你的市佔率）×人手倍數。無條件捨去，至少 1；委託採買不受限。 */
const buyLimit=name=>{if(sakeBanned(name))return 0;if(isGoyo(name))return Math.max(1,Math.floor((G.mk[name].D||0)*ODDS.goyo.buy*buyLimitMult()));   // 御用品：沒有市佔與配額，照本城需求的固定比例
  const sh=((G.share&&G.share.me)||0.05)+suspBonus(),base=(G.mk[name].D||0)*sh+(guildMember()?quotaOf(name):0);return kyusaiBonus(name)+Math.max(1,Math.floor(base*buyLimitMult()*(reliefImportOn()?ODDS.relief.importMult:1)*(monoItem(name)?ODDS.f8.monoBuyX:1)))};   // 株札暫扣的份額、專賣株進貨上限加倍（29_favors.js〔favor8〕）
/** 本旬還能向大盤進多少。 */
const buyLeft=name=>Math.max(0,buyLimit(name)-((G.bought&&G.bought[name])||0));
/** 已下單、下一旬才到貨的總量。 */
const pendingQty=()=>(G.orders||[]).reduce((a,o)=>a+o.qty,0);
/** 向大盤『下單』：檢查每旬上限/庫存上限/倉庫容量/現款；先付款、下一旬到貨；進貨量會推高進貨價（上限 1.3 倍）。 */
function buyGoods(name,qty,manual){
  qty=Math.floor(qty);if(qty<=0)return {ok:false,msg:MSG('buyGoods.1')};   // 沒有交易許可的貨也能進貨囤著，只是不能賣（第三百一十二節）
  if(!G.orders)G.orders=[];
  if(invUsed()+pendingQty()+qty>invCap())return {ok:false,msg:MSG('buyGoods.2',{invUsed:invUsed(),pendingQty:pendingQty(),invCap:invCap()})};
  const mk=G.mk[name];
  if(qty>buyLeft(name))return {ok:false,msg:MSG('buyGoods.4',{name:COMM_MAP[name].short,buyLimit:buyLimit(name),buyLeft:buyLeft(name),mult:fmt1(buyLimitMult())})};
  const cost=Math.round(unitBuyCost(name)*qty);
  if(G.silver<cost)return {ok:false,msg:MSG('buyGoods.5',{cost:fmt(cost)})};
  G.silver-=cost;if(manual)notePublicSpend('spend.buy|'+name,cost);sfx.coin();addFame(0.05);
  G.bought=G.bought||{};G.bought[name]=(G.bought[name]||0)+qty;
  mk.press=Math.min(1.3,(mk.press||1)+0.15*qty/Math.max(1,itemCap(name)));   // 進貨量推高大盤價
  const o=G.orders.find(x=>x.name===name&&x.unit===+unitBuyCost(name).toFixed(2));
  if(o){o.qty+=qty;o.cost+=cost}else G.orders.push({name,qty,cost,unit:+unitBuyCost(name).toFixed(2)});
  return {ok:true,msg:MSG('buyGoods.6',{qty,name:COMM_MAP[name].short,cost:fmt(cost)}),cost};
}
/** 入倉前呼叫：把新進貨依數量加權，更新該貨的平均入庫價（G.avgCost）。 */
function addStock(name,q,unit){
  if(!(q>0)||!(unit>0))return;G.avgCost=G.avgCost||{};
  const have=G.inv[name]||0,prev=G.avgCost[name]>0?G.avgCost[name]:unit;
  G.avgCost[name]=+((have*prev+q*unit)/(have+q)).toFixed(2);
}
/** 某貨庫存的平均入庫價；沒有紀錄（開局庫存、舊存檔）就以目前進貨價代替。 */
const avgCostOf=name=>(G.avgCost&&G.avgCost[name]>0)?G.avgCost[name]:unitBuyCost(name);
/** 每旬開始時讓訂單到貨入倉，超出容量的退回。 */
function receiveOrders(log){
  G.arrived=[];
  (G.orders||[]).forEach(o=>{
    const room=Math.max(0,invCap()-invUsed()),q=Math.min(o.qty,room);
    if(q>0)addStock(o.name,q,o.cost/Math.max(1,o.qty));
    stockAdd(o.name,q,true);G.arrived.push({name:o.name,qty:q,cost:o.cost,lost:o.qty-q});
    overflowAdd(o.name,o.qty-q,o.cost/Math.max(1,o.qty),true);   // 放不下的：旬末看有沒有朋友代放（28_relations.js〔friends〕）
  });
  if(G.orders&&G.orders.length){const t=NEWS('receiveOrders.1',{items:G.arrived.map(a=>COMM_MAP[a.name].short+' ×'+a.qty+(a.lost?UT('arrive.lost',{n:a.lost}):'')).join(NAMES_SEP)});log.push(t);pushNews(t)}
  G.orders=[];
}
/** 出貨：扣庫存、本旬總出貨量增加（壓低市價）、入帳、增加知名度。 */
function sellGoods(name,qty){
  qty=Math.floor(qty);const have=G.inv[name]||0;
  if(qty<=0)return {ok:false,msg:MSG('sellGoods.1')};
  if(!tradeOK(name))return {ok:false,msg:tradeLockMsg(name)};
  if(sakeBanned(name))return {ok:false,msg:MSG('sake.banSell')};
  if(qty>have)return {ok:false,msg:MSG('sellGoods.2')};
  const q=settleSaleQuote(name,qty);addFame(Math.min(0.4,q.revenue/5000));
  stockTake(name,qty,true);G.silver+=q.revenue;G.mk[name].shipped+=qty;G.lastRev+=q.revenue;
  G.life.peak=Math.max(G.life.peak,G.silver);sfx.coin();
  return {ok:true,msg:MSG('sellGoods.3',{qty,q:fmt1(q.price),q2:fmt(q.revenue)}),revenue:q.revenue};
}

/* ---------- 新聞 ---------- */
/** 寫入新聞與跑馬燈。 */
function pushNews(t){const k=newsKey(t);if(typeof yearLogAdd==='function')yearLogAdd(t,k);G.news.unshift(k?{y:G.year,m:G.month,c:G.cycle,t,k}:{y:G.year,m:G.month,c:G.cycle,t});if(G.news.length>60)G.news.pop();G.ticker.unshift(t);if(G.ticker.length>8)G.ticker.pop()}

/* ---------- 隨機事件 ---------- */
/** 對符合條件的物品事件倍率相乘（0.5～3.2）。 */
function setEv(test,mult){Object.keys(G.mk).forEach(n=>{if(test(COMM_MAP[n]))G.mk[n].ev=clamp(G.mk[n].ev*mult,0.5,3.2)})}
/** 隨機事件表：w 權重、seasons 適用季節、f() 執行並回傳新聞文字。新增事件在此加一筆。
 *  四種災難只在對應季節：春疫病、夏颱風、秋凶作、冬大火，不限次數（第二百五十二節）。 */
const ALL_SEASONS=['spring','summer','autumn','winter'];
const EVENTS=[
  {k:'fire',w:ODDS.eventW.fire,seasons:['winter'],f(){setEv(c=>commTag(c,'fire'),1.8+rnd()*0.9);markDisaster('fire');return NEWS('setEv.1',{city:homeCity().name})}},
  {k:'famine',w:ODDS.eventW.famine,seasons:['autumn'],f(){setEv(c=>commTag(c,'grain'),1.5+rnd()*0.7);markDisaster('famine');return NEWS('setEv.2')}},
  {w:ODDS.eventW.harvest,seasons:['autumn'],f(){setEv(c=>commTag(c,'grain'),0.72);return NEWS('setEv.3')}},
  {k:'typhoon',w:ODDS.eventW.typhoon,seasons:['summer'],f(){setEv(c=>commTag(c,'typhoon'),1.4+rnd()*0.4);G.ships.forEach(s=>{if(s.mode==='sea')s.eta++});markDisaster('typhoon');return NEWS('setEv.4')}},
  {k:'plague',w:ODDS.eventW.plague,seasons:['spring'],f(){setEv(c=>c.sys==='medicine',1.5+rnd()*0.5);markDisaster('plague');return NEWS('setEv.5')}},
  {k:'military',w:ODDS.eventW.military,seasons:ALL_SEASONS,f(){setEv(c=>commTag(c,'military'),1.4+rnd()*0.4);return NEWS('setEv.10')}},   // 軍需：銅、鐵、硫磺
  {k:'sword',w:ODDS.eventW.sword,seasons:ALL_SEASONS,f(){setEv(c=>c.luxury,1.25);return NEWS('setEv.6')}},
  {w:ODDS.eventW.flower,seasons:ALL_SEASONS,f(){return NEWS('setEv.7')}},
  {w:ODDS.eventW.dump,seasons:ALL_SEASONS,f(){setEv(c=>c.sys===G.sysKey,0.82);return NEWS('setEv.8')}},
  {k:'boom',w:ODDS.eventW.boom,seasons:ALL_SEASONS,f(){setEv(c=>c.sys===G.sysKey,1.22);return NEWS('setEv.9')}},
  {w:ODDS.eventW.inspect,seasons:ALL_SEASONS,kind:'inspect',f(){return inspection()}},
  {w:ODDS.eventW.fall,seasons:ALL_SEASONS,kind:'fall',f(){return officialFall()}},
  {w:ODDS.eventW.greed,seasons:ALL_SEASONS,kind:'greed',f(){return officialExtort()}},
  {w:ODDS.eventW.thief,seasons:ALL_SEASONS,kind:'thief',f(){return thieves()}},
  {w:ODDS.eventW.renqing,seasons:ALL_SEASONS,f(){const w=Object.values(G.rel).filter(r=>r.aff>0).length;return NEWS(w?'ev.renqing':'ev.notice')}}
];
/** 每旬 75% 機率依權重抽一個當季事件。 */
function randomEvent(log){
  if(!roll('eventRate'))return;
  const pool=EVENTS.filter(e=>e.seasons.includes(season()));
  let r=rnd()*pool.reduce((a,e)=>a+e.w,0),ev=pool[0];
  for(const e of pool){r-=e.w;if(r<=0){ev=e;break}}
  const t=ev.f();if(t)pushNews(t),log.push(t);
}
/** 事件：中央欽差突查（風聲高於 ODDS.imperial.heat 才會被罰、靠山受牽連）。 */
function inspection(){
  if(G.heat>ODDS.imperial.heat){
    const fine=Math.round(Math.max(0,G.silver)*clamp(0.05+G.heat*0.012,0.06,0.2));
    G.silver-=fine;loseFame('inspect');sfx.bad();
    const top=Object.entries(G.rel).filter(([id,r])=>npc(id)&&npc(id).role==='official').sort((a,b)=>b[1].aff-a[1].aff)[0];
    if(top){setAff(top[1],Math.max(0,top[1].aff-20));logRel(top[0],MSG('log.inspection'))}
    G.heat=Math.max(0,G.heat-3);
    return NEWS('inspection.2',{fine:fmt(fine)});
  }
  return NEWS('inspection.3');
}
/** 事件：政敵拿你和交好官員（好感 ≥30）的往來做文章，他受你牽連遭申斥：好感扣三成，官職不變；並要你三旬內進獻「壓驚錢」（索賄的承諾，可照辦或告發）。
 *  逾期沒給：好感再扣三成；扣完低於 10 時照 ODDS.fallScapegoat 把罪責推給你（peopleTick 的 fallLate，第三百五十五節）。 */
function officialFall(){
  const offs=officialsOf(G.cityId).filter(n=>R(n.cid).aff>=30&&!n.ronin&&!awayNow(n));   // 自己扶持的浪人官員不受牽連；巡迴在外的官員不受牽連（第三百八十節）
  if(!offs.length)return NEWS('officialFall.1');
  const n=pick(offs);const r=R(n.cid);
  const nm=nameOf(n.cid);                         // 受你牽連遭申斥（官職不變）：先跟你要壓驚錢，不給才扣好感（第三百九十五節）
  if(r.promises.some(p=>p.kind==='tribute'&&!p.done)){const loss=Math.round(r.aff*ODDS.fall.cut);setAff(r,r.aff-loss);logRel(n.cid,MSG('log.fall',{d:loss}));return NEWS('officialFall.3',{nm})}   // 已有沒付的索賄：開不了口，直接扣好感
  const amt=giftGoldCost(n.pos.rank);
  r.promises.push({kind:'tribute',fall:true,text:MSG('promise.fall',{n:nm,a:amt*BRIBE_RATE}),due:G.turn+3,amount:amt,done:false,by:'official'});
  logRel(n.cid,MSG('log.fallAsk',{a:amt*BRIBE_RATE}));
  queueFaceEvent({type:'extort',cid:n.cid,amt:amt*BRIBE_RATE,due:G.turn+3,fall:true});
  return NEWS('officialFall.ask',{nm});
}
/** 政敵事件的壓驚錢逾期：好感扣四成，見底時可能把罪責推給你；這筆承諾就此了結（第三百九十五節）。回傳旬報文字。 */
function fallLate(cid,r){
  const nm=nameOf(cid),loss=Math.round(r.aff*ODDS.fall.lateCut);setAff(r,r.aff-loss);logRel(cid,MSG('log.fallLate',{d:loss}));
  if(r.aff<10&&roll('fallScapegoat')){                             // 好感見底：為求自保，把罪責推到你頭上
    const fine=Math.round(Math.max(0,G.silver)*0.04);G.silver-=fine;loseFame('scapegoat');
    G.life.scapegoat++;logRel(cid,MSG('log.scapegoat'));
    return NEWS('officialFall.2',{nm,fine:fmt(fine)});
  }
  return NEWS('officialFall.late',{nm});
}
/** 事件：官員索賄，不理會會影響交情或衍生麻煩。 */
function officialExtort(){
  const offs=officialsOf(G.cityId).filter(n=>R(n.cid).aff>=40&&CH(n.cid).derived_stats.greed_index>=55&&!n.ronin);   // 浪人官員另有要錢事件
  if(!offs.length)return NEWS('officialExtort.1');
  const n=pick(offs);const r=R(n.cid);
  const amt=giftGoldCost(n.pos.rank);
  if(r.promises.some(p=>p.kind==='tribute'&&!p.done))return null;
  r.promises.push({kind:'tribute',text:MSG('promise.extort',{n:nameOf(n.cid),a:amt*BRIBE_RATE}),due:G.turn+3,amount:amt,done:false,by:'official'});
  logRel(n.cid,MSG('log.extort',{a:amt*BRIBE_RATE}));
  queueFaceEvent({type:'extort',cid:n.cid,amt:amt*BRIBE_RATE,due:G.turn+3});
  return NEWS('officialExtort.2',{n:nameOf(n.cid)});
}
/** 事件：盜賊潛入倉庫（保鏢可降低損失）。 */
function thieves(){
  if(mtyGuard())return null;                      // 年行司寄合決議防火防盜的那一季：盜賊不上門（第三百六十八節）
  if(typeof wsWard==='function'&&wsWard('theft'))return null;   // 夫人留心門戶，擋下這次（35_late_game.js〔wsstand〕，第四百四十一節）
  if(guardCount()>=2&&roll('thiefRepel'))return NEWS('thieves.1');
  const loss=Math.min(invUsed(),Math.max(1,Math.round(invUsed()*0.05)));
  const keys=Object.keys(G.inv).filter(k=>G.inv[k]>0);if(!keys.length)return null;
  const k=pick(keys);const l=Math.min(G.inv[k],loss);stockTake(k,l,false);if(l>0){consoleNote('theft');lossNote('theft',l*marketQuote(k),{n:k,q:l})}
  return NEWS('thieves.2',{k:COMM_MAP[k].short,l});
}

/* ---------- 株仲間卡特爾 ---------- */
/** 每旬結算公會：誓言守配額卻超量→斷貨；遵守率隨行為變動。配額用出貨當下記下的 G.shipQuota（autoShip）。暗約已取消（第二百五十六節；偷跑改由督促期的闇商代出，32_works.js〔urge〕）。 */
function evalCartel(log){
  const C=G.cartel,P=ODDS.cartelPledged;let over=0,shippedAny=false;const overItems=[];
  /* 超出幅度＝（出貨 − 配額）÷ 配額；超出 grace 件以內不算，配額很小的貨以 minBase 件當分母（第四百零八節） */
  ownComms().forEach(c=>{const m=G.mk[c.name];if(m.shipped>0)shippedAny=true;const SQ=G.shipQuota,q=SQ&&SQ[c.name]!==undefined?SQ[c.name]:quotaOf(c.name),ex=m.shipped-q;
    if(ex<=P.grace)return;over=Math.max(over,ex/Math.max(q,P.minBase));overItems.push(c.short)});
  if(C.state==='pledged'){
    if(over>0){
      C.cheated++;G.life.cheats++;
      if(chance(Math.min(P.max,P.base+P.slope*over))){
        C.sanction=3;C.state='none';C.comp=Math.max(30,C.comp-12);loseFame('cartelPledged');sfx.bad();caughtAdd('me');const lost=guildForfeit();
        const t=NEWS('evalCartel.1',{items:overItems.join(NAMES_SEP),bond:lost?NEWS('cartel.bondLost',{a:fmt(lost)}):''});pushNews(t);log.push(t);
      }else C.comp=Math.max(30,C.comp-3);
    }else if(shippedAny){C.comp=Math.min(90,C.comp+2);G.life.pledges++;addFame(0.1)}
  }else{C.comp+= (60-C.comp)*0.1}
  C.comp=Math.round(C.comp*10)/10;
  if(C.sanction>0)C.sanction--;
  delete G.shipQuota;                              // 只用在這一次判定，不留存檔
}

/* ---------- 庫存損耗、火災 ---------- */
/** 這個月某項貨的損耗率：易腐貨照月份起伏，七月最高、一月最低（第二百七十九節）。 */
/** 本店所在地區的特色倍數（ODDS.regionTrait；沒有就是 1）。 */
const regT=k=>{const r=G&&CITY(G.cityId)&&ODDS.regionTrait[CITY(G.cityId).region_id];return (r&&r[k])||1};
function decayNow(c,month){
  const S=ODDS.spoil,a=S.amp[c.name]||0,m=month||G.month;
  return c.decay*(1+a*Math.cos(2*Math.PI*(m-S.peak)/12))*regT('spoil');   // 北境損耗減半
}
/** 每旬庫存損耗與火災判定（易燃品多、冬季、保鏢少→機率高）。 */
function invUpkeep(log){
  let lost=[];
  Object.keys(G.inv).forEach(n=>{
    const c=COMM_MAP[n],q=G.inv[n];if(!q)return;
    const l=Math.min(q,Math.floor(q*decayNow(c)*keeperMul()+rnd()));   // 手代第 5 名起減損耗
    if(l>0){stockTake(n,l,false);lost.push(c.short+'×'+l)}
  });
  if(lost.length)G.lastSpoil=UT('spoil',{l:lost.slice(0,3).join(NAMES_SEP)});else G.lastSpoil='';
  // 火災：易燃品（油、硫磺、樟腦、木、炭）
  let flam=0;Object.keys(G.inv).forEach(n=>{if(COMM_MAP[n].flam)flam+=G.inv[n]});
  if(flam>0){
    const F_=ODDS.fire,p0=F_.base*(1+flam/F_.flamDiv)*(season()==='winter'?F_.winter:1)*(1-Math.min(0.4,F_.guardCut*guardCount()))+ENEMY_FIRE*enemyCount(),p=p0*(G.flags.firebreak?0.5:1)*regT('fire')*(mtyGuard()?0:1);   // 年行司寄合決議防火防盜的那一季不失火（第三百六十八節）   // 北境失火減半，與火除地相乘   // 每位仇人 +2% 縱火；火除地拜領後減半
    if(chance(p)&&!(typeof wsWard==='function'&&wsWard('fire',log))){   // 夫人巡倉，擋下這次（第四百四十一節）
      const f=chance(ODDS.fire.heavyP)?ODDS.fire.heavy:ODDS.fire.light;let tot=0;
      let val=0;Object.keys(G.inv).forEach(n=>{const c=COMM_MAP[n];const l=Math.floor(G.inv[n]*(c.flam?f:f*0.4));stockTake(n,l,false);tot+=l;val+=l*marketQuote(n)});
      lossNote('fire',val);                         // 火難御救（29_favors.js〔favor8〕）
      G.fireT=G.turn;                               // 主畫面倉庫焦痕與煙兩旬（13_scene.js〔yard〕；用到才建立）
      G.life.fires++;sfx.bad();consoleNote('fire');
      const t=NEWS('invUpkeep.1',{tot});pushNews(t);log.push(t);
      setEv(c=>commTag(c,'fire'),1.5);
    }
  }
}

/** 持有成本與風險（依貨值）：每旬按庫存貨值收倉儲保險費；貨值越高，被盜或受損的機率越大（保鏢可降低）。 */
function listValue(name){const c=COMM_MAP[name];return c.base*cityMod(homeCity(),c)}
function holdTick(log){
  const H=ODDS.hold;let value=0;G.holdFee=0;
  Object.keys(G.inv).forEach(n=>{if(G.inv[n]>0)value+=G.inv[n]*listValue(n)});
  const fee=Math.min(Math.max(0,G.silver),Math.round(value*H.rate*keeperMul()));   // 手代第 5 名起減倉儲保險
  if(fee>0){G.silver-=fee;G.holdFee=fee}
  Object.keys(G.inv).forEach(n=>{
    const q=G.inv[n];if(!(q>0))return;
    const p=clamp(q*listValue(n)/H.riskDiv,0,H.riskMax)*(1-Math.min(0.4,H.guardCut*guardCount()));
    if(p>0&&chance(p)){
      const l=Math.max(1,Math.floor(q*(H.lossMin+rnd()*(H.lossMax-H.lossMin))));
      const hk=1+Math.floor(rnd()*2);if(hk===1&&mtyGuard())return;if(typeof wsWard==='function'&&wsWard(hk===1?'theft':'damp',log))return;   // 1 失竊、2 受潮蟲鼠；「來路不明」查扣已併進官吏查貨（第四百零九節）   // 防火防盜那一季倉庫不失竊（第三百六十八節）
      stockTake(n,l,false);sfx.bad();
      if(hk===1){consoleNote('theft');lossNote('theft',l*marketQuote(n),{n,q:l})}
      const t=NEWS('holdTheft.'+hk,{name:COMM_MAP[n].short,l});pushNews(t);log.push(t);
    }
  });
}

/* ---------- 打毀（暴動）：主食或鹽價高於打毀門檻（基準價 2.5 倍與近 27 旬平常價 1.1 倍取較高者）連續五旬（第二百七十三節） ---------- */
/** 主食/鹽相對基準價的倍數（打毀指標）。 */
function stapleIndex(name){
  const c=COMM_MAP[name],m=G.mk[name];
  return (c.sys===G.sysKey?(m.lastClose>0?m.lastClose:marketQuote(name)):refIndex(name))/c.base;   // 本業：剛結束那一旬的實際收市價（含你的出貨；第三百一十五節，原本誤用新一旬、出貨歸零後的試算）
}
/** 畫面用：照你排好的出貨量（已出的加上預定的）試算本旬收市價；不是本業的照參考行情。拖動出貨拉霸即時更新。 */
function stapleIndexLive(name){
  const c=COMM_MAP[name],m=G.mk[name];
  return (c.sys===G.sysKey?priceNow(name,(m.shipped||0)+(typeof planOf==='function'?planOf(name):0)):refIndex(name))/c.base;
}
/** 畫面用的打毀警戒值（同 riotLevel 的尺度，2.5＝到門檻），取各打毀指標的最大值。 */
const riotLevelLive=()=>Math.max(1,...riotKeys().filter(k=>G.mk[k]).map(k=>ODDS.riot.idx*stapleIndexLive(k)*COMM_MAP[k].base/riotLine(k)));
const riotBarHtml=idx=>bar((idx-1),2.2,idx>2.3?'red':'gold');
/** 打毀門檻（兩）：基準價 2.5 倍與「近 27 旬平常價」1.5 倍取較高者；平常價紀錄未滿 9 旬時只看基準價倍數（ODDS.riot，第二百七十節）。 */
function riotLine(name){
  const R=ODDS.riot,c=COMM_MAP[name],H=(G.staple.h&&G.staple.h[name])||[],abs=R.idx*c.base;
  if(H.length<R.minHist)return abs;
  return Math.max(abs,R.rel*H.reduce((a,b)=>a+b,0)/H.length);
}
/** 打毀警戒值：換算成舊的「基準價倍數」尺度，2.5＝到了門檻（畫面的警戒條、主角心聲沿用這個尺度）。 */
const riotLevel=name=>ODDS.riot.idx*stapleIndex(name)*COMM_MAP[name].base/riotLine(name);
/** 每旬判定：主食或鹽價高過打毀門檻連續五旬→打毀；判定完把本旬價格記進平常價紀錄。 */
function riotTick(log){
  const S=G.staple,R=ODDS.riot;if(S.cool>0)S.cool--;
  const idx=Math.max(...riotKeys().map(riotLevel));S.idx=idx;
  if(idx>R.idx)S.streak++;else S.streak=0;
  if(S.streak===R.omen&&!(S.cool>0)){const t=NEWS('riot.omen');pushNews(t);log.push(t)}   // 打毀的預兆：連續三旬超過門檻（第三百一十六節）
  S.h=S.h||{};riotKeys().forEach(k=>{const H=S.h[k]||(S.h[k]=[]);H.push(+(stapleIndex(k)*COMM_MAP[k].base).toFixed(2));if(H.length>R.hist)H.splice(0,H.length-R.hist)});
  if(S.streak>=R.streak&&!(S.cool>0))riot(log);
}
/** 打毀：倉庫被搶、行情回落，可能拿你當替罪羊（靠山強則逃過）。 */
function riot(log){
  const S=G.staple;S.streak=0;S.cool=6;G.life.riots++;sfx.bad();
  const gf=1-Math.min(0.4,0.12*guardCount());let tot=0;
  Object.keys(G.inv).forEach(n=>{const c=COMM_MAP[n];const l=Math.floor(G.inv[n]*(c.staple?ODDS.riot.loot.staple:ODDS.riot.loot.other)*gf);stockTake(n,l,false);tot+=l});   // 主食搶走三分之一、其他四分之一（第二百七十三節）
  Object.keys(G.mk).forEach(n=>{if(COMM_MAP[n].staple)G.mk[n].ev=Math.max(1,G.mk[n].ev*0.7)});
  let t=NEWS('riot.1')+(tot>0?NEWS('riot.loss',{tot}):NEWS('riot.safe'));   // 搶走 0 單位時不寫損失
  const staple=G.sysKey==='grain'||G.sysKey==='marine'||G.sysKey==='pickle';
  const best=Object.entries(G.rel).filter(([id])=>npc(id)&&npc(id).role==='official').reduce((a,[,r])=>Math.max(a,r.aff),0);
  const RS_=ODDS.riotScapegoat,p=clamp((staple?RS_.staple:RS_.other)-best/RS_.affDiv,RS_.min,RS_.max);
  if(chance(p)){
    const fine=Math.round(Math.max(0,G.silver)*ODDS.riot.fine);G.silver-=fine;loseFame('riot');G.life.scapegoat++;   // 罰現款八分之一（第二百七十三節）
    t+=NEWS('riot.2',{fine:fmt(fine)});
  }else if(staple)t+=NEWS('riot.3');
  pushNews(t);log.push(t);
}

/* ---------- 同業市佔率：知名度、庫存、事件、臨時隨機波動 ---------- */
/** 本城的同行商人（市佔率計算對象）。 */
function rivalsHere(){return cityNpcs(G.cityId,'rival')}
/** 同行的市佔率內部狀態（知名度、庫存水位、臨時波動、事件），首次使用時由其能力值生成。 */
function msOf(n){
  if(!n.ms){const st=CH(n.cid).derived_stats;n.ms={fame:((0.4*(st.commerce_skill+st.integrity_loyalty)/2+0.15*st.diplomacy_charm*0.6)/0.55)*ODDS.fame.cap/100,stock:0.6+rnd()*0.7,tmp:1,ev:1,evT:0,prev:null}}
  return n.ms;
}
/** 我方庫存水位（庫存/需求×0.6，上限 1.5）。 */
function ownStockLevel(){
  const own=tradeComms().filter(c=>!c.luxury);let inv=0,d=0;own.forEach(c=>{inv+=G.inv[c.name]||0;d+=(G.mk[c.name]?G.mk[c.name].D:cityD(homeCity(),c))*0.6});
  return d>0?clamp(inv/d,0,1.5):0;
}
/** 我方市佔率的事件係數：節慶↑、被斷貨↓、剛打毀↓、免檢旗微↑。 */
function myEventFactor(){
  let f=1;if(festActive())f*=1.15;if(G.cartel.sanction>0)f*=0.7;if(G.staple&&G.staple.cool>0)f*=0.85;
  return f;
}
/** 【市佔率】具名中盤商依知名度、庫存、臨時波動與事件分配 99.5%；未列名的零星供貨固定為 0.5% 誤差。 */
function marketShares(){
  const est=!!G.shareEst;                          // 有了市場（第三百二十九節）：舊算法不看庫存水位（你與同業都拿掉），只看知名度、成長倍率與事件
  const sc=(stock,fame,tmp,ev)=>(0.2+0.25*clamp(fame/ODDS.fame.cap,0,1)+(est?0:0.25*clamp(stock/1.5,0,1)))*tmp*ev;
  const rows=rivalsHere().map(n=>{const m=msOf(n);return {cid:n.cid,name:nameOf(n.cid),stock:m.stock,fame:m.fame,ev:m.ev,raided:!!n.raided,score:sc(m.stock,m.fame,m.tmp,m.ev)*(n.raided?0.4:1),prev:m.prev}});
  G.mytmp=G.mytmp||1;
  const st=ownStockLevel(),ev=myEventFactor();
  const me={me:true,name:UT('share.me'),stock:st,fame:G.fame||0,ev,score:sc(st,G.fame||0,G.mytmp,ev)};
  const otherShare=ODDS.rivalShip.otherShare,named=rows.reduce((a,r)=>a+r.score,0);
  /* 初始市佔率校準為 5%：先扣除固定的零星誤差，再求出倍率 G.mybias；之後穩定供貨會微幅調高它 */
  if(G.mybias===undefined){const target=0.05;G.mybias=me.score>0&&named>0?target*named/(1-otherShare-target)/me.score:1}
  me.score*=G.mybias;
  const known=named+me.score,scale=known>0?(1-otherShare)/known:0;
  rows.forEach(r=>r.share=r.score*scale);me.share=me.score*scale;
  shareAdjust(me,rows,otherShare);
  shareDp(me,rows,otherShare);                     // 大盤停貨流失與冷卻期漲得慢（第三百七十四、四百五十二節）
  return {me:me.share,rows,mine:me,others:otherShare,factor:clamp(1+3*(me.share+dpGapAdd()-0.05),0.85,1.5),turn:G.turn};
}
/** 市佔修正（ODDS.shareShip）：
 *  一、沒出貨不加市佔：上一旬出貨未達配額一半（按基準價值），本旬舊算法的市佔不得高於上一旬。
 *  二、有了市場：舊算法市佔達 10% 起，改為舊算法四成＋近期實際出貨占比六成；舊算法掉到 5% 以下才回到新人。
 *  G.shareMem={turn,prev,cur}：prev＝上一旬舊算法市佔（同一旬重算多次結果一致）。 */
function shareAdjust(me,rows,otherShare){
  const K=ODDS.shareShip,M=G.shareMem||(G.shareMem={turn:G.turn,prev:null,cur:null});
  if(M.turn!==G.turn){M.prev=M.cur;M.turn=G.turn}
  let s0=me.share;
  if(M.prev!==null&&G.shipOk===false&&s0>M.prev)s0=M.prev;
  M.cur=s0;me.old=s0;
  if(s0>=K.est)G.shareEst=true;else if(s0<K.reset)G.shareEst=false;
  let s=s0;
  if(G.shareEst){
    let my=0,tot=0;tradeComms().filter(c=>!c.luxury).forEach(c=>{const m=G.mk[c.name];((m&&m.past)||[]).forEach(x=>{my+=c.base*(x.my||0);tot+=c.base*((x.my||0)+(x.so||0))})});
    me.ship=tot>0?my/tot:s0;s=(1-K.w)*s0+K.w*me.ship;
  }
  if(s!==me.share){const a=1-otherShare-me.share,b=1-otherShare-s;rows.forEach(r=>{if(a>0)r.share=r.share*b/a});me.share=s}
}
/** 這一旬被停貨流失壓掉的市佔（同業出貨與需求係數要加回去，免得形成歸零循環；第四百五十二節）。 */
const dpGapAdd=()=>(G&&G.shareDp&&G.shareDp.turn===G.turn&&G.shareDp.gapNow)||0;
/** 大盤制裁的市佔增跌幅（第三百七十四節）：
 *  - 懲罰期間若 raw 仍高於上旬懲罰後市佔（prev），代表只是近期出貨占比往 prev 收斂，不再重複乘 mul.down，避免正回饋死循環把市佔一路拖到 0%。
 *  - 僅在 raw 實質跌破 prev 且超過隨機波動死區（1.5%）時，超出部分才乘 mul.down；上漲時照 mul.up 緩漲；並設相對底線（至少保留 raw 的一半）以防止極端崩盤與救回舊存檔。
 *  - 沒有懲罰時，被壓下的差距每旬收回 ODDS.dapan.pen.heal。
 *  G.shareDp={turn,rawP,adjP,raw,adj,key}：同一旬重算多次結果一致。 */
function shareDp(me,rows,otherShare){
  const K=G.shareDp||(G.shareDp={turn:G.turn,rawP:null,adjP:null,raw:null,adj:null,key:null});
  if(K.turn!==G.turn){K.rawP=K.raw;K.adjP=K.adj;K.turn=G.turn;if(typeof dpGapTurn==='function')dpGapTurn()}
  const raw=me.share,mul=typeof dpShareMul==='function'?dpShareMul():null;
  const floor=Math.max(Math.min(raw,0.005),raw*0.5);
  let s=raw;
  if(mul&&mul.k==='during'){                      // 停貨期間：原始市佔照實漲跌，另扣流失（下面）
    K.key=mul.k;s=raw;
  }else if(mul){
    if(K.key!==mul.k)K.key=mul.k;
    const prev=K.adjP!==null?clamp(K.adjP,floor,raw):raw;
    if(raw<prev){
      const drop=prev-raw,dz=0.015,ex=Math.max(0,drop-dz);
      s=prev-Math.min(drop,dz)-ex*mul.down;
    }else if(K.rawP!==null&&raw>K.rawP){
      s=prev+(raw-K.rawP)*mul.up;
    }else{
      s=prev;
    }
    s=clamp(s,floor,raw);
  }else{
    K.key=null;
    if(K.rawP!==null&&K.adjP!==null){
      s=raw-Math.max(0,K.rawP-K.adjP)*(1-ODDS.dapan.pen.heal);
      s=clamp(s,floor,raw);
    }
  }
  K.raw=raw;K.adj=s;
  const gap=typeof dpGapNow==='function'?dpGapNow():0,X=ODDS.dapan.drift;   // 停貨流失（第四百五十二節）：最低保留 X.min
  const s2=gap>0?Math.max(Math.min(s,X.min),s-gap):s;K.gapNow=s-s2;s=s2;
  if(s!==me.share){const a=1-otherShare-me.share,b=1-otherShare-s;rows.forEach(r=>{if(a>0)r.share=r.share*b/a});me.share=s}
}
/** 推進前出貨結算後記下：本旬出貨（按基準價值）是否達配額一半；配額全為 0 時，有出貨就算。 */
function markShipOk(){
  let q=0,v=0;tradeComms().filter(c=>!c.luxury).forEach(c=>{q+=c.base*quotaOf(c.name);v+=c.base*((G.mk[c.name]&&G.mk[c.name].shipped)||0)});
  G.shipOk=q>0?v>=q*ODDS.shareShip.shipMin:v>0;
}
/** 取本旬市佔率倍率；舊存檔若仍帶著舊制零星供貨比例，也立即重算。 */
function shareFactor(){if(!G.share||G.share.turn!==G.turn||G.share.others!==ODDS.rivalShip.otherShare)G.share=marketShares();return G.share.factor}
/** 每旬更新同行狀態（庫存隨機漫步、臨時波動、偶發事件與新聞）後重算市佔率。 */
function msTick(log){
  const prevRows={};if(G.share)G.share.rows.forEach(r=>prevRows[r.cid]=r.share);
  rivalsHere().forEach(n=>{
    const m=msOf(n);m.prev=prevRows[n.cid]===undefined?null:prevRows[n.cid];
    m.stock=clamp(m.stock+(0.9-m.stock)*0.15+(rnd()-0.5)*0.35,0.2,1.6);
    m.tmp=0.5*m.tmp+0.5*(0.88+rnd()*0.24);
    m.fame=clamp(m.fame+(rnd()-0.48)*2.4,10,ODDS.fame.cap*0.95);
    if(m.evT>0){m.evT--;if(m.evT<=0)m.ev=1}
    else if(!n.raided&&!isBekke(n)&&roll('rivalEvent')){
      const good=chance(ODDS.rivalEvent.good),bad=good?'':pick(['fire','theft','wreck']);m.ev=good?1.25:0.7;m.evT=3;   // 壞事分失火、遭竊、船貨遇難
      const fr=rivalEventHook(n,good,bad,log);                     // 好感 80 以上的同業：慰問、慶功宴（28_relations.js〔friends〕）
      if(fr||chance(ODDS.rivalEvent.news)){const t=NEWS(good?'rival.good':'rival.bad.'+bad,{n:nameOf(n.cid)});pushNews(t);log.push(t)}
    }
  });
  G.mytmp=0.5*(G.mytmp||1)+0.5*(0.88+rnd()*0.24);
  G.share=marketShares();
}

/* ---------- 商路：距離、陸海路與運量（委託採買用） ---------- */
/** 城市是否有港口/水路可通海運。 */
const canSea=ct=>ct.region_id==='reg_west'||ct.region_id==='reg_south'||ct.type==='water'||ct.type==='waterland'||cityRouteSea(ct);
/** 後天開通的海運（0.8 外港開闢寫入 G.cityRoutes[城市id].sea；目前一律沒有）。 */
const cityRouteSea=ct=>!!(G&&ct&&G.cityRoutes&&G.cityRoutes[ct.id]&&G.cityRoutes[ct.id].sea);
/** 開闢的道路（0.8 開闢道路寫入 G.openedRoads＝[地區id]；本店所在地區與這些地區陸路相通。目前一律沒有）。 */
const roadOpen=(a,b)=>!!(G&&a&&b&&a.region_id!==b.region_id&&(G.openedRoads||[]).length&&[a,b].some(x=>x.region_id===(CITY(G.cityId)||{}).region_id)&&[a,b].some(x=>(G.openedRoads||[]).includes(x.region_id)));
/* 陸路：只限陸地相連的同一地區（南海諸島是島嶼，無陸路），且行程須在 2 旬內 */
/** 陸路行程上限（旬）。 */
const LAND_MAX_TURNS=2;
/** 陸路條件：同一地區、非島嶼（南海）、行程 ≤2 旬。 */
const canLand=(a,b)=>(a.region_id===b.region_id&&a.region_id!=='reg_south'&&distTurns(a,b,'land')<=LAND_MAX_TURNS)||roadOpen(a,b);   // 開闢道路的旬數算法 0.8 再接上 distTurns
/* 地理：各地區中心座標（公里，虛構地圖）＋城市在地區內的固定偏移 */
/** 各地區中心座標（公里，虛構地圖），用來估距離。 */
const REGION_XY={reg_central:[0,0],reg_east:[330,-40],reg_west:[-320,-60],reg_south:[-520,-300],reg_north:[60,330]};
/** 城市座標＝地區中心＋固定偏移。 */
function cityXY(ct){
  const c=REGION_XY[ct.region_id]||[0,0],r=seeded('xy'+ct.id);
  return [c[0]+(r()-0.5)*220,c[1]+(r()-0.5)*220];
}
/** 兩城直線距離（公里）。 */
function distKm(a,b){const p=cityXY(a),q=cityXY(b);return Math.hypot(p[0]-q[0],p[1]-q[1])}
/* 海運：沿海岸繞行（×1.3）、每旬約 250 公里，另加一旬裝卸候風；冬季東、北方海面再慢一旬。陸路：每旬約 200 公里（×1.2 山路） */
/** 運輸旬數：海運＝ceil(距離×1.3/250)+1（冬季東北再+1，至少 2）；陸路＝ceil(距離×1.2/200)（至少 1）。 */
function distTurns(a,b,mode){
  const km=distKm(a,b);
  if(mode==='sea'){
    let d=Math.ceil(km*1.3/250)+1;
    if(season()==='winter'&&(a.region_id==='reg_north'||b.region_id==='reg_north'||a.region_id==='reg_east'||b.region_id==='reg_east'))d+=1;
    return Math.max(2,d);
  }
  return Math.max(1,Math.ceil(km*1.2/200));
}
/* 單趟運量上限：笨重的民生必需品與礦木較少，輕巧高價的奢侈品較多 */
/** 單趟運量上限（依貨物笨重/一般/輕巧）。 */
const CAP_LAND=60,CAP_SEA=180;
/** 某物品某運輸方式的單趟運量上限（已取消笨重／一般／輕巧三檔，海運 180、陸運 60，第四百零五節）。 */
function capOf(name,mode){const m=typeof mtyCapMul==='function'?mtyCapMul(mode):1;return mode==='sea'?Math.round(CAP_SEA*regT('sea')*m):Math.round(CAP_LAND*roadMult()*regT('land')*m)}   // 西道海運、東海道陸運 1.4 倍（第三百一十四節；與開闢道路相乘）   // 開闢道路：本地區陸運運量加倍（32_works.js〔works〕）
/** 運輸許可：海運需該地區的進港泊位許可、陸路需本地區的關所通行手形（遠國奉行所核發）。 */
const permitOf=(mode,ct)=>mode==='sea'?(ct?seaPermitFor(ct):anySea()):landPermit();
/** 船長/飛腳的膽識與商才換算成遇險率倍數（0.7～1.3）。 */
function crewRiskMult(e){const C_=ODDS.crewRisk,s=e?statsOfEmp(e):null;return s?clamp(C_.base-s.audacity_courage*C_.perCourage-(s.commerce_skill-50)/C_.commerceDiv,C_.min,C_.max):C_.max}
/** 每旬推進委託採買：歸來時結算（21_trade.js〔voyage〕 的 resolveVoyage）。 */
function shipsTick(log){
  const done=[];
  G.ships.forEach(s=>{s.eta--;if(s.eta<=0){resolveVoyage(s,log);done.push(s)}});
  G.ships=G.ships.filter(s=>!done.includes(s));
}

/* ---------- 開銷 ---------- */
/** 每旬開銷：夥計薪水、倉庫與家用；負債另計利息。 */
/** 本旬收支報告暫存（autoShip 開頭建立，upkeep/skimTick 補充，doTurn 讀取）。 */
var TURNRP=null;
function upkeep(log){
  let wages=0;G.emps.forEach(e=>wages+=e.wage);
  const fam=12+(G.family.spouse?8:0)+(G.family.conc||[]).length*8+G.family.kids.length*4;
  const cost=wages+G.wh.n*6+fam;
  G.silver-=cost;G.lastCost=cost;
  let interest=0;
  if(G.silver<0){interest=Math.round(-G.silver*0.02);G.silver-=interest}
  if(TURNRP)TURNRP.cost={wages,guards:0,wh:G.wh.n*6,fam,interest,hold:G.holdFee||0};
  regionTick(log);appsTick(log);tributeTick(log);oiranTick(log);
  G.heat=Math.max(0,(G.heat||0)-0.15);
}

/* ---------- 城市節慶與百年大事 ---------- */
/** 每旬城市層級事件：節慶開幕、百年大事（城史）到期觸發。 */
function cityTick(){
  const city=homeCity();
  const was=G.festival;G.festival=festActive()?city.special_festival.name:null;
  if(G.festival&&G.festival!==was){
    const t=NEWS('cityTick.1',{name:city.name,festival:G.festival});pushNews(t);G.heat=Math.max(0,G.heat-0.5);
  }
  G.histDone=G.histDone||{};
  (city.history_100_years||[]).forEach((h,i)=>{
    const y=parseInt(h.year,10);const key=city.id+'_'+i;
    if(y===G.year&&!G.histDone[key]){
      const mon=1+Math.floor(seeded(key)()*12);
      if(mon===G.month&&G.cycle===1){
        G.histDone[key]=1;pushNews(NEWS('cityTick.2',{name:city.name,title:h.title}));   // 城史只出新聞：不漲價、不算災情（帶災難標記的城史都在開局以前，第一百五十三、二百五十二節）
      }
    }
  });
}

/** 本旬全城需求被滿足的比例（本業貨，不含奢侈品；同業＋你的出貨，每項以平常需求為上限，按基準價加權）。沒有資料時回傳 null。 */
function citySatNow(){
  let d=0,s=0;
  ownComms().forEach(c=>{if(c.luxury)return;const S=G.mk[c.name]&&G.mk[c.name].snap;if(!S||!(S.dn>0))return;d+=c.base*S.dn;s+=c.base*Math.min(S.dn,(S.so||0)+(S.my||0))});
  return d>0?s/d:null;
}
/** 本期到目前為止的平均滿足比例（相場頁的敘事用）；本期還沒有紀錄時看上一期。 */
const citySatAvg=()=>{const Q=G.supplyQuarter||{};return Q.n>0?Q.sat/Q.n:(Number.isFinite(G.citySatLast)?G.citySatLast:null)};
/** 滿足比例的等級：3 充足、2 大致夠用、1 有些吃緊、0 缺貨嚴重。 */
const citySatTier=v=>{const O=ODDS.cityPopulation;return v>=O.hi?3:v>=O.mid?2:v>=O.lo?1:0};
/** 每九旬（與例會同一期）依全城需求被滿足的比例調整人口（DESIGN_NOTES 第二百四十八節；原本看玩家自己的穩定供貨旬數，第九十一節）。
 *  穩定／不穩定旬數照舊累計，只給壓力等系統用。 */
function populationTick(log){
  if(!TURNRP)return;
  const O=ODDS.cityPopulation,Q=G.supplyQuarter||(G.supplyQuarter={stable:0,unstable:0,turns:0});
  if(TURNRP.supplyStable)Q.stable++;else Q.unstable++;
  Q.turns++;
  {const v=citySatNow();if(v!==null){Q.sat=(Q.sat||0)+v;Q.n=(Q.n||0)+1}}
  {Q.gap=Q.gap||{};ownComms().forEach(c=>{if(c.luxury)return;const S=G.mk[c.name]&&G.mk[c.name].snap;if(!S||!(S.dn>0))return;Q.gap[c.name]=(Q.gap[c.name]||0)+Math.max(0,S.dn-(S.so||0)-(S.my||0))})}   // 各項貨每旬的缺口（官府督促的御救販售用）
  if(!isMeetingTurn())return;                     // 與例會同一期：例會旬開始時結算上一期
  if(!(Q.n>0)){G.supplyQuarter={stable:0,unstable:0,turns:0,sat:0,n:0};return}   // 舊存檔剛改版、這一期沒有滿足比例的紀錄：這次不調整
  const avg=Q.sat/Q.n,tier=citySatTier(avg),RT=ODDS.regionTrait[homeCity().region_id],rate=Math.max(RT&&RT.noShrink?0:-1,[-O.all,-O.majority,O.majority,O.all][tier]);   // 京畿：人口只增不減（第三百一十四節）
  const result=NEWS(['pop.allUnstable','pop.moreUnstable','pop.moreStable','pop.allStable'][tier]);
  const before=Number.isFinite(G.cityPopulation)?G.cityPopulation:cityPop(homeCity());
  G.cityPopulation=Math.max(O.min,Math.round(before*(1+rate)));
  G.citySatLast=avg;
  G.lastGap={};Object.entries(Q.gap||{}).forEach(([k,v])=>{G.lastGap[k]=v/Q.n});   // 上一期各項貨每旬平均缺口
  G.popDown=rate<0?(G.popDown||0)+1:0;            // 連續減少的季數（官府督促，第二百五十六節）
  G.supplyQuarter={stable:0,unstable:0,turns:0,sat:0,n:0};
  TURNRP.population={before,after:G.cityPopulation,sat:avg,tier,rate};
  const t=NEWS('city.population',{result,before:fmt(before),after:fmt(G.cityPopulation),rate:(rate>0?'+':'')+(rate*100).toFixed(1)+'%'});
  pushNews(t);log.push(t);
}

/* ---------- 旬推進 ---------- */
/** 【每旬推進的唯一入口】順序：例會自動決議→本陣御用達送貨→自動出貨→自動進貨→記下本旬收市與需求→日期前進→巡察與賊亂→訂單與捎帶到貨→協議違約判定→例會旬結算→季度人口→同業市佔率→市場刷新→公會查同業→庫存損耗與持有成本→委託採買與走私歸來（含卸留請負結算）→員工、大番頭、分號、店員事件→開銷→隨機事件→城市、國中物卸留、國商助成→打毀→人際→年度結算→破產判定→仇人、官署補缺、同業繼承→遠島、搜查、查貨、浪人、他行貨、私房錢抽成→朋友事件→傷勢→存檔。調整順序前請確認相依關係。 */
function advanceTurn(){
  syncPeaks();
  homeEventsVoid();                               // 上一旬「回府時」沒輪到的事件作廢（27_staff.js〔homeevt〕）
  const log=[],s0=G.silver;                       // s0：本旬開頭的現款，供『每旬盈餘』計算
  sickTurnFire(log);                              // 病倒：沒離開場景就推進，這一旬一開始就倒下（29_favors.js〔sick〕）
  stressTurnStart();                              // 壓力：沒用完的行動點數、自然恢復、家人、現款為負（30_life.js〔stress〕）
  meetingAuto(log);                               // 本旬例會沒出席或沒走完：出貨之前照規則自動決議（25_guild.js〔meeting〕）
  komonJudge(log);                                // 例會旬：木戶黃門宣判（惡德值＝每季機率），當場查抄（30_life.js〔komon〕）
  kakeDeliver(log);                               // 定約掛賣：自動出貨之前由番頭交貨（31_trips.js〔kake〕）
  const hj=honjinTick(log);                       // 本陣御用達：自動出貨之前先送貨（28_relations.js〔regfavor〕）
  kyusaiDeliver(log);                             // 御救販售：官府的差事（32_works.js〔urge〕）
  yamiDeliver(log);                               // 闇商代出（32_works.js〔urge〕）
  autoShip(log);
  if(TURNRP)TURNRP.honjin=hj;
  autoVoyTick(log);                               // 運輸番頭的自動排程：出貨之後、大盤進貨之前出發（21_trade.js〔autovoy〕，第三百六十七節）
  autoBuy(log);
  snapMarket();                                   // 日期前進前，記下本旬的收市價、需求與出貨（節慶看本旬日期）
  G.turn++;G.cycle++;let newYear=false;
  if(G.cycle>3){G.cycle=1;G.month++;if(G.month>12){G.month=1;G.year++;newYear=true}}
  if(newYear){buyoutEnsure();daimyoPlan();komonPlan()}          // 新年重抽五區各自的四個大口買付月；排定今年的大名行列（29_favors.js〔daimyo〕）
  G.lastRev=0;G.ap=AP_MAX;G.errandUsed=0;G.bought={};G.voyQueue=[];   // 出運清單只在本旬有效
  if((G.exile||0)>0)G.exile--;if((G.exile||0)>0)G.ap=0;        // 遠島：這旬起算剩餘旬數，期間沒有行動點數
  G.raidNote=null;
  tourTick(log);
  banditTick(log);                                // 海賊／山賊猖獗（27_staff.js〔bandit〕）：先於回程結算
  receiveOrders(log);
  consignTick(log);                               // 官船／官荷捎帶到貨（28_relations.js〔regfavor〕）
  evalCartel(log);
  meetingTick(log);                               // 例會旬：建立本期例會（方針由投票決定）；例會前一旬提醒
  populationTick(log);                            // 九旬供貨表現改變人口；後續市場刷新立即依新人口重算需求
  urgeTick(log);                                  // 官府督促：連續三季人口減少、市佔一成五以上（32_works.js〔urge〕）
  msTick(log);
  refreshMarket();
  guildTick(log);                                 // 公會：查同業超賣（違約金併入本期）
  meetingPayout(log);                             // 例會旬：上一期違約金平分給守約者，排在查獲之後（25_guild.js〔meeting〕）
  invUpkeep(log);
  holdTick(log);
  shipsTick(log);
  ujobTick(log);                                  // 卸留請負：交齊或期滿（28_relations.js〔regfavor4〕）
  smugTick(log);
  dealerTick(log);
  empTick(log);
  chiefTick(log);
  branchTick(log);                                // 暖簾分（27_staff.js〔branch〕）
  staffEventTick(log);                            // 店員偶發事件（27_staff.js〔staffevents〕）
  wifeTick(log);                                  // 夫人的好事與壞事（30_life.js〔wife〕）
  upkeep(log);
  patronTick(log);                                // 貴人訂貨：排程、上門、交貨（33_orders.js〔patron〕）
  govTick(log);                                   // 官府注文（礦產）：交貨、作廢、上門（33_orders.js〔govorder〕）
  randomEvent(log);
  cityTick(log);
  daimyoTick(log);                                // 大名行列過境：當旬一開始就上旬報（29_favors.js〔daimyo〕）
  komonTick(log);                                 // 木戶黃門的年度傳聞（30_life.js〔komon〕）
  tripEvTick(log);                                // 大相撲開場、手藝人送貨、贓貨被找上門（31_trips.js〔tripev2〕）
  unloadTick(log);                                // 國中物卸留：卸留月開始與結束（28_relations.js〔regfavor4〕）
  kokushoTick(log);                               // 國商助成：回扣進私房錢（28_relations.js〔regfavor4〕）
  pickleTick(log);                                // 醬漬問屋：齋戒的排程、風聲、開始與結束（34_industry.js〔pickle〕）
  sakeTick(log);                                  // 酒問屋：禁酒令頒布與解除、私運珍陀酒上架（34_industry.js〔sake〕）
  syncPrices();                                   // 事件只影響本旬收市；公開牌價維持上旬收市，不在旬中重算
  riotTick(log);
  peopleTick(log);
  if(newYear){yearEndParty(log);yearTick(log)}                // 年底先辦忘年會（記錄上一年），再做新年結算
  if(G.silver<-3000&&!G.ended)endLife('bankrupt');
  enemyTick(log);
  officialMigrate();                              // 本旬若有官員病故、遭害或調走，旬末補上空缺
  rivalHeirTick(log);                             // 本城同業病故或遭害：旬末由私生子繼承（25_guild.js〔guild〕）
  exileTick(log);
  raidTick(log);
  inspectTick(log);
  roninTick(log);                                 // 浪人頭上門要錢（27_staff.js〔ronin〕）
  xgoodsTick(log);
  skimTick(log,s0);
  friendsTick(log);                               // 人情往來、朋友借東西、寄倉、旅商換貨、供不供出（28_relations.js〔friends〕）
  escortTick(log);                                // 答應同行卻沒去拜訪、引見的牽連（29_favors.js〔escort〕）
  gmTick(log);                                    // 公會長：同業公會長離城或過世接任、任內知名度、報告提醒、任內事件（25_guild.js〔gm〕）
  f8Tick(log);                                    // 株札暫扣、專賣株期滿（29_favors.js〔favor8〕）
  outTick(log);                                   // 外城友人：出遊訪友、來訪、注文（31_trips.js〔outfriend〕）
  moveTick(log);                                  // 遷居籌備：友人出事或逾期，約定作廢（32_works.js〔move〕）
  kakeTick(log);                                  // 定約掛賣：解鎖、收帳、標記、主動上門、旬初自動填貨（31_trips.js〔kake〕）
  dapanTick(log);                                 // 大盤永久停貨：例會旬勸你搬走（34_industry.js〔dapan〕，第三百二十八節）
  kenjoTick(log);                                 // 帝都獻上：觸發、普請方六階來城收貨、正月新增珍品產地（35_late_game.js〔kenjo〕）
  bzTick(log);                                    // 商人番付：季末最後一旬發行（30_life.js〔banzuke〕）
  roleShiftTick();                                // 職業調整：每季補足仲買人、旅商人、差配人的基本數（28_relations.js〔enlist〕）
  driftTick(log);                                 // 另謀高就：本城沒見過面的人才離城或被同業聘走（28_relations.js〔enlist〕）
  stressTick(log);                                // 壓力：節慶、供貨不穩、失火；依狀態壓低本旬行動點數（30_life.js〔stress〕）
  if(TURNRP){const ps=Object.values(TURNRP.publicSpend||{}).reduce((a,v)=>a+v,0),ci=G.carryIn||{},cw=ci.windfall||0,cb=ci.branch||0,ck=ci.kake||0;G.carryIn={};TURNRP.windfall=(TURNRP.windfall||0)+cw;TURNRP.branch=cb;TURNRP.kakeDep=ck;TURNRP.net=G.silver-s0-ps+cw+cb+ck;TURNRP.skim=G.lastSkim||0;TURNRP.date=dateStr()}
  G.report=TURNRP;TURNRP=null;
  injuryTick(log);
  G.life.peak=Math.max(G.life.peak,G.silver);
  recordSilver();
  save();
  return log;
}
