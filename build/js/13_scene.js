/* ═════ [scene] ═════ */
'use strict';
/* ★檔案總覽：像素場景與動畫
 * - 家宅畫布（320×180）：drawScene 每幀繪製；SCENE.ents 為角色：每種職位、夫人、側室、子女各畫一人（不畫主角），點選時從同類隨機挑一名聊天。
 * - playFx：全螢幕轉場（走路/馬車/船/時節流轉）。coinFx：金幣飛舞。
 * - visitFx：置中小視窗的情境化拜訪動畫（投帖／交禮／締約／暗盤），所有「與人往來」都會呼叫。 */
/* ======================= 13_scene 宅邸場景（像素 Canvas）與過場動畫 ======================= */
/** 場景全域狀態（畫布、角色、粒子、時間）。 */
const SCENE={w:320,h:180,ents:[],parts:[],sig:'',t:0,last:0,ctx:null,cv:null,timer:null,bubble:null};
/** 四季色盤。 */
const PAL={
  spring:{sky:['#9fd0ee','#e9f2f4'],hill:'#7fa58a',grass:'#78b55a',canopy:'#f3a6c0',leaf:'#f7c6d8'},
  summer:{sky:['#5fb6e8','#cfeaf6'],hill:'#4f8a5f',grass:'#4d9e48',canopy:'#3f8f4a',leaf:'#79c26b'},
  autumn:{sky:['#e6b57e','#f6e2c2'],hill:'#9c7a52',grass:'#a8a24e',canopy:'#d9782e',leaf:'#e8a04a'},
  winter:{sky:['#b9c6d6','#e9eef3'],hill:'#9aa7b5',grass:'#dfe7ee',canopy:'#6b5a4a',leaf:'#ffffff'}
};
/** 畫實心矩形（像素取整）。 */
function R_(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}

