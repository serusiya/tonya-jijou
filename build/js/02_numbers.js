/* ═════ [costs] ═════ */
/* =====================================================================
 * 02_numbers.js〔costs〕 — 費用總表
 *  所有「貿易商品以外」的物品與任務花費，都集中在 COSTS：
 *    cur：'silver' 現款（商號帳上資金）／'gold' 私房錢（主人自己的錢）
 *    amt：基本金額（兩）；有 per 者，實付 = amt × 倍數（官階、船隊數…），倍數由呼叫處給。
 *  用法：costOf(k,倍數)、costTxt(k,倍數)→「現款 20 兩」、afford(k,倍數)、spend(k,倍數)、shortMsg(k,倍數)。
 *  罰款、利息、薪資等「按比例或變動」的支出不在此表。貿易商品的進貨款、委託採買的雜費也不在此表。
 * ===================================================================== */
const CUR_NAME={silver:'現款',gold:'私房錢'};
const COSTS={
  /* —— 拜訪·結交 —— */
  selfIntro:{name:'毛遂自薦備禮',cur:'silver',amt:20},
  selfIntroRefused:{name:'登門被擋車馬費',cur:'silver',amt:8},
  visitRefused:{name:'拜訪被拒車馬費（上限）',cur:'silver',amt:5},
  introFee:{name:'請引薦禮金',cur:'silver',amt:20,per:'目標官階'},
  scout:{name:'探聽性向',cur:'silver',amt:25,per:'目標官階'},
  befriend:{name:'宴會',cur:'silver',amt:60},
  /* —— 贈禮：六種禮物不花錢，拜訪時的賄賂由三檔出價決定（24_visit.js〔battle〕） —— */
  /* —— 官員請託不另收錢（賄賂已在拜訪戰鬥中付過，見 12_people.js 的 doFavor） —— */
  inspectBribe:{name:'查貨賄賂',cur:'silver',amt:30,per:'官階'},
  /* —— 商號·人事 —— */
  apprentice:{name:'招丁稚身價銀',cur:'silver',amt:20},
  wsBuild:{name:'工房建造與擴建',cur:'silver',amt:3000},   // 金額照等級（ODDS.ws.buildCost）
  wsRun:{name:'工房開銷（加工費、街坊工錢、加班錢）',cur:'silver',amt:0},
  wsBuy:{name:'工房求批進料（向旅商批的原料）',cur:'silver',amt:0},
  recruitIntro:{name:'請介紹人物色人才禮金',cur:'silver',amt:40},
  enlistTalk:{name:'延攬說合禮金',cur:'silver',amt:20},
  hireMonths:{name:'聘金（月例的倍數）',cur:'silver',amt:4,per:'月例'},
  allowance:{name:'雇員零用錢',cur:'silver',amt:5},
  reliefSoup:{name:'御救小屋合辦',cur:'silver',amt:800},
  banditBribe:{name:'買通賊黨',cur:'gold',amt:300},
  branchOpen:{name:'分號開店資金',cur:'silver',amt:2000},
  banditQuell:{name:'討賊軍費',cur:'silver',amt:3000},
  encounter:{name:'路遇應酬',cur:'silver',amt:50},
  /* —— 產業·設施 —— */
  shipBuild:{name:'造船費（聘船長時）',cur:'silver',amt:600,per:'聘後的船長數'},
  whUp:{name:'增建倉庫',cur:'silver',amt:1500,per:'現有倉庫數'},
  charity:{name:'開倉施粥',cur:'silver',amt:120},
  guildBond:{name:'協議訂約金（付給大盤，退出或違約作廢）',cur:'silver',amt:1000},
  dapanSettle1:{name:'與大盤和解（停貨一，全額為訂約金）',cur:'silver',amt:10000},
  dapanSettle2:{name:'與大盤和解（停貨二，全額為訂約金）',cur:'silver',amt:20000},
  dapanKogi1:{name:'公儀調停（停貨一）',cur:'silver',amt:5000},
  dapanKogi2:{name:'公儀調停（停貨二）',cur:'silver',amt:8000},
  bekkeOpen:{name:'開別家的資金',cur:'silver',amt:10000},
  /* —— 家族 —— */
  marryRival:{name:'聘禮：同行之女',cur:'silver',amt:400},
  marryOfficial:{name:'聘禮：官家之女',cur:'silver',amt:800},
  marryCommoner:{name:'聘禮：町人之女',cur:'silver',amt:200},
  kidDebt:{name:'替敗家子還債',cur:'silver',amt:500},
  pathShop:{name:'子女歷練：學商（每年）',cur:'silver',amt:30},
  pathSea:{name:'子女歷練：海運（每年）',cur:'silver',amt:50},
  pathCourt:{name:'子女歷練：侍童（每年）',cur:'silver',amt:40},
  /* —— 吉原 —— */
  feast:{name:'包場花金夜宴',cur:'gold',amt:80},
  temple:{name:'寺社參拜（免費；香油錢另捐）',cur:'gold',amt:0},
  onsen:{name:'溫泉旅籠',cur:'gold',amt:5},
  nominate:{name:'指名花魁',cur:'gold',amt:20},
  oiranGiftMul:{name:'花魁禮物價格倍率（指名後）',cur:'gold',amt:2},
  ransom:{name:'花魁贖身（基本價，±100）',cur:'gold',amt:1000},
  /* —— 暗殺 —— */
  assassin:{name:'暗殺',cur:'gold',amt:500},
  /* —— 放火 —— */
  arson:{name:'放火（燒同業倉庫）',cur:'gold',amt:500},
  /* —— 官員運作（好感 100）—— */
  frame:{name:'栽贓同業（吟味方官員）',cur:'gold',amt:500},
  suppress:{name:'打壓同業（普請方官員）',cur:'gold',amt:500}
};
/** 花魁專屬禮物（首飾與化妝品），價格也在總表。 */
[['o1','銀簪',100],['o2','京白粉',110],['o3','紅花口脂',120],['o4','鬢付髮油',130],['o5','眉黛',150],['o6','蒔繪梳',180],['o7','螺鈿手鏡',220],['o8','琥珀頸飾',250],['o9','翡翠玉鐲',280],['o10','珊瑚簪',300]]
  .forEach(([k,name,amt])=>{COSTS['oiranGift_'+k]={name:'花魁禮物：'+name,cur:'gold',amt}});

const costOf=(k,mul)=>Math.round(COSTS[k].amt*(mul===undefined?1:mul));
const costTxt=(k,mul)=>UT('cost.txt',{cur:CUR_NAME[COSTS[k].cur],a:costOf(k,mul)});
/** 按鈕用金額：記號＋數字，不寫「兩」。現款＝方孔銀幣（深藍灰數字），私房錢＝小判金幣（深琥珀數字）。訊息與說明文字仍用 costTxt。 */
const coinHtml=(cur,amt)=>'<span class="money '+(cur==='gold'?'mg':'ms')+'"><i class="cmark '+(cur==='gold'?'koban':'zeni')+'" aria-label="'+CUR_NAME[cur]+'"></i>'+fmt(amt)+'</span>';
const costBtn=(k,mul)=>coinHtml(COSTS[k].cur,costOf(k,mul));
const walletOf=k=>COSTS[k].cur;
/** 錢夠不夠（amt 可自行指定，如依官階算出的金額）。 */
const afford=(k,mul)=>G[COSTS[k].cur]>=costOf(k,mul);
const affordAmt=(k,amt)=>G[COSTS[k].cur]>=amt;
/** 主動支出帳：鍵＝「文字鍵|對象代號」（如 spend.buy|prod_0101、cost:visit），畫面以 spendLabel 轉成文字。 */
const SPEND_ARG={'spend.buy':a=>COMM_MAP[a]?COMM_MAP[a].short:a,'spend.lot':a=>COMM_MAP[a]?COMM_MAP[a].short:a,'spend.brokerLot':a=>COMM_MAP[a]?COMM_MAP[a].short:a,'spend.xloan':a=>COMM_MAP[a]?COMM_MAP[a].short:a,'spend.tribute':a=>nameOf(a),'spend.bribe':a=>nameOf(a),'spend.voyage':a=>CITY(a)?CITY(a).name:a,'spend.staffEv':a=>UT('sev.label.'+a),'spend.ronin':a=>nameOf(a)};
function spendLabel(k){
  if(k.startsWith('cost:')){const c=COSTS[k.slice(5)];return c?c.name:k}
  const i=k.indexOf('|'),t=i<0?k:k.slice(0,i),a=i<0?'':k.slice(i+1);
  if(UI_TXT[t]===undefined)return k;                 // 舊存檔留下的中文帳目，照原樣顯示
  return UT(t,{n:SPEND_ARG[t]?SPEND_ARG[t](a):a});
}
/** 扣款，回傳實扣金額。 */
function notePublicSpend(label,amt){
  if(!(amt>0))return amt;
  if(typeof TURNRP!=='undefined'&&TURNRP){
    TURNRP.inTurn=TURNRP.inTurn||{};
    TURNRP.inTurn[label]=(TURNRP.inTurn[label]||0)+amt;
    return amt;
  }
  G.publicSpend=G.publicSpend||{};
  G.publicSpend[label]=(G.publicSpend[label]||0)+amt;
  return amt;
}
function payPublic(label,amt){G.silver-=amt;notePublicSpend(label,amt);return amt}
function spend(k,mul){const c=COSTS[k],a=costOf(k,mul);if(c.cur==='silver')payPublic('cost:'+k,a);else G[c.cur]-=a;return a}
function spendAmt(k,amt){const c=COSTS[k];if(c.cur==='silver')payPublic('cost:'+k,amt);else G[c.cur]-=amt;return amt}
/** 統一的不足訊息。 */
function shortMsg(k,mul){
  const c=COSTS[k],a=costOf(k,mul);
  return MSG(c.cur==='silver'?'cost.shortSilver':'cost.shortGold',{n:c.name,a:fmt(a)});
}
/* ═════ [odds] ═════ */
/* =====================================================================
 * 02_numbers.js〔odds〕 — 隨機事件機率總表
 *  所有「擲骰」的機率、權重、基準值與上下限都集中在 ODDS。
 *  程式只在擲骰處讀取 ODDS，不再寫死數字；要調整遊戲的運氣，改這裡即可。
 *  p：基本機率（0～1）。有修正公式者，列出各項係數：base 基準、per* 每單位增量、min/max 夾限。
 *  修正來源（風聲 heat、知名度 fame、保鏢、仇人…）仍由各系統代入。
 * ===================================================================== */
const ODDS={
  retail:{name:'零售商上門抱怨貨色（第三百四十九節）：每旬機率（上一旬有出日常貨才擲）；賠償金額範圍（兩，取整到十）；賠或不理時市佔成長倍率增減的百分點；不理時知名度扣分',p:0.02,amt:[50,200],share:[1,3],fame:[1,3]},
  bz:{name:'商人番付與花邊八卦（30_life.js〔banzuke〕）',top:10,guests:[6,8],
    rv:{init:[3,8],g0:0.025,share:0.3,noise:0.03,min:0.4,max:50,heir:0.8,ev:{fire:-0.15,theft:-0.05,wreck:-0.08,caught:-0.1,susp:-0.06,haul:0.05,lot:-0.02,gm:0.02}},
    gs:{init:[1,5],min:0.2,max:30,fame:0.6,fameDrift:4,dealFame:[1,2],
      trip:[{k:'big',w:12,r:[0.2,0.4]},{k:'good',w:36,r:[0.05,0.15]},{k:'flat',w:26,r:[-0.03,0.03]},{k:'loss',w:19,r:[-0.15,-0.05]},{k:'rob',w:7,r:[-0.4,-0.2]}]},
    chase:{k:0.1,cap:0.15},gap:[0.9,0.6],gossip:[3,4],falseP:0.3,keep:4,heatGossip:3,flowerGossip:600,topicTurns:9,sayP:0.3},   // 身代以玩家開局現款為基準的倍數；rv 同業、gs 旅商（每季行商結果）；chase 追趕：你身代比他高時，他每季多長 k × log2（你 ÷ 他），最多 cap（第二百七十六節）；gap：和上一位（或榜尾）相比，只差一步／還差一截的比例；falseP：八卦是假的比例
  f8:{name:'0.8 先行請託（29_favors.js〔favor8〕）',fearTurns:3,fraud:{sea:[3500,4500],land:[2500,3500]},fraudRest:3,fraudHeat:1.5,suspCost:3000,suspTurns:3,suspAff:30,suspHeat:1,mono:{mono5:{cost:5000,turns:3},mono6:{cost:10000,turns:9}},monoBuyX:2,kesshoGold:1000,kesshoMin:3,newTown:{cost:6000,p:[0.4,0.7,1],pop:0.08,cd:12,cost6:10000,pop6:0.16,fame6:20},lossRate:0.5,lossCap:800,theftBack:[0.2,0.3]},
  gm:{name:'問屋公會長（25_guild.js〔gm〕）',fameWin:5,famePerTurn:0.1,rivalAff:3,voteAff:5,bribeVar:0.1,canvassX:3,canvassComp:[0.5,1,1.5,2],canvassShare:2,fineX:1.2,evP:0.5,arbFav:10,arbHurt:20,arbAff:5,arbCost:[500,1500],levy:[3000,8000],levyFame:5,levyAff:40},   // canvassComp：投票人與對手相容（格格不入、相談甚歡、意氣相投、一見如故）的心防係數；canvassShare：對手市佔每多一成，心防 +20%
  sick:{name:'病倒（29_favors.js〔sick〕）',flower:{nom:3,turns:2},stress:{turns:3}},   // stress：壓力到 90 病倒，靜養三旬（30_life.js〔stress〕）   // 吉原同一旬指名第 nom 位花魁後病倒，之後 turns 個完整的旬不能出門
  staple:{name:'必需品的遊戲單位與需求（第二百七十四節）：一件的價值是原資料的幾倍（基準價乘這個數，件數相應變少；畫面上的單位文字不改）；每千人每旬需求按原資料單位計的權重；需求件數下限（新單位）',unit:1.5,demand:0.75,min:20},
  marketFloor:{name:'大盤牌價地板（固定基準價倍數）；收市價低於地板時，下一旬牌價與收市價脫鉤',staple:1.50,normal:1.20,luxury:1.05},
  /* —— 每旬隨機事件（旬報）—— */
  eventRate:{name:'每旬隨機事件發生率',p:0.75},
  eventW:{name:'當季事件抽選權重（相對值）',fire:3,famine:2,harvest:2,typhoon:2,plague:2,military:2,sword:2,flower:2,dump:2,boom:2,inspect:2,fall:1.5,greed:1.5,thief:1.2,renqing:1.2},
  officialTransfer:{name:'本城官員與外地同系同階官員互調（每旬，第四百一十三節）：pRank＝一到六階每位官員每旬被調走的機率（低階常換、五六階很少動）；到任未滿 minTenure 旬不調；一旬最多一人',pRank:[0.006,0.006,0.003,0.003,0.001,0.001],minTenure:72},
  residenceTransfer:{name:'名門宅邸人物與外地同身分人物互換（每旬）；好感 ≥ keepAff 的本城熟人不搬走（第三百八十八節）',p:0.10,keepAff:60},
  fallScapegoat:{name:'官員受你牽連（好感<10）把罪責推給你',p:0.6},
  extortExp:{name:'官員索賄（含壓驚錢）開口後幾旬沒付就作廢、好感扣幾成（第三百八十一節）',turns:9,cut:0.3},
  fall:{name:'政敵拿你與交好官員的往來做文章（第三百五十五、三百九十五節）：先要壓驚錢，逾期不給好感扣幾成（lateCut）；他已有沒付的索賄、開不了口時直接扣幾成（cut）',cut:0.4,lateCut:0.4},
  thiefRepel:{name:'盜賊夜探，保鏢≥2 名當場擊退',p:0.7},
  /* —— 市場·治安 —— */
  fire:{name:'倉庫火災（易燃品）',base:0.012,flamDiv:200,winter:1.8,guardCut:0.1,heavy:0.6,light:0.35,heavyP:0.5},
  riotScapegoat:{name:'打毀後被當替罪羊',staple:0.8,other:0.2,affDiv:120,min:0.05,max:0.8},
  rivalShip:{name:'同業每旬實際出貨（隨機波動與超賣）／相場進貨係數（參加協議者享聯合採購價；未參加者照市價）',base:0.58,otherShare:0.005,lo:0.7,hi:1.1,normalPow:4,overP:0.1,overRival:0.05,mulMin:1.8,mulMax:2.6,news:0.4,buyMult:0.93},
  priceWin:{name:'收市價計算視窗（旬數）：必需品快漲快跌，奢侈品最慢',staple:3,normal:6,luxury:9},
  fest:{name:'節慶當旬需求倍率（一般貨／節慶搶手貨）',all:2,hot:2.5},
  enlist:{name:'延攬熟人：各職階所需好感、各職能力下限、介紹人交情扣減、婉拒扣好感（28_relations.js〔enlist〕）',aff:{clerk:50,shopHand:50,captain:50,courier:50,guard:50,banto:65,wsBanto:65,landBanto:65,seaBanto:65,chief:80},stat:{clerk:{commerce_skill:40},shopHand:{diplomacy_charm:40},wsBanto:{commerce_skill:40},banto:{commerce_skill:50},landBanto:{commerce_skill:50},seaBanto:{commerce_skill:50},chief:{commerce_skill:50,integrity_loyalty:40},courier:{diplomacy_charm:50},captain:{audacity_courage:50},guard:{audacity_courage:50,integrity_loyalty:45}},   // stat：延攬各職的能力下限（比物色寬）
  introMin:1,introMax:2,refuse:2},
  drift:{name:'另謀高就：本城沒見過面的人才多於保留數時，每旬一人搬到別的城的機率',p:0.35,keep:12},
  roleShift:{name:'職業調整：每季第一旬，本城低於基本數的身分從多出的身分轉入一人（只轉沒見過面、手帳沒有的人）',base:{broker:2,guest:6,manager:4}},
  shareShip:{name:'市佔修正：沒出貨不加市佔（出貨達配額幾成才算）；舊算法達幾成算有市場、掉到幾成回到新人；有市場後實際出貨占比的比重',shipMin:0.5,est:0.10,reset:0.05,w:0.6},
  riot:{name:'打毀：主食或鹽的收市價同時高於「基準價幾倍」與「近幾旬平常價的幾倍」、連續幾旬（平常價紀錄未滿 minHist 旬時只看基準價倍數；第二百七十、二百七十三節）；打毀時搶走的庫存比例（主食／其他）、當替罪羊時罰現款的比例',idx:2.5,rel:1.1,hist:27,minHist:9,streak:5,omen:3,loot:{staple:1/3,other:0.25},fine:0.125},
  dapanDependency:{name:'大盤依賴度（實際出貨來源的固定基準價額加權）',win:9,knownMin:0.95},
  lux:{name:'奢侈品需求冷熱循環（久無買家、一賣吃數年）',warmMin:10,warmMax:30,dryMin:18,dryMax:100,dryMult:0.08,burstT:2,mulDiv:3,mulMin:9,mulMax:27,news:0.9},
  buyLimit:{name:'相場進貨上限（需求×市佔率；參加協議者再加協議配額；番頭與大番頭每人加成；無條件捨去，至少 1）',mult:0.8,perBantou:0.3},
  chief:{name:'大番頭每旬自理事務（70%自動問候／10%意外之財／20%無事；大番頭累計賺得的意外之財超過當前現款，下一旬必捲款潛逃）',visitP:0.7,windfallP:0.1,visitMin:1,visitMax:3,gainMin:5,gainMax:10,newFriendP:0.25,windfallMin:0.01,windfallMax:0.10},
  hold:{name:'持有成本與風險（依貨值）',rate:0.003,riskDiv:400000,riskMax:0.12,lossMin:0.1,lossMax:0.35,guardCut:0.1},
  rivalEvent:{name:'同業突發事件',p:0.05,good:0.5,news:0.5},
  cartelPledged:{name:'誓言守配額卻超量被查獲（grace：超出這幾件以內不算違約；minBase：算超出幅度時配額至少當這幾件，避免配額 0、1 的奢侈品一件就算超出一倍；第四百零八節）',base:0.25,slope:0.35,max:0.9,grace:1,minBase:2},
  guildPolicy:{name:'開局第一期的協議方針（維持／減供各半）；之後由例會投票決定。參加協議者的配額與同業目標供給，維持依難度為各自穩定供應量的 105%／100%／90%（天崩同困難）、減供一律七成',normal:0.5,normalRatio:0.9,restrictRatio:0.7,diffNormal:{easy:1.05,normal:1,hard:0.9,hell:0.9},easyYear1:true,diffDefault:'easy'},   // diffNormal：維持期的比例依難度（簡易、一般、困難、天崩；第二百八十二節），normalRatio 只留作舊程式相容；easyYear1：簡易模式開局第一年的例會同業一律投維持（第二百八十四節）；diffDefault：開局畫面預設選的難度（第二百八十五節）
  hellStart:{name:'天崩難度各流派固定的最險惡小港開局城（產地孤立＋人口極少）',grain:'city_051',marine:'city_029',timber:'city_071',mining:'city_089',textile:'city_071',medicine:'city_029',luxury:'city_071',sake:'city_054',pickle:'city_029'},
  meeting:{name:'公會例會：菓子折份量（兩）、起標、出價級距；同業跟票上限、沒你投票時投減供機率、不出價機率',lotMin:8000,lotMax:12000,start:6000,step:500,followMax:0.8,restrictP:0.6,skipP:0.25},
  guildBond:{name:'協議訂約金一期的旬數（自動續押，期滿分配違約金）',turns:9},
  cityPopulation:{name:'城市人口每九旬依全城需求被滿足的比例調整（第二百五十五節起大幅 ±1%、小幅 ±0.6%）（平常需求，不含節慶、大名行列、大相撲、夫人捧場與奢侈品冷熱；同業與你的出貨合計，每項以需求為上限、按基準價加權，九旬平均）：hi 以上 +all、mid 以上 +majority、lo 以上 −majority、lo 以下 −all',turns:9,all:0.01,majority:0.006,hi:0.80,mid:0.72,lo:0.62,min:1000},
  newProd:{name:'每年一月上旬，隨機城市新增一項本業貨產地',p:0.10},
  buyout:{name:'大口買付：五區各自每季隨機一個月；首年略過第一季；cycleRegions 的地區只封那個月裡隨機一旬（南海，第三百一十四節）',quarters:[[1,3],[4,6],[7,9],[10,12]],firstYearSkip:1,cycleRegions:['reg_south']},
  regionTrait:{name:'地區特色（本店所在地區；第三百一十四節）：北境倉庫損耗與失火減半、東海道陸運運量 1.4 倍、西道海運運量 1.4 倍',reg_north:{spoil:0.5,fire:0.5},reg_east:{land:1.4},reg_west:{sea:1.4},reg_central:{spoil:0.5,fire:0.5,land:1.4,sea:1.4,noShrink:true}},   // 京畿：四地區的好處全包、人口只增不減（第三百一十四節）
  /* —— 人際·員工·家族 —— */
  introBacklash:{name:'引薦性向全不合時反遭嫌棄',p:0.35},
  skim:{name:'員工私吞（每旬；其餘倍率見 27_staff.js〔staffcare〕 的 STAFF）',greed:0.6,betray:0.5,loyal:0.7,cap:0.6},
  flee:{name:'番頭／大番頭捲款潛逃',p:0.004},
  auditDetect:{name:'查帳查出私吞',base:0.5,commerceDiv:200,max:0.95},
  marry:{name:'說親成功率',base:0.45,perScore:0.2,min:0.15,max:0.95},
  prodigal:{name:'子女淪為敗家子（每年）',p:0.3},
  birth:{name:'添丁（每年）',p:0.24,male:0.5},
  death:{name:'主角死亡（每年新年擲一次；rollAge 歲起才擲，startAge 歲起每年遞增）',rollAge:40,startAge:45,perYear:0.022,base:0.003},
  /* —— 出門·路遇·仇人 —— */
  ambushDefend:{name:'遇襲時保鏢戰力≥此值必定退敵，否則以 (戰力/此值)² 為退敵率',power:70},
  ambush:{name:'出門遇襲',base:0.005,perFame:0.0001,min:0.005,max:0.03,perEnemy:0.03},
  encounter:{name:'路遇求助的人',p:0.10,known:0.5},
  enemyFire:{name:'每位仇人增加的失火機率',p:0.02},
  enemyThief:{name:'每位仇人增加的盜賊機率',p:0.02},
  /* —— 官府 —— */
  imperial:{name:'欽差突查：風聲高於此值才會被罰款',heat:4},
  calm:{name:'巡見使口添：一般風聲不增加的旬數（重罪照加）',turns:9},
  out:{name:'外城友人（31_trips.js〔outfriend〕）：幾旬沒往來就淡忘、幾旬起標久未聯絡；牽線機率與起始好感、順道問候好感；寄信的送信費、好感增量、最多加到；作客與來訪的好感門檻；來訪機率、好感、減壓；作客的好感、減壓、經友人引見的機率、每旬路費（私房錢）、沒有大番頭時每旬短少的現款比例；注文的好感門檻、每旬出現機率、加價範圍（好感門檻～100）、幾旬內要出發、交齊加好感、失約扣好感；遠國奉行引薦的起始好感；注文數量（第四百一十六節）：對方城市這項貨幾旬的需求、最少幾件、依友人身分的總金額上限（好感越高最多再加幾成）',meetP:0.25,meetAff:20,greetAff:5,letterFee:50,letterGain:[4,8],letterCap:60,visitAff:60,comeP:0.03,comeAff:3,comeRelief:5,tripAff:10,tripRelief:10,tripMeetP:0.3,tripGold:20,awayLoss:0.02,chumonAff:40,chumonP:0.10,chumonUp:[0.1,0.3],chumonTurns:6,chumonDemT:[2,4],chumonMin:10,chumonCapV:{guest:3000,rival:5000,broker:6000,manager:8000},chumonCapAff:0.5,chumonDone:5,chumonFail:20,introAff:40,forget:72,forgetWarn:54},
  kake:{name:'定約掛賣（31_trips.js〔kake〕）：解鎖市佔、請託好感、主動上門的好感與機率、每旬標記人數、合約旬數、每張合約佔有效總資產、三個方案的數量與價格倍率、手付比例、不超過旅商身代的比例、每旬不超過單項庫存上限的比例、大單門檻（台詞用）；貸倒機率、番頭商才每幾點減多少、災情年倍數、旅商不在時的貸倒機率、貸倒扣好感；拖一季的機率（好感 60 時）與旬數；失約扣好感',unlock:0.10,aff:60,selfAff:100,selfP:0.03,marks:[3,5],turns:9,frac:1/9,plans:[{k:'lo',q:1.2,p:0.9},{k:'mid',q:1,p:0.95},{k:'hi',q:0.8,p:1}],dep:0.2,worthCap:0.3,capHalf:0.5,bigTotal:5000,bad:0.05,skillPer:20,skillCut:0.01,disasterX:2,goneBad:0.5,badAff:20,late:0.10,lateTurns:9,failAff:30,mining:{frac:1/5,worthCap:0.6}},
  btMerchant:{name:'拜訪商人（24_visit.js〔battle〕，第四百五十三節）：同業大手與其他商人的心防；三檔價錢與猜中時打掉的心防比例；沒猜中白給；台詞暗示準確度',rivalHp:120,hp:50,tier:[0.2,0.4,0.6],hintAcc:0.85,friendAff:80,friendStart:0.5},
  btTell:{name:'拜訪時對方說謊露出破綻（24_visit.js〔battle〕，第四百六十四節）：提示台詞是謊話時，露出破綻的機率；說謊時只要不選他說的那一檔都算猜中',p:0.5},
  evil:{name:'惡德（31_trips.js〔tripev2〕；判定與懲罰見 ODDS.komon）：闕所、暗殺、放火、栽贓、打壓、黑市違禁品（二三層每滿 bmPer 兩一次）；失手或事敗的倍率',kessho:5,assassin:3,arson:3,frame:2,suppress:2,blackmarket:1,bmPer:10000,failMul:0.5},
  heat:{name:'風聲來源（只算與官員的往來與勾結）：拜訪官員出過價（visit 一般與清官、visitGreedy 貪官）、寄信給貪官、一般請託開口、賣捌口利、吉原夜宴有役人入席；own＝勾結類請託各有自己的風聲、不另加；none＝不加風聲的請託（壓風聲與正當申報）',visit:0.1,visitGreedy:0.15,favor:0.1,sellAid:0.5,feast:0.5,own:['sellAid','rconsignSea','rconsignLand','rkokusho','suspend','rwreck','rrobbed'],none:['hush','kogi','rvisit','fireAid','cargoAid','theftAid','rbuyRelief']},
  inspect:{name:'官吏查貨（每旬；跟風聲無關，袖之下期間不來。passP 沒有違禁品又公事公辦時出事的機率，其中 seizeP 改為扣走貨值最高的正貨 seizeLo～seizeHi 件，否則罰 fineLo～fineHi 兩；heldHeat 有違禁品時賄賂加的風聲；第四百零九節）',base:0.30,perFame:0.25,min:0.05,max:0.30,passP:0.25,seizeP:0.3,seizeLo:1,seizeHi:2,fineLo:20,fineHi:30,heldHeat:0.5},
  regionRevoke:{name:'風聲≥5 時，巡見使吊銷許可（每旬）',p:0.03,heat:5},
  /* —— 走私 —— */
  smugSeize:{name:'走私船入港被扣',perDanger:0.06,perHeat:0.01,blind:0.05,min:0.02,max:0.6},
  confess:{name:'被捕者供出主使',base:0.75,loyalDiv:130,min:0.1,max:0.7},
  /* —— 海陸運（遇險率隨旬數累積，受船長膽力影響）—— */
  crewRisk:{name:'船長／飛腳能力換算遇險倍率',base:1.3,perCourage:0.006,commerceDiv:500,min:0.7,max:1.3},
  voyageRisk:{name:'委託採買每旬遇險率',sea:0.03,land:0.022,guardLand:0.004,min:0.03,max:0.35,escortMul:0.5},
  voyageKind:{name:'委託採買：夾帶他行貨的機率（第三百五十三節；有沒有本業貨都一樣，不再整船改買他行貨）、夾帶最多用掉委託金與單趟運量的比例；唐物藥種夾帶違禁品的機率、數量、只夾帶哪幾樣（珍陀酒、珈琲豆、黑糖）',cross:0.2,xShare:0.2,xLoad:0.2,carry:0.2,carryMin:3,carryMax:5,carryItems:['wine','glass','cloth']},
  originSupply:{name:'每城、每項貨、每月固定的產地供貨指數；豐歉影響產地價與每旬產量',min:0.60,max:1.40,priceSlope:0.30,priceMin:0.85,priceMax:1.15,priceJitter:0.06,production:{staple:1.15,normal:0.85,luxury:0.35},repeat:{staple:0.8,normal:0.6,luxury:0.4}},
  originStock:{name:'產地存貨（第三百八十三、四百零六節）：最多保留旬數、豐歉門檻（約兩成歉收／六成普通／兩成豐收）、各類貨品每旬產量 [歉收,普通,豐收]、低於總量幾成顯示「當地貨源已被買走大半」',keepTurns:3,lowIdx:0.85,highIdx:1.15,prod:{staple:[60,120,180],normal:[30,60,90],luxury:[10,20,30]},depletedRatio:0.5},
  voyageMix:{name:'多項本業貨的委託採買分配：少數均衡，多數偏重或集中於一項',balanced:0.10,biased:0.60,biasedMin:0.60,biasedMax:0.75,focusMin:0.75,focusMax:0.90,supplyPow:1.5,pricePow:2},
  smugRisk:{name:'走私船每旬遇險率',p:0.04,min:0.03,max:0.45},
  /* —— 跨行貨物 —— */
  xLoan:{name:'商人拿貨抵押借錢上門（每旬）',p:0.05},
  xForce:{name:'役人硬塞貨物（每旬）',p:0.04},
  smugglerArrest:{name:'闇商人落網（每旬，近期替你脫手者）',from:3,perHeat:0.02,max:0.12,window:36,jail:36},
  /* —— 其他 —— */
  chatMix:{name:'點人聊天內容比例（其餘為閒聊）',outsider:0.2,staff:0.3},
  gossipMet:{name:'聊天：偏向說已認識者的流言',p:0.6},
  /* —— 醜聞扣知名度（直接扣，不打折）—— */
  fame:{name:'知名度：上限、階級門檻；私房錢滿 goldTier 兩再加一階（只加一階）；gate 以上小事件不加、中事件三分之一、大事件一律照原值',gate:125,midCut:1/3,cap:200,tiers:[30,80,150],goldTier:2000},
  fameLoss:{name:'醜聞扣知名度',kakeFail:1,patronFail:2,govFail:2,govWarFail:5,kuraFail:2,staffEv:1,inspect:6,scapegoat:3,cartelPledged:4,stall:1,cartelSecret:5,yamiCaught:5,urgeRefuse:3,kyusaiFail:2,riot:8,raid1:2,raid2:6,raid3:12,region:3,arrest:6,flowerPer200:0.5,raidRival:2,disown:2,tributeFail:1,gmFall:10,gmLevy:5},
  /* —— 暗殺 —— */
  assassin:{name:'暗殺成功率',base:0.45,courageDiv:250,commerceDiv:400,perRank:0.06,min:0.12,max:0.85},
  assInvestigate:{name:'命案後官府追查',base:0.12,perHeat:0.03,perRank:0.04,min:0.15,max:0.6},
  /* —— 放火（同暗殺機制；對象為隨機同業，視同官階 3）—— */
  arson:{name:'放火成功率',base:0.45,courageDiv:250,commerceDiv:400,rank:3,perRank:0.06,min:0.12,max:0.85,minCourage:70},
  /* —— 官員栽贓（吟味方）／打壓（普請方）：機制同放火，成功率以官員自身膽力與商才計 —— */
  frame:{name:'栽贓成功率',base:0.45,courageDiv:250,commerceDiv:400,rank:3,perRank:0.06,min:0.12,max:0.85},
  suppress:{name:'打壓成功率',base:0.45,courageDiv:250,commerceDiv:400,rank:3,perRank:0.06,min:0.12,max:0.85,turns:6,evMul:0.6},
  schemeInvestigate:{name:'官員運作後被查辦',base:0.12,perHeat:0.03,rank:3,perRank:0.04,min:0.15,max:0.6},
  /* —— 上貢（勘定方官員好感 100）：限期內備妥本業貨，到期按市價倍數自動上貢 —— */
  tribute:{name:'上貢',quotaMult:3,min:5,turns:4,priceMul:3,fame:3,shareUp:0.05,failAff:30},
  arsonInvestigate:{name:'縱火後官府追查',base:0.12,perHeat:0.03,rank:3,perRank:0.04,min:0.15,max:0.6}
  /* 店員偶發事件（27_staff.js〔staffevents〕）：每旬每位店員約 0.9% 起事、全店每旬最多一件；權重 w*；金額 90～110 兩；
     payAff／ignAff 出錢／不管的好感增減，payLoyal 忠誠成長，jail 關押旬數，relapse 賭癮再犯機率，creditor 債主上門機率，quit 番頭以上請辭機率 */
  ,staffEvent:{name:'店員偶發事件',perEmp:0.009,cap:0.12,cooldown:36,wedTenure:36,costMin:90,costMax:110,
    wWeak:6,wStat:2,wIll:1.5,wIllWeak:4,wWed:1.5,wPoach:1.5,wFrame:0.5,
    gamble:{payAff:12,ignAff:-10,relapse:0.3,relapseMin:9,relapseMax:30,skimTurns:36,creditor:0.2},
    drunk:{payAff:8,ignAff:-8,jail:3},
    ill:{payAff:15,payLoyal:2,ignAff:-12,quit:0.1},
    wed:{payAff:10,payLoyal:1,ignAff:-3},
    poach:{payAff:5},
    frame:{payAff:10,ignAff:-15,jail:6}}
  /* 災情救濟請託（27_staff.js〔relief〕）：soup 施粥（知名度、風聲減量、主食行情倍率、官員好感），import 緊急御免（旬數、進貨上限倍數、知名度），build 普請御用（每項收購約幾旬配額、收購價倍率、知名度） */
  ,branch:{name:'暖簾分（27_staff.js〔branch〕）：大番頭年資、累計意外之財門檻、調貨機率、給滿次數、送回金額、回絕次數、送錢機率與金額',tenure:36,wind:10000,visitP:0.1,times:10,repayMin:8000,repayMax:12000,refuse:3,payP:0.05,payMin:3000,payMax:5000}
  ,ronin:{name:'浪人頭（27_staff.js〔ronin〕）：最多結識人數、結識機率（指名、夜宴、遇襲）、結識好感、要錢次數門檻、各階金額（浪人、一～三階）、每升一階機率倍率',maxKnown:3,nominate:0.1,feast:0.15,ambush:0.3,aff:10,times:10,amt:[50,100,200,400],decay:0.75}
  ,smugMeet:{name:'結識闇商人（21_trade.js〔smuggle〕）：指名花魁偶遇、包場夜宴混入的機率，結識時的好感',nominate:0.1,feast:0.15,aff:10}
  ,bandit:{name:'海賊山賊猖獗（27_staff.js〔bandit〕）',turns:3,quellFame:3}
  ,urge:{name:'官府督促與打毀協商（32_works.js〔urge〕）：連續幾季人口減少；御救販售的份量倍數（缺口 × 市佔 × 倍數，各商號分攤）、旬數、失約與交滿的好感、交滿的知名度；推給同業的好感、推託的官員好感；闇商代出的成數、被看穿機率（基本、每超出配額一倍、上限）、罰現款比例、看穿與交不足時闇商人好感、不肯再接的旬數；打毀協商：幾旬內第幾次打毀就傳喚、交滿後的打毀冷卻、米問屋、魚屋只有打毀督促；收購價依好感三檔；不理傳喚或失約的罰款（現款比例、最低）',streak:3,mult:1,riotWin:36,riotN:2,riotCool:12,riotSys:['grain','marine','pickle'],affHi:60,affMid:30,price:{hi:1.2,mid:1,lo:0.8},fineRate:0.25,fineMin:2000,turns:9,failAff:20,doneAff:10,fame:[3,5],pushAff:40,refuseAff:30,yamiCut:0.9,detect:{base:0.008,slope:0.012,max:0.08},fine:0.06,yamiAff:30,yamiShortAff:10,ban:36}
  ,works:{name:'大工程（32_works.js〔works〕）：外港開闢（船奉行五階）、開闢道路（道中奉行五階，陸運運量倍數）與國產取立（遠國奉行六階）的公款、成功率依次數、失敗冷卻旬數、外港的知名度、國產取立的知名度（大事件；第三百七十八節起不再鎖定下限）',port:{cost:15000,fame:10},road:{cost:15000,fame:10,mult:2},kokusan:{cost:30000,fame:20},p:[0.4,0.7,1],cd:12}
  ,extortReport:{name:'告發索賄的官員（12_people.js 的 reportExtort）：風聲減幾點；撤職下獄的機率（一到四階、五六階）',heat:2,fall:0.2,fallHi:0.1}
  ,startEven:{name:'隨機開局時先平均抽地區、再抽城的行業（其餘行業照城數抽；第二百八十一節）',sys:['marine','pickle']}
  ,help:{name:'去店裡幫忙（33_orders.js〔help〕）：私房錢範圍（依對方在本城同業與旅商裡的身代排位）、旅商與同業的好感增幅、探聽到性向的機率、知名度到多少永久停止（只看知名度，不算私房錢那一階；第四百一十一節）',pay:[20,40],affGuest:[3,5],affRival:[2,4],scout:0.3,stopFame:80}
  ,stall:{name:'去市場擺攤（33_orders.js〔stall〕，第四百一十一節）：現款不超過 cashMax 兩才能擺；扣 ap 點行動；現款收入 pay 範圍；知名度扣 fame',cashMax:2000,ap:3,pay:[200,300],fame:1}
  ,ojob:{name:'替官府跑腿抄寫（33_orders.js〔ojob〕，第四百一十一節）：本城一二階、已認識的官員；私房錢範圍、好感增幅、改給貨的機率與件數、知名度到多少永久停止',pay:[20,40],aff:[2,3],goodsP:0.3,goodsQ:[1,3],stopFame:80}
  ,move:{name:'遷居（32_works.js〔move〕）：搬家費、籌備最少與最多幾旬、抵達後幾旬內不能再遷居',fee:2000,prepMin:9,prepMax:18,cool:108}
  ,komon:{name:'木戶黃門宣判（30_life.js〔komon〕）：開局幾旬後開始判定（每季例會旬，機率％＝惡德值）、現款留幾成、壓力增加、本業貨各留幾旬的量（本城需求 × 市佔 × 旬數）、宣判唸幾件',after:72,cashKeep:0.25,stress:30,keepShare:0.05,keepTurns:2,read:4}
  ,komonRumor:{name:'木戶黃門年度傳聞（30_life.js〔komon〕）：惡德值到 region 傳聞落在本地區、到 near 落在本城附近（離本城最近的 nearN 座城之一）',region:10,near:20,nearN:3}
  ,shun:{name:'不在協議時（沒參加或違約被查獲後）：仲買人銷貨的牌價成數（平常 0.7）、旅商人代售價再打的折扣（25_guild.js〔dealers〕）',broker:0.5,xsell:0.7}
  ,rivalLot:{name:'同業調貨（25_guild.js〔dealers〕）：每次的數量範圍、金額上限範圍（取兩者較少的那個）',qty:[30,50],cap:[3000,4000]}
  ,shipOrd:{name:'外地船手頭的官船注文（33_orders.js〔shipord〕，第四百二十節）：加價、送達港口這項貨幾旬的需求、最少件數、總值範圍、交齊加好感、失約扣好感',up:0.3,demT:[3,5],min:10,val:[3000,6000],doneAff:5,failAff:15}
  ,brokerLot:{name:'仲買人調貨（33_orders.js〔brokerlot〕，第四百一十七節）：不在協議時才有；挑貨與份量同同業調貨，價錢是同業調貨的幾倍',mult:1.1}
  ,regConsign:{name:'官船捎帶／官荷捎帶（28_relations.js〔regfavor〕）：第二貴貨的機率、到貨旬數、風聲；sea／land 約值與付款',second:0.2,turns:3,heat:0.2,sea:{value:3000,pay:2000},land:{value:1500,pay:1000}}
  ,honjin:{name:'本陣御用達（28_relations.js〔regfavor〕）：每旬約值、旬數、市價加成、失約扣好感',value:500,turns:3,markup:1.2,failAff:30}
  ,letter:{name:'外地遠國奉行所寄信（28_relations.js〔letters〕）：送信費、好感增量、最多加到、寄給貪官的風聲（其餘官員不加）',fee:100,gainMin:4,gainMax:8,cap:60,heat:0.1}
  ,favor80:{name:'人情往來與朋友事件（28_relations.js〔friends〕）：朋友門檻、慰問與慶功宴好感、朋友來慰問人數與好感',aff:80,gainMin:4,gainMax:8,visitMax:3,visitGainMin:1,visitGainMax:3}
  ,lend:{name:'朋友來借東西（28_relations.js〔friends〕）：閒置連續旬數、冷卻、婉拒扣好感、違禁品機率（一般／闇商人）、借倉旬數與佔倉比例、寄放費率、借人旬數與酬勞、答應加好感',idleTurns:3,cd:12,refuseAff:10,contra:0.05,contraSmug:0.3,lodgeMin:3,lodgeMax:5,lodgeShareMin:0.3,lodgeShareMax:0.5,lodgeFeeRate:0.08,lodgeFeeMin:50,crewMin:2,crewMax:4,feeSea:[150,300],feeLand:[100,200],okAff:5,crewAff:5,hurtMin:2,hurtMax:4,bustInspect:0.6,betrayAff:40}
  ,stash:{name:'向朋友借倉庫（28_relations.js〔friends〕）：放不下時發生的機率、冷卻、保管費率、寄放旬數、過期代賣價、朋友家出事的損失比例',p:0.5,cd:12,feeRate:0.1,turns:3,sellRate:0.7,fireLoss:0.5,theftLoss:0.3}
  ,friendTip:{name:'好感 100 的商人朋友在閒聊中講出官員軟肋',p:0.2}
  ,kidStaff:{wage:0.5,skim:0.5,name:'成年子女進店（35_late_game.js〔kidstaff〕）：工錢倍數、私吞倍數'}
  ,swap:{trade:0.75,name:'旅商換貨（28_relations.js〔friends〕）：trade＝換來的他行貨出自他行當的機率；每旬機率、換來本業貨的機率、比價浮動、次貨機率與折損、夾帶違禁品機率、寄夾旬數',p:0.03,own:0.5,ratioMin:0.7,ratioMax:1.3,poor:0.15,poorMin:0.2,poorMax:0.4,contra:0.05,contraTurns:6}
  ,tally:{name:'唐船割符（28_relations.js〔regfavor4〕）'}
  ,unload:{name:'國中物卸留（28_relations.js〔regfavor4〕）：公款（第四百一十九節起 0）、審理旬數、卸留持續旬數',pay:0,review:3,dur:9}
  ,unloadJob:{name:'卸留請負（28_relations.js〔regfavor4〕）：需求倍數（旬數）、期限、報酬倍率、遇險損失、失約扣好感、失約扣不扣知名度（第四百一十九節起不扣）',turns:9,limit:6,payRate:1.5,lossRate:0.7,failAff:15,failFame:false,minQty:5}
  ,kokusho:{name:'國商助成（28_relations.js〔regfavor4〕）：出資、旬數、每旬回扣、風聲',pay:5000,turns:10,min:430,max:470,heat:0.5}
  ,daimyo:{name:'大名行列過境（29_favors.js〔daimyo〕）：當旬本業貨需求倍率',mult:2}
  ,stress:{name:'壓力（30_life.js〔stress〕）：疲憊／心力交瘁門檻、病倒門檻、病癒後壓力；每用一點行動、拒見、交涉失利、不善言辭、暗殺放火栽贓打壓、供貨不穩、失火、現款為負；自然恢復、每點沒用完的行動、夫人與子女在家、宴會、夜宴、指名、節慶、忘年會、闔家同遊；疲憊以上進出貨拉霸手抖的機率（疲憊、心力交瘁）與偏離幅度（拉霸全長的比例、最少一格）；心力交瘁後幾歲起、每年壽數判定加多少；扣知名度事件對應的壓力',tiers:[40,70],sick:90,after:60,ap:1,refuse:3,lose:2,snub:5,dirty:8,unstable:2,fire:6,debt:3,natural:2,idle:1,family:1,banquet:5,feast:5,nominate:2,fest:5,party:15,famwalk:10,oldAge:45,shakeP:[0.3,0.6],shakeFrac:0.02,oldDeath:0.02,fameKeys:{raid1:5,raid2:8,raid3:10,riot:8,inspect:5,arrest:8,tributeFail:3}}
  ,trip:{name:'外城出遊（30_life.js〔stress〕）：寺社（行動、減壓、求籤機率——籤只是氣氛）；香油錢上限、每格、每多少兩多減一點壓力、最多多減、捐到多少加知名度、加多少、溫泉（行動、減壓）；寺社、溫泉都是每旬一次；香油錢加知名度算小事，知名度到門檻後不再加',temple:{ap:1,relief:3,omen:0.5},giftMax:100,giftStep:5,giftPer:10,giftReliefMax:2,giftFameAt:100,giftFame:1,onsen:{ap:3,relief:8},compP:0.2,compNo:3,compAff:{temple:5,onsen:10},compRelief:1,batherAff:5,pill:{p:0.08,turns:3,lv:[{price:10,good:0.5},{price:50,good:0.75},{price:100,good:1}]},sansuke:{p:0.15,ask:[50,100,500],back:2},tea:{gift:1000,hi:[60,75],greed:[15,35],betray:[10,25],aff:60},bless:{p:0.05,heat:1},season:{onsenWinter:2,templeAutumn:1,templeSpringAff:2},sumo:{p:0.10,gold:500,after:3,mult:2,fame:2},artisan:{p:0.05,amt:[500,1000],step:50,turns:9,val:[150,250],failP:0.2},rush:{p:0.05,qty:[20,40],minQty:5,price:0.4,blackP:0.3,foundP:0.5,within:6,fine:0.5,bribeX:5,heat:0.5},komon:{p:0.03,clean:2,guiltyAt:20,guilty:[5,10]}}   // 第二批奇遇（31_trips.js〔tripev2〕）：sumo 贊助大相撲（機率、私房錢、幾旬後開場、需求倍數、知名度）；artisan 落魄的手藝人（機率、借款範圍與級距、送貨旬數、每旬貨值、中途出事機率）；rush 急商（機率、數量、最少數量、牌價成數、贓貨機率、被找上門機率、幾旬內、罰銀佔貨值、打點是查貨賄賂的幾倍、打點的風聲）；komon 擦身而過（機率、清白減壓、心虛門檻、心虛加壓）   // pill 賣藥郎：出現機率、藥效旬數、三級價錢與真藥機率；sansuke 三助投資：開口機率、三次開口金額、還錢倍數；tea 三獻茶：本城寺社累計香油錢門檻、能力偏高區間、貪欲與背叛區間、起始好感；bless 祈福：機率、風聲減幾點；season 季節小景：冬溫泉多減壓、秋寺社多減壓、春寺社同行好感多加（31_trips.js〔tripev〕）   // compP 有人要求同行的機率；compNo 婉拒扣好感；compAff 同行好感；compRelief 有人作伴多減的壓力；batherAff 溫泉碰到的人好感
  ,wife:{name:'夫人事件（30_life.js〔wife〕）：壞事每年發生率、成親後幾旬才開始、一生上限；幫夫人添丁加成與當年上限；連續幾次視而不見離家、離家扣知名度；欺負店員被逼退時其他店員好感、視而不見後揩油大膽旬數；爭執站夫人大番頭好感、站大番頭好感；擋下官員好感；捧場倍率與旬數；娘家消息降風聲',badP:0.6,badAfter:18,badMax:3,birthUp:0.12,birthCap:0.3,leaveAfter:2,leaveFame:5,bullyOthers:2,boldTurns:9,quarrelAff:15,chiefUp:5,flameAff:15,fansMult:1.5,fansTurns:2,heatCut:1}
  ,spoil:{name:'庫存損耗的季節起伏：七月最高、一月最低，中間逐月過渡，一年平均照各貨的損耗率；amp＝起伏幅度（醃魚三分之一＝每旬 5%～10%；糧穀與油三成；清酒一半＝每旬約 0.8%～2.3%）；沒列的貨四季一樣',peak:7,amp:{prod_0801:0.5,prod_0902:1/3,prod_0205:1/3,prod_0101:0.3,prod_0102:0.3,prod_0103:0.3,prod_0104:0.3,prod_0105:0.3,prod_0106:0.3}}
  ,patron:{name:'貴人訂貨（33_orders.js〔patron〕）：好感門檻、同時最多幾張、上門提前幾旬（最近、最遠）、在上門期間每旬每位貴人上門的機率、各等級件數、大年倍數與間隔（年）、開價倍數（基準價）、交齊好感與知名度、失約扣好感、旅商轉手利潤（基準價的幾倍記進身代）',aff:80,max:8,lead:[3,6],p:0.35,qty:{4:[1,2],5:[2,3],6:[3,5]},bigMult:2,bigEvery:[3,5],price:[2.5,3.5],doneAff:10,fame:[2,3],failAff:30,resell:0.5}
  ,gov:{name:'官府注文（33_orders.js〔govorder〕，只給礦產）：官員好感門檻、最低官階；平時小單每旬上門機率、總值、旬數、牌價加成、可訂的貨（依官署）、交完好感；軍需大單每次軍需有人開口的機率、一年最多幾張、每張總值（依官階 4～6）、件數上限（本城每旬需求的幾倍，warCap）、最少件數、開價（依官階：基準價倍數，不低於平時牌價的幾倍；越高階越好，第三百五十一節）、交貨期限（旬）、交齊好感與知名度；失約扣好感',aff:60,rank:4,smallP:0.12,smallVal:[2000,5000],smallTurns:[3,4],smallMarkup:1.2,smallGoods:{administration:['prod_0402','prod_0401','prod_0406'],finance:['prod_0401','prod_0404']},smallAff:5,warP:0.5,warPerYear:2,warVal:{4:[8000,15000],5:[15000,25000],6:[25000,40000]},warMin:5,warPrice:{4:[1.6,2.0],5:[2.0,2.4],6:[2.4,2.8]},warFloor:{4:1.2,5:1.5,6:1.8},warCap:12,warTurns:[4,6],warAff:10,warFame:2,failAff:30}
  ,dapan:{name:'大盤制裁（34_industry.js〔dapan〕，第三百二十八節）：開局幾旬後開始判定、觸發市佔、連續穩定出貨幾旬、敲打與每段停貨的旬數、敲打答應時出貨上限（穩定供貨線的幾成）、謝禮（少賣那兩成貨值的幾成）、解除後冷卻旬數（停貨滿九旬才判定，第三百七十三節取消收手）；pen＝市佔增跌幅倍數（停貨期間、停貨一或二沒撐過的冷卻期間，第三百七十四節）與制裁結束後被壓下的份額每旬收回幾成；停貨二大口買付的相鄰地區',after:72,share:0.25,streak:9,turns:9,cap:0.8,cut:0.2,gift:0.5,cool:36,pen:{stop1:{up:1/3},stop2:{up:2/3},heal:0.1},   // 冷卻期只留漲得慢（第四百五十二節）
    // 停貨期間市佔流失（第四百五十二節）：沒推力每旬 per，停貨一最多 cap1、兩段合計 cap；推力＝出貨達 min(基準 push 倍, 可賣上限 capFrac)；栽贓、闕所收回 back；調整後最低 min
    drift:{per:0.01,cap1:0.09,cap:0.18,push:1.2,capFrac:0.9,back:0.01,min:0.005},adj:{reg_north:['reg_east','reg_west','reg_central'],reg_east:['reg_south','reg_central','reg_north'],reg_west:['reg_north','reg_central','reg_south'],reg_south:['reg_east','reg_central','reg_west'],reg_central:['reg_north','reg_east','reg_west','reg_south']}}
  ,bekke:{name:'別家（34_industry.js〔bekke〕，第三百二十、三百三十一節）：開店要的市佔、大番頭任職旬數、現款；別家在協議裡時你向大盤進貨的折扣、向別家調貨的加價、別家收他行貨抽的一成（付你九成）',share:0.30,tenure:36,cash:30000,disc:0.96,rvMark:1.1,xCut:0.9}
  ,buyRelief:{name:'買付苦情（巡見使六階，第三百七十二節）：作用旬數、大口買付月份還能買到的份量（平常的幾成）、同一位巡見使的冷卻旬數',turns:18,share:1/3,cd:18}
  ,dline:{name:'產地直達線（35_late_game.js〔dline〕，第三百六十八節）：建立費、為期旬數、建立後幾旬開始送、每旬運量（海運上限的幾成）、運費加成、遇險（委託採買的幾成）、大口買付月份與凶作的份量倍數、連幾旬付不出就斷線、每次金額每格幾兩（第四百一十五節）',fee:5000,turns:36,wait:3,load:0.5,freight:0.1,risk:1/3,buyout:0.5,famine:0.5,failMax:2,amtStep:500}
  ,mty:{name:'年行司寄合（35_late_game.js〔mty〕，第三百六十八節）：任命的名望階與淨資產、寄合月份（上旬）、決議作用旬數、運量倍數、遇險倍數、旅商人改投你那一邊的好感門檻與機率、連續缺席幾次卸任與扣的知名度、卸任後幾旬不再任命、引見時好感至少',tier:4,worth:100000,months:[2,5,8,11],turns:9,cap:1.2,riskCut:0.5,swayAff:60,sway:0.5,miss:3,missFame:3,cool:36,introAff:30}
  ,kura:{name:'御藏納（33_orders.js〔kura〕，第四百節）：協議成員專屬官方物資採買；連交旬數、例會後隨機發布窗口（第幾旬到第幾旬）、每旬件數佔穩定供貨線比例、單價（當旬牌價倍數）、整張合約總價上限',turns:3,winLo:1,winHi:5,mulLo:0.5,mulHi:0.8,priceLo:1.30,priceHi:1.35,maxVal:5000}
  ,kanbune:{name:'御船年寄借（35_late_game.js〔kanbune〕，第三百八十四節）：一年租期費用、租期旬數、最多同時艘數、同一位船奉行冷卻旬數、到期前幾旬提醒、運量（海運上限的幾成）、遇險（一般海運的幾成）、官船固定商才與膽識、預設與最高每趟委託金',fee:4000,turns:36,max:3,cd:12,warnAt:3,capMul:0.7,riskMul:0.5,cs:55,ca:55,defBudget:1000,maxBudget:10000}
  ,hanabi:{name:'川開大花火（35_late_game.js〔hanabi〕，第三百六十四節）：大番頭提議的現款門檻、三檔出資、知名度（大事件）、七月中旬全城買氣加成',need:50000,cost:[1000,3000,5000],fame:[1,2,3],demand:[0.1,0.2,0.3]}
  ,villa:{name:'別邸（35_late_game.js〔villa〕，第三百六十節）：興建與三次改建的現款門檻、每次費用、別邸設宴費用與好感倍數（依階段）、客人最低官階、外地遠國奉行所官員來的機率、整場風聲',need:[100000,150000,200000,250000],cost:8000,feast:[500,750,1000,1250],mult:[1,1.3,1.6,1.9],rank:4,far:0.1,heat:0.1}
  ,kenjo:{name:'帝都獻上（35_late_game.js〔kenjo〕，第三百一十九、三百三十三節）：觸發的知名度、交滿幾組起每年正月新增珍品產地、交滿幾組可以遷居京畿',fame:150,newOrigin:4,kinki:5}
  ,goyo:{name:'帝都御用品（35_late_game.js〔kenjo〕，第三百三十四節）：最多選幾項、相場進貨上限（本城需求的幾成，再乘番頭加成）',max:2,buy:0.1}
  ,reassign:{name:'改派（27_staff.js〔reassign〕，第三百三十六節）：好感門檻、冷卻旬數、上岸直接當番頭所需年資；能力門檻沿用 enlist.stat',aff:50,cool:9,bantoTenure:24}
  ,staffChat:{name:'店員閒聊與零用錢（32_works.js〔staffchat〕）：好感門檻（以下靠零用錢、以上靠閒聊）、好感增幅、貪欲高的門檻、往事最多記幾件、同一件最多提幾次、改講往事的機率',affAt:80,gain:[3,5],greed:70,memMax:6,memUse:2,memP:0.5}
  ,chanceMeet:{name:'拜訪巧遇（29_favors.js〔chancemeet〕）：機率、好感增幅、優先挑同類的機率',p:0.1,gainMin:5,gainMax:10,sameKind:0.7}
  ,escort:{name:'陪同·朋友請你引薦官員（29_favors.js〔escort〕）：機率、冷卻、官員官階上限與好感門檻、朋友與官員好感增減、婉拒與失約扣好感、貪欲門檻、牽連機率與旬數、風聲',p:0.2,cd:12,maxRank:3,offAff:60,friendHi:10,friendLo:5,offHiMin:2,offHiMax:3,offBad:5,offCost:1,decline:10,skip:5,greedy:65,riskP:0.25,riskMin:6,riskMax:18,riskHeat:1}
  ,sake:{name:'酒問屋（34_industry.js〔sake〕，第三百零一節）：凶作後頒布禁酒令的機率與旬數；跟闇商人收私運珍陀酒（好感門檻、每次件數、牌價成數、幾旬一次）；禁酒令期間賣酒給闇商人（每次件數、牌價倍數、風聲）',banP:0.5,banTurns:18,buyAff:60,buyQty:[1,2],buyPrice:0.5,buyCd:3,bmQty:[5,10],bmPrice:1.5,bmHeat:0.5}
  ,fast:{name:'齋戒（34_industry.js〔pickle〕，第三百零二節）：只在醬漬問屋的局；每年頒布的機率、預告提前幾旬、為期幾旬、需求倍數（味噌、醃菜、梅干兩倍，醬油、味醂一倍半）',p:0.3,lead:3,turns:3,mult:{prod_0901:2,prod_0902:2,prod_0904:2,prod_0903:1.5,prod_0905:1.5}}
  ,kinaiProd:{name:'京畿名產（11_market.js kinaiProdTick，第四百三十九節）：每幾年一次、抽奢侈品的機率、一般品至少基準價幾兩（遊戲內價錢，等於資料檔 base_price 的十分之一）',every:2,lux:0.6,minBase:30}
  ,wsStand:{name:'工房幫忙看店（35_late_game.js〔wsstand〕，第四百四十節）：名物至少看店幾次（每條產線各算）；當旬名聲累積倍數；之後幾旬熟客回流、客流倍數；看店當旬災難減損減半的事件；看店事件機率；熟客牽線（買走河岸藏本業貨的比例、需求比例上限、最少件數、牌價倍數）；官員管事（件數範圍、好感）；文人題字（補到名物門檻的比例）；木戶黃門（前往工房或看店時的機率、心虛門檻沿用 trip.komon）；總看店幾次夫人留心門戶一次（第四百四十一節）',need:10,fameMul:2,after:2,afterMul:1.1,calm:['fire','typhoon','plague','riot'],p:0.15,reg:{share:0.3,dCap:0.3,min:5,price:1.15},steward:{q:[15,30],aff:3},poet:0.3,komon:0.05,wardEvery:10}
  ,komonWs:{name:'木戶黃門在工房碰過面時，宣判的現款留幾成（第四百三十六節）：夫人仍是同一位、那位夫人已不在',same:0.5,gone:0.125}
  ,wsBad:{name:'工房的壞事（35_late_game.js〔wsbad〕，第四百四十二節）：仿冒（有名物時每旬機率、持續旬數、客流壓到的範圍、之後幾旬回流、回流後多久不再發生、偷看配方被趕走後幾旬不會發生）；查秤（每旬機率、工房番頭好感幾以上過關、照查被罰機率、罰金＝上旬營業額倍數與下限、打點打幾折、打點風聲）；町人之女工房版視而不見時夫人悶悶不樂幾旬、產量倍數；退貨（第四百四十三節：吃食類產線存貨多於幾件加上幾旬的銷量時，每旬機率、有工房番頭時倍數、件數範圍、不理時那樣貨名聲減幾成）',copyP:0.02,copyTurns:[3,9],copyDepth:[0.5,0.75],copyRec:3,copyCool:18,spyBlock:36,scaleP:1/36,scaleAff:60,fineP:0.5,fineRev:1.5,fineMin:50,bribeCut:0.4,bribeHeat:1,gloomTurns:6,gloomMul:0.7,retP:0.04,retBanto:0.5,retStock:20,retTurns:2,retQ:[3,8],retFame:0.08}
  ,smugFree:{name:'闇商人脫手時不壓價的件數與單次收購上限（上限只在入會黑市後才有，闇商人改為小額管道）',per:0.2,max:15,cap:20}
  ,shareGate:{name:'市佔關卡（35_late_game.js〔sharegate〕，第四百三十七節）：三道關卡；離關卡多近算到頂；到頂後漲幅再乘幾；市佔超過幾成時漲幅乘幾（上一旬市佔由低到高）；有資格時每旬出現轉單卡的機率；公會長（不論是誰）市佔分數倍數、玩家任公會長的會長份（本城需求的比例，穩定供貨線與相場進貨上限）、任內保底',caps:[0.30,0.40,0.50],zone:0.03,wallMul:0.25,grow:[[0.20,0.5],[0.30,1/3]],cardP:1/6,gm:{mul:1.25,bonus:0.03,floor:0.15}}
  ,charity:{name:'開倉施粥壓打毀（第三百一十六節）：米鹽價超過打毀門檻時，打毀的連續旬數減幾旬、幾旬一次',riotCut:1,cd:3}
  ,shipReturn:{name:'超量出貨退貨：全城最大吸收量（當旬有效需求倍數）、退貨額外折損比例',mult:1.3,loss:0.05}
  ,highOff:{name:'五六階官員新規（貪官 30 以上心防再加倍且中小額減半；一般官員 60 以上不吃賄賂加好感；清官 30 以上不吃賄賂）',rank:5,greedyAt:30,greedyHpMul:2,greedyLowMul:0.5,plainCap:60,cleanCap:30}
  ,literati:{name:'文人雅集與遊廓奢侈品風潮：每城人數、賄賂降速門檻與增益、動筆門檻與扣分、偶遇機率（一般／70以上）與增益、吹捧官員好感（一般／清官）、吹捧貨品倍率與旬數與知名度、詆毀同業倍率與旬數、詆毀官員旬數與調走機率與筆禍機率、花魁贈奢侈品好感與風潮旬數與美人繪連動',
    // 第四百五十節：每城 6～7 位（名家 1～2 位，比照四階）；60 以上賄賂只 +1，出遊與花金夜宴有 compP 機率一位同行 +compGain；
    // 放花火、大相撲當旬 1～2 位上門 +eventGain；工房文人題字 +wsGain。請託：好感 100 打贏拜訪後照身分加權抽 reqDraw 種。
    count:[6,7],masters:[1,2],masterRank:4,slowAt:60,slowGain:[1,1],needAff:100,dropAff:35,encGain:[3,5],
    encP:{trip:0.25,fest:0.22,flower:0.18,feast:0.18},compP:0.30,compGain:5,compSrc:['trip','feast'],
    eventGain:5,eventN:[1,2],wsGain:5,reqDraw:2,
    reqW:{painter:{praiseGood:3,praiseOff:1,slanderRival:1,slanderOff:1,wash:1},writer:{praiseGood:1,praiseOff:1,slanderRival:3,slanderOff:1,wash:1},
      poet:{praiseGood:1,praiseOff:1,slanderRival:1,slanderOff:3,wash:1},tea:{praiseGood:1,praiseOff:2,slanderRival:1,slanderOff:1,wash:2}},
    praiseOff:{plain:18,clean:28,greedy:12},
    praiseGood:{turns:9,mult:1.25,fame:4,wsMul:1.35},
    slanderRival:{turns:9,shareMul:0.72,fameDrop:6,evil:1},
    slanderOff:{turns:12,moveP:[0,0.22,0.20,0.18,0.15,0.13,0.11],backfireP:[0,0.06,0.08,0.12,0.16,0.22,0.28],jail:6,heat:2.5},
    washEvil:2,
    luxGift:{aff:[12,18],turns:9,boostTurns:3,boostP:0.45,patP:0.75,patQty:1.3,patPrice:1.15,dryCut:2,
      // 第四百五十一節：看送禮前的好感，低於 minAff 不起風潮；hiAff 以上用 hi 這一檔（約 1.5 倍）
      minAff:30,hiAff:60,hi:{turns:13,patP:0.9,patQty:1.45,patPrice:1.225,dryCut:3}}
  }
  ,blackMarket:{name:'裡巷黑市（闇商人引薦入會；一～三層匿名訂單，全走私房錢；四層黑市頭目）：入會、除名與被告；各層門檻；每級同時 1～5 張單、期限 3～5 旬；一層本業貨 1/3 進本城市場、風聲；二三層違禁品單價與節慶災情加成、風聲',
    // 入會（第四百四十八節）：闇商人往來 vol 兩＋賣過高危違禁品，闇商人上門邀請；入會費 fee 兩私房錢；
    // 沒交易 warn 旬捎話、kick 旬除名；除名後 sueFirst 旬起被告，之後每 sueGap 旬一次，第 n 次照 sue 的第 n 格（最後一格起遠島）。
    join:{vol:10000,fee:5000,warn:18,kick:36,reInvite:36,sueFirst:[12,18],sueGap:[18,24],
      sueFine:[0.03,0.06,0.10,0.15],sueMin:[500,1000,2000,3000],sueHeat:[0,2,3,0],sueOffAff:[0,0,10,0],bribe:0.7,exileT:[6,12]},
    t2Vol:15000,
    t3Vol:50000,
    t4Vol:100000,t4Worth:200000,
    t1Mult:0.90,t1Local:1/3,t1CapMul:3,t1Heat:0.05,
    t2Free:80,t2HotMul:1.15,t2Heat:0.12,
    t3Free:80,t3HotMul:1.18,t3Heat:0.25,
    ord:{min:1,max:5,dur:[3,5],
      t1Qty:[0.8,2.5],t1Mul:[0.95,1.15],t1OwnP:2/3,t1Max:3,   // 一層：同時 1～t1Max 張；本業單機率 t1OwnP（至少一張本業單）；他行單件數同樣照本城需求乘 t1Qty、單價照基準價乘 t1Mul（第四百四十九、四百五十四節）
      t2Qty:[5,25],t2Mul:[1.05,1.25],
      t3Qty:[4,18],t3Mul:[1.15,1.40]},
    t4InitAff:20,t4TaskAff:30,t4RefuseCd:3,t4ReqAff:60,
    t4Task:{ownQty:1000,xQty:200,contraQty:[10,15],popRate:1.03,shipQty:[40,80]},
    t4Drop:{luxBurst:25,wash:35,noBuyout:35,kenjo:40,stop:40,vipBuy:50},
    vipBuyMult:0.85,washHeatCut:3,
    stopTurns:36,stopShareMul:0.35,stopFameDrop:15,stopSuspectP:0.5,
    patPriceMul:1.15
  }
  ,relief:{name:'災情救濟',soupFame:6,soupHeat:3,soupStaple:0.75,soupAff:10,importTurns:2,importMult:2,importFame:2,buildTurns:2,buildMul:1.4,buildFame:3}
};
/* ═════ 工房（35_late_game.js〔workshop〕，第四百二十三節） ═════
 *  配方：a、b＝原料代號，qa、qb＝一批用量，y＝一批出幾件；t＝工房種類；hot＝祭典搶手；fast＝變質快。
 *  成品牌價＝一批原料基準價合計 × markup ÷ y（照遊戲單位，必需品已含倍數）。 */