/* ---------- 小人繪製（自然剪影與豐富動作） ---------- */
/** 調整十六進位色碼明暗。 */
function personShade(col,amt){
  if(!/^#[0-9a-f]{6}$/i.test(col||''))return col;
  const n=parseInt(col.slice(1),16),v=s=>Math.max(0,Math.min(255,s+amt));
  return '#'+[v(n>>16),v((n>>8)&255),v(n&255)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
/** 畫一個像素人物（圓弧剪影、寬袖擺手、彎腰弧線與多種日常/情境動作）。 */
function drawPerson(c,x,y,o){
  o=o||{};
  const f=(o.frame||0)%4,s=o.small?0.78:1,dir=o.faceLeft?-1:1,v=o.variant||0;
  const S=n=>Math.max(1,Math.round(n*s)),skin=o.skin||['#f1c9a0','#e8bb91','#dca980'][v%3];
  const ink='#201b1a',cloth=o.cloth||'#6d5744',clothD=personShade(cloth,-32),cloth2=o.cloth2||'#e8dcc4';
  const hair=o.hair||['#1a1612','#30231d','#40342e'][v%3],pants=o.pants||clothD;
  const obi=o.obi||['#b76545','#c39a3d','#4f7c72','#765c91','#9a5365','#6b7394'][v%6];
  const pose=o.pose||'',pt=o.pt||0,sit=!!o.sit;
  const pTick=Math.floor(pt/220)%2,breathe=(!o.moving&&!o.bow&&!sit&&Math.floor(pt/700)%2)?1:0;
  const jump=(pose==='hop'&&Math.floor(pt/160)%2)?S(2):0;
  x=Math.round(x);y=Math.round(y)-jump;

  // 行禮分段偏移：腰微動、胸前傾、頭前伸並下壓，形成自然彎腰弧線而非平移方塊
  const bowAmt=o.bow||0;
  const bob=(bowAmt||sit)?0:(o.moving&&(f===1||f===3)?-1:0);
  const waistX=x+Math.round(bowAmt*S(1)*dir);
  const chestX=x+Math.round(bowAmt*S(2.5)*dir);
  const headLean=Math.round(bowAmt*S(4)*dir),headDrop=Math.round(bowAmt*S(2))+(pose==='sigh'?S(1):0);
  const stride=o.moving?[-1,0,1,0][f]:0;

  // 1. 腳底陰影與雙腿（跪坐時收起小腿）
  R_(c,x-S(5),y-1+jump,S(10),2,'#0004');
  const footY=y-S(2),legTop=sit?(y-S(4)):(y-S(6)+bob);
  if(sit){
    // 正坐（跪坐）下擺與足袋
    R_(c,waistX-S(4),y-S(4),S(8),S(3),ink);
    R_(c,waistX-S(3),y-S(4),S(6),S(3),clothD);
    R_(c,waistX-dir*S(3),y-S(2),S(2),S(1),'#f4ece1');
  }else{
    [-1,1].forEach((side,i)=>{
      const step=(i===0?stride:-stride),lift=step>0?S(1):0;
      const spread=(pose==='guard')?side*S(2.5):side*S(1.8);
      const fx=Math.round(x+spread+step*dir);
      R_(c,fx-S(1),legTop-lift,S(2),S(4)+lift,ink);
      R_(c,fx-S(1),legTop-lift,S(2),S(3)+lift,pants);
      R_(c,fx-S(1),footY-lift,S(3),S(1),'#4a3525');
    });
  }

  // 2. 軀幹：打破單一矩形，分為溜肩(窄)、中段含袖(寬)、下擺(收)的自然輪廓
  const bh=sit?S(7):S(8),bodyY=legTop-bh+breathe+(pose==='guard'?1:0);
  // 描邊底層（倒角剪影，肩膀不畫死直角）
  R_(c,chestX-S(2)-1,bodyY,S(4)+2,S(2),ink);
  R_(c,chestX-S(3)-1,bodyY+S(1),S(6)+2,bh-S(2),ink);
  R_(c,waistX-S(3),bodyY+bh-S(1),S(6),S(2),ink);
  // 衣服本體與交領(cloth2)
  R_(c,chestX-S(2),bodyY,S(4),S(2),cloth);
  R_(c,chestX-S(3),bodyY+S(1),S(6),bh-S(2),cloth);
  R_(c,waistX-S(2),bodyY+bh-S(2),S(4),S(2),clothD);
  // 頸部縮口與V字衣領
  R_(c,chestX-S(1),bodyY-1,S(2),S(2),skin);
  R_(c,chestX+dir*S(1)-1,bodyY,S(2),S(2),cloth2);
  // 腰帶（Obi）
  const obiY=bodyY+bh-S(3);
  R_(c,waistX-S(3),obiY,S(6),S(2),obi);
  if(o.woman)R_(c,waistX-dir*S(4),obiY-S(1),S(2),S(3),obi); // 女性背後文庫結

  // 3. 江戶寬袖（袂）與手部擺動／情境姿勢
  const armSw=stride*dir;
  // 後手與袖
  const bx=chestX-dir*S(2)-armSw,by=bodyY+S(2);
  R_(c,bx-S(1),by,S(2),S(4),clothD);
  // 前手與袖（依動作變化位置）
  let fx=chestX+dir*S(1)+armSw,fy=bodyY+S(2),hx=fx+dir*S(1),hy=fy+S(3);
  if(bowAmt>0.2){
    fx=chestX+dir*S(1);fy=bodyY+S(3);hx=fx+dir*S(1);hy=fy+S(2);
  }else if(pose==='wipe'){
    fx=chestX+dir*S(2);fy=bodyY+S(1)-pTick;hx=chestX+dir*S(3);hy=bodyY-S(2)-pTick;
  }else if(pose==='knock'||pose==='wave'){
    fx=chestX+dir*S(2);fy=bodyY+S(1);hx=chestX+dir*S(4);hy=bodyY-pTick*S(2);
  }else if(pose==='hold'||pose==='abacus'){
    fx=chestX+dir*S(2);fy=bodyY+S(2);hx=chestX+dir*S(3);hy=bodyY+S(2)-(pose==='abacus'?pTick:0);
  }else if(pose==='hop'){
    fx=chestX+dir*S(2);fy=bodyY;hx=chestX+dir*S(3);hy=bodyY-S(2);
  }else if(pose==='guard'){
    fx=chestX+dir*S(1);fy=bodyY+S(2);hx=waistX+dir*S(2);hy=obiY;
  }
  R_(c,fx-S(1),fy,S(3),S(4),ink);
  R_(c,fx-S(1),fy,S(2),S(3),cloth);
  R_(c,hx,hy,S(2),S(2),skin);

  // 4. 頭部（削去四角呈現圓潤頭型）
  const headY=bodyY-S(6)+headDrop,headX=chestX+headLean;
  // 圓角頭描邊（中間寬、上下窄）
  R_(c,headX-S(3),headY-S(1),S(6),S(7),ink);
  R_(c,headX-S(4),headY,S(8),S(5),ink);
  // 臉部膚色與髮型
  R_(c,headX-S(3),headY,S(6),S(5),skin);
  R_(c,headX-S(3),headY-S(1),S(6),S(2),hair);
  R_(c,headX-dir*S(3),headY,S(2),S(4),hair); // 後腦勺髮際
  // 眼睛（嘆氣或深鞠躬時閉眼/低眉）
  const eyeY=headY+S(2)+(bowAmt>0.5||pose==='sigh'?1:0);
  R_(c,headX+dir*S(2),eyeY,S(1),S(1),'#2b211d');

  // 江戶髮髻細節
  if(o.woman){
    // 女性蓬鬢與髮髻、花簪
    R_(c,headX-S(4),headY,S(8),S(2),hair);
    R_(c,headX-dir*S(5),headY,S(2),S(3),hair);
    R_(c,headX-S(2),headY-S(3),S(4),S(2),hair);
    R_(c,headX-dir*S(4),headY-S(1),S(1),S(2),obi);
  }else if(!o.small&&!o.noKnot){
    // 男性月代頭與往前折的丁髷
    R_(c,headX+dir*S(1),headY-S(1),S(2),S(1),skin);
    R_(c,headX-dir*S(2),headY-S(3),S(3),S(2),hair);
    R_(c,headX-dir*S(1),headY-S(3),S(3),S(1),hair);
  }
  // 笠帽（金字塔階梯狀斗笠，取代原本平直方塊）
  if(o.hat){
    R_(c,headX-S(6),headY-S(1),S(12),S(1),ink);
    R_(c,headX-S(5),headY-S(2),S(10),S(2),o.hat);
    R_(c,headX-S(3),headY-S(3),S(6),S(1),o.hat);
  }

  // 5. 隨身配件（隨姿勢自然連動）
  if(o.sword){
    // 腰間斜插佩刀（從腰帶斜向身後）
    R_(c,waistX+dir*S(1),obiY,S(3),S(1),'#8a5a2a');
    R_(c,waistX-dir*S(2),obiY+S(1),S(4),S(1),'#c8c4bb');
    R_(c,waistX-dir*S(4),obiY+S(2),S(3),S(1),'#6b4426');
  }
  if(o.abacus){
    const ay=bodyY+S(3)-(pose==='abacus'?pTick:0);
    R_(c,chestX+dir*S(1),ay,S(4),S(3),ink);
    R_(c,chestX+dir*S(1)+1,ay+1,S(2),S(1),'#d8a448');
  }
  if(o.bundle){
    // 斜背風呂敷包袱
    R_(c,chestX-dir*S(4),bodyY+S(1),S(3),S(5),ink);
    R_(c,chestX-dir*S(4)+1,bodyY+S(2),S(2),S(3),o.bundle);
    R_(c,chestX-dir*S(1),bodyY+S(1),S(3),S(1),o.bundle);
  }
  if(o.gold)R_(c,headX-dir*S(1),headY-S(4),S(3),S(1),'#e5a93b');
}
/** 各職位外觀（含船長、飛腳）。新增職位時在此加外觀。 */
const RANK_LOOK={
  apprentice:{cloth:'#7087a0',cloth2:'#c8d4df',small:true},
  clerk:{cloth:'#755235',cloth2:'#e8dcc4',bundle:'#9a754a'},
  banto:{cloth:'#274b7a',cloth2:'#e8dcc4'},
  landBanto:{cloth:'#2f5a3a',cloth2:'#e8dcc4',hat:'#8a6a3a'},   // 陸運番頭、海運番頭（第三百六十七節）
  seaBanto:{cloth:'#1f4f68',cloth2:'#e8dcc4',hat:'#20232a'},
  shopHand:{cloth:'#8a5a3a',cloth2:'#efe3c8',bundle:'#b58a55'},   // 工房手代（第四百二十三節）
  wsBanto:{cloth:'#5a3a2a',cloth2:'#e8dcc4',hat:'#20232a'},      // 工房番頭
  chief:{cloth:'#53306f',cloth2:'#e5a93b',abacus:true},
  captain:{cloth:'#1f6070',cloth2:'#e8dcc4',hat:'#20232a',sword:true},
  courier:{cloth:'#4f7a3a',cloth2:'#e8dcc4',hat:'#8a6a3a',bundle:'#9b6b3f'},
  guard:{cloth:'#30323a',cloth2:'#b3261e',hat:'#17191d',sword:true,pants:'#22242a'}
};

/* ---------- 背景元件 ---------- */
/** 畫倉（白壁黑瓦）。 */
function drawKuraLegacy(c,x,y,flag){                                // 倉（白壁黑瓦）
  R_(c,x,y,40,26,'#eee7d8');R_(c,x,y+20,40,6,'#2a2420');
  R_(c,x+13,y+8,14,18,'#3a2f2a');R_(c,x+19,y+8,2,18,'#1a1612');R_(c,x+19,y+14,2,2,'#e5a93b');
  for(let i=0;i<4;i++)R_(c,x+3+i*9,y+2,1,3,'#cfc7b4');
  R_(c,x-4,y-4,48,4,'#262022');R_(c,x-2,y-8,44,4,'#322a2c');R_(c,x+2,y-11,36,3,'#262022');
  for(let i=0;i<8;i++)R_(c,x-3+i*6,y-4,1,4,'#4a4044');
  if(flag){R_(c,x+34,y-18,1,8,'#6b4a2a');R_(c,x+27,y-18,7,4,'#9b2c3a')}
}
/** 畫民宅。 */
function drawKura(c,x,y,flag){
  const ink='#25211f',tile='#29323a',tileHi='#414d56',wall='#eee8d9',shade='#d1c8b5',stone='#716c65';
  // Stone footing and thick earthen walls.
  R_(c,x,y+23,40,4,stone);R_(c,x+3,y+27,34,2,'#514d49');
  for(let i=0;i<5;i++)R_(c,x+2+i*8,y+24+(i%2),6,1,'#969087');
  R_(c,x+1,y,38,23,ink);R_(c,x+3,y+1,34,21,wall);
  R_(c,x+3,y+15,34,7,shade);
  // Namako wall diamonds along the lower storey.
  for(let i=0;i<5;i++){
    const nx=x+4+i*7;R_(c,nx,y+16,1,6,'#f8f4e9');R_(c,nx+4,y+16,1,6,'#b7ae9d');
    R_(c,nx+1,y+18,3,1,'#f8f4e9');
  }
  // Heavy fireproof door and small barred window.
  R_(c,x+13,y+7,15,16,ink);R_(c,x+15,y+9,11,14,'#49372d');
  R_(c,x+20,y+9,2,14,'#211b18');R_(c,x+21,y+15,2,2,'#c89b43');
  R_(c,x+5,y+5,7,6,ink);R_(c,x+6,y+6,5,4,'#938c7f');
  R_(c,x+7,y+5,1,6,ink);R_(c,x+10,y+5,1,6,ink);
  // Deep double kawara roof, ridge tiles and curved end caps.
  R_(c,x-5,y-3,50,4,ink);R_(c,x-3,y-7,46,5,tile);R_(c,x+3,y-11,34,4,tile);
  R_(c,x-6,y-4,6,3,tile);R_(c,x+40,y-4,6,3,tile);
  for(let i=0;i<8;i++)R_(c,x-1+i*6,y-6,1,4,tileHi);
  R_(c,x+8,y-14,24,4,ink);R_(c,x+11,y-16,18,3,tile);
  R_(c,x+7,y-16,5,4,tile);R_(c,x+28,y-16,5,4,tile);
  if(season()==='winter'){
    R_(c,x-5,y-4,50,2,'#fff');R_(c,x-3,y-8,46,2,'#f7fbff');R_(c,x+11,y-17,18,2,'#fff');
  }
}
function drawHouseLegacy(c,x,y,t,sea){
  // 屋瓦
  R_(c,x-4,y+4,118,6,'#232a40');R_(c,x,y-2,110,6,'#2c3552');R_(c,x+8,y-8,94,6,'#232a40');R_(c,x+20,y-13,70,5,'#2c3552');
  for(let i=0;i<19;i++){R_(c,x-2+i*6,y+4,1,6,'#3a4566');if(i<15)R_(c,x+9+i*6,y-8,1,6,'#3a4566')}
  R_(c,x+50,y-16,10,3,'#1a1612');                                // 鯱瓦
  // 二樓
  R_(c,x+4,y+10,102,18,'#e9dfc8');
  for(let i=0;i<6;i++){R_(c,x+9+i*16,y+13,11,11,'#4a3a2a');for(let k=0;k<3;k++){R_(c,x+11+i*16+k*3,y+13,1,11,'#e9dfc8')}}
  R_(c,x+4,y+28,102,3,'#3a2f27');
  // 一樓店面
  R_(c,x+4,y+31,102,28,'#d9c9a6');R_(c,x+4,y+57,102,3,'#2a2420');
  R_(c,x+10,y+34,26,24,'#3b2e24');                                // 帳場
  R_(c,x+12,y+36,22,10,'#c9a35a');R_(c,x+14,y+48,18,6,'#6b4a2a');
  R_(c,x+40,y+31,60,6,'#1e2d4a');                                 // 暖簾
  for(let i=0;i<5;i++){R_(c,x+40+i*12,y+37,10,20,'#1e2d4a');R_(c,x+44+i*12,y+43,3,6,'#f4ece1')}
  R_(c,x+40,y+57,60,1,'#10182a');
  // 看板
  R_(c,x+34,y+13,40,12,'#f4ece1');R_(c,x+34,y+13,40,1,'#1a1612');R_(c,x+34,y+24,40,1,'#1a1612');
  c.fillStyle='#1a1612';c.font='9px DotGothic16,monospace';c.textBaseline='top';
  const nm=(G&&G.me?UT('scene.sign',{f:G.me.family}):UT('scene.shop'));c.fillText(nm,x+37+Math.max(0,(34-nm.length*9)/2),y+14);
  // 燈籠
  const glow=G&&G.cycle===3;
  [[x+2,y+36],[x+104,y+36]].forEach(([lx,ly])=>{R_(c,lx,ly,5,8,glow?'#ffb03a':'#b4442e');R_(c,lx+1,ly-2,3,2,'#1a1612');if(glow){c.fillStyle='#ffb03a33';c.beginPath();c.arc(lx+2.5,ly+4,11+Math.sin(t/300)*1,0,6.3);c.fill()}});
  if(sea==='winter'){R_(c,x-4,y+3,118,2,'#fff');R_(c,x,y-3,110,2,'#fff');R_(c,x+8,y-9,94,2,'#fff');R_(c,x+20,y-14,70,2,'#fff')}
}
/** 商號門面成長階數（1 初開業小問屋 → 2 站穩問屋 → 3 名門大店 → 4 豪商巨賈）。 */
function houseTier(){
  if(!G)return 2;
  const ft=typeof fameTier==='function'?fameTier():1;
  const dp=G.dpTitle||0,kyo=typeof kyoOn==='function'&&kyoOn(),gm=typeof gmIsMe==='function'&&gmIsMe();
  const wh=(G.wh&&G.wh.n)||1;
  if(ft>=4||dp>=2||kyo)return 4;
  if(ft>=3||dp>=1||gm||wh>=4)return 3;
  if(ft>=2||wh>=2)return 2;
  return 1;
}
/** 畫主屋（依商號實力 1～4 階成長；固定錨點與屋簷高度，完整相容別邸加蓋）。 */
function drawHouse(c,x,y,t,sea){
  const lv=houseTier(),glow=G&&G.cycle===3;
  const wood=lv===1?'#5a4030':'#4b3428',woodD='#2b211d',woodL=lv>=3?'#866044':'#72513a';
  const plaster=lv===1?'#d9ccb4':lv>=4?'#f2ebdc':'#e7dfcd';
  const tile=lv===1?'#383f47':lv>=4?'#1f2832':'#26303a',tileHi=lv>=4?'#465666':'#3b4854';

  // Stone foundation and raised engawa (wider & grander at lv3+).
  const fx=lv>=3?x:x+3,fw=lv>=3?110:104;
  R_(c,fx,y+58,fw,4,lv>=4?'#65615c':'#746f68');R_(c,fx+3,y+62,fw-6,2,'#56524e');
  for(let i=0;i<(lv>=3?10:9);i++)R_(c,fx+4+i*11,y+59+(i%2),7,1,'#999289');
  R_(c,x+5,y+55,100,3,woodD);R_(c,x+8,y+54,94,2,woodL);
  if(lv>=4){R_(c,x+11,y+60,22,4,'#8f897e');R_(c,x+13,y+61,18,2,'#b3aca0')}   // 豪商石階玄關

  // Ground-floor machiya frontage: heavy posts, noren entrance and koshi lattice.
  R_(c,x+4,y+31,102,24,wood);R_(c,x+7,y+34,29,21,woodD);
  R_(c,x+10,y+43,23,12,'#34271f');
  // Noren curtain evolves by tier: burlap (lv1) -> indigo (lv2) -> indigo+gold crest (lv3) -> deep navy/vermilion+gold (lv4).
  const norenCol=lv===1?'#766550':lv===2?'#263b50':lv===3?'#1c324a':'#1a2540';
  const norenH=lv===1?7:lv>=3?10:9;
  R_(c,x+9,y+34,25,norenH,norenCol);
  for(let i=1;i<4;i++)R_(c,x+9+i*6,y+34,1,norenH,lv>=3?'#e6c56e':'#d4c8ae');
  if(lv>=3){for(let i=0;i<4;i++)R_(c,x+11+i*6,y+37,3,3,lv>=4?'#e5b83b':'#d9c48a')}
  if(lv>=4){R_(c,x+9,y+34,25,2,'#9b2c3a')}
  R_(c,x+9,y+34+norenH-1,25,2,woodD);

  // Lattice windows (koshi).
  R_(c,x+40,y+34,61,20,'#171b1d');R_(c,x+42,y+36,57,16,lv===1?'#9c8d73':'#b9aa8b');
  for(let i=0;i<11;i++)R_(c,x+42+i*6,y+35,2,19,wood);
  for(let i=0;i<4;i++)R_(c,x+41,y+37+i*5,59,1,woodD);
  R_(c,x+37,y+31,3,24,woodD);R_(c,x+101,y+31,4,24,woodD);
  if(lv>=4){   // 下牆兩端海鼠壁腰板
    [x+4,x+98].forEach(nx=>{R_(c,nx,y+45,6,10,'#2b323a');R_(c,nx+1,y+47,4,1,'#efe7d6');R_(c,nx+1,y+51,4,1,'#efe7d6');R_(c,nx+2,y+46,1,8,'#efe7d6')});
  }

  // Upper storey: rustic timber/plaster (lv1) -> white plaster (lv2-3) -> namako-kabe diamond tile accents (lv4).
  R_(c,x+5,y+6,100,25,plaster);R_(c,x+5,y+6,100,3,woodD);R_(c,x+5,y+28,100,3,woodD);
  R_(c,x+8,y+9,3,19,wood);R_(c,x+99,y+9,3,19,wood);
  if(lv===1){
    for(let i=0;i<12;i++)R_(c,x+11+i*8,y+9,1,19,'#b9a88c');   // 一階素木板壁線條
  }else if(lv>=4){
    // 海鼠壁菱格紋（左右兩翼）
    [[x+11,10],[x+88,11]].forEach(([sx,sw])=>{
      R_(c,sx,y+12,sw,15,'#2a323b');
      for(let dy=0;dy<15;dy+=4)for(let dx=(dy%8?2:0);dx<sw-1;dx+=4)R_(c,sx+dx,y+13+dy,2,2,'#efe7d6');
    });
  }
  const wins=lv===1?[[20,14],[76,14]]:[[15,18],[39,18],[63,18],[87,10]];
  wins.forEach(([dx,w])=>{
    if(lv>=4&&(dx===15||dx===87))return;   // 四階左右翼改海鼠壁，中間留大格子窗
    R_(c,x+dx,y+14,w,10,woodD);R_(c,x+dx+2,y+16,w-4,6,lv>=3?'#d7cbb2':'#b9b09d');
    for(let k=0;k<w-4;k+=4)R_(c,x+dx+2+k,y+15,1,8,wood);
  });

  // Deep kawara roof with upturned eaves, tile courses, ridge and onigawara caps.
  R_(c,x-7,y+2,120,4,woodD);R_(c,x-5,y-2,116,5,tile);
  R_(c,x+2,y-7,102,5,tile);R_(c,x+13,y-11,80,4,tile);
  R_(c,x-9,y,7,3,tile);R_(c,x+110,y,7,3,tile);
  for(let i=0;i<18;i++)R_(c,x-2+i*6,y-1,1,5,tileHi);
  for(let i=0;i<15;i++)R_(c,x+7+i*6,y-6,1,4,tileHi);
  R_(c,x+22,y-15,62,4,woodD);R_(c,x+26,y-17,54,3,tile);
  R_(c,x+20,y-17,6,5,tile);R_(c,x+80,y-17,6,5,tile);
  R_(c,x+22,y-18,2,2,lv>=3?'#e5b83b':'#171b1d');R_(c,x+82,y-18,2,2,lv>=3?'#e5b83b':'#171b1d');
  if(lv>=4){R_(c,x+26,y-15,54,1,'#cba135')}   // 豪商鎏金脊線

  // Hanging shop plaque under the eaves.
  const px=lv>=3?x+34:x+36,pw=lv>=3?42:38;
  R_(c,px,y+11,pw,14,lv>=4?'#cba135':woodD);
  if(lv>=4)R_(c,px+1,y+12,pw-2,12,'#1e1915');
  else R_(c,px+2,y+13,pw-4,10,lv>=3?'#231c18':'#d9c69b');
  c.fillStyle=lv>=3?'#f2cb57':'#211a16';c.font='9px DotGothic16,monospace';c.textBaseline='top';
  const nm=(G&&G.me?UT('scene.sign',{f:G.me.family}):UT('scene.shop'));
  c.fillText(nm,px+3+Math.max(0,(pw-6-nm.length*9)/2),y+14);

  // Paired chochin lanterns (lv1 has single lantern; lv2+ has pair), warm at night.
  const lanterns=lv===1?[[x+1,y+36]]:[[x+1,y+36],[x+105,y+36]];
  lanterns.forEach(([lx,ly])=>{
    R_(c,lx+1,ly-3,3,3,woodD);R_(c,lx,ly,5,8,glow?'#ffb03a':lv>=4?'#c4382c':'#bd5a3f');
    R_(c,lx,ly+3,5,1,lv>=4?'#f2cb57':'#7a2922');R_(c,lx+1,ly+8,3,2,woodD);
    if(glow){c.fillStyle='#ffb03a33';c.beginPath();c.arc(lx+2.5,ly+4,11+Math.sin(t/300),0,6.3);c.fill()}
  });

  // Exterior prestige props: lv3防火天水桶＋右石燈籠, lv4 雙石燈籠.
  if(lv===3){
    // 天水桶（左門側）
    R_(c,x-6,y+50,7,8,'#7c5a38');R_(c,x-6,y+52,7,1,'#3a2a1c');R_(c,x-6,y+56,7,1,'#3a2a1c');R_(c,x-5,y+50,5,1,'#6da2bf');
  }
  const stLanterns=lv===3?[[x+109,y+47]]:lv>=4?[[x-8,y+47],[x+109,y+47]]:[];
  stLanterns.forEach(([sx,sy])=>{
    R_(c,sx+1,sy+9,6,3,'#78736b');R_(c,sx+2,sy+4,4,5,'#8e8980');
    R_(c,sx+1,sy+1,6,3,'#6b665f');R_(c,sx+2,sy+2,4,2,glow?'#ffd05a':'#d9cfb8');
    R_(c,sx,sy,8,2,'#5e5a54');R_(c,sx+2,sy-1,4,1,'#78736b');
    if(glow){c.fillStyle='#ffb43a2b';c.beginPath();c.arc(sx+4,sy+3,7,0,6.3);c.fill()}
  });

  if(sea==='winter'){
    R_(c,x-7,y+1,120,2,'#fff');R_(c,x-5,y-3,116,2,'#f7fbff');
    R_(c,x+2,y-8,102,2,'#fff');R_(c,x+13,y-12,80,2,'#fff');R_(c,x+26,y-18,54,2,'#fff');
  }
}
function drawTree(c,x,y,sea,t){
  const p=PAL[sea];R_(c,x-2,y-2,4,26,'#5a4030');
  if(sea==='winter'){R_(c,x-12,y-8,2,10,'#5a4030');R_(c,x+10,y-10,2,12,'#5a4030');R_(c,x-12,y-8,24,2,'#5a4030');R_(c,x-14,y-10,6,2,'#fff');R_(c,x+8,y-12,6,2,'#fff');return}
  const rows=[[ -9,-12,18],[-14,-8,28],[-16,-3,32],[-13,2,26],[-8,6,16]];
  rows.forEach(([dx,dy,w],i)=>R_(c,x+dx,y+dy,w,6,i%2?p.canopy:p.leaf));
}
/** 畫遠方天守。 */
function drawFarCastle(c,sea){
  const wall='#dedbd0',shade='#beb9ac',roof='#303842',beam='#594a40';
  // Small distant keep in the right-hand valley; the hills are painted over its base.
  R_(c,263,72,28,8,'#85827b');R_(c,265,68,24,5,'#9c978d');
  R_(c,265,60,24,10,wall);R_(c,267,63,20,7,shade);R_(c,262,57,30,4,roof);
  R_(c,268,50,18,8,wall);R_(c,270,53,14,5,shade);R_(c,265,47,24,4,roof);
  R_(c,272,41,10,7,wall);R_(c,269,38,16,4,roof);
  R_(c,274,34,6,5,wall);R_(c,271,32,12,3,roof);
  R_(c,270,30,2,3,'#a9853d');R_(c,282,30,2,3,'#a9853d');
  R_(c,265,66,24,1,beam);R_(c,268,55,18,1,beam);R_(c,272,45,10,1,beam);
  [[269,63],[276,63],[283,63],[272,52],[279,52],[275,42]].forEach(([wx,wy])=>R_(c,wx,wy,2,1,'#41454a'));
  if(sea==='winter'){
    R_(c,262,56,30,1,'#fff');R_(c,265,46,24,1,'#fff');R_(c,269,37,16,1,'#fff');R_(c,271,31,12,1,'#fff');
  }
}
/** 畫京畿遠景五重塔。 */
function drawFarPagoda(c,x,y,sea){
  const roof='#353d48',body='#b75240',gold='#d4ab46';
  R_(c,x+5,y-36,2,8,gold);   // 相輪
  for(let i=0;i<5;i++){
    const w=12+i*2,rx=x+6-Math.floor(w/2),ry=y-28+i*6;
    R_(c,rx,ry,w,2,roof);
    if(sea==='winter')R_(c,rx,ry-1,w,1,'#fff');
    R_(c,rx+2,ry+2,w-4,4,i%2?body:'#d9ccb6');
  }
}
/** 畫遠方小帆船（西道、南海港灣遠景）。 */
function drawFarSail(c,x,y){
  R_(c,x,y,8,2,'#5e4532');R_(c,x+3,y-7,1,7,'#4a3525');
  R_(c,x+1,y-6,6,5,'#f5efe2');R_(c,x+2,y-4,4,1,'#b5453d');
}
/** 畫背景與五地區專屬遠景（y=0..100）。 */
function drawBackdrop(c,t){
  const sea=season(),p=PAL[sea];
  const reg=(typeof homeCity==='function'&&homeCity()&&homeCity().region_id)||'reg_east';
  const g=c.createLinearGradient(0,0,0,74);
  if(reg==='reg_north'&&sea==='winter'){g.addColorStop(0,'#9fb2c8');g.addColorStop(1,'#e2ebf4')}
  else if(reg==='reg_south'&&sea!=='winter'){g.addColorStop(0,sea==='autumn'?'#e0a96e':'#4da8e2');g.addColorStop(1,p.sky[1])}
  else{g.addColorStop(0,p.sky[0]);g.addColorStop(1,p.sky[1])}
  c.fillStyle=g;c.fillRect(0,0,320,100);
  // 雲
  const cx=(t/900)%380-30;R_(c,cx,12,26,5,'#ffffffcc');R_(c,cx+6,8,16,5,'#ffffffcc');
  const cx2=((t/1300)+160)%380-30;R_(c,cx2,26,22,4,'#ffffffaa');

  const seaCol=sea==='winter'?'#5c7c96':sea==='autumn'?'#4a7392':'#3d88b8';
  const seaHi=sea==='winter'?'#b7cde0':'#a8dcf2';
  const farHill=sea==='winter'?'#8a9aa8':sea==='autumn'?'#876a4a':'#698791';

  if(reg==='reg_north'){
    // 北境：高聳雪峰＋針葉雪松林
    c.fillStyle=farHill;c.beginPath();
    c.moveTo(0,82);c.lineTo(34,34);c.lineTo(66,70);c.lineTo(108,28);c.lineTo(148,72);c.lineTo(196,36);c.lineTo(240,74);c.lineTo(286,32);c.lineTo(320,76);c.lineTo(320,100);c.lineTo(0,100);c.fill();
    // 終年雪帽
    c.fillStyle='#f4f8fc';
    [[34,34,12],[108,28,16],[196,36,12],[286,32,14]].forEach(([px,py,h])=>{
      c.beginPath();c.moveTo(px,py);c.lineTo(px-h*0.75,py+h);c.lineTo(px-h*0.2,py+h*0.78);c.lineTo(px+h*0.2,py+h*0.95);c.lineTo(px+h*0.75,py+h);c.closePath();c.fill();
    });
    drawFarCastle(c,sea);
    c.fillStyle=p.hill;c.beginPath();c.moveTo(0,84);c.lineTo(50,62);c.lineTo(110,82);c.lineTo(175,64);c.lineTo(245,84);c.lineTo(320,66);c.lineTo(320,100);c.lineTo(0,100);c.fill();
    // 遠景雪松針葉列
    const pineCol=sea==='winter'?'#3b5349':'#2e543f';
    [18,32,48,74,234,250,294,308].forEach((px,i)=>{
      const ph=14+(i%3)*4;
      for(let k=0;k<3;k++)R_(c,px-2-k*2,84-ph+k*4,4+k*4,4,pineCol);
      if(sea==='winter')R_(c,px-2,84-ph,4,2,'#f2f7fb');
    });
  }else if(reg==='reg_west'){
    // 西道：山海港灣＋白帆＋山城天守
    c.fillStyle=farHill;c.beginPath();
    c.moveTo(0,74);c.lineTo(44,46);c.lineTo(96,70);c.lineTo(154,50);c.lineTo(205,74);c.lineTo(205,100);c.lineTo(0,100);c.fill();
    drawFarCastle(c,sea);
    c.fillStyle=p.hill;c.beginPath();
    c.moveTo(0,82);c.lineTo(56,58);c.lineTo(122,78);c.lineTo(178,64);c.lineTo(212,84);c.lineTo(320,84);c.lineTo(320,100);c.lineTo(0,100);c.fill();
    // 右側港灣海面與帆影
    R_(c,195,82,125,18,seaCol);
    for(let i=0;i<10;i++){const wx=202+((i*13+Math.floor(t/350))%114);R_(c,wx,85+(i%3)*5,5,1,seaHi)}
    drawFarSail(c,228+Math.round(Math.sin(t/2200)*6),88);
    drawFarSail(c,284+Math.round(Math.cos(t/2600)*5),92);
  }else if(reg==='reg_south'){
    // 南海：開闊碧海地平線＋遠島群與白帆
    c.fillStyle=p.hill;c.beginPath();c.moveTo(0,76);c.lineTo(32,56);c.lineTo(68,74);c.lineTo(68,100);c.lineTo(0,100);c.fill();
    R_(c,0,74,320,26,seaCol);
    // 遠海島嶼剪影
    c.fillStyle=farHill;
    c.beginPath();c.moveTo(86,74);c.quadraticCurveTo(106,62,128,74);c.fill();
    c.beginPath();c.moveTo(222,74);c.quadraticCurveTo(248,58,278,74);c.fill();
    c.beginPath();c.moveTo(286,74);c.quadraticCurveTo(302,65,320,74);c.fill();
    // 波光與航帆
    for(let i=0;i<18;i++){const wx=(i*19+Math.floor(t/280))%312;R_(c,wx,77+(i%4)*5,6,1,seaHi)}
    drawFarSail(c,52+Math.round(Math.sin(t/2400)*8),84);
    drawFarSail(c,248+Math.round(Math.cos(t/2100)*7),88);
  }else if(reg==='reg_central'){
    // 京畿：雅緻東山緩丘＋五重塔＋連綿瓦簷與水岸
    c.fillStyle=farHill;c.beginPath();
    c.moveTo(0,78);c.quadraticCurveTo(55,54,115,74);c.quadraticCurveTo(185,56,250,72);c.quadraticCurveTo(290,62,320,74);c.lineTo(320,100);c.lineTo(0,100);c.fill();
    drawFarPagoda(c,268,78,sea);
    c.fillStyle=p.hill;c.beginPath();
    c.moveTo(0,84);c.quadraticCurveTo(70,66,145,82);c.quadraticCurveTo(225,68,320,82);c.lineTo(320,100);c.lineTo(0,100);c.fill();
    // 遠景連綿町屋瓦簷
    for(let rx=6;rx<310;rx+=20){
      if(rx>90&&rx<215)continue;
      R_(c,rx,82,16,7,'#ddd4c2');R_(c,rx-1,79,18,3,'#353d47');
    }
    // 鴨川風清淺水岸帶
    R_(c,0,91,320,9,sea==='winter'?'#8ba4b8':'#68a3c4');
    for(let i=0;i<14;i++){const wx=(i*24+Math.floor(t/400))%312;R_(c,wx,93+(i%2)*3,7,1,'#d4eef8')}
  }else{
    // 東海道（reg_east）：層疊遠山＋富士系白頭遠峰＋遠方天守＋街道松並木
    c.fillStyle='#5c7591';c.beginPath();
    c.moveTo(18,78);c.lineTo(66,30);c.lineTo(84,30);c.lineTo(132,78);c.closePath();c.fill();
    c.fillStyle='#f6f9fc';c.beginPath();
    c.moveTo(66,30);c.lineTo(84,30);c.lineTo(95,44);c.lineTo(84,41);c.lineTo(75,46);c.lineTo(66,41);c.lineTo(55,44);c.closePath();c.fill();
    drawFarCastle(c,sea);
    c.fillStyle=p.hill;c.beginPath();c.moveTo(0,78);c.lineTo(40,54);c.lineTo(78,76);c.lineTo(126,52);c.lineTo(174,78);c.lineTo(222,56);c.lineTo(270,76);c.lineTo(320,52);c.lineTo(320,100);c.lineTo(0,100);c.fill();
    // 遠景街道松點綴
    [22,42,242,262].forEach(mx=>{R_(c,mx,82,2,8,'#5a4030');R_(c,mx-4,78,10,5,sea==='winter'?'#4e6358':'#396b45')});
  }

  // 地面
  R_(c,0,100,320,12,p.grass);R_(c,0,112,320,68,sea==='winter'?'#cdbf9e':'#c2a572');
  for(let i=0;i<40;i++){const sx=(i*53)%320,sy=116+((i*37)%60);R_(c,sx,sy,2,1,sea==='winter'?'#b9aa86':'#b09560')}
  R_(c,0,110,320,2,'#0002');
  // 石板路
  R_(c,116,108,18,72,'#bcb4a2');for(let i=0;i<9;i++)R_(c,116,110+i*8,18,1,'#9a927f');
}
/** 畫圍籬。 */
function drawFence(c){
  for(let x=2;x<320;x+=8){R_(c,x,164,2,14,'#6b4a2a')}
  R_(c,0,168,320,2,'#8a5f34');R_(c,0,174,320,2,'#8a5f34');
}

/* ---------- 實體管理 ---------- */
/** 固定站位。 */
const SPOTS={proto:{x:62,y:116}};
/** 場景角色簽章：員工/護衛/倉庫/家人改變時用來判斷是否要重建。 */
function entSig(){return [G.emps.map(e=>e.id+e.rank).join(','),G.wh.n,G.family.spouse?1:0,(G.family.conc||[]).map(x=>x.cid).join('+'),G.family.kids.map(k=>k.id).join(',')].join('|')}
/** 建立場景角色。 */
function newEnt(kind,id,extra){return Object.assign({kind,id,x:30+Math.random()*250,y:122+Math.random()*40,tx:0,ty:0,spd:8+Math.random()*6,frame:0,ft:0,wait:Math.random()*2000,pose:'',pt:0,bowT:0,nodCd:0},extra)}
/** 依遊戲狀態同步場景角色（員工、保鏢、家人）。 */
function sceneSync(force){
  if(!G)return;
  const sig=entSig();if(!force&&sig===SCENE.sig)return;SCENE.sig=sig;
  const old={};SCENE.ents.forEach(e=>old[e.id]=e);
  const out=[];const keep=(kind,id,extra)=>{const e=old[id]||newEnt(kind,id,extra);Object.assign(e,extra||{});out.push(e);return e};
  /* 每種職位、每類家人只畫一人（不畫主角）；點選時才從同類中隨機挑一名（見 sceneMember） */
  [...RANKS,...SPECIAL,...TBANTO,...WSRANKS].forEach((rk,i)=>{if(!G.emps.some(e=>e.rank===rk))return;const x={rank:rk,label:UT('scene.rankTag',{r:rankName(rk)}),patrol:i,group:'emp'};if(rk==='guard')x.spd=16;keep('emp','rank_'+rk,x)});
  if(G.family.spouse)keep('wife','wife',{label:UT('scene.wife',{n:G.family.spouse.name}),spd:6,group:'wife'});
  if((G.family.conc||[]).length)keep('wife','conc',{label:roleName('concubine'),spd:6,group:'conc'});
  if(G.family.kids.length){const k=G.family.kids[0],a=kidAge(k);keep('kid','kids',{label:UT('scene.kid',{n:k.name,s:kidStage(a)}),spd:14,age:a,girl:k.gender==='f',group:'kid'})}
  SCENE.ents=out;
}
/** 依角色身分決定駐足時的日常動作。 */
function pickIdlePose(e){
  if(e.kind==='kid')return Math.random()<0.65?'hop':'look';
  if(e.kind==='guard'||e.rank==='guard'||e.rank==='captain')return 'guard';
  if(e.rank==='chief'||e.rank==='banto'||TBANTO.includes(e.rank))return Math.random()<0.7?'abacus':'look';
  if(e.rank==='apprentice'&&season()==='winter'&&Math.random()<0.6)return 'sweep';   // 冬天掃雪（13_scene.js〔yard〕）
  if(e.rank==='courier'||e.rank==='apprentice')return Math.random()<0.6?'wipe':'look';
  if(e.rank==='clerk')return Math.random()<0.5?'hold':'look';
  return Math.random()<0.5?'look':'';
}
/** 為角色挑下一個漫步目標。 */
function pickTarget(e){
  if(e.kind==='guard'||e.rank==='guard'){e.tx=e.tx>160?24:296;e.ty=e.patrol%2?158:126;return}
  if(e.kind==='proto'&&!(typeof wsOn==='function'&&wsOn()&&G.ws.stand===G.turn)){const r=Math.random();if(r<0.5){e.tx=SPOTS.proto.x;e.ty=SPOTS.proto.y}else{e.tx=140+Math.random()*130;e.ty=118+Math.random()*10}return}
  const wsHere=typeof wsOn==='function'&&wsOn()&&!G.ws.halt;   // 有工房：夫人、孩子、店頭待在工房附近；站店頭那旬主角也在門口
  if(wsHere&&e.kind==='proto'&&G.ws.stand===G.turn){e.tx=240+Math.random()*12;e.ty=112+Math.random()*3;return}
  if(wsHere&&(e.id==='wife'||e.kind==='kid'||WSRANKS.includes(e.rank))){e.tx=e.id==='wife'?236+Math.random()*20:214+Math.random()*80;e.ty=e.id==='wife'?111+Math.random()*4:113+Math.random()*24;return}
  if(e.kind==='wife'||e.kind==='kid'){e.tx=14+Math.random()*130;e.ty=120+Math.random()*42;return}
  if(e.rank==='chief'){e.tx=40+Math.random()*60;e.ty=116+Math.random()*10;return}
  e.tx=14+Math.random()*290;e.ty=118+Math.random()*44;
}
/** 角色移動與日常互動（含駐足小動作與擦身點頭致意）。 */
function stepEnts(dt){
  SCENE.ents.forEach(e=>{
    e.pt=(e.pt||0)+dt;
    if(e.bowT>0)e.bowT=Math.max(0,e.bowT-dt);
    if(e.nodCd>0)e.nodCd=Math.max(0,e.nodCd-dt);
    if(e.wait>0){
      e.wait-=dt;e.moving=false;
      if(e.pose==='look'&&Math.floor((e.pt-dt)/650)!==Math.floor(e.pt/650)&&Math.random()<0.45)e.dir=-e.dir;
      return;
    }
    e.pose='';
    if(e.tx===0&&e.ty===0)pickTarget(e);
    const dx=e.tx-e.x,dy=e.ty-e.y,d=Math.hypot(dx,dy);
    if(d<1.5){
      e.wait=800+Math.random()*2400;e.moving=false;e.pose=pickIdlePose(e);e.pt=0;
      pickTarget(e);if(e.kind==='guard'||e.rank==='guard')e.wait=350;return;
    }
    const v=e.spd*dt/1000;e.x+=dx/d*v;e.y+=dy/d*v;e.moving=true;e.dir=dx>=0?1:-1;
    e.ft+=dt;if(e.ft>165){e.ft=0;e.frame++}
  });
  // 兩名角色走近時互相點頭致意（會釋）
  for(let i=0;i<SCENE.ents.length;i++){
    for(let j=i+1;j<SCENE.ents.length;j++){
      const a=SCENE.ents[i],b=SCENE.ents[j];
      if(a.nodCd>0||b.nodCd>0)continue;
      if(Math.abs(a.x-b.x)<16&&Math.abs(a.y-b.y)<6){
        a.bowT=380;b.bowT=380;a.nodCd=4500;b.nodCd=4500;
      }
    }
  }
}
/** 依角色種類取外觀。 */
function entLook(e){
  let h=2166136261;for(let i=0;i<e.id.length;i++){h^=e.id.charCodeAt(i);h=Math.imul(h,16777619)}
  const v=h>>>0,base={variant:v,skin:['#f1c9a0','#e8bb91','#dca980'][v%3]};
  switch(e.kind){
    case 'proto':return Object.assign(base,{cloth:'#1e2d4a',cloth2:'#e8dcc4',gold:true,abacus:true,hair:(G&&myAge()>=55)?'#c8c8c8':'#1a1612'});
    case 'guard':return Object.assign(base,{cloth:'#3a3a44',cloth2:'#8a8a98',sword:true,hat:'#1a1612',pants:'#222'});
    case 'wife':{if(e.id==='wife'&&G&&G.family.spouse){const W=wifeLook(G.family.spouse);return Object.assign(base,{cloth:W.cloth,cloth2:W.cloth2,woman:true})}return Object.assign(base,{cloth:'#c46a8a',cloth2:'#e0b030',woman:true})}   // 夫人依出身打扮（30_life.js〔wife〕）
    case 'kid':return Object.assign(base,{cloth:e.girl?'#d9678c':'#4f8fc2',cloth2:'#f4ece1',small:true,woman:false,noKnot:true});
    default:return Object.assign({},RANK_LOOK[e.rank]||RANK_LOOK.clerk,base);
  }
}
/** 畫季節粒子（櫻花、落葉、雪）。 */
function drawParts(c,t,dt){
  const sea=season();
  if(!SCENE.parts.length)for(let i=0;i<26;i++)SCENE.parts.push({x:Math.random()*320,y:Math.random()*180,v:6+Math.random()*10,s:Math.random()*6});
  if(sea==='summer')return;
  const col=sea==='spring'?'#f9c6d6':sea==='autumn'?'#d8752a':'#ffffff';
  SCENE.parts.forEach(p=>{
    p.y+=p.v*dt/1000;p.x+=Math.sin((t/600)+p.s)*0.25+(sea==='winter'?0:0.3);
    if(p.y>180){p.y=-4;p.x=Math.random()*320}
    R_(c,p.x,p.y,sea==='winter'?1.5:2,sea==='winter'?1.5:1,col);
  });
}
/** 畫時節色調。 */
function drawTint(c){
  if(G.cycle===1){c.fillStyle='#ffd9a01a';c.fillRect(0,0,320,180)}
  else if(G.cycle===3){c.fillStyle='#ff7a3a26';c.fillRect(0,0,320,180)}
}
/** 每幀繪製整個家宅場景。 */
function drawScene(now){
  if(!G||!SCENE.ctx||UI.s.tab!=='home')return;
  const c=SCENE.ctx,dt=Math.min(100,now-(SCENE.last||now));SCENE.last=now;SCENE.t=now;
  sceneSync();stepEnts(dt);
  drawBackdrop(c,now);
  const fest=festScene();if(fest){festSync(now);festStep(dt);festFireworks(c,now)}   // 節慶當旬（13_scene.js〔festscene〕）
  const dmy=daimyoScene();if(dmy)dmySync(now);                                        // 大名行列過境當旬（13_scene.js〔daimyoscene〕）
  drawTree(c,12,58,season(),now);drawTree(c,308,62,season(),now);
  drawHouse(c,102,40,now,season());
  villaDraw(c,now);                                                                    // 別邸、店面翻修、竹架、撒年糕（13_scene.js〔villa_scene〕）
  const slots=yardKura();
  for(let i=0;i<Math.min(G.wh.n,slots.length);i++){const [x,y]=slots[i];drawKura(c,x,y,i===0);}
  if(typeof wsOn==='function'&&wsOn())wsSceneDraw(c,now,dt);                         // 工房（13_scene.js〔ws_scene〕）
  yardBack(c,now,dt);                                                                  // 焦痕與煙、烏鴉、貓（13_scene.js〔yard〕）
  if(season()==='winter')R_(c,0,108,320,3,'#fff8');
  if(fest){drawNobori(c,now);drawLanterns(c,now)}
  const quiet=villaQuiet();                                                            // 別邸夜宴（沒放花火）：街上只留保鏢巡視（13_scene.js〔villa_scene〕）
  const list=(quiet?SCENE.ents.filter(e=>e.kind==='guard'||e.rank==='guard').slice(0,2):SCENE.ents).map(e=>({y:e.y,draw:c=>{
    const L=entLook(e),nod=e.bowT>0?Math.sin(e.bowT/380*Math.PI)*0.45:0;
    drawPerson(c,e.x,e.y,Object.assign({frame:e.moving?e.frame:0,moving:e.moving,faceLeft:e.dir<0,pose:e.pose,pt:e.pt,bow:nod},L,{small:L.small||e.kind==='kid'&&e.age<12}));
    if(e.pose==='sweep')yardBroom(c,e);                                               // 冬天掃雪（13_scene.js〔yard〕）
  }}));
  if(!quiet)yardPeople(now,dt).forEach(x=>list.push(x));                             // 荷車、馬隊、飛腳（13_scene.js〔yard〕）
  if(!quiet&&typeof wsOn==='function'&&wsOn())wsScenePeople(now,dt).forEach(x=>list.push(x));   // 工房的客人與趕工的手代（13_scene.js〔ws_scene〕）
  if(!quiet)villaPeople(now).forEach(x=>list.push(x));                               // 落成撒年糕的街坊（13_scene.js〔villa_scene〕）
  if(fest&&!quiet){festPeople().forEach(x=>list.push(x));const m=festMikoshi(now,dt);if(m)list.push(m)}
  if(dmy&&!quiet)dmyPeople(now,dt).forEach(x=>list.push(x));
  list.sort((a,b)=>a.y-b.y).forEach(x=>x.draw(c));
  drawFence(c);drawParts(c,now,dt);drawTint(c);if(fest)festTint(c);{const hb=hanabiLv();if(hb){c.fillStyle='#08102cd0';c.fillRect(0,0,320,180)}villaNight(c,now,hb);if(hb){hanabiDraw(c,now,hb);doorLanterns(c)}}   // 別邸夜宴、川開花火（13_scene.js〔villa_scene〕、13_scene.js〔hanabi_scene〕）
}
/** 場景每秒 30 格（像素畫看不出差別，運算量減半）。 */
const SCENE_FRAME=1000/30;
/** 場景看不見時暫停重畫：切到背景、不在主畫面、被面板或說明視窗蓋住。畫面停在最後一格，回來後接著動（drawScene 的時間差最多算 0.1 秒）。 */
function sceneIdle(){if(document.hidden||!G||UI.s.tab!=='home')return true;const sb=document.getElementById('sheet-bd'),ib=document.getElementById('info-bd');return !!((sb&&!sb.classList.contains('hidden'))||(ib&&!ib.classList.contains('hidden')))}
/** 啟動場景動畫迴圈。 */
function sceneStart(){
  const cv=$('#scene');if(!cv)return;SCENE.cv=cv;SCENE.ctx=cv.getContext('2d');SCENE.ctx.imageSmoothingEnabled=false;
  if(SCENE.timer)cancelAnimationFrame(SCENE.timer);
  const loop=t=>{SCENE.timer=requestAnimationFrame(loop);if(sceneIdle()||t-(SCENE.lastDraw||0)<SCENE_FRAME-2)return;SCENE.lastDraw=t;drawScene(t)};SCENE.timer=requestAnimationFrame(loop);
  cv.addEventListener('click',ev=>{
    const r=cv.getBoundingClientRect(),x=(ev.clientX-r.left)/r.width*320,y=(ev.clientY-r.top)/r.height*180;
    let best=null,bd=18;SCENE.ents.forEach(e=>{const d=Math.hypot(e.x-x,(e.y-11)-y);if(d<bd){bd=d;best=e}});
    if(best){const m=sceneMember(best);if(!(m&&typeof voScene==='function'&&voScene(m)))sfx.tap();if(m)openChat(m)}
    else if(x>=93&&x<=219&&y>=20&&y<=106){sfx.tap();UI.go('estate')}
    else if(y>=48&&y<=106&&x>=220&&x<=268&&typeof wsOn==='function'&&wsOn()){sfx.tap();ACT.go({dataset:{go:'workshop'}})}   // 點工房：照出門處理（有過場與判定）
    else if(y>=54&&y<=106&&((x>=28&&x<=80)||(G.wh.n>=2&&x>=220&&x<=272)||(G.wh.n>=(typeof wsOn==='function'&&wsOn()?2:3)&&x>=268&&x<=320))){sfx.tap();UI.openSheet('warehouse')}   // 有工房時第二棟倉畫在最右邊
  });
}
/** 點到場景中的代表人物：從同一類（同職位的員工、側室、子女）隨機挑一名，回傳聊天用的角色資料。 */
function sceneMember(ent){
  if(ent.group==='emp'){const L=G.emps.filter(e=>e.rank===ent.rank);if(!L.length)return null;const e=pick(L);return {kind:'emp',id:'emp_'+e.id,label:UT('scene.rankTag',{r:rankName(e.rank)})+e.name}}
  if(ent.group==='conc'){const L=G.family.conc||[];if(!L.length)return null;const x=pick(L);return {kind:'wife',id:'conc_'+x.cid,label:UT('scene.conc',{n:x.name})}}
  if(ent.group==='kid'){const L=G.family.kids;if(!L.length)return null;const k=pick(L);return {kind:'kid',id:'kid_'+k.id,label:UT('scene.kid',{n:k.name,s:kidStage(kidAge(k))})}}
  if(ent.group==='wife')return {kind:'wife',id:'wife',label:ent.label};
  return null;
}
/* 主角心聲 */
/** 主角頭上的對話泡泡。 */
function say(t,ms=3200){const s=$('#speech');if(!s)return;s.textContent=t;s.style.opacity=1;clearTimeout(SCENE.bubble);SCENE.bubble=setTimeout(()=>{s.style.opacity=0},ms)}
/** 依狀況挑一句主角心聲。 */
function thought(){
  const L=ownComms()[0];const lines=[];
  const idx=G.staple.idx||1;
  if(idx>2)lines.push(TX('protag.staple'));
  if(G.festival)lines.push(TX('protag.festival',{f:G.festival}));
  if(daimyoActive())lines.push(TX('protag.daimyo'));
  if(G.cartel.sanction>0)lines.push(TX('protag.sanction'));
  if(G.silver<400)lines.push(TX('protag.poor'));
  if(G.family.spouse&&G.family.kids.length)lines.push(TX('protag.family'));
  const it=G.introId&&CH(G.introId);if(it)lines.push(TX('protag.intro',{n:it.name.split(' ')[0]}));
  lines.push(TX('protag.season',{s:season()}),TX('protag.life'));
  return pick(lines);
}

/* ---------- 過場動畫 ---------- */
/** 全螢幕轉場狀態。 */
const FX={busy:false,timer:null};
/** 轉場中的小角色（走路/馬車/船）。 */
function fxSprite(kind,frame){
  const cv=$('#fx-walker'),c=cv.getContext('2d');
  const W=kind==='walk'||kind==='time'||kind==='house'?16:30,H=26;
  if(cv.width!==W)cv.width=W;if(cv.height!==H)cv.height=H;
  cv.style.width=(W*4)+'px';cv.style.height=(H*4)+'px';
  c.clearRect(0,0,W,H);c.imageSmoothingEnabled=false;
  c.save();c.translate(0,5);
  const f=frame||0;
  if(kind==='walk'||kind==='time'||kind==='house'){
    drawPerson(c,8,20,{frame:f,moving:true,cloth:'#1e2d4a',cloth2:'#e8dcc4',gold:true,abacus:true,hair:myAge()>=55?'#c8c8c8':'#1a1612'});
    cv.dataset.bob='1';
  }else if(kind==='cart'){
    const wy=f%2?1:0;
    R_(c,8,10+wy,18,6,'#8a5f34');R_(c,8,8+wy,18,2,'#a97a48');R_(c,10,6+wy,14,2,'#d7b36a');
    R_(c,9,16,5,5,'#3a2a1a');R_(c,20,16,5,5,'#3a2a1a');R_(c,11+(f%2),18,1,1,'#d8c8a0');R_(c,22+(f%2),18,1,1,'#d8c8a0');
    drawPerson(c,6,20,{frame:f,moving:true,cloth:'#7a5a3a',cloth2:'#e8dcc4',hat:'#c9a35a'});
  }else if(kind==='boat'){
    const by=f%2?1:0;
    R_(c,3,14+by,24,4,'#6b4a2a');R_(c,5,18+by,20,2,'#4a3320');R_(c,14,2+by,1,12,'#3a2a1a');
    R_(c,15,3+by,9,9,'#f4ece1');R_(c,15,3+by,9,1,'#d0c8b4');R_(c,2,20,26,1,'#4aa0d8');
  }
  c.restore();
}
/* kind: walk 前往處所｜cart 出貨｜boat 船隊｜time 時節流轉 */
/** 播放全螢幕轉場動畫，結束後呼叫 done。kind：walk/cart/boat/time。 */
function playFx(kind,cap,sub,done,ms){
  if(FX.busy){done&&done();return}
  FX.busy=true;ms=ms||1150;
  const fx=$('#fx');fx.classList.add('on');fx.style.setProperty('--dur',(ms/1000)+'s');
  const town=$('#fx-town');town.style.backgroundImage='url('+(FX.bg||IMG_STREET)+')';FX.bg=null;   // FX.bg：這一次換背景（寺社、溫泉）
  town.style.animation='none';void town.offsetWidth;town.style.animation='';
  const cv=$('#fx-walker');cv.style.animation='none';void cv.offsetWidth;cv.style.animation='';
  fxSprite(kind,0);
  $('#fx-cap').innerHTML=esc(cap)+(sub?'<small>'+esc(sub)+'</small>':'');
  let t=0;const iv=setInterval(()=>{t++;fxSprite(kind,t);sfx.step()},160);
  const fin=()=>{clearInterval(iv);clearTimeout(FX.timer);fx.classList.remove('on');FX.busy=false;fx.onclick=null;done&&done()};
  fx.onclick=fin;FX.timer=setTimeout(fin,ms);
}
/* 金幣飛向現款 */
/** 金幣飛舞效果。 */
function coinFx(from){
  try{
    const dst=$('#d-silver').getBoundingClientRect();
    for(let i=0;i<5;i++){
      const el=document.createElement('div');el.className='coin';el.textContent='🪙';
      const sx=from?from.left+from.width/2:innerWidth/2,sy=from?from.top:innerHeight/2;
      el.style.left=sx+'px';el.style.top=sy+'px';
      el.style.setProperty('--dx',(dst.left+dst.width/2-sx+(i-2)*6)+'px');el.style.setProperty('--dy',(dst.top-sy)+'px');
      el.style.animationDelay=(i*70)+'ms';document.body.appendChild(el);setTimeout(()=>el.remove(),1300);
    }
  }catch(e){}
}

/* ---------- 拜訪小視窗：依往來目的演出登門、商談或隱密交易 ---------- */
/** 拜訪動畫狀態。 */
const VIS={busy:false};
const VIS_TIME={approach:1050,bow:1450,knock:2050,response:2500,exchange:3250,end:3700,failEnd:3100};
const VIS_TITLE={};['meet','gift','favor','contract','marry','secret'].forEach(k=>VIS_TITLE[k]=UT('visit.title.'+k));
const VIS_DEFAULT_PROP={meet:'letter',gift:'letter',favor:'petition',contract:'contract',marry:'marriage',secret:'crate'};
const GIFT_COL={gold:'#e5a93b',art:'#b04a3a',antique:'#6a4a8a',wine:'#d8d0b0',geisha:'#e07a9a',charm:'#c0392b',toy:'#4a9bd0',safe:'#6b4a2a',alms:'#e8dcc4',wife:'#d96a8a',grudge:'#444',fame:'#c9a35a',gamble:'#2f7d4f',none:'#c9b89a'};
const vis01=v=>clamp(v,0,1);
const visEase=v=>{v=vis01(v);return v*v*(3-2*v)};
const visBow=(t,a,b)=>t<a||t>b?0:Math.sin((t-a)/(b-a)*Math.PI);
/** 依用途決定標題、道具與字幕；舊呼叫只傳 gift 時仍可相容。 */
function visitSetup(o){
  o=Object.assign({outcome:'ok',kind:'gift',gift:'none',prop:null,actor:'player'},o);
  if(!VIS_TITLE[o.kind])o.kind='gift';
  if(!o.prop)o.prop=o.gift&&o.gift!=='none'?o.gift:VIS_DEFAULT_PROP[o.kind];
  return o;
}
function visitPropName(o){
  if(o.propName)return o.propName;
  const fixed=UI_TXT['visit.prop.'+o.prop]!==undefined?UT('visit.prop.'+o.prop):null;
  return fixed||(typeof GIFT_MAP!=='undefined'&&GIFT_MAP[o.prop]?GIFT_MAP[o.prop].name:UT('visit.prop.gift'));
}
function visitCaptions(o){
  const nm=o.cid&&CH(o.cid)?CH(o.cid).name:UT('visit.other'),prop=visitPropName(o);
  const intro=UT('visit.cap.go',{who:UT(o.actor==='apprentice'?'visit.who.apprentice':'visit.who.me'),p:prop,n:nm});
  let result;
  if(o.outcome==='absent')result=UT('visit.cap.absent',{n:nm});
  else if(o.outcome==='refuse')result=UT('visit.cap.refuse',{n:nm});
  else result=UT('visit.cap.ok.'+o.kind,{n:nm,p:prop});
  return [intro,intro,intro,result,result,result];
}
/** 拜訪特寫的朱漆托盤禮物 SVG（24×24 和風木版風）。 */
function visitPropSvg(k){
  if(k==='gold')return '<svg viewBox="0 0 16 16"><ellipse cx="8" cy="8.2" rx="4.2" ry="5.8" fill="#f0c850" stroke="#4b3412" stroke-width="1.2"/><path d="M5.5 6.5h5M5.5 9.8h5" stroke="#8a5a08" stroke-width="1"/></svg>';
  if(k==='art'||k==='contract'||k==='grudge')return '<svg viewBox="0 0 16 16"><rect x="3.5" y="2.2" width="9" height="11.6" fill="#f3e7cc" stroke="#2b211d" stroke-width="1.1"/><rect x="2" y="2" width="12" height="2" rx=".8" fill="#6b4a2a" stroke="#2b211d" stroke-width=".9"/><rect x="2" y="12" width="12" height="2" rx=".8" fill="#6b4a2a" stroke="#2b211d" stroke-width=".9"/><path d="M5.5 6h5M5.5 8.5h5" stroke="#436b50" stroke-width="1.1"/></svg>';
  if(k==='wine')return '<svg viewBox="0 0 16 16"><path d="M6.4 2h3.2v2.4L11.6 7c.8 1.5.5 5-.6 6.2H5C3.9 12 3.6 8.5 4.4 7l2-2.6z" fill="#f0e7d5" stroke="#2b211d" stroke-width="1"/><path d="M4.5 8.8h7" stroke="#b3261e" stroke-width="1.4"/></svg>';
  if(k==='crate')return '<svg viewBox="0 0 16 16"><rect x="2" y="3.5" width="12" height="9.5" fill="#b88448" stroke="#2b211d" stroke-width="1.1"/><path d="M2 7.2h12M8 3.5v9.5" stroke="#4b301b" stroke-width="1.2"/></svg>';
  if(k==='charm')return '<svg viewBox="0 0 16 16"><path d="M6 2h4l2 3.5v8.5H4V5.5z" fill="#c93844" stroke="#2b211d" stroke-width="1.1"/><rect x="6" y="6" width="4" height="5.5" fill="#f4ece1"/><path d="M8 2v2" stroke="#f0c850" stroke-width="1.4"/></svg>';
  if(k==='letter'||k==='petition')return '<svg viewBox="0 0 16 16"><rect x="2" y="3.5" width="12" height="9" fill="#f5ecd8" stroke="#2b211d" stroke-width="1.1"/><path d="M2.5 4l5.5 4.5L13.5 4" fill="none" stroke="#5a4532" stroke-width="1.1"/><circle cx="8" cy="8.5" r="1.4" fill="#b3261e"/></svg>';
  return '<svg viewBox="0 0 16 16"><rect x="2.5" y="4" width="11" height="9" fill="#f4ece1" stroke="#2b211d" stroke-width="1.1"/><path d="M8 4v9M2.5 8.5h11" stroke="#c0392b" stroke-width="1.6"/><circle cx="8" cy="4" r="1.4" fill="#e5b83b"/></svg>';
}
/** 【所有人際往來的動畫入口：和風拉門特寫過場】kind 決定情境、prop 決定道具；點一下立即完成並結算。 */
function visitFx(o,done){
  if(VIS.busy){done&&done();return}
  VIS.busy=true;o=visitSetup(o);
  const box=$('#visit'),stage=$('#visit-stage');
  const nm=o.cid&&CH(o.cid)?CH(o.cid).name:UT('visit.other');
  const n=o.cid&&npc(o.cid),isSec=o.kind==='secret',isOff=!!(n&&n.pos);
  const roleTag=n&&n.pos?posTitle(n):(n?roleName(n.role):'');
  const caps=visitCaptions(o),propName=visitPropName(o);
  $('#visit-title').textContent=UT('visit.titleOf',{t:VIS_TITLE[o.kind]||VIS_TITLE.gift,n:nm});
  $('#visit-cap').textContent=caps[0];
  if(stage){
    stage.className='vs-stage '+(isSec?'theme-secret':isOff?'theme-official':'theme-merchant');
    const pt=o.cid&&typeof portraitHtml==='function'?portraitHtml(o.cid,72,{gray:o.outcome!=='ok'}):'';
    const tagTxt=o.outcome==='absent'?'主人不在':o.outcome==='refuse'?'閉門婉拒':'';
    stage.innerHTML='<div class="vs-inner">'+pt+'<div class="vs-name">'+esc(nm)+'</div>'+(roleTag?'<div class="vs-role">'+esc(roleTag)+'</div>':'')+'</div>'
      +'<div class="vs-door l"></div><div class="vs-door r"></div>'
      +(tagTxt?'<div class="vs-tag">'+tagTxt+'</div>':'')
      +'<div class="vs-tray">'+visitPropSvg(o.prop)+'<span>'+esc(propName)+'</span></div>';
  }
  box.classList.add('on');
  let fin=false,t1,t2,t3;
  const finish=()=>{
    if(fin)return;fin=true;
    clearTimeout(t1);clearTimeout(t2);clearTimeout(t3);
    box.classList.remove('on');box.onclick=null;VIS.busy=false;done&&done();
  };
  t1=setTimeout(()=>{if(stage)stage.classList.add('ready');sfx.step()},60);
  t2=setTimeout(()=>{
    $('#visit-cap').textContent=caps[3];
    if(stage)stage.classList.add(o.outcome==='ok'?'open':o.outcome==='refuse'?'refuse':'absent');
    if(o.outcome==='ok')sfx.gift();else sfx.bad();
  },460);
  t3=setTimeout(finish,o.outcome==='ok'?1450:1350);
  box.onclick=finish;
}

/* ═════ [portrait] ═════ */
/* =====================================================================
 * 13_scene.js〔portrait〕 — 江戶風模組化像素頭像
 *  - 48×48 原生像素畫；臉型、膚色、年齡、髮型、衣裝與神情分層組合。
 *  - 衣裝以江戶中後期為準：町人髷／月代、島田髷、小袖、羽織、裃、半纏、手拭。
 *  - 排除洋服、立領、西式軍裝、現代短髮與大正浪漫造型。
 *  - 隱藏數值只造成細微表情差異，不再以金眼、歪眉等誇張符號直接洩露。
 *  - 對外介面：portraitHtml(cid,px) 與 portraitEmp(e,px)。
 * ===================================================================== */

const PT_CACHE={};
function ptHash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function ptRng(seed){let t=ptHash(seed);return()=>{t=(t+0x6D2B79F5)>>>0;let x=Math.imul(t^(t>>>15),t|1);x^=x+Math.imul(x^(x>>>7),x|61);return((x^(x>>>14))>>>0)/4294967296}}

const PT_COURT={administration:'#304f72',finance:'#8b6729',judiciary:'#5c496f'};
const PT_CLOTH={
  rival:'#70452f',manager:'#36576b',official:'#343f58',smuggler:'#405544',guard:'#34363b',
  broker:'#665c50',guest:'#78604a',oiran:'#9e3f43',captain:'#315b68',courier:'#4d683d',
  apprentice:'#566c45',clerk:'#3f6172',banto:'#674b38',chief:'#253f58',landBanto:'#4d5a3a',seaBanto:'#34566b',shopHand:'#7a5236',wsBanto:'#5a3a2a',
  literati:'#543d5e',dapan:'#221e24'
};
/** 夫人（高雅打扮）的淡白粉膚色。 */
const PT_SKIN_POWDER={hi:'#f8ead9',mid:'#eed6bd',lo:'#d2ab8d'};
const PT_BG=['#d9cfb9','#d2c7ae','#ddd3bf','#cfc5b1'];
const PT_SKIN=[
  {hi:'#f2d2ad',mid:'#dfb486',lo:'#bd8765'},
  {hi:'#efd8bd',mid:'#dab691',lo:'#ba8667'},
  {hi:'#e7c092',mid:'#cf9b70',lo:'#aa7458'},
  {hi:'#f3d9bd',mid:'#e2b995',lo:'#c28b69'}
];

/** 角色使用的江戶服飾類型。 */
function ptDress(o){
  if(o.dress)return o.dress;                       // 指定衣著：monk 和尚、miko 巫女、sansuke 三助（30_life.js〔stress〕 的出遊）
  if(o.oiran)return 'oiran';
  if(o.role==='smuggler')return 'smuggler';
  if(o.role==='dapan')return 'dapan';
  if(o.role==='literati')return 'literati';
  if(o.role==='chief')return 'chief';
  if(o.rank>0||o.role==='official')return 'kamishimo';
  if(o.gender==='f')return 'kosode';
  if(o.role==='captain')return 'captain';
  if(o.role==='courier')return 'courier';
  if(o.role==='guard')return 'samurai';
  return 'haori';
}

/**
 * 固定人物表情。性格與身分只增加候選權重，仍保留個體差異；
 * 可傳入 o.expression 供預覽或特殊劇情指定。
 */
function ptExpression(o,rg,st){
  if(o.expression)return o.expression;
  const v=k=>st[k]===undefined?50:st[k];
  const pool=['calm','calm','gentle','stern','worried','tired','alert','shrewd'];
  if(v('diplomacy_charm')>=62)pool.push('gentle','cheerful');
  if(v('audacity_courage')>=65)pool.push('stern','alert');
  if(v('betrayal_risk')>=68)pool.push('shrewd');
  if((o.age||30)>=58)pool.push('calm','tired');
  if(o.oiran||o.gender==='f')pool.push('gentle','cheerful');
  if(o.rank>0||o.role==='official'||o.role==='guard')pool.push('stern','calm');
  if(o.role==='courier'||o.role==='captain')pool.push('alert','cheerful');
  return pool[Math.floor(rg()*pool.length)];
}

/** 夫人的髮飾（第四百二十五節）：plain 樸素＝一把木櫛；rich 華麗＝描金櫛加左右兩支紅簪；elegant 高雅＝鼈甲櫛加一支玉簪。 */
function ptWifeDeco(R,H,k){
  if(k==='rich'){
    H(18,29,6,'#c9a24a');H(19,28,7,'#e3c873');
    R(30,5,3,1,'#b3322b');R(33,4,3,1,'#b3322b');R(36,3,2,2,'#d64a4a');R(37,5,1,3,'#e3c873');
    R(15,5,3,1,'#b3322b');R(12,4,3,1,'#b3322b');R(10,3,2,2,'#d64a4a');R(10,5,1,3,'#e3c873');
  }else if(k==='elegant'){
    H(18,29,6,'#6b3f1e');H(19,28,7,'#9a6334');R(21,6,2,1,'#c08a4a');R(25,7,2,1,'#c08a4a');
    R(30,5,3,1,'#cfd8c8');R(33,4,3,1,'#cfd8c8');R(36,2,3,3,'#5f9a7a');R(37,3,1,1,'#9ccab0');
  }else{
    H(19,28,6,'#8a6440');H(20,27,7,'#a07a50');
  }
}
/** 畫一張 48×48 原生像素頭像並回傳 data URL。 */
function ptDraw(o){
  const cv=document.createElement('canvas');cv.width=48;cv.height=48;
  const c=cv.getContext('2d',{alpha:false});c.imageSmoothingEnabled=false;
  const R=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  const H=(x1,x2,y,col,h=1)=>R(x1,y,x2-x1+1,h,col);
  const V=(x,y1,y2,col,w=1)=>R(x,y1,w,y2-y1+1,col);
  const rg=ptRng(String(o.seed)),woman=o.gender==='f',age=o.age||30,st=o.st||{},dress=ptDress(o);
  const stat=k=>st[k]===undefined?50:st[k];
  const courage=stat('audacity_courage'),loyal=stat('integrity_loyalty'),betray=stat('betrayal_risk'),charm=stat('diplomacy_charm'),comm=stat('commerce_skill');
  const expression=ptExpression(o,rg,st);
  const sk0=PT_SKIN[o.oiran?3:Math.floor(rg()*PT_SKIN.length)],sk=o.wife==='elegant'?PT_SKIN_POWDER:sk0;   // 官家出身的夫人上淡白粉（第四百二十五節）
  const outline='#241d19',ink='#30251f',hair=age>=67?'#b9b6ad':age>=52?'#615d58':'#211c1a';
  const hairHi=age>=67?'#d2cec4':age>=52?'#817c75':'#3b302b';
  const cloth=o.cloth||PT_CLOTH[o.role]||(woman?'#8c5657':'#68513e');
  const clothDark=ptShade(cloth,-34),clothHi=ptShade(cloth,20),court=PT_COURT[o.court]||'#785b2f';
  const bg=o.court?ptShade(court,125):PT_BG[Math.floor(rg()*PT_BG.length)];

  // 背景：低對比和紙色，保留人物輪廓。
  R(0,0,48,48,bg);R(0,0,48,2,ptShade(bg,-18));R(0,46,48,2,ptShade(bg,-22));
  R(2,2,2,2,ptShade(bg,12));R(44,42,2,2,ptShade(bg,-10));

  // 肩膀與衣裝底形。
  H(12,35,34,outline,2);H(8,39,36,outline,2);H(5,42,38,outline,3);H(3,44,41,outline,7);
  H(13,34,34,cloth);H(9,38,36,cloth,2);H(6,41,38,cloth,3);H(4,43,41,cloth,7);
  H(6,41,39,clothHi);H(5,42,40,cloth);
  R(20,30,9,8,outline);R(21,30,7,8,sk.lo);R(22,30,5,7,sk.mid);

  if(dress==='kamishimo'){
    // 裃：肩衣的硬挺三角肩與交疊小袖；四階以上奉行加羽織金紐與肩紋飾。
    H(3,15,35,outline,2);H(32,44,35,outline,2);H(5,16,34,cloth);H(31,42,34,cloth);
    H(3,16,37,cloth,5);H(31,44,37,cloth,5);V(15,36,46,clothDark,2);V(31,36,46,clothDark,2);
    R(8,39,4,4,court);R(36,39,4,4,court);R(9,40,2,2,ptShade(court,38));R(37,40,2,2,ptShade(court,38));
    if(o.rank>=4){
      H(17,30,43,'#c99c36',2);R(22,42,4,4,'#ebd074');R(23,43,2,2,'#9b6e18');   // 奉行羽織金紐
      if(o.rank>=5){H(4,15,36,'#d9b14a');H(32,43,36,'#d9b14a')}
    }
  }else if(dress==='captain'||dress==='courier'){
    // 半纏：活動方便的短外衣；船長以藏青白紋手拭束髮。
    V(7,39,47,clothDark,2);V(39,39,47,clothDark,2);
    H(5,12,42,clothHi,2);H(35,42,42,clothHi,2);
    if(dress==='captain'){
      H(5,11,45,'#e8e0cc',2);H(36,42,45,'#e8e0cc',2);
      H(15,18,38,'#e8e0cc',8);H(29,32,38,'#e8e0cc',8);H(16,17,40,'#24465c',5);H(30,31,40,'#24465c',5);
    }else{R(7,43,4,3,'#d9d0ba');R(37,43,4,3,'#d9d0ba')}
  }else if(dress==='smuggler'){
    // 闇商人：暗色深領外褂與遮頸圍巾。
    V(6,38,47,'#1d2326',3);V(39,38,47,'#1d2326',3);
    H(14,33,35,'#232a2e',4);H(16,31,36,'#333d42',2);
  }else if(dress==='chief'){
    // 大番頭：深紫紺正裝羽織＋金紐。
    V(7,38,47,clothDark,3);V(38,38,47,clothDark,3);
    H(18,29,42,'#d4a63a',2);R(22,41,4,3,'#f2d272');R(23,42,2,1,'#7d5814');
  }else if(dress==='literati'){
    // 文人：風雅羽織＋素雅絲紐。
    V(8,38,47,clothDark,2);V(38,38,47,clothDark,2);
    H(19,28,42,'#d9cfb8',1);R(23,41,2,3,'#c99c36');
  }else if(dress==='dapan'){
    // 黑市頭目：黑漆鎏金豪華羽織＋家紋與粗金紐。
    V(6,37,47,'#121014',3);V(39,37,47,'#121014',3);
    R(8,39,4,4,'#cba135');R(9,40,2,2,'#1a1612');R(36,39,4,4,'#cba135');R(37,40,2,2,'#1a1612');
    H(17,30,42,'#e5b83b',2);R(22,41,4,4,'#fff0a8');R(23,42,2,2,'#9b2c3a');
  }else if(dress==='oiran'){
    // 名伶花魁：華麗振袖重領與金繡花紋。
    V(4,38,47,'#c49530',3);V(41,38,47,'#c49530',3);
    H(7,15,40,'#c93844',6);H(32,40,40,'#c93844',6);
    R(8,41,3,3,'#f0c858');R(37,42,3,3,'#f0c858');R(10,44,2,2,'#f7a3b5');R(35,39,2,2,'#f7a3b5');
  }else if(dress==='samurai'){
    H(6,13,42,clothDark,2);H(34,41,42,clothDark,2);R(39,33,3,8,'#6a4a2e');R(40,32,2,3,'#b39150');
  }else if(dress==='monk'){
    // 墨染衣上斜披袈裟：左肩往右下，加一條肩帶與金色環扣。
    const kesa=o.kesa||'#8a5a2c',kd=ptShade(kesa,-30);
    for(let y=36;y<=47;y++){R(7+Math.round((y-36)*1.6),y,6,1,kesa);R(7+Math.round((y-36)*1.6),y,1,1,kd)}
    V(33,35,47,kesa,3);R(32,41,5,3,'#c9a64a');R(33,42,3,1,'#e3c873');
  }else if(dress==='miko'){
    // 巫女：白衣，下緣露出緋袴。
    H(4,43,45,'#b3322b',3);H(4,43,45,'#8f2420');V(23,44,47,'#8f2420');
  }else if(dress==='peddler'){
    // 賣藥郎：背上的木藥箱從右肩後露出，一條揹帶斜過胸前。
    R(33,22,12,17,outline);R(34,23,10,15,'#7a5530');H(34,43,27,'#5c3e22');H(34,43,32,'#5c3e22');R(37,24,4,2,'#c9a64a');
    for(let i=0;i<9;i++)R(12+i*2,46-i,3,1,'#d9d0ba');
  }else if(dress==='elder'){
    // 老隱居：外罩袖無羽織，胸前垂著繫繩。
    V(8,37,47,'#3b3547',3);V(37,37,47,'#3b3547',3);R(22,41,4,2,'#c9a64a');V(23,43,46,'#c9a64a');V(24,43,46,'#a8873a');
  }else if(dress==='sansuke'){
    // 三助：藍半纏捲袖，襷掛交叉，手拭搭在肩上。
    for(let i=0;i<10;i++){R(10+i*2,37+i,3,1,'#c9b37a');R(36-i*2,37+i,3,1,'#c9b37a')}
    R(5,37,7,3,'#ece6d6');R(6,40,3,4,'#ece6d6');R(5,37,7,1,'#cfc7b4');
  }

  // 小袖交領；羽織在外，白襟只露窄邊。
  const collar=woman||dress==='oiran'||dress==='miko'?'#eee5d2':'#e4dccb';
  H(18,21,35,collar);H(26,29,35,collar);
  H(17,22,36,collar);H(25,30,36,collar);H(18,23,37,collar);H(24,29,37,collar);
  if(dress==='oiran'){H(16,20,37,'#c43844');H(27,31,37,'#c43844');H(17,21,38,'#e5b83b');H(26,30,38,'#e5b83b')}
  H(19,24,38,clothDark);H(24,28,38,clothDark);V(23,38,47,clothDark,2);
  if(comm>=72&&!woman){R(17,36,1,8,'#a9863e');R(30,36,1,8,'#a9863e')}
  if(o.wife==='rich'){R(8,41,2,2,'#e0b030');R(37,42,2,2,'#e0b030');R(12,44,1,1,'#f0d070');R(33,40,1,1,'#f0d070');R(6,45,1,1,'#f0d070');R(40,46,1,1,'#f0d070')}   // 華麗：衣上金點花紋
  else if(o.wife==='elegant'){R(9,40,3,3,'#e9e1d0');R(10,41,1,1,cloth);R(36,40,3,3,'#e9e1d0');R(37,41,1,1,cloth)}   // 高雅：紋付的白色家紋

  // 耳、臉部輪廓與下頷；每個人有少量寬窄變化。
  const broad=rg()>.55?1:0;
  R(11-broad,20,4,8,outline);R(34,20,4+broad,8,outline);R(12-broad,21,3,6,sk.mid);R(34,21,3+broad,6,sk.mid);
  H(16-broad,31+broad,9,outline,2);H(14-broad,33+broad,11,outline,3);H(13-broad,34+broad,14,outline,12);
  H(14-broad,33+broad,26,outline,3);H(16-broad,31+broad,29,outline,3);H(19,28,32,outline,2);
  H(16-broad,31+broad,11,sk.mid,3);H(15-broad,32+broad,14,sk.mid,12);H(16-broad,31+broad,26,sk.mid,3);
  H(18-broad,29+broad,29,sk.mid,3);H(20,27,32,sk.mid);
  V(15-broad,16,25,sk.hi);H(16-broad,19,14,sk.hi);V(32+broad,17,25,sk.lo);H(29,31+broad,27,sk.lo);

  // 髮型：男性是月代／町人髷；女性是島田髷。高官仍用裃，不戴近代官帽。
  if(woman){
    H(17,30,5,hair);H(14,33,7,hair,3);H(12,35,10,hair,4);V(11,13,24,hair,3);V(34,13,25,hair,3);
    if(o.marumage){   // 丸髷（已婚婦女）：頭頂圓髻，中間穿一條手絡
      H(20,27,1,hair);H(18,29,2,hair);H(17,30,3,hair,2);R(20,2,3,1,hairHi);R(18,3,2,1,hairHi);H(17,30,4,o.tegara||'#b3322b');
    }else{H(19,28,3,hair,3);H(21,30,1,hair,2)}
    R(13,10,4,5,hairHi);R(31,10,4,6,hairHi);
    V(13,19,27,hair);V(34,18,27,hair);
    const pin=['#a5453d','#b48a36','#315f70'][Math.floor(rg()*3)];
    if(dress==='miko'){
      // 垂髮在背後以檀紙束起，額前平分；不插簪。
      V(10,22,40,hair,3);V(35,22,40,hair,3);R(9,30,5,3,'#f1ede2');R(34,30,5,3,'#f1ede2');R(20,2,8,3,'#f1ede2');R(22,1,4,1,'#b3322b');
    }else if(o.wife)ptWifeDeco(R,H,o.wife);   // 夫人依出身的髮飾（第四百二十五節）
    else if(age<58){H(29,37,6,pin,2);R(36,5,2,5,pin)}
    if(o.oiran){
      // 華麗花魁：放射狀金簪、雙側櫻梅簪花與垂墜紅金流蘇。
      H(6,18,7,'#e0b243',2);H(30,42,7,'#e0b243',2);H(8,17,4,'#d4a030');H(31,40,4,'#d4a030');
      V(8,4,15,'#f0d072',2);V(38,4,15,'#f0d072',2);H(19,28,2,'#e0b243',2);
      R(5,3,5,4,'#d44455');R(6,4,3,2,'#f7a8b8');R(7,4,1,1,'#f7e07a');
      R(38,5,5,4,'#d44455');R(39,6,3,2,'#f7a8b8');R(40,6,1,1,'#f7e07a');
      R(7,15,1,5,'#d44455');R(9,15,1,4,'#e5b83b');R(39,15,1,5,'#d44455');R(37,15,1,4,'#e5b83b');
    }
  }else{
    if(dress==='monk'){
      // 剃髮：整顆頭是皮膚色的圓頂，留一點青色髮根。
      H(18,29,5,outline);H(16,31,6,outline);H(15-broad,32+broad,7,outline,2);
      H(18,29,6,sk.mid);H(16,31,7,sk.mid,2);H(15-broad,32+broad,9,sk.mid,3);H(17,30,7,'#9a9488');H(19,28,6,'#aaa498');
      R(18,8,4,2,sk.hi);V(14-broad,12,22,sk.lo);V(33+broad,12,22,sk.lo);
    }else{
    // 側髮與後髮保留，前額剃月代；頭頂髷向後收束。
    H(15-broad,32+broad,8,hair,3);R(13-broad,10,5,8,hair);R(30,10,5+broad,9,hair);
    V(12-broad,14,23,hair,3);V(34,14,24,hair,3);R(15,10,4,3,hairHi);R(31,11,3,5,hairHi);
    H(20,29,6,hair,2);H(23,33,4,hair,2);R(30,5,5,2,hair);R(21,8,7,2,sk.mid);
    if(dress==='captain'){
      // 船長：藏青白紋頭巾與側邊飄帶。
      H(10,37,9,'#1d384f',4);H(11,36,10,'#f0e8d4',2);
      for(let sx=13;sx<=33;sx+=5)R(sx,10,2,2,'#284d6b');
      R(36,11,5,3,'#1d384f');R(38,14,4,4,'#f0e8d4');R(40,17,3,4,'#284d6b');
    }else if(dress==='courier'||dress==='sansuke'){
      H(11,36,11,'#e4dccb',3);R(34,14,6,2,'#e4dccb');R(38,16,3,3,'#e4dccb');
      if(dress==='sansuke'){H(11,36,12,'#3f5f7a');R(39,15,2,4,'#e4dccb')}
    }else if(dress==='literati'){
      // 文人：風雅宗匠巾帽。
      H(16,31,3,'#2a2233',2);H(13,34,5,'#3f344d',5);H(15,32,6,'#544666',2);H(13,34,10,'#2a2233');
    }
    }
  }
  // 跨性別身分配件：奉行烏紗帽（四階以上）、闇商寬邊斗笠。
  if(dress==='kamishimo'&&o.rank>=4){
    H(19,28,1,'#14161c',2);H(17,30,3,'#1e212b',4);H(15,32,7,'#161922',4);
    V(22,2,9,'#343948',2);V(26,3,9,'#2a2f3d',1);
    if(o.rank>=5)H(16,31,9,'#d9b14a',2);else H(16,31,10,'#7b8496',1);
    V(14,11,22,'#e8e2d4',1);V(33,11,22,'#e8e2d4',1);   // 掛緒
  }else if(dress==='smuggler'){
    // 闇商人：低壓竹編寬邊斗笠＋帽簷微影（保留眼神）。
    H(16,31,4,'#5e4624',2);H(11,36,6,'#9e7d47',2);H(6,41,8,'#ba965a',3);H(3,44,11,'#876838',3);
    H(3,44,14,'#3c2e19',1);H(13,34,15,'rgba(24,20,18,0.35)',2);
    for(let kx=8;kx<=38;kx+=6)R(kx,9,1,4,'#694e26');
  }

  // 眉眼：八種自然表情。能力只影響候選權重，不直接畫成誇張符號。
  const eyeY=21+(age>=62?1:0),glance=(expression==='shrewd'||loyal<24||betray>=82)?1:0;
  if(expression==='stern'||expression==='shrewd'){
    H(16,18,eyeY-4,ink);H(19,21,eyeY-3,ink);H(29,31,eyeY-4,ink);H(26,28,eyeY-3,ink);
  }else if(expression==='worried'){
    H(16,18,eyeY-3,ink);H(19,21,eyeY-4,ink);H(29,31,eyeY-3,ink);H(26,28,eyeY-4,ink);
  }else if(expression==='alert'){
    H(16,21,eyeY-5,ink);H(27,32,eyeY-5,ink);
  }else{
    H(16,20,eyeY-3,ink);H(27,31,eyeY-3+(expression==='shrewd'?-1:0),ink);
  }
  if(expression==='cheerful'){
    H(16,18,eyeY,outline);R(19,eyeY+1,2,1,outline);R(27,eyeY+1,2,1,outline);H(29,31,eyeY,outline);
  }else if(expression==='tired'||expression==='shrewd'){
    H(16,21,eyeY+1,outline);H(27,32,eyeY+1,outline);R(19+glance,eyeY,2,1,ink);R(29+glance,eyeY,2,1,ink);
  }else{
    const tall=expression==='alert';
    H(16,21,eyeY,outline);H(27,32,eyeY,outline);H(17,20,eyeY+1,'#f4ead8',tall?2:1);H(28,31,eyeY+1,'#f4ead8',tall?2:1);
    R(18+glance,eyeY,2,tall?3:2,ink);R(29+glance,eyeY,2,tall?3:2,ink);R(19+glance,eyeY,'#efe5cd');R(30+glance,eyeY,'#efe5cd');
  }
  if(woman&&expression!=='tired'){R(15,eyeY-1,2,1,ink);R(32,eyeY-1,2,1,ink)}

  // 鼻、嘴、皺紋與鬍鬚。
  V(24,22,26,sk.lo);H(23,26,27,sk.lo);R(22,26,2,1,sk.hi);
  const mouthY=30,lip=o.lip||(o.oiran?'#9d3c43':'#835447');
  if(expression==='gentle'){
    H(21,26,mouthY,lip);R(20,mouthY-1,1,1,lip);R(27,mouthY-1,1,1,lip);
  }else if(expression==='cheerful'){
    H(20,27,mouthY-1,lip);H(21,26,mouthY,outline);H(22,25,mouthY+1,'#e9d9c2');R(20,mouthY-2,1,1,lip);R(27,mouthY-2,1,1,lip);
  }else if(expression==='stern'){
    H(20,27,mouthY,outline);H(22,25,mouthY-1,lip);
  }else if(expression==='worried'){
    H(21,26,mouthY-1,lip);R(20,mouthY,1,1,lip);R(27,mouthY,1,1,lip);H(23,24,mouthY,outline);
  }else if(expression==='tired'){
    H(21,27,mouthY,lip);R(21,mouthY+1,2,1,sk.lo);
  }else if(expression==='alert'){
    H(22,25,mouthY-1,outline);H(22,25,mouthY,lip);H(23,24,mouthY+1,outline);
  }else if(expression==='shrewd'){
    H(21,26,mouthY,lip);R(20,mouthY,1,1,lip);R(27,mouthY-1,1,1,lip);
  }else H(21,27,mouthY,lip);
  if(age>=48){H(14,17,eyeY+3,sk.lo);H(31,34,eyeY+3,sk.lo);H(21,23,16,sk.lo);H(26,28,16,sk.lo)}
  if(age>=63){H(18,21,13,sk.lo);H(27,30,13,sk.lo);R(19,31,2,1,sk.lo);R(27,31,2,1,sk.lo)}
  const beard=!woman&&(dress==='captain'||dress==='samurai'||o.role==='smuggler')&&age>28&&rg()>.34;
  if(beard){H(20,27,32,hair);R(18,30,2,2,hair);R(28,30,2,2,hair);H(21,26,33,hairHi)}
  if(dress==='elder'){   // 老隱居：頭戴宗匠頭巾，白鬚垂到胸前
    H(15,32,4,'#3b3547');H(13,34,5,'#4a4358',5);H(14,33,6,'#5b5368',2);R(13,9,22,1,'#3b3547');
    R(17,30,2,3,'#ebe7dd');R(29,30,2,3,'#ebe7dd');H(19,28,32,'#ebe7dd');H(20,27,33,'#ebe7dd');H(21,26,34,'#dcd7ca');H(22,25,35,'#dcd7ca');H(23,24,36,'#cbc5b6')}

  // 前景手持配件：大番頭大福帳（帳簿）、文人白摺扇、黑市頭目金扇。
  if(dress==='chief'){
    R(33,34,13,14,outline);R(34,35,11,12,'#213554');R(34,35,2,12,'#e8dec8');   // 帳簿頁緣
    R(38,37,5,7,'#f4ece1');R(40,38,1,5,'#241d19');                             // 題簽「大福帳」
    R(43,37,1,1,'#f4ece1');R(43,40,1,1,'#f4ece1');R(43,43,1,1,'#f4ece1');       // 線裝針腳
  }else if(dress==='literati'){
    R(35,36,11,11,outline);R(36,37,9,9,'#f4ece1');V(39,37,45,'#c8beaa',1);V(42,37,45,'#c8beaa',1);R(38,39,4,2,'#9b2c3a');
  }else if(dress==='dapan'){
    R(35,36,11,11,outline);R(36,37,9,9,'#e5b83b');V(39,37,45,'#b88820',1);V(42,37,45,'#b88820',1);R(38,39,3,3,'#9b2c3a');
  }

  R(16,16,2,2,sk.hi);R(15,19,1,3,sk.hi);R(0,0,48,1,ptShade(bg,-42));R(0,47,48,1,ptShade(bg,-42));
  if(o.blush)ptBlush(c,eyeY,o.blush);
  return cv.toDataURL('image/png');
}

/** 臉紅（拜訪猜中，第三百三十八節）：lv 1 兩頰淡紅；lv 2 更紅，加三道斜線。照原本的膚色混色，五官不動。 */
function ptBlush(c,eyeY,lv){
  const pink=[232,96,96],deep=[200,70,72];
  const paint=(x,y,t,col)=>{const d=c.getImageData(x,y,1,1).data,m=[0,1,2].map(i=>Math.round(d[i]+((col||pink)[i]-d[i])*t));c.fillStyle='rgb('+m.join(',')+')';c.fillRect(x,y,1,1)};
  const cheeks=[[14,19],[28,33]];
  cheeks.forEach(([a,b])=>{for(let x=a;x<=b;x++)for(let y=eyeY+3;y<=eyeY+4;y++)paint(x,y,(lv>=2?0.52:0.4)*((x===a||x===b)?0.55:1))});
  if(lv>=2)cheeks.forEach(([a])=>[a+1,a+3].forEach(x=>{paint(x,eyeY+4,0.75,deep);paint(x+1,eyeY+3,0.75,deep)}));
}
/** 將十六進位色調亮／調暗。 */
function ptShade(hex,amt){
  const n=parseInt(hex.slice(1),16),r=Math.max(0,Math.min(255,(n>>16)+amt)),g=Math.max(0,Math.min(255,((n>>8)&255)+amt)),b=Math.max(0,Math.min(255,(n&255)+amt));
  return '#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('');
}

/** 名冊以外的人物（寺社的和尚、巫女、小沙彌，溫泉的三助，行商的賣藥郎）：kind＝monk／miko／sansuke／peddler／novice（小沙彌沿用和尚衣著）／artisan 手藝人／hawker 趕路的商人／elder 老隱居，seed 固定外貌。 */
function portraitFigure(kind,seed,px){
  const F={monk:{gender:'m',age:58,cloth:'#2f2c2c'},miko:{gender:'f',age:19,cloth:'#f2efe6'},sansuke:{gender:'m',age:36,cloth:'#3f5f7a'},peddler:{gender:'m',age:44,cloth:'#4b5563'},novice:{gender:'m',age:12,cloth:'#2f2c2c',dress:'monk',kesa:'#6f6a5a'},artisan:{gender:'m',age:41,cloth:'#6b5a45',dress:'courier'},hawker:{gender:'m',age:37,cloth:'#5d4a3a',dress:'plain'},elder:{gender:'m',age:70,cloth:'#5b5368'}}[kind];
  const key='edo4|fig|'+kind+'|'+seed;
  const o=Object.assign({seed:kind+seed,role:'guest',dress:kind,st:{diplomacy_charm:70}},F);
  return '<img class="pt" src="'+(PT_CACHE[key]||(PT_CACHE[key]=ptDraw(o)))+'" width="'+(px||48)+'" height="'+(px||48)+'" alt="" aria-hidden="true">';
}

/** 依人物 cid 取頭像；每八歲更新年齡層，換裝與職位同步更新。 */
function portraitHtml(cid,px,opt){
  const ch=CH(cid);if(!ch)return '';const blush=opt&&opt.blush||0,gray=opt&&opt.gray;
  const n=npc(cid),age=Math.max(10,ageOf(cid)),emp=G.emps.find(e=>e.cid===cid);
  const role=emp?emp.rank:(n?n.role:'guest');
  const o={seed:cid,gender:ch.gender,age,role,rank:n&&n.pos?n.pos.rank:0,court:n&&n.pos?n.pos.court:null,oiran:role==='oiran',st:ch.derived_stats};
  if(emp&&RANK_LOOK[emp.rank])o.cloth=RANK_LOOK[emp.rank].cloth;
  if(blush)o.blush=blush;
  const key=['edo4',cid,Math.floor(age/8),role,o.rank,o.court||'',o.cloth||''].join('|')+(blush?'|b'+blush:'');
  const url=PT_CACHE[key]||(PT_CACHE[key]=ptDraw(o));
  const size=px||48;
  return '<img class="pt" src="'+url+'" width="'+size+'" height="'+size+'" alt="" aria-hidden="true"'+(gray?' style="filter:grayscale(1);opacity:.7"':'')+'>';
}

/** 無名冊少年員工：同一員工外貌固定，升職時換上對應衣裝。 */
function portraitEmp(e,px){
  if(e.cid)return portraitHtml(e.cid,px);
  const key='edo4|emp|'+e.id+'|'+e.rank;
  const o={seed:e.id,gender:'m',age:14,role:e.rank,rank:0,st:e.stats,cloth:RANK_LOOK[e.rank]&&RANK_LOOK[e.rank].cloth};
  const size=px||48;
  return '<img class="pt" src="'+(PT_CACHE[key]||(PT_CACHE[key]=ptDraw(o)))+'" width="'+size+'" height="'+size+'" alt="" aria-hidden="true">';
}
/** 主角男性背影（座敷對坐過肩視角：鏡頭在玩家右側，望向右斜前方對手）。 */
function portraitPlayerBack(px){
  const key='edo4|meBack';
  if(!PT_CACHE[key]){
    const cv=document.createElement('canvas');cv.width=64;cv.height=64;
    const c=cv.getContext('2d');c.imageSmoothingEnabled=false;
    const R=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
    const ink='#1b1512',hair='#1e1917',hairHi='#3a312c',skin='#d7ac82',skinD='#b88660';
    const cloth='#1f304c',clothD='#141f33',clothHi='#2f466b',crest='#ede4cf';
    // 頭頸（背影微向右斜前方側轉）
    R(18,12,18,18,ink);R(19,13,16,16,hair);R(21,14,5,5,hairHi);R(27,13,6,4,hairHi);
    // 町人髷（向後上方收束）
    R(22,8,10,5,ink);R(23,9,8,3,hair);R(25,9,4,1,hairHi);R(29,10,5,3,ink);R(30,11,3,1,hair);
    // 右側耳際與後頸微露膚色
    R(33,19,3,6,ink);R(33,20,2,4,skin);R(23,29,10,6,ink);R(24,29,8,5,skinD);R(25,29,5,4,skin);
    // 白領微露
    R(21,33,14,4,ink);R(22,34,12,3,'#efe6d4');R(28,34,5,2,'#d9ceb8');
    // 寬肩與羽織背影（前景近景大比例，右肩向前延伸）
    R(2,42,46,22,ink);R(6,37,38,10,ink);R(12,35,28,6,ink);
    R(4,43,42,21,cloth);R(8,38,34,9,cloth);R(14,36,24,5,cloth);
    // 羽織立體褶皺與右肩高光
    R(4,43,8,21,clothD);R(36,41,10,23,clothD);R(14,38,4,26,clothHi);R(30,38,4,26,clothHi);
    R(24,38,2,26,clothD);                                               // 背縫中線
    // 背後白色圓形家紋（五つ紋背紋）
    R(21,43,8,8,crest);R(22,44,6,6,cloth);R(23,45,4,4,crest);R(24,46,2,2,cloth);
    // 右肘與袖口朝右斜前微伸（坐姿交談感）
    R(42,46,12,18,ink);R(42,47,10,17,cloth);R(44,49,6,14,clothHi);
    PT_CACHE[key]=cv.toDataURL('image/png');
  }
  const sz=px||86;
  return '<img class="bt-me-back" src="'+PT_CACHE[key]+'" width="'+sz+'" height="'+sz+'" alt="" aria-hidden="true">';
}

/* ═════ [festscene] ═════ */
'use strict';
/* ======================= 節慶當旬的宅邸場景 =======================
 *  - 只在 G.festival（本城節慶那一旬）時畫；下一旬自動回到平日。季節粒子（花瓣、雪、楓葉）照舊。
 *  - 常駐：燈籠串（左右兩棵樹之間，隨風輕晃、燭光閃爍）、店門前兩面幟旗、路人人潮（4～6 人左右來回）、淡淡的燈籠暖光。
 *  - 偶爾：神轎遊行（約 20～30 秒一次，四人扛轎走過）、煙火（只在夏天或下旬）。
 *  - 由 drawScene（13_scene.js）在各層之間呼叫；人潮不可點選。 */
const FEST={crowd:[],key:'',mikoshi:null,nextMikoshi:0,fw:[],nextFw:0};
const FEST_CLOTH=['#c0392b','#2e5e8c','#d98e2b','#5a7d3a','#8a4a8a','#3a3a44','#b55a7a','#6b4a2a'];
/** 節慶是否正在進行（本城節慶那一旬）。 */
const festScene=()=>!!(G&&G.festival);
/** 換節慶時重建人潮。 */
function festSync(now){
  const key=G.festival+'_'+G.turn;if(FEST.key===key)return;
  FEST.key=key;FEST.crowd=[];FEST.fw=[];FEST.mikoshi=null;FEST.nextMikoshi=now+6000;FEST.nextFw=now+2000;
  const n=4+Math.floor(Math.random()*3);
  for(let i=0;i<n;i++){
    const dir=Math.random()<0.5?1:-1;
    FEST.crowd.push({x:Math.random()*320,y:128+Math.random()*30,dir,spd:9+Math.random()*9,frame:0,ft:0,
      look:{cloth:FEST_CLOTH[i%FEST_CLOTH.length],cloth2:'#f4ece1',woman:Math.random()<0.45,small:Math.random()<0.25,noKnot:false},fan:Math.random()<0.4});
  }
}
/** 移動人潮（走出畫面就從另一邊進來）。 */
function festStep(dt){
  FEST.crowd.forEach(p=>{
    p.x+=p.dir*p.spd*dt/1000;p.ft+=dt;if(p.ft>200){p.ft=0;p.frame++}
    if(p.x>334)p.x=-14;else if(p.x<-14)p.x=334;
  });
}
/** 人潮的繪製項目（與家中角色一起依 y 排序）。 */
function festPeople(){
  return FEST.crowd.map(p=>({y:p.y,draw:c=>{
    drawPerson(c,p.x,p.y,Object.assign({frame:p.frame,faceLeft:p.dir<0},p.look));
    if(p.fan){const s=p.look.small?0.72:1,hx=Math.round(p.x)+(p.dir>0?4:-6),hy=Math.round(p.y-11*s);R_(c,hx,hy,3,3,'#f3d36b');R_(c,hx+1,hy+3,1,2,'#6b4a2a')}
  }}));
}
/** 燈籠串：左樹到右樹之間的弧線，每隔一段掛一盞紅白提燈。 */
function drawLanterns(c,t){
  const x0=16,y0=40,x1=304,y1=44,sag=16,N=16;
  const at=u=>[x0+(x1-x0)*u,y0+(y1-y0)*u+sag*4*u*(1-u)];
  for(let i=0;i<=60;i++){const [x,y]=at(i/60);R_(c,x,y,1,1,'#3a2a1a')}
  for(let i=1;i<N;i++){
    const u=i/N,[x,y]=at(u),sw=Math.round(Math.sin(t/700+i*0.9)*1.2),lx=x+sw,ly=y+3;
    const flick=0.75+0.25*Math.sin(t/90+i*2.3),red=i%2===0;
    R_(c,lx,y,1,3,'#3a2a1a');
    R_(c,lx-3,ly,7,1,'#2a2420');R_(c,lx-3,ly+8,7,1,'#2a2420');
    R_(c,lx-3,ly+1,7,7,red?'#c0392b':'#f1e6cf');
    c.globalAlpha=flick*0.55;R_(c,lx-2,ly+2,5,5,red?'#ff8a5a':'#fff3c4');c.globalAlpha=1;
    R_(c,lx-3,ly+4,7,1,red?'#8e2a20':'#cbbf9e');
  }
}
/** 幟旗：店門兩側各一面直立長旗，隨風飄。 */
function drawNobori(c,t){
  [[50,'#c0392b','#f4ece1'],[88,'#27407a','#f4ece1']].forEach(([x,col,col2],k)=>{
    R_(c,x,66,2,52,'#5a4030');R_(c,x-1,64,4,2,'#5a4030');R_(c,x+2,67,8,1,'#5a4030');
    for(let r=0;r<40;r+=2){const w=Math.round(Math.sin(t/260+r/6+k)*1.5);R_(c,x+2+w,68+r,8,2,r%10<6?col:col2)}
  });
}
/** 神轎遊行：約 20～30 秒一次，四人扛轎從畫面一端走到另一端。 */
function festMikoshi(now,dt){
  if(!FEST.mikoshi&&now>=FEST.nextMikoshi){const dir=Math.random()<0.5?1:-1;FEST.mikoshi={x:dir>0?-40:360,dir,frame:0,ft:0}}
  const m=FEST.mikoshi;if(!m)return null;
  m.x+=m.dir*14*dt/1000;m.ft+=dt;if(m.ft>170){m.ft=0;m.frame++}
  if(m.x>370||m.x<-50){FEST.mikoshi=null;FEST.nextMikoshi=now+20000+Math.random()*10000;return null}
  const y=158;
  return {y,draw:c=>{
    const x=Math.round(m.x),bob=m.frame%2;
    [-14,-5,5,14].forEach((dx,i)=>drawPerson(c,x+dx,y+(i%2?1:0),{frame:m.frame+i,cloth:'#f4ece1',cloth2:'#c0392b',hat:'#c0392b',faceLeft:m.dir<0}));
    R_(c,x-20,y-17-bob,40,2,'#6b4a2a');                                     // 轎棒
    R_(c,x-7,y-27-bob,14,10,'#1a1612');R_(c,x-6,y-26-bob,12,8,'#9b2c3a');    // 轎身
    R_(c,x-9,y-30-bob,18,3,'#e5a93b');R_(c,x-4,y-33-bob,8,3,'#e5a93b');R_(c,x-1,y-36-bob,2,3,'#f7d774');  // 屋頂與寶珠
    R_(c,x-6,y-22-bob,12,1,'#e5a93b');
  }};
}
/** 煙火：只在夏天的節慶或下旬（傍晚）時，天空偶爾綻開一朵。 */
function festFireworks(c,now){
  if(!(season()==='summer'||G.cycle===3))return;
  if(now>=FEST.nextFw){
    const cols=['#ff6b6b','#ffd166','#6bd3ff','#c77dff','#9cff6b'];
    FEST.fw.push({x:150+Math.random()*150,y:10+Math.random()*28,t0:now,col:cols[Math.floor(Math.random()*cols.length)],n:10+Math.floor(Math.random()*5)});
    FEST.nextFw=now+1800+Math.random()*2600;
  }
  FEST.fw=FEST.fw.filter(f=>now-f.t0<1400);
  FEST.fw.forEach(f=>{
    const a=(now-f.t0)/1400,r=3+a*16;c.globalAlpha=Math.max(0,1-a);
    for(let i=0;i<f.n;i++){const th=i/f.n*Math.PI*2;R_(c,f.x+Math.cos(th)*r,f.y+Math.sin(th)*r+a*4,1.5,1.5,f.col)}
    if(a<0.15)R_(c,f.x-1,f.y-1,2,2,'#fff');
    c.globalAlpha=1;
  });
}
/** 燈籠暖光（疊在原本的早晚色調上）。 */
function festTint(c){c.fillStyle='#ffb04018';c.fillRect(0,0,320,180)}

/* ═════ [daimyoscene] ═════ */
'use strict';
/* ======================= 大名行列過境當旬的宅邸場景 =======================
 *  - 只在大名行列過境那一旬畫（29_favors.js〔daimyo〕 的 daimyoActive）；下一旬回到平日。
 *  - 行列從畫面一端走到另一端，走完隔幾秒再來一趟：先頭毛槍兩人、挾箱、徒士武士、大名的駕籠、殿後武士。
 *  - 路人跪在路邊，不走動。沿用場景每秒 30 格與看不見時暫停（13_scene.js）。
 *  - 由 drawScene 呼叫；行列與路人都不可點選。 */
const DMY={key:'',proc:null,next:0,kneel:[]};
/** 這一旬要不要畫行列。 */
const daimyoScene=()=>!!(G&&typeof daimyoActive==='function'&&daimyoActive());
/** 行列的組成（由前到後）：種類與佔的寬度。 */
const DMY_TRAIN=[['spear',12],['spear',12],['box',24],['foot',11],['foot',11],['foot',11],['kago',42],['foot',11],['foot',11]];
const DMY_FOOT={cloth:'#3a3a44',cloth2:'#8a8a96',sword:true};
const DMY_SPEAR={cloth:'#27324a',cloth2:'#e8dcc4',hat:'#1a1612'};
const DMY_BEARER={cloth:'#f4ece1',cloth2:'#27324a',hat:'#1a1612'};
/** 換旬時重建跪在路邊的人。 */
function dmySync(now){
  const key='d'+G.turn;if(DMY.key===key)return;
  DMY.key=key;DMY.proc=null;DMY.next=now+1500;DMY.kneel=[];
  const n=4+Math.floor(Math.random()*3);
  for(let i=0;i<n;i++)DMY.kneel.push({x:24+i*(272/n)+Math.random()*24,y:128+Math.random()*8,left:Math.random()<0.5,
    look:{cloth:FEST_CLOTH[i%FEST_CLOTH.length],woman:Math.random()<0.45}});
}
/** 跪在路邊、低頭的路人。 */
function drawKneel(c,p){
  const x=Math.round(p.x),y=Math.round(p.y),d=p.left?-1:1;
  R_(c,x-5,y-1,10,2,'#0003');
  R_(c,x-4,y-3,8,3,p.look.cloth);                       // 跪坐的腿
  R_(c,x-3+d,y-8,6,5,p.look.cloth);                     // 前傾的身子
  if(p.look.woman)R_(c,x-3+d,y-6,6,1,'#e0b030');
  const hx=x+(d>0?2:-6);
  R_(c,hx,y-9,4,4,'#f1c9a0');R_(c,hx,y-9,4,2,'#1a1612');  // 低下的頭
}
/** 行列本身與路人的繪製項目（與家中角色一起依 y 排序）。 */
function dmyPeople(now,dt){
  const out=DMY.kneel.map(p=>({y:p.y,draw:c=>drawKneel(c,p)}));
  const len=DMY_TRAIN.reduce((a,u)=>a+u[1],0);
  if(!DMY.proc&&now>=DMY.next){const dir=Math.random()<0.5?1:-1;DMY.proc={x:dir>0?-10:330,dir,frame:0,ft:0}}
  const P=DMY.proc;if(!P)return out;
  P.x+=P.dir*11*dt/1000;P.ft+=dt;if(P.ft>200){P.ft=0;P.frame++}
  if(P.dir>0?P.x-len>340:P.x+len<-20){DMY.proc=null;DMY.next=now+6000+Math.random()*6000;return out}
  const y=154;let off=0;
  DMY_TRAIN.forEach(([k,w],i)=>{
    const cx=P.x-P.dir*(off+w/2),fl=P.dir<0,fr=P.frame+i;off+=w;
    if(cx<-30||cx>350)return;
    out.push({y,draw:c=>dmyUnit(c,k,cx,y,fr,fl)});
  });
  return out;
}
/** 畫行列中的一個單位。 */
function dmyUnit(c,k,cx,y,f,fl){
  const x=Math.round(cx);
  if(k==='foot'){drawPerson(c,x,y,Object.assign({frame:f,faceLeft:fl},DMY_FOOT));return}
  if(k==='spear'){                                      // 毛槍：長槍頂端一團黑毛
    drawPerson(c,x,y,Object.assign({frame:f,faceLeft:fl},DMY_SPEAR));
    const px=x+(fl?-4:3);R_(c,px,y-30,1,22,'#6b4a2a');R_(c,px-2,y-35,5,6,'#141210');R_(c,px,y-37,1,2,'#d8d8d8');
    return;
  }
  const bob=f%2;
  if(k==='box'){                                        // 挾箱：兩人挑一只黑漆箱
    [-6,6].forEach((dx,i)=>drawPerson(c,x+dx,y,Object.assign({frame:f+i,faceLeft:fl},DMY_BEARER)));
    R_(c,x-10,y-17-bob,20,1,'#6b4a2a');
    R_(c,x-4,y-23-bob,8,6,'#1a1612');R_(c,x-4,y-23-bob,8,1,'#e5a93b');R_(c,x-1,y-21-bob,2,2,'#e5a93b');
    return;
  }
  /* 駕籠：四人扛著大名的轎子 */
  const ky=y-bob;
  R_(c,x-10,ky-18,20,16,'#17130f');
  R_(c,x-9,ky-17,18,14,'#8a633d');
  R_(c,x-7,ky-16,14,11,'#eadcb9');
  R_(c,x-7,ky-6,14,3,'#6b3f29');
  R_(c,x-5,ky-10,10,6,'#a43b32');
  R_(c,x-3,ky-15,6,5,'#edc69d');
  R_(c,x-3,ky-15,6,2,'#17130f');
  R_(c,x+(fl?-3:2),ky-12,1,1,'#5a2a22');
  R_(c,x-10,ky-21,20,3,'#17130f');
  R_(c,x-8,ky-22,16,1,'#d5b15b');
  R_(c,x-9,ky-18,2,15,'#2d241a');R_(c,x+7,ky-18,2,15,'#2d241a');
  [-17,17].forEach((dx,i)=>drawPerson(c,x+dx,y,Object.assign({frame:f+i,faceLeft:fl},DMY_BEARER)));
  R_(c,x-23,ky-19,46,2,'#3a2a1a');
  R_(c,x-23,ky-20,46,1,'#7b542c');
  return;
  R_(c,x-21,y-18-bob,42,2,'#3a2a1a');                    // 轎棒
  R_(c,x-8,y-30-bob,16,13,'#1a1612');R_(c,x-7,y-29-bob,14,11,'#5a2a2a');   // 轎身（黑漆、紅簾）
  R_(c,x-5,y-27-bob,10,5,'#e8dcc4');                    // 簾窗
  R_(c,x-10,y-33-bob,20,3,'#1a1612');R_(c,x-10,y-33-bob,20,1,'#e5a93b');   // 屋頂與金邊
}
/* ═════ [yard] ═════ */
/* ★主畫面院子小景（第三百二十一節）：
 *  - 荷車：讀上一份旬報，有進貨（大盤到貨、委託採買歸來）就有人足推車進倉，有出貨（相場出貨）就推車從倉裡出來；車上的貨依行業畫。
 *  - 陸運馬隊（本旬出發的陸路委託採買）、飛腳（本旬寄出的信）、失火後兩旬內倉庫的焦痕與煙、屋頂的烏鴉、打盹的貓、冬天掃雪的丁稚。
 *  - 大名行列當旬不推車、不出馬隊與飛腳；節慶當旬推車的間隔加倍。都不能點，沒有畫面文字。 */
const YARD={planT:-1e9,plan:null,carts:[],horses:[],runner:null,nextCart:0,nextHorse:0,nextRunner:0,turn:-1,flow:0,crows:null,smoke:[],catT:0};
const YARD_KURA=[[34,75],[226,75],[274,75]];
/** 院子裡畫倉的位置：有工房時第二座倉的位置改放工房，倉往右挪、最多畫兩棟（第四百二十三節）。 */
const yardKura=()=>typeof wsOn==='function'&&wsOn()?[YARD_KURA[0],YARD_KURA[2]]:YARD_KURA;
const YARD_LANE=150,YARD_DOOR=112;
/** 價值分三級：決定一趟幾台車。 */
const yardTier=v=>v<=0?0:v<1500?1:v<6000?2:3;
/** 依目前狀態整理要演的東西（每秒重算一次，很便宜）。 */
function yardPlan(){
  const R=G.report||{};let inV=0,outV=0;
  (G.arrived||[]).forEach(a=>{const c=COMM_MAP[a.name];if(a.qty>0&&c)inV+=a.qty*c.base});
  (R.voy||[]).forEach(E=>(E.items||[]).forEach(it=>{const got=(it.q||0)-(it.lost||0);if(got>0)inV+=got*(it.unit||1)}));
  (R.ship||[]).forEach(s=>{outV+=s.rev||0});
  const land=(G.ships||[]).some(s=>s.mode==='land'&&s.eta===s.eta0);
  const letter=Object.values(G.rel||{}).some(r=>r&&r.ltrT===G.turn);
  const fire=G.fireT!=null&&G.turn-G.fireT<=1;
  const mLand=mtyCapMul('land')>1,mSea=mtyCapMul('sea')>1;   // 年行司寄合加強陸路：馬隊多跑；加強海路：船貨多進倉（第三百六十八節）
  const dl=!!(G.dline&&G.dline.lastT===G.turn);   // 產地直達線送到：插「直送」小旗的馬隊
  return {inN:Math.max(yardTier(inV),mSea?1:0),outN:yardTier(outV),land:land||mLand,letter,fire,dl,patrol:mtyGuard()};
}
/** 人足的外觀（藍半纏、頭巾）。 */
const YARD_LOOK={cloth:'#3e5f7c',cloth2:'#e8dcc4',pants:'#2b2a2a',obi:'#c8b48a',variant:3};
/** 一趟荷車：從邊上沿走道到倉門前，停一下裝卸，再原路回去。 */
function yardCart(flow,idx,delay){
  const K=yardKura(),n=Math.max(1,Math.min(G.wh.n,K.length)),ki=idx%n,[kx]=K[ki],door=kx+20,left=ki===0,edge=left?-34:354;
  const pts=[[edge,YARD_LANE],[door,YARD_LANE],[door,YARD_DOOR],[door,YARD_LANE],[edge,YARD_LANE]];
  return {flow,pts,seg:0,x:edge,y:YARD_LANE,dir:left?1:-1,wait:delay,stop:0,load:flow==='in',frame:0,ft:0,dist:0};
}
/** 推進荷車、馬隊、飛腳。 */
function yardStep(now,dt){
  const P=YARD.plan,calm=!(typeof daimyoScene==='function'&&daimyoScene()),fest=typeof festScene==='function'&&festScene();
  if(G.turn!==YARD.turn){YARD.turn=G.turn;YARD.nextCart=now+1500;YARD.nextHorse=now+3000;YARD.nextRunner=now+2500;YARD.nextShop=now+2000;YARD.nextDl=now+1000;YARD.nextPatrol=now+5000;YARD.gap=0}
  if(!calm){YARD.carts=[];YARD.horses=[];YARD.runner=null;YARD.shop=[];YARD.patrol=null}
  /* 一次只演一組路過的人（第三百五十節）：荷車、零售商、馬隊、飛腳輪流；院子空下來稍等一下，再挑等最久的那一組上場 */
  const busy=YARD.carts.length||YARD.horses.length||YARD.runner||(YARD.shop||[]).length||YARD.patrol;
  if(busy)YARD.gap=now+1500;
  if(calm&&P&&!busy&&now>=(YARD.gap||0)){
    const cand=[];
    if((P.inN||P.outN)&&now>=YARD.nextCart)cand.push(['cart',YARD.nextCart]);
    if(P.outN&&now>=YARD.nextShop)cand.push(['shop',YARD.nextShop]);
    if(P.land&&now>=YARD.nextHorse)cand.push(['horse',YARD.nextHorse]);
    if(P.letter&&now>=YARD.nextRunner)cand.push(['runner',YARD.nextRunner]);
    if(P.dl&&now>=(YARD.nextDl||0))cand.push(['dl',YARD.nextDl||0]);
    if(P.patrol&&now>=(YARD.nextPatrol||0))cand.push(['patrol',YARD.nextPatrol||0]);
    cand.sort((a,b)=>a[1]-b[1]);const g=cand.length?cand[0][0]:null;
    if(g==='cart'){
      const flows=[];if(P.inN)flows.push('in');if(P.outN)flows.push('out');
      const f=flows[YARD.flow++%flows.length],k=f==='in'?P.inN:P.outN;for(let i=0;i<k;i++)YARD.carts.push(yardCart(f,i,i*5200));
      YARD.nextCart=now+(16000+Math.random()*8000)*(fest?2:1);
    }else if(g==='shop'){shopSpawn(Math.min(3,P.outN));YARD.nextShop=now+(14000+Math.random()*8000)*(fest?0.7:1)}
    else if(g==='horse'){YARD.horses=[{x:150,y:146,k:0},{x:128,y:147,k:1}];YARD.nextHorse=now+40000+Math.random()*15000}
    else if(g==='runner'){YARD.runner={x:126,y:114,seg:0,frame:0,ft:0};YARD.nextRunner=now+30000+Math.random()*10000}
    else if(g==='dl'){YARD.horses=[{x:-24,y:146,k:0,flag:true},{x:-46,y:147,k:1}];YARD.nextDl=now+35000+Math.random()*15000}   // 直達線的馬隊從左邊進來、穿過院子
    else if(g==='patrol'){YARD.patrol={x:354,y:152,frame:0,ft:0};YARD.nextPatrol=now+30000+Math.random()*12000}   // 防火防盜：火消巡過
  }
  YARD.carts.forEach(c=>{
    if(c.wait>0){c.wait-=dt;return}
    if(c.stop>0){c.stop-=dt;if(c.stop<=0)c.load=c.flow==='out';return}
    const [tx,ty]=c.pts[c.seg+1]||c.pts[c.seg],dx=tx-c.x,dy=ty-c.y,d=Math.hypot(dx,dy),v=22*dt/1000;
    if(d<=v){c.x=tx;c.y=ty;c.seg++;if(c.seg===2)c.stop=1700;if(c.seg>=c.pts.length-1)c.done=true;return}
    c.x+=dx/d*v;c.y+=dy/d*v;c.dist+=v;if(Math.abs(dx)>0.5)c.dir=dx>0?1:-1;
    c.ft+=dt;if(c.ft>165){c.ft=0;c.frame++}
  });
  YARD.carts=YARD.carts.filter(c=>!c.done);
  YARD.horses.forEach(h=>{h.x+=14*dt/1000;h.ft=(h.ft||0)+dt;if(h.ft>200){h.ft=0;h.frame=(h.frame||0)+1}});
  YARD.horses=YARD.horses.filter(h=>h.x<380);
  const pt=YARD.patrol;if(pt){pt.x-=16*dt/1000;pt.ft+=dt;if(pt.ft>220){pt.ft=0;pt.frame++}if(pt.x<-20)YARD.patrol=null}
  const r=YARD.runner;
  if(r){const v=55*dt/1000;if(r.seg===0){r.y+=v;if(r.y>=156){r.y=156;r.seg=1}}else r.x-=v;r.ft+=dt;if(r.ft>90){r.ft=0;r.frame++}if(r.x<-20)YARD.runner=null}
}
/** 車上的貨，依行業畫。 */
function yardLoad(c,x,y,k){
  const B=(dx,dy,w,h,col)=>R_(c,x+dx,y+dy,w,h,col);
  if(k==='grain'||k==='marine'){const s=k==='grain'?['#d8c27a','#9c8443']:['#ebe6d8','#a59f8e'];[[-9,-4],[-3,-4],[3,-4],[-6,-8],[0,-8]].forEach(([dx,dy])=>{B(dx,dy,6,4,s[0]);B(dx+1,dy,1,4,s[1]);B(dx+4,dy,1,4,s[1])});return}
  if(k==='pickle'){[-9,-3,3].forEach(dx=>{B(dx,-6,6,6,'#8a5a2e');B(dx,-5,6,1,'#3b2a1c');B(dx,-2,6,1,'#3b2a1c');B(dx+1,-7,4,1,'#c9a46a')});return}
  if(k==='sake'){[-9,1].forEach(dx=>{B(dx,-8,8,8,'#e9dcb4');B(dx,-6,8,1,'#8a6a3a');B(dx,-2,8,1,'#8a6a3a');B(dx+3,-5,2,2,'#b3261e')});return}
  if(k==='timber'){[-4,-6,-8].forEach((dy,i)=>{B(-11+i,dy,24-i,2,'#9a6a3a');B(-11+i,dy,2,2,'#d9b07a')});return}
  if(k==='mining'){[[-9,-4],[-2,-4],[5,-4],[-5,-7]].forEach(([dx,dy])=>{B(dx,dy,6,4,'#55585e');B(dx,dy,6,1,'#8a8f96')});return}
  if(k==='textile'){[['#2f4f7f',-9,-3],['#a83a3a',-2,-3],['#e8e2d2',5,-3],['#6b7a3a',-5,-6],['#2f4f7f',2,-6]].forEach(([col,dx,dy])=>{B(dx,dy,6,3,col);B(dx,dy,1,3,'#0003')});return}
  if(k==='medicine'){[[-9,-5],[-1,-5],[-5,-9]].forEach(([dx,dy])=>{B(dx,dy,7,5,'#2a2622');B(dx+3,dy,1,5,'#a8323a');B(dx,dy+2,7,1,'#a8323a')});return}
  [[-9,-5],[-1,-5],[-5,-9]].forEach(([dx,dy])=>{B(dx,dy,7,5,'#c9a46a');B(dx,dy+2,7,1,'#7a5a32');B(dx+3,dy,1,5,'#7a5a32')});   // 陶磁雅玩等：稻草包的木箱
}
/** 大八車（側面）：車台、大輪、拉桿。 */
function yardCartDraw(c,x,y,dir,dist,load){
  x=Math.round(x);y=Math.round(y);
  R_(c,x-11,y-1,22,2,'#0003');
  if(load)yardLoad(c,x,y-10,G.sysKey);
  R_(c,x-12,y-10,24,2,'#7a4e2a');R_(c,x-12,y-8,24,1,'#4a2f1c');
  R_(c,x+dir*12,y-10,dir>0?8:-8,1,'#5a3a22');R_(c,x+dir*19-1,y-11,2,2,'#5a3a22');   // 拉桿
  const wx=x-dir*2,wy=y-5,sp=Math.floor(dist/3)%2;
  R_(c,wx-4,wy-4,8,8,'#3b2a1c');R_(c,wx-3,wy-3,6,6,'#8a6a44');R_(c,wx-1,wy-1,2,2,'#3b2a1c');
  if(sp){R_(c,wx-3,wy,6,1,'#3b2a1c');R_(c,wx,wy-3,1,6,'#3b2a1c')}else{R_(c,wx-2,wy-2,1,1,'#3b2a1c');R_(c,wx+1,wy+1,1,1,'#3b2a1c');R_(c,wx+1,wy-2,1,1,'#3b2a1c');R_(c,wx-2,wy+1,1,1,'#3b2a1c')}
}
/** 馱馬（側面）與牽馬人。 */
function yardHorseDraw(c,h){
  const x=Math.round(h.x),y=Math.round(h.y),f=(h.frame||0)%2;
  R_(c,x-8,y-1,18,2,'#0003');
  [-6,-3,4,7].forEach((dx,i)=>R_(c,x+dx,y-5+((i+f)%2),2,5-((i+f)%2),'#4a2c18'));
  R_(c,x-8,y-11,17,6,'#7a4a2a');R_(c,x+8,y-14,3,6,'#7a4a2a');R_(c,x+10,y-15,4,3,'#7a4a2a');R_(c,x+12,y-14,1,1,'#1a1612');
  R_(c,x-9,y-11,2,4,'#3b2a1c');R_(c,x+7,y-15,2,4,'#3b2a1c');                   // 尾、鬃
  R_(c,x-6,y-15,12,4,'#c9a46a');R_(c,x-6,y-13,12,1,'#7a5a32');R_(c,x-7,y-11,3,4,'#b08a52');R_(c,x+5,y-11,3,4,'#b08a52');   // 貨包
  if(h.flag){R_(c,x-4,y-27,1,12,'#3b2a1c');R_(c,x-3,y-27,9,7,'#f4ece1');R_(c,x-3,y-27,9,1,'#b3261e');R_(c,x-3,y-21,9,1,'#b3261e');   // 「直送」小旗
    c.save();c.fillStyle='#b3261e';c.font='bold 4px serif';c.textBaseline='top';c.fillText(UT('yard.dl'),x-3,y-26);c.restore()}
}
/** 冬天掃雪的掃帚與雪花（畫在丁稚身上）。 */
function yardBroom(c,e){
  const x=Math.round(e.x),y=Math.round(e.y),d=e.dir<0?-1:1,sw=Math.floor((e.pt||0)/260)%2;
  for(let i=0;i<6;i++)R_(c,x+d*(2+i)+(sw?d:0),y-9+i,1,1,'#8a6a3a');
  R_(c,x+d*7+(sw?d:0)-1,y-3,4,3,'#c9a85a');
  if(sw)R_(c,x+d*11,y-4,2,1,'#ffffff');else R_(c,x+d*12,y-6,1,1,'#ffffff');
}
/** 背景層：失火的焦痕與煙、屋頂的烏鴉、打盹的貓（畫在倉與主屋之後、人物之前）。 */
function yardBack(c,now,dt){
  if(now-YARD.planT>1000){YARD.plan=yardPlan();YARD.planT=now}
  const P=YARD.plan||{},K=yardKura(),n=Math.min(G.wh.n,K.length);
  if(P.fire){
    for(let i=0;i<n;i++){const [x,y]=K[i];c.fillStyle='#2a201899';c.fillRect(x+4,y+11,9,7);c.fillRect(x+27,y+4,8,10);c.fillRect(x+16,y-6,10,3);c.fillStyle='#1a141066';c.fillRect(x+3,y+18,14,4)}
    if(Math.random()<dt/260){const [x,y]=YARD_KURA[0];YARD.smoke.push({x:x+16+Math.random()*10,y:y-14,r:2,a:0.55})}
  }
  YARD.smoke.forEach(s=>{s.y-=7*dt/1000;s.x+=Math.sin((now/700)+s.r)*0.15+0.05;s.r+=1.6*dt/1000;s.a-=0.12*dt/1000;c.fillStyle='rgba(90,86,82,'+Math.max(0,s.a).toFixed(2)+')';c.fillRect(Math.round(s.x-s.r),Math.round(s.y-s.r),Math.round(s.r*2),Math.round(s.r*2))});
  YARD.smoke=YARD.smoke.filter(s=>s.a>0&&s.y>-10);
  // 屋頂的烏鴉：偶爾飛走一圈再回來
  if(!YARD.crows)YARD.crows=[{hx:142,x:142,y:22,st:'sit',t:3000+Math.random()*9000},{hx:166,x:166,y:22,st:'sit',t:6000+Math.random()*12000}];
  YARD.crows.forEach(w=>{
    w.t-=dt;
    if(w.st==='sit'){if(w.t<=0){w.st=Math.random()<0.35?'fly':'hop';w.t=w.st==='fly'?0:300}}
    else if(w.st==='hop'){if(w.t<=0){w.st='sit';w.t=4000+Math.random()*9000}}
    else if(w.st==='fly'){w.x+=34*dt/1000;w.y=22-Math.min(18,(w.x-w.hx)*0.4);if(w.x>340){w.st='away';w.t=8000+Math.random()*8000}}
    else if(w.st==='away'){if(w.t<=0){w.st='back';w.x=-10;w.y=6}}
    else if(w.st==='back'){w.x+=34*dt/1000;w.y=Math.min(22,6+(w.x/w.hx)*16);if(w.x>=w.hx){w.x=w.hx;w.y=22;w.st='sit';w.t=6000+Math.random()*10000}}
    if(w.st==='away')return;
    const x=Math.round(w.x),y=Math.round(w.y)-(w.st==='hop'?1:0);
    if(w.st==='fly'||w.st==='back'){const up=Math.floor(now/120)%2;R_(c,x-1,y-1,3,2,'#141414');R_(c,x-4,y-1-(up?2:0),3,1,'#141414');R_(c,x+2,y-1-(up?2:0),3,1,'#141414')}
    else{R_(c,x-2,y-3,4,3,'#141414');R_(c,x+1,y-4,2,2,'#141414');R_(c,x+3,y-4,1,1,'#5a5a5a');R_(c,x-3,y-2,1,2,'#141414');R_(c,x-1,y,1,1,'#3a3a3a');R_(c,x+1,y,1,1,'#3a3a3a')}
  });
  // 打盹的貓（主屋右側牆角），尾巴偶爾甩一下
  YARD.catT+=dt;const cx=212,cy=110,fl=(YARD.catT%5200)<500?(Math.floor(YARD.catT/120)%2):0;
  R_(c,cx-4,cy-1,9,2,'#0002');R_(c,cx-4,cy-4,8,4,'#ece6d8');R_(c,cx-2,cy-4,3,2,'#c07a3a');R_(c,cx+2,cy-3,2,2,'#2a2622');
  R_(c,cx+3,cy-6,3,3,'#ece6d8');R_(c,cx+3,cy-7,1,1,'#c07a3a');R_(c,cx+5,cy-7,1,1,'#ece6d8');R_(c,cx+4,cy-5,1,1,'#3a3230');
  R_(c,cx-6,cy-2-fl,3,1,'#c07a3a');
}
/** 人物層：荷車與人足、馬隊、飛腳（跟其他人物一起依前後排序）。 */
function yardPeople(now,dt){
  yardStep(now,dt);const out=[];
  YARD.carts.forEach(k=>{if(k.wait>0)return;out.push({y:k.y,draw:c=>{
    const mv=!(k.stop>0),o=Object.assign({frame:mv?k.frame:0,moving:mv,faceLeft:k.dir<0,pose:mv?'':'hold',pt:now},YARD_LOOK);
    drawPerson(c,k.x+k.dir*19,k.y,o);
    yardCartDraw(c,k.x,k.y,k.dir,k.dist,k.load);
    drawPerson(c,k.x-k.dir*15,k.y,Object.assign({},o,{variant:5}));
  }})});
  YARD.horses.forEach(h=>out.push({y:h.y,draw:c=>{yardHorseDraw(c,h);if(h.k===0)drawPerson(c,h.x+18,h.y,Object.assign({frame:h.frame||0,moving:true},YARD_LOOK,{hat:'#8a6a3a'}))}}));
  const pt=YARD.patrol;if(pt)out.push({y:pt.y,draw:c=>{drawPerson(c,pt.x,pt.y,Object.assign({frame:pt.frame,moving:true,faceLeft:true},YARD_LOOK,{cloth:'#7a2a1e',hat:'#20232a',variant:2}));R_(c,Math.round(pt.x)-8,Math.round(pt.y)-14,4,5,'#f0c060');R_(c,Math.round(pt.x)-8,Math.round(pt.y)-14,4,1,'#3b2a1c')}});   // 火消夜回：提燈籠
  const r=YARD.runner;if(r)out.push({y:r.y,draw:c=>drawPerson(c,r.x,r.y,Object.assign({frame:r.frame,moving:true,faceLeft:r.seg===1},RANK_LOOK.courier,{variant:7}))});
  return out;
}
/* ---------- 店頭的零售商人（第三百四十九節）：上一旬有出貨，就有一組零售商走到店門口批貨再離開；人數照出貨貨值，最多三位。何時上場由 yardStep 統一排（一次只演一組，第三百五十節） ---------- */
YARD.shop=[];YARD.nextShop=0;
/** 零售商的外觀與手上的貨（依行業）。 */
const SHOP_LOOK={
  marine:{cloth:'#4f6e8e',hat:'#c8b48a',prop:'pole'},pickle:{cloth:'#7a5a3a',prop:'tub'},grain:{cloth:'#8a7a4a',prop:'sack'},
  sake:{cloth:'#4a3a5a',prop:'barrel'},timber:{cloth:'#6a4a2a',hat:'#8a6a3a',prop:'plank'},textile:{cloth:'#2f4f7f',prop:'cloth'}
};
/** 派出一組零售商（n 位，依序間隔約四秒出發）。 */
function shopSpawn(n){
  for(let i=0;i<n;i++){
    const left=Math.random()<0.5,door=118+Math.random()*18,edge=left?-12:332,lane=156;
    YARD.shop.push({pts:[[edge,lane],[door,lane],[door,117],[door,lane],[edge,lane]],seg:0,x:edge,y:lane,dir:left?1:-1,delay:i*4000,wait:0,carry:false,frame:0,ft:0,v:Math.floor(Math.random()*8)});
  }
}
function shopStep(now,dt){
  YARD.shop.forEach(s=>{
    if(s.delay>0){s.delay-=dt;return}
    if(s.wait>0){s.wait-=dt;if(s.wait<=0)s.carry=true;return}
    const [tx,ty]=s.pts[s.seg+1]||s.pts[s.seg],dx=tx-s.x,dy=ty-s.y,d=Math.hypot(dx,dy),v=24*dt/1000;
    if(d<=v){s.x=tx;s.y=ty;s.seg++;if(s.seg===2)s.wait=1800;if(s.seg>=s.pts.length-1)s.done=true;return}
    s.x+=dx/d*v;s.y+=dy/d*v;if(Math.abs(dx)>0.5)s.dir=dx>0?1:-1;
    s.ft+=dt;if(s.ft>150){s.ft=0;s.frame++}
  });
  YARD.shop=YARD.shop.filter(s=>!s.done);
}
/** 手上的貨：扁擔與竹籠、木桶、米袋、酒樽、木料、反物、木箱。 */
function shopProp(c,x,y,dir,prop){
  const B=(dx,dy,w,h,col)=>R_(c,x+dx,y+dy,w,h,col);x=Math.round(x);y=Math.round(y);
  if(prop==='pole'){B(-10,-16,21,1,'#8a6a3a');[-10,8].forEach(dx=>{B(dx,-15,1,5,'#6b5a3a');B(dx+2,-15,1,5,'#6b5a3a');B(dx-1,-10,5,4,'#b89a5a');B(dx,-9,3,1,'#7a8a9a')});return}
  if(prop==='tub'){B(dir*5-3,-11,6,5,'#8a5a2e');B(dir*5-3,-10,6,1,'#3b2a1c');B(dir*5-3,-8,6,1,'#3b2a1c');return}
  if(prop==='sack'){B(-dir*2-3,-23,7,5,'#d8c27a');B(-dir*2-2,-23,1,5,'#9c8443');B(-dir*2+2,-23,1,5,'#9c8443');return}
  if(prop==='barrel'){B(-dir*2-3,-24,7,6,'#e9dcb4');B(-dir*2-3,-22,7,1,'#8a6a3a');B(-dir*2-3,-20,7,1,'#8a6a3a');B(-dir*2,-22,2,2,'#b3261e');return}
  if(prop==='plank'){B(-dir*10,-20,22,2,'#9a6a3a');B(dir>0?-10:10,-20,2,2,'#d9b07a');return}
  if(prop==='cloth'){B(dir*4-3,-13,6,3,'#2f4f7f');B(dir*4-3,-15,6,2,'#a83a3a');return}
  B(dir*5-3,-12,6,5,'#c9a46a');B(dir*5-3,-10,6,1,'#7a5a32');B(dir*5,-12,1,5,'#7a5a32');
}
{const _y=yardPeople;yardPeople=function(now,dt){
  const out=_y.apply(this,arguments);shopStep(now,dt);
  const L=SHOP_LOOK[G.sysKey]||{cloth:'#5a5a4a',prop:'box'};
  YARD.shop.forEach(s=>{if(s.delay>0)return;out.push({y:s.y,draw:c=>{
    const mv=!(s.wait>0),o={frame:mv?s.frame:0,moving:mv,faceLeft:s.dir<0,pt:now,variant:s.v,cloth:L.cloth,cloth2:'#e8dcc4'};if(L.hat)o.hat=L.hat;
    drawPerson(c,s.x,s.y,o);if(s.carry)shopProp(c,s.x,s.y,s.dir,L.prop);
  }})});
  return out;
}}

/* ═════ [villa_scene] ═════ */
/* ======================= 別邸：店頂加蓋一層紙窗格子樓（第三百六十節） =======================
 *  有別邸（G.villa.lv≥1）時，原本屋頂的上兩層屋瓦換成一層細木格子後面是紙窗的樓（參考金澤茶屋街二樓），有自己的瓦頂。
 *  格子顏色照階段：1 木頭色 → 2 紅殼紅 → 3 銀灰 → 4 亮金（屋脊兩端加小金鯱）。
 *  施工中（G.villa.work）搭竹架、兩名木匠在屋頂敲打；落成那一旬（joto）、還沒再扣行動之前（jotoAp，第三百九十二節）東家在屋頂撒年糕，門前街坊跳著接；
 *  設宴之後、還沒再扣行動之前（feastT、feastAp，第三百七十一節）整個畫面轉成夜晚，紙窗透出金黃色的光與坐著的人影（villaNight，疊在色調之後）。 */
const VILLA_FX={mochi:[],next:0};
const VILLA_COL=[null,{f:'#7a5434',d:'#4b3428',l:'#9a7048',n:'#4b3020'},{f:'#a8322a',d:'#6e1f1a',l:'#c9524a',n:'#6e1f1a'},{f:'#8a9099',d:'#555b63',l:'#a9aeb5',n:'#4a4f56'},{f:'#f2c84b',d:'#b8862a',l:'#fff0a0',n:'#8a6420'}];
/** 加蓋的那一層（x、y 同 drawHouse）。 */
function villaStorey(c,x,y,lv){
  const C=VILLA_COL[lv],tile='#26303a',tileHi='#3b4854';
  R_(c,x+4,y-21,98,19,C.d);R_(c,x+6,y-19,94,15,'#efe6cf');
  for(let i=0;i<32;i++)R_(c,x+6+i*3,y-19,1,15,C.f);
  R_(c,x+6,y-19,94,1,C.d);R_(c,x+6,y-5,94,1,C.d);
  [x+4,x+36,x+68,x+100].forEach(px=>R_(c,px,y-21,2,19,C.d));
  R_(c,x+4,y-3,98,1,C.l);
  R_(c,x-1,y-25,108,4,tile);R_(c,x+8,y-28,90,3,tile);R_(c,x+30,y-30,46,2,'#2b211d');
  for(let i=0;i<18;i++)R_(c,x+i*6,y-25,1,4,tileHi);
  if(lv>=4){R_(c,x+28,y-32,3,3,'#f2c84b');R_(c,x+75,y-32,3,3,'#f2c84b')}   // 金鯱
  if(season()==='winter'){R_(c,x-1,y-26,108,1,'#fff');R_(c,x+8,y-29,90,1,'#fff')}
}
function villaDraw(c,t){
  const V=G&&G.villa;if(!V)return;
  const x=102,y=40,lv=V.lv||0;
  if(lv>=1)villaStorey(c,x,y,lv);
  const top=lv>=1?y-25:y-14;   // 屋頂上站人的高度
  if(V.work){
    [x-4,x+30,x+76,x+110].forEach(px=>R_(c,px,top-6,1,y+58-(top-6),'#b8a35c'));
    [top-4,y+6,y+30].forEach(py=>R_(c,x-4,py,115,1,'#a8924f'));
    drawPerson(c,x+34,top,{small:true,pose:'knock',pt:t,cloth:'#55606e',cloth2:'#e8dcc4',variant:1});
    drawPerson(c,x+70,top,{small:true,pose:'knock',pt:t+250,cloth:'#6d5744',cloth2:'#e8dcc4',variant:2,faceLeft:true});
    R_(c,x+30,y+56,14,3,'#a37b4f');R_(c,x+31,y+54,12,2,'#b98c5a');   // 木料
  }
  if(villaJotoOn()){
    drawPerson(c,x+52,top,{small:true,pose:'wave',pt:t,cloth:'#1e2d4a',cloth2:'#e8dcc4',gold:true});
    if(t>=VILLA_FX.next){VILLA_FX.mochi.push({x:x+52,y:top-14,vx:(Math.random()-0.5)*50,vy:-30-Math.random()*20,t0:t});VILLA_FX.next=t+260+Math.random()*300}
    VILLA_FX.mochi=VILLA_FX.mochi.filter(m=>t-m.t0<2600);
    VILLA_FX.mochi.forEach(m=>{const s=(t-m.t0)/1000,px=m.x+m.vx*s,py=m.y+m.vy*s+60*s*s;if(py<150)R_(c,px,py,2,2,'#fbf7ee')});
  }
}
/** 撒年糕：落成那一旬、而且之後還沒再扣行動（第三百九十二節；比照晚宴；舊存檔沒有 jotoAp 時整旬都是）。 */
function villaJotoOn(){const V=G&&G.villa;return !!(V&&V.lv>=1&&!V.work&&V.joto===G.turn&&(V.jotoAp===undefined||G.ap===V.jotoAp))}
/** 晚宴畫面：設宴那一旬、而且之後還沒再扣行動（第三百七十一節；舊存檔沒有 feastAp 時整旬都是）。 */
function villaFeastOn(){const V=G&&G.villa;return !!(V&&V.lv>=1&&!V.work&&V.feastT===G.turn&&(V.feastAp===undefined||G.ap===V.feastAp))}
/** 晚宴畫面：轉成夜晚，紙窗透出金黃色的光與人影。畫在色調之後。 */
function villaNight(c,t,dark){
  const V=G&&G.villa;if(!villaFeastOn())return;
  const x=102,y=40,C=VILLA_COL[V.lv];
  if(!dark){c.fillStyle='#08102ccc';c.fillRect(0,0,320,180)}   // 放花火的那一旬已經轉暗，不再疊一層
  {const g=c.createRadialGradient(x+53,y-10,6,x+53,y-10,70);g.addColorStop(0,'#ffb43a55');g.addColorStop(1,'#ffb43a00');c.fillStyle=g;c.fillRect(x-30,y-50,170,90)}
  R_(c,x+6,y-19,94,15,'#ffd35e');
  for(let i=0;i<24;i++)R_(c,x+6+i*4,y-19,1,15,'#d9952e');
  const n=Math.min(5,V.lv+1),GX=[13,31,49,67,85],sx='#5a3408';
  for(let i=0;i<n;i++){const hx=x+GX[i]+Math.round(Math.sin(t/800+i*1.7)*1.5);R_(c,hx+2,y-17,5,5,sx);R_(c,hx+3,y-18,3,1,sx);R_(c,hx+1,y-12,7,1,sx);R_(c,hx,y-11,9,6,sx);R_(c,hx-1,y-8,11,3,sx);if(i%2)R_(c,hx+9,y-14+Math.round(Math.sin(t/300+i)),2,4,sx)}
  R_(c,x+6,y-19,94,1,C.n);R_(c,x+6,y-5,94,1,C.n);[x+4,x+36,x+68,x+100].forEach(px=>R_(c,px,y-21,2,19,C.n));
  if(!dark)doorLanterns(c);
}
/** 夜裡門口兩盞燈籠。 */
function doorLanterns(c){const x=102,y=40;[[x+1,y+36],[x+105,y+36]].forEach(([lx,ly])=>{R_(c,lx,ly,5,8,'#ffb03a');c.fillStyle='#ffb03a33';c.beginPath();c.arc(lx+2.5,ly+4,11,0,6.3);c.fill()})}
/** 別邸夜宴那一旬、又沒放花火：天黑了，院子和街上只留保鏢巡視（最多兩名；沒僱保鏢就沒人）。 */
function villaQuiet(){return villaFeastOn()&&!(typeof hanabiLv==='function'&&hanabiLv())}
/** 落成那一旬門前的街坊（跳著接年糕）；畫進院子的人物排序。 */
function villaPeople(now){
  if(!villaJotoOn())return [];
  const P=[[96,128],[110,134],[124,126],[140,132],[156,128],[170,135],[88,138]];
  return P.map(([px,py],i)=>({y:py,draw:c=>drawPerson(c,px,py,{pose:'hop',pt:now+i*170,variant:i,faceLeft:i%2===0,small:i===3})}));
}

/* ═════ [hanabi_scene] ═════ */
/* ======================= 川開大花火（第三百六十四節） =======================
 *  放花火那一旬（hanabiLv()>0）整個畫面轉成夜晚；小＝主屋右側零星小花火，中＝左右兩側較大，大＝兩側加從左下發射、拖亮尾巴劃拋物線越過主屋、在右邊天空炸開的雙層大玉。 */
const HB_FX={fw:[],sh:[],next:0,nextArc:0};
const HB_COL=['#ff6b6b','#ffd166','#6bd3ff','#c77dff','#9cff6b','#ffffff'];
function hbBurst(x,y,r,col,n,t0){HB_FX.fw.push({x,y,r,col,n,t0})}
function hanabiDraw(c,now,lv){
  const pk=()=>HB_COL[Math.floor(Math.random()*HB_COL.length)];
  if(now>=HB_FX.next){
    (lv===1?['R']:['L','R']).forEach(sd=>{if(Math.random()<0.8){const x=sd==='L'?20+Math.random()*70:230+Math.random()*70;hbBurst(x,12+Math.random()*30,lv>=2?20:13,pk(),lv>=2?16:11,now+Math.random()*400)}});
    HB_FX.next=now+(lv===1?1500:lv===2?1000:800)+Math.random()*600;
  }
  if(lv>=3&&now>=HB_FX.nextArc){HB_FX.sh.push({t0:now,dur:1600,tx:200+Math.random()*90,ty:10+Math.random()*16,col:pk()});HB_FX.nextArc=now+2200+Math.random()*900}
  HB_FX.sh=HB_FX.sh.filter(s=>{
    const a=(now-s.t0)/s.dur;if(a>=1){hbBurst(s.tx,s.ty,34,s.col,26,now);hbBurst(s.tx,s.ty,18,'#fff6c0',14,now);return false}
    const x0=10,y0=104,H=46;
    for(let k=0;k<14;k++){const b=Math.max(0,a-k*0.015),xx=x0+(s.tx-x0)*b,yy=y0+(s.ty-y0)*b-H*Math.sin(Math.PI*b);c.globalAlpha=1-k/14;R_(c,xx,yy,k<2?2:1.5,k<2?2:1.5,k<2?'#fff':'#ffcf70')}
    c.globalAlpha=1;return true;
  });
  HB_FX.fw=HB_FX.fw.filter(f=>now-f.t0<1800);
  HB_FX.fw.forEach(f=>{
    if(now<f.t0)return;const a=(now-f.t0)/1800,r=3+Math.min(1,a*2.2)*f.r;c.globalAlpha=Math.max(0,1-a);
    for(let i=0;i<f.n;i++){const th=i/f.n*Math.PI*2;R_(c,f.x+Math.cos(th)*r,f.y+Math.sin(th)*r+a*a*10,1.5,1.5,f.col);if(f.r>20)R_(c,f.x+Math.cos(th)*r*0.6,f.y+Math.sin(th)*r*0.6+a*a*8,1,1,f.col)}
    if(a<0.1){c.fillStyle=f.col+'44';c.beginPath();c.arc(f.x,f.y,f.r*0.8,0,6.3);c.fill()}
    c.globalAlpha=1;
  });
}

/* ═════ [ws_scene] ═════ */
'use strict';
/* ★院子裡的工房（DESIGN_NOTES 第四百二十三、四百二十九節）：畫在主屋右邊、原本第二座倉的位置（座標 226,75）。
 *  - 外觀照等級：一級小屋掛暖簾；二級加立看板；三級兩層樓、掛紅燈籠。
 *  - 照工房種類：食品冒蒸氣、器物冒窯煙、藥房簷下吊曬藥草、染織屋頂晾藍布。
 *  - 停擺（夫人不在）：拉下雨戶、沒有煙、沒有暖簾。失火後兩旬內畫焦痕與煙。
 *  - 客人：上一旬有賣出就有街坊上門買，人數照賣出件數（最多三位）；祭典當旬門口排隊。派手代趕工那一旬多一位手代搬貨。
 *  都只是畫面，沒有文字。 */
const WS_X=226,WS_Y=75;
const WS_NOREN={food:'#2f4f7f',ware:'#7a4a2a',med:'#3a4a2a',dye:'#1f3f6f'};
function wsSceneDraw(c,now,dt){
  const W=G.ws,x=WS_X-3,y=WS_Y,lv=W.lv,halt=W.halt,ink='#25211f',wood='#8a6440',woodD='#6e4e32',tile='#3a3633',tileHi='#4d4845';
  const B=(dx,dy,w,h,col)=>R_(c,x+dx,y+dy,w,h,col);
  if(W.type==='dye'&&!halt){   // 染織：屋頂上方的晾布竿
    const top=lv>=3?-22:-12;B(0,top,1,10,'#5a3a22');B(44,top,1,10,'#5a3a22');B(0,top,45,1,'#6b4a2a');
    ['#2f4f7f','#e8e2d2','#1f3f6f','#6a7fa8'].forEach((col,i)=>{const sw=Math.round(Math.sin(now/600+i)*1.2);B(4+i*10+sw,top+1,6,9,col);B(4+i*10+sw,top+1,6,1,'#0002')});
  }
  if(lv>=3){   // 二樓與上層屋簷
    B(4,-8,36,10,ink);B(5,-7,34,9,wood);for(let i=0;i<7;i++)B(6+i*5,-7,1,9,woodD);
    B(10,-6,22,5,'#e9dcb4');for(let i=0;i<6;i++)B(11+i*4,-6,1,5,'#8a6a44');
    B(0,-11,45,3,tile);B(3,-13,39,2,tileHi);B(7,-15,31,2,tile);
  }
  // 地基、牆、屋簷
  B(1,24,42,3,'#716c65');B(3,27,38,2,'#514d49');
  B(1,5,42,19,ink);B(2,6,40,18,wood);for(let i=0;i<8;i++)B(3+i*5,6,1,18,woodD);
  B(-2,2,48,4,tile);B(0,-1,44,3,tileHi);B(3,-3,38,2,tile);for(let i=0;i<8;i++)B(-1+i*6,2,1,4,'#55504c');
  // 店口
  const riotNow=!halt&&typeof wsRiotNow==='function'&&wsRiotNow();
  if(halt){B(8,9,28,15,woodD);for(let i=0;i<6;i++)B(9+i*5,9,1,15,'#5a3e28');B(8,16,28,1,'#5a3e28')}
  else if(riotNow){   // 打毀過後：遮板被砸得歪七扭八（第四百三十四節）
    B(8,9,28,15,'#2a2018');[[8,9,6,15],[15,12,5,12],[23,9,4,8],[29,11,7,13]].forEach(([a,b,w,hh])=>{B(a,b,w,hh,woodD);B(a,b,1,hh,'#5a3e28')});
    for(let i=0;i<5;i++)B(15+i,12+i*2,1,1,'#2a2018');B(23,17,4,1,'#2a2018');B(10,23,3,1,'#a07a50');B(26,23,2,1,'#c9a46a');B(31,22,3,2,'#a07a50')}
  else{
    B(8,11,28,13,'#2a2018');B(8,20,28,4,'#a07a50');B(8,20,28,1,'#c9a46a');
    const goods={food:['#e9dcb4','#c9a46a','#f4ece1'],ware:['#5a5d63','#b08a52','#e9e1d0'],med:['#2a2622','#a8323a','#c9a46a'],dye:['#2f4f7f','#e8e2d2','#6a7fa8']}[W.type]||['#c9a46a'];
    if(W.lines.some(l=>l.st>0))for(let i=0;i<5;i++)B(10+i*5,18,3,2,goods[i%goods.length]);
    const nc=WS_NOREN[W.type]||'#2f4f7f';B(8,8,28,5,nc);for(let i=1;i<4;i++)B(8+i*7,9,1,4,'#0004');B(20,9,4,3,'#f4ece1');   // 暖簾
  }
  if(lv>=2){B(41,10,1,14,'#5a3a22');B(38,8,6,11,'#e9dcb4');B(38,8,6,1,ink);for(let i=0;i<3;i++)B(39,10+i*3,4,1,'#5a4a3a')}   // 立看板
  if(lv>=3&&!halt){B(1,6,4,6,'#c0392b');B(1,6,4,1,ink);B(1,11,4,1,ink);B(2,8,2,1,'#f0a060')}   // 紅燈籠
  if(W.type==='med'&&!halt)for(let i=0;i<5;i++){B(6+i*7,6,1,2,'#6b4a2a');B(5+i*7,8,3,4,i%2?'#5a7a3a':'#7a8a4a')}   // 簷下曬藥草
  // 煙囪與煙
  if(W.type==='food'||W.type==='ware'){
    const cy=lv>=3?-17:-7;B(32,cy,4,6,'#5a5550');B(31,cy,6,1,'#3a3633');
    if(!halt&&Math.random()<dt/(W.type==='food'?220:300)){YARD.wsSmoke=YARD.wsSmoke||[];YARD.wsSmoke.push({x:x+34,y:y+cy-1,r:1.5,a:W.type==='food'?0.7:0.55,w:W.type==='food'})}
  }
  // 失火後兩旬內：焦痕與煙
  if(W.fireT!=null&&G.turn-W.fireT<=1){c.fillStyle='#2a201899';c.fillRect(x+5,y+10,9,8);c.fillRect(x+28,y+4,9,10);c.fillRect(x+16,y-2,12,3);
    if(Math.random()<dt/260){YARD.wsSmoke=YARD.wsSmoke||[];YARD.wsSmoke.push({x:x+20+Math.random()*8,y:y-4,r:2,a:0.55,w:false})}}
  YARD.wsSmoke=(YARD.wsSmoke||[]).filter(s=>s.a>0&&s.y>-10);
  YARD.wsSmoke.forEach(s=>{s.y-=8*dt/1000;s.x+=Math.sin(now/600+s.r)*0.12+0.04;s.r+=1.4*dt/1000;s.a-=(s.w?0.2:0.12)*dt/1000;
    c.fillStyle=(s.w?'rgba(250,248,240,':'rgba(96,92,88,')+Math.max(0,s.a).toFixed(2)+')';c.fillRect(Math.round(s.x-s.r),Math.round(s.y-s.r),Math.round(s.r*2),Math.round(s.r*2))});
}
/** 客人：上一旬賣出幾件決定多常有人上門（最多三位在院子裡）；祭典當旬門口排三四位。 */
const WS_CUST=[{cloth:'#7a6a5a',cloth2:'#e8dcc4'},{cloth:'#5a6b7a',cloth2:'#efe3c8'},{cloth:'#8a5a5a',cloth2:'#e8dcc4',woman:true},{cloth:'#6a7a5a',cloth2:'#efe3c8',woman:true},{cloth:'#4a4a5a',cloth2:'#d8cfb8'}];
function wsScenePeople(now,dt){
  const W=G.ws,out=[],L=W.last||{},door=WS_X+18;
  YARD.wsc=YARD.wsc||[];
  if(W.halt||(typeof wsRiotNow==='function'&&wsRiotNow())){YARD.wsc=[];return out}
  const fest=typeof festScene==='function'&&festScene();
  if(fest){if(YARD.wscT!==G.turn){YARD.wscT=G.turn;YARD.wsq=[0,1,2,3].map(i=>({x:door+4+i*9,y:113+(i%2),v:i}))}
    YARD.wsq.forEach(q=>out.push({y:q.y,draw:c=>drawPerson(c,q.x,q.y,Object.assign({frame:0,moving:false,faceLeft:true,pose:'look',pt:now,variant:q.v},WS_CUST[q.v%WS_CUST.length]))}));}
  else{
    const sold=L.sold||0,want=sold<=0?0:sold<=10?1:sold<=30?2:3;
    if(want>0&&YARD.wsc.length<want&&now>=(YARD.wscNext||0)){
      const v=Math.floor(Math.random()*WS_CUST.length),lane=132+Math.random()*16;
      YARD.wsc.push({pts:[[336,lane],[door+Math.random()*8-4,lane],[door+Math.random()*6-3,114],[door,lane],[336,lane]],seg:0,x:336,y:lane,dir:-1,wait:0,frame:0,ft:0,v,carry:false});
      YARD.wscNext=now+(9000+Math.random()*7000)/Math.max(1,want);
    }
    YARD.wsc.forEach(s=>{
      if(s.wait>0){s.wait-=dt;if(s.wait<=0)s.carry=true;return}
      const [tx,ty]=s.pts[s.seg+1]||s.pts[s.seg],dx=tx-s.x,dy=ty-s.y,d=Math.hypot(dx,dy),v=20*dt/1000;
      if(d<=v){s.x=tx;s.y=ty;s.seg++;if(s.seg===2)s.wait=1600;if(s.seg>=s.pts.length-1)s.done=true;return}
      s.x+=dx/d*v;s.y+=dy/d*v;if(Math.abs(dx)>0.5)s.dir=dx>0?1:-1;s.ft+=dt;if(s.ft>160){s.ft=0;s.frame++}
    });
    YARD.wsc=YARD.wsc.filter(s=>!s.done);
    YARD.wsc.forEach(s=>out.push({y:s.y,draw:c=>{const mv=!(s.wait>0);drawPerson(c,s.x,s.y,Object.assign({frame:mv?s.frame:0,moving:mv,faceLeft:s.dir<0,pose:mv?'':'look',pt:now,variant:s.v},WS_CUST[s.v%WS_CUST.length]));
      if(s.carry){const bx=Math.round(s.x)+(s.dir<0?-4:2),by=Math.round(s.y)-9;R_(c,bx,by,4,3,'#c9a46a');R_(c,bx+1,by,2,1,'#9b2c3a')}}}));   // 買到的小包
  }
  if((W.disp||0)>0){const t=(now/2200)%2,xx=WS_X-10+(t<1?t:2-t)*14;out.push({y:116,draw:c=>{drawPerson(c,xx,116,Object.assign({frame:Math.floor(now/160),moving:true,faceLeft:t>=1,pt:now},RANK_LOOK.clerk));R_(c,Math.round(xx)-3,105,6,4,'#b08a52');R_(c,Math.round(xx)-3,106,6,1,'#7a5a32')}})}   // 派來趕工的手代搬貨
  return out;
}
/** 工房開張、擴建或停擺時，夫人、孩子、店頭重新找位置（不必等走完原本的路）。 */
{const _s=sceneSync;sceneSync=function(force){
  const k=typeof wsOn==='function'&&G&&wsOn()?G.ws.lv+(G.ws.halt?'h':'')+(wsRiotNow()?'r':''):'';
  const r=_s.apply(this,arguments);
  if(SCENE.wsK!==k){SCENE.wsK=k;SCENE.ents.forEach(e=>{if(e.id==='wife'||e.kind==='kid'||WSRANKS.includes(e.rank)||e.kind==='proto'){e.tx=0;e.ty=0;e.wait=Math.min(e.wait||0,300)}})}
  return r}}