const WS_RECIPES={
  amazake:{t:'food',a:'prod_0101',qa:2,b:'prod_0105',qb:1,y:8,hot:1},mizuame:{t:'food',a:'prod_0102',qa:3,b:'prod_0105',qb:1,y:6},aburaage:{t:'food',a:'prod_0103',qa:2,b:'prod_0104',qb:1,y:4},
  shiokonbu:{t:'food',a:'prod_0204',qa:2,b:'prod_0202',qb:1,y:4},ichiyaboshi:{t:'food',a:'prod_0205',qa:3,b:'prod_0201',qb:1,y:3,fast:1},konbumaki:{t:'food',a:'prod_0205',qa:2,b:'prod_0204',qb:1,y:3,fast:1},
  tsuge:{t:'ware',a:'prod_0304',qa:1,b:'prod_0307',qb:1,y:6},sugioke:{t:'ware',a:'prod_0303',qa:2,b:'prod_0305',qb:1,y:6},hinokibako:{t:'ware',a:'prod_0301',qa:1,b:'prod_0307',qb:1,y:5},
  tetsunabe:{t:'ware',a:'prod_0402',qa:2,b:'prod_0406',qb:1,y:2},shokudai:{t:'ware',a:'prod_0401',qa:1,b:'prod_0402',qb:1,y:2},dobin:{t:'ware',a:'prod_0401',qa:2,b:'prod_0406',qb:1,y:3},
  tenugui:{t:'dye',a:'prod_0502',qa:2,b:'prod_0503',qb:1,y:8,hot:1},kinuhanka:{t:'dye',a:'prod_0504',qa:1,b:'prod_0505',qb:1,y:10},wataire:{t:'dye',a:'prod_0501',qa:2,b:'prod_0502',qb:2,y:3},noren:{t:'dye',a:'prod_0502',qa:2,b:'prod_0503',qb:2,y:4},
  moxa:{t:'med',a:'prod_0602',qa:2,b:'prod_0601',qb:1,y:6},meimoxa:{t:'med',a:'prod_0602',qa:2,b:'prod_0603',qb:1,y:4},kyukyu:{t:'med',a:'prod_0604',qa:1,b:'prod_0603',qb:2,y:5},
  urushibako:{t:'ware',a:'prod_0701',qa:1,b:'prod_0704',qb:1,y:4},jitou:{t:'ware',a:'prod_0702',qa:1,b:'prod_0704',qb:1,y:4},chadogu:{t:'ware',a:'prod_0702',qa:1,b:'prod_0701',qb:1,y:3},
  ryogo:{t:'food',a:'prod_0801',qa:1,b:'prod_0802',qb:1,y:6},
  tsukemono:{t:'food',a:'prod_0902',qa:3,b:'prod_0903',qb:1,y:4},umejam:{t:'food',a:'prod_0904',qa:2,b:'prod_0903',qb:1,y:4},dengaku:{t:'food',a:'prod_0901',qa:3,b:'prod_0905',qb:1,y:6},
  dango:{t:'food',a:'prod_0101',qa:2,b:'prod_0903',qb:1,y:8,fast:1},onigiri:{t:'food',a:'prod_0101',qa:2,b:'prod_0204',qb:1,y:8,fast:1},sabamiso:{t:'food',a:'prod_0205',qa:2,b:'prod_0901',qb:1,y:4,fast:1},
  tempura:{t:'food',a:'prod_0206',qa:1,b:'prod_0102',qb:3,y:8,fast:1},irimame:{t:'food',a:'prod_0103',qa:3,b:'prod_0903',qb:1,y:4},shiokoji:{t:'food',a:'prod_0105',qa:1,b:'prod_0202',qb:1,y:6},
  sakamanju:{t:'food',a:'prod_0102',qa:3,b:'prod_0801',qb:1,y:8,hot:1,fast:1},umeshu:{t:'food',a:'prod_0802',qa:1,b:'prod_0904',qb:2,y:6,hot:1},sakamushi:{t:'food',a:'prod_0205',qa:3,b:'prod_0801',qb:1,y:6,fast:1},
  kanroni:{t:'food',a:'prod_0205',qa:2,b:'prod_0905',qb:1,y:4,fast:1},yanagikage:{t:'food',a:'prod_0802',qa:1,b:'prod_0905',qb:1,y:6,hot:1},
  yokuzai:{t:'med',a:'prod_0602',qa:2,b:'prod_0201',qb:2,y:4},koukou:{t:'med',a:'prod_0307',qa:1,b:'prod_0502',qb:1,y:6},kyuza:{t:'med',a:'prod_0602',qa:2,b:'prod_0502',qb:1,y:4},
  nankou:{t:'med',a:'prod_0307',qa:1,b:'prod_0104',qb:1,y:6},yakuzen:{t:'med',a:'prod_0101',qa:2,b:'prod_0601',qb:1,y:6},bainiku:{t:'med',a:'prod_0904',qa:2,b:'prod_0601',qb:1,y:6},
  yunohana:{t:'med',a:'prod_0405',qa:1,b:'prod_0202',qb:1,y:4},touki:{t:'med',a:'prod_0801',qa:1,b:'prod_0601',qb:1,y:6},
  senko:{t:'ware',a:'prod_0405',qa:1,b:'prod_0704',qb:1,y:8,hot:1},uchiwa:{t:'ware',a:'prod_0704',qa:1,b:'prod_0303',qb:1,y:6,hot:1},kiseru:{t:'ware',a:'prod_0401',qa:1,b:'prod_0304',qb:1,y:4},
  chochin:{t:'ware',a:'prod_0704',qa:1,b:'prod_0303',qb:1,y:4,hot:1},tetsubin:{t:'ware',a:'prod_0402',qa:2,b:'prod_0304',qb:1,y:3},hibachi:{t:'ware',a:'prod_0302',qa:2,b:'prod_0401',qb:1,y:2},
  urushizara:{t:'ware',a:'prod_0701',qa:1,b:'prod_0301',qb:1,y:4},geiyu:{t:'ware',a:'prod_0206',qa:1,b:'prod_0702',qb:1,y:4},
  kinuuchiwa:{t:'dye',a:'prod_0504',qa:1,b:'prod_0303',qb:1,y:8},kinukou:{t:'dye',a:'prod_0504',qa:1,b:'prod_0307',qb:1,y:10},zori:{t:'dye',a:'prod_0502',qa:1,b:'prod_0305',qb:1,y:6},
  aiwashi:{t:'dye',a:'prod_0503',qa:1,b:'prod_0704',qb:1,y:6},tetsuzome:{t:'dye',a:'prod_0502',qa:2,b:'prod_0402',qb:1,y:4},kinubako:{t:'dye',a:'prod_0504',qa:1,b:'prod_0304',qb:1,y:8},
  murasakishi:{t:'dye',a:'prod_0505',qa:1,b:'prod_0704',qb:1,y:8},yufu:{t:'dye',a:'prod_0502',qa:2,b:'prod_0104',qb:1,y:3}
};
/** 一級的本業配方（夫人從自己行業的幾樣裡挑一樣）。 */
const WS_BASE={grain:['amazake','mizuame','aburaage'],marine:['shiokonbu','ichiyaboshi','konbumaki'],timber:['tsuge','sugioke','hinokibako'],mining:['tetsunabe','shokudai','dobin'],
  textile:['tenugui','kinuhanka','wataire','noren'],medicine:['moxa','meimoxa','kyukyu'],luxury:['urushibako','jitou','chadogu'],sake:['ryogo'],pickle:['tsukemono','umejam','dengaku']};
/** 二、三級的跨行業配方池（同種類工房共用）。 */
const WS_POOL={food:['dango','onigiri','sabamiso','tempura','irimame','shiokoji','sakamanju','umeshu','sakamushi','kanroni','yanagikage'],
  med:['yokuzai','koukou','kyuza','nankou','yakuzen','bainiku','yunohana','touki'],
  ware:['senko','uchiwa','kiseru','chochin','tetsubin','hibachi','urushizara','geiyu'],
  dye:['kinuuchiwa','kinukou','zori','aiwashi','tetsuzome','kinubako','murasakishi','yufu']};
/** 工房產品的當季（第四百三十四節）：當季客流多、反季（春秋、夏冬互為反季）客流少；沒列的四季都一樣。 */
const WS_SEASON={spring:['kinuhanka','moxa','meimoxa','dengaku','dango','onigiri','kinukou','zori','murasakishi'],
  summer:['amazake','tenugui','umeshu','yanagikage','bainiku','senko','uchiwa','chochin','kinuuchiwa','yufu'],
  autumn:['jitou','chadogu','sabamiso','kanroni','yakuzen','geiyu','tetsuzome'],
  winter:['konbumaki','tetsunabe','wataire','ryogo','tsukemono','irimame','nankou','yunohana','tetsubin','hibachi']};
ODDS.ws={name:'工房（35_late_game.js〔workshop〕，第四百二十三節）',
  propose:9,remarry:9,buildCost:[3000,8000,20000],lines:[1,3,5],nbPer:2,fieldPer:2,cellCap:200,   // 成親滿幾旬提議；建造／升級費；產線數；每條產線街坊、場地上限、倉位
  perHand:85,markup:1.75,fee:0.05,wage:2,wageCommoner:1.5,idleWage:0.5,shortFire:2,overtime:4,   // 一份人手一旬處理的原料基準價值；加工費；街坊工錢；缺料連續幾旬請走街坊；加班錢
  dispHand:0.6,kidYoung:0.3,kidTeen:0.6,kidYoungAge:5,                                         // 派來的手代、年幼與少年子女各算幾份
  lineDemand:300,popRef:150000,popMin:0.8,popMax:1.25,                                         // 每條產線平常旬（中檔、還沒名氣）的客流貨值；城市大小（人口平方根，夾在範圍內）
  tier:{hi:{p:1.3,f:0.6},mid:{p:1,f:1},lo:{p:0.8,f:1.4}},                                       // 售價三檔：價格倍數、客流倍數
  fameAt:{talk:8000,famous:25000},fameMul:{normal:1,talk:1.5,famous:2.25},                       // 名物名聲門檻（賣出貨值乘品質）與客流倍數
  stand:1.5,fest:2,festHot:2.5,charm:[0.85,1.15],shopPer:0.12,                                  // 站店頭；祭典；夫人人緣客流範圍；販售員工每人依如才加的客流
  talent:{commoner:{craft:[30,60],charm:[60,90]},rival:{craft:[55,85],charm:[40,70]},official:{craft:[45,75],charm:[30,60]}},
  decay:{fast:0.06,food:0.03,med:0.01,dye:0.01,ware:0},rough:0.5,fameKeep:0.5,
  fire:0.006,fireMul:{food:1.3,ware:1.3,med:1,dye:1},fireLoss:[0.35,0.6],
  hire:{max:2,charmFast:60},prodigalP:0.03,prodigalCut:[0.05,0.1],
  good:{flavor:0.25,bulk:[0.3,0.5]},pick:{commoner:-1,official:1},
  staffCap:{shopHand:[1,1,2],wsBanto:[0,1,1]},hand:{base:0.03,per:0.06,cap:0.15},banto:{base:0.04,per:0.08,cap:0.10},   // 工房手代、工房番頭名額（一、二、三級）與加成（每人 base＋能力×per，合計上限 cap）
  ex:{aff:60,turns:9,price:0.85,plans:[{k:'s',q:0.3},{k:'m',q:0.5},{k:'l',q:0.8}],shortAff:2,tmp:{max:2,hand:0.5,wage:8}},   // tmp：外銷單的短工（每張單最多幾人、每人產量、每旬工錢；第四百五十七節）   // 仲買人名物外銷（第四百五十六節）：好感門檻、旬數、單價（店頭中檔的幾成）、三個方案（每旬件數＝一條產線滿產產量的幾成）、交不足一旬扣好感
  lot:{p:0.06,cd:9,aff:30,turns:[3,6],price:[0.7,0.8]},   // 仲買人原料急售：每旬機率、冷卻、好感門檻、量（產線幾旬的用量）、單價（基準價的幾成）
  qAff:60,qTurns:9,qAffCut:0.05,qRobP:0.3,qPlans:[{k:'lo',q:1.5,p:0.9},{k:'mid',q:1,p:0.95},{k:'hi',q:0.5,p:1}]   // 旅商求批：好感門檻、旬數、好感再便宜的上限、行商被搶少送機率；三個方案（量是一條產線滿產用量的倍數、單價是基準價的倍數）                              // 夫人好事：新口味（名聲往下一階推進的比例）、娘家街坊包下一批（存貨比例）；挑產品偏好：負＝偏便宜、正＝偏貴
};
ODDS.ws.buzz={name:'工房買氣（35_late_game.js〔wsbuzz〕，第四百三十四節）：自身起伏的範圍、每旬拉回一倍的比例、隨機幅度；當季、反季；城市事件與災難對客流的倍數（all 全部產線、food／med／ware／dye 指定種類改用此數、hi 只算定高價的產線；once 只算一旬，其餘當旬最重、每旬回復三分之一；seq 逐旬倍數）；相撲、大名行列、賊亂、打毀風險（主食指標超過 riskIdx）的倍數；打毀搶走店頭成品的比例',
  mood:[0.8,1.2],pull:0.3,noise:0.08,on:1.2,off:0.85,fade:3,
  ev:{fire:{all:0.6,ware:1.3},famine:{all:0.8},typhoon:{all:0.5,once:1},plague:{all:0.7,med:1.4},boom:{all:1.15},sword:{hi:1.25},riot:{seq:[0,0.7,0.7]}},
  sumo:1.5,daimyo:1.2,bandit:0.9,risk:0.85,riskIdx:2.2,loot:0.25};

/** 擲骰：以 ODDS[k].p（或自訂 p）判定是否發生。 */
const roll=(k,p)=>chance(p===undefined?ODDS[k].p:p);
