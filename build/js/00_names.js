'use strict';
/* =====================================================================
 * 00_names.js — 名稱表（第一個載入）
 *  程式內部一律用英文代號當鍵（存檔、表格、比對都用代號）；畫面上要顯示的名稱集中在 NAMES。
 *  用法：NM('rank','clerk')→「手代」；rankName(k)、seasonName(k) 等是常用的捷徑。
 *  資料檔（chars.json 等）裡的人物角色、性別、性格、軟肋、出身地區也都是代號，顯示名在這裡。
 * ===================================================================== */
const NAMES={
  /* 店員職位（晉升階梯＋專職） */
  rank:{apprentice:'丁稚',clerk:'手代',banto:'番頭',chief:'大番頭',captain:'船長',courier:'飛腳',guard:'保鏢',landBanto:'陸運番頭',seaBanto:'海運番頭',shopHand:'工房手代',wsBanto:'工房番頭'},
  /* 季節、旬 */
  season:{spring:'春',summer:'夏',autumn:'秋',winter:'冬'},
  cycle:['上旬','中旬','下旬'],
  month:['','一','二','三','四','五','六','七','八','九','十','十一','十二'],
  /* 性別 */
  gender:{m:'男',f:'女'},
  /* 六項隱藏數值：全名與短名 */
  stat:{commerce_skill:'商才',integrity_loyalty:'律義',greed_index:'欲深',audacity_courage:'膽力',diplomacy_charm:'如才',betrayal_risk:'謀反氣'},
  statShort:{commerce_skill:'商才',integrity_loyalty:'律義',audacity_courage:'膽力',diplomacy_charm:'如才',greed_index:'欲深',betrayal_risk:'謀反'},
  /* 人物性格（chars.json 的 primary_trait／secondary_trait） */
  trait:{loyal:'忠誠',greedy:'貪婪',cunning:'狡黠',vengeful:'復仇',strict:'嚴謹',generous:'豪爽',arrogant:'狂妄',gambler:'嗜賭',kind:'仁慈',stubborn:'固執',timid:'懦弱',suspicious:'猜忌',protective:'護短',taciturn:'寡言',hedonist:'享樂',lecher:'好色'},
  /* 人物軟肋（chars.json 的 weakness） */
  weak:{gambling:'賭性深重難以自拔',faith:'篤信神佛與方術',courtesan:'沉迷吉原風月名妓',children:'溺愛幼子幼女',seafear:'天生畏懼水路遠航',pity:'憐憫落魄流民乞丐',henpecked:'懼內且聽信枕邊風',grudge:'心胸狹隘睚眥必報',art:'喜好收受罕見字畫',wine:'好美酒佳釀',vanity:'貪圖聲名愛好虛榮',antique:'癡迷古代珍奇異寶'},
  /* 人物身分（chars.json 的 roles；本局角色 npc.role） */
  role:{rival:'同業大手',manager:'差配人',official:'役人',smuggler:'闇商人',guard:'浪人頭',broker:'仲買人',guest:'旅商人',oiran:'花魁',concubine:'側室',branch:'分號東家',literati:'文人',dapan:'黑市頭目'},
  litStyle:{painter:'浮世繪師',writer:'戲作者',poet:'狂歌師',tea:'茶人書家'},
  litMaster:{painter:'御用繪師',writer:'戲作名家',poet:'狂歌宗匠',tea:'茶道宗匠'},
  /* 工房（35_late_game.js〔workshop〕，第四百二十三節）：種類、加工品、名聲、售價檔 */
  wsType:{food:'食品工房',ware:'器物工房',med:'藥房',dye:'染織工房'},
  wsProd:{amazake:'甘酒',mizuame:'麥芽飴',aburaage:'油豆腐',shiokonbu:'鹽昆布',ichiyaboshi:'一夜干',konbumaki:'昆布卷',
    tsuge:'黃楊木梳',sugioke:'杉木桶',hinokibako:'檜木盒',tetsunabe:'鐵鍋',shokudai:'銅鐵燭台',dobin:'銅壺',
    tenugui:'藍染手巾',kinuhanka:'紫染絹帕',wataire:'棉袍',noren:'藍染暖簾',moxa:'藥艾條',meimoxa:'明目艾灸包',kyukyu:'救急藥箱',
    urushibako:'漆繪紙盒',jitou:'和紙瓷燈',chadogu:'茶道具組',ryogo:'兩合酒',tsukemono:'醬油漬菜',umejam:'梅醬',dengaku:'田樂味噌',
    dango:'醬油糰子',onigiri:'昆布飯糰',sabamiso:'味噌鯖',tempura:'天婦羅',irimame:'醬油炒豆',shiokoji:'鹽麴',sakamanju:'酒饅頭',umeshu:'梅酒',sakamushi:'酒蒸魚',kanroni:'甘露煮',yanagikage:'柳蔭',
    yokuzai:'藥浴包',koukou:'樟腦衣香袋',kyuza:'艾絨灸墊',nankou:'樟腦軟膏',yakuzen:'藥膳粥料',bainiku:'梅肉丸',yunohana:'湯花',touki:'當歸藥酒',
    senko:'線香花火',uchiwa:'和紙團扇',kiseru:'黃銅煙管',chochin:'紙燈籠',tetsubin:'鐵壺',hibachi:'炭火盆',urushizara:'檜木漆盤',geiyu:'鯨油燈',
    kinuuchiwa:'絹面團扇',kinukou:'樟腦香絹袋',zori:'布緒草履',aiwashi:'藍染和紙',tetsuzome:'鐵媒黑布',kinubako:'絹包木盒',murasakishi:'紫根染紙',yufu:'油布雨衣'},
  wsFame:{normal:'還沒什麼名氣',talk:'街坊有口碑',famous:'本城名物'},
  wsTier:{hi:'高',mid:'中',lo:'低'},
  /* 旅商行當（10_world.js〔world〕，第四百二十六節）：每種管兩個行業 */
  gtrade:{rice:'米酒',food:'食藥',wood:'金木',silk:'絹瓷'},
  /* 三系官署與地區官府 */
  court:{administration:'普請方',finance:'勘定方',judiciary:'吟味方',region:'地區'},
  courtShort:{administration:'普',finance:'勘',judiciary:'吟',region:'域'},
  /* 物品種類 */
  kind:{staple:'必需品',luxury:'奢侈品',normal:'一般品'},
  weight:{heavy:'笨重',normal:'一般',light:'輕巧'},
  diff:{easy:'簡易',normal:'一般',hard:'困難',hell:'天崩'},
  /* 性向相容四級 */
  compat:[
    {label:'格格不入',desc:'志趣相悖，需花三倍力氣才能破冰。'},
    {label:'相談甚歡',desc:'尚有共通話題，往來效果為基準。'},
    {label:'意氣相投',desc:'觀念多有契合，往來效果加倍。'},
    {label:'一見如故',desc:'志趣極度投合，所有往來效果三倍。'}
  ],
  /* 名望階級 */
  tier:['','一階','二階','三階','四階'],
  /* 官階簡稱（許可等級用） */
  licRank:['','一階','二階','三階','四階','五階','六階'],
  /* 七大問屋流派 */
  sys:{
    timber:{family:'三河',name:'材木問屋',firm:'三河屋',style:'穩紮穩打',tip:'建材人人要用，慢慢做得起來；逢大火更搶手。',perk:'白手起家',res:'沒有介紹人、沒有夥計，從零開始。'},
    grain:{family:'鴻池',name:'米問屋',firm:'鴻池屋',style:'靠民生吃飯',tip:'薄利多銷，主食漲價易生暴動。',perk:'有人引薦',res:'一位介紹人。'},
    marine:{family:'紀伊國',name:'魚鹽問屋',firm:'紀伊國屋',style:'靠民生吃飯',tip:'鹽魚天天要用，鹽貴易生暴動；醃魚怕熱。',perk:'夥計初備',res:'介紹人；手代、丁稚各一名。'},
    mining:{family:'住友',name:'金物鐵石問屋',firm:'住友屋',style:'吃官府飯',tip:'貨重利薄，靠作坊與官府的訂單吃飯。',perk:'成家立業',res:'介紹人；手代、丁稚；妻子與幼兒。'},
    textile:{family:'越後',name:'木棉生絲問屋',firm:'越後屋',style:'穩紮穩打',tip:'產地稀少，照規矩經營，慢慢做得起來。',perk:'船隊在手',res:'介紹人；手代、丁稚；妻小；船長一名、本地區海運許可、一趟在途的委託採買。'},
    medicine:{family:'大和',name:'唐物藥種問屋',firm:'大和屋',style:'刀口上的利',tip:'香辛藥材暴利，船隊常夾帶唐船私貨。',perk:'名聲在外、手頭寬裕',res:'以上全部；名望三階、第二貴貨的商株御免；私房錢稍多。'},
    luxury:{family:'京',name:'陶磁雅玩問屋',firm:'京屋',style:'做貴人生意',tip:'日常生意小，靠上等貨與貴人訂單。',perk:'家大業大',res:'以上全部；大番頭一名；名望四階，私房錢充裕。'},
    pickle:{family:'野田',name:'醬漬問屋',firm:'野田屋',style:'靠民生吃飯',tip:'味噌醃菜天天上桌；逢齋戒醬菜搶手。',perk:'',res:''},
    sake:{family:'灘',name:'酒問屋',firm:'灘屋',style:'刀口上的利',tip:'貨少好上手；有了許可，私運洋酒也能上架。',perk:'',res:''}
  },
  /* 主角、子女的名字候選 */
  given:['甚左衛門','藤兵衛','彌七郎','傳右衛門','平次郎','利兵衛','宗右衛門','嘉兵衛','太郎左衛門','宗兵衛','清十郎','與三郎'],
  childM:['甚太郎','藤吉','彌市','傳之助','平八','利助','宗吉','嘉七'],
  childF:['小梅','阿鶴','千鶴','阿菊','小雪','阿滿','美代','阿秋'],
  spouse:['阿梅','阿園','小百合','阿花','阿鶴','阿雪','千代','阿初'],
  kidEmp:['吉松','太吉','與助','小次郎','勘太','源吉','久藏','茂平','福助','千松'],
  /* 子女年齡層 */
  kidStage:{young:'年幼',teen:'少年',adult:'成年'},
  /* 列舉分隔號 */
  sep:'、',
  /* 好感文字 */
  aff:['冷淡','普通','友善','親近','莫逆'],
  /* 委託採買的人 */
  crew:{sea:'船長',land:'飛腳'},
  /* 協議立場 */
  cartel:{pledged:'遵守協議',secret:'暗約偷跑',none:'未參加協議'},
  policy:{normal:'維持',restrict:'減供'},
  /* 借款種類、承諾來源 */
  debtKind:{smallLoan:'小口拜借',loan:'御用金拜借'},
  promiseBy:{official:'官方'},
  /* 子女歷練 */
  path:{shop:'跟老掌櫃學商',sea:'上海運船歷練',court:'入官邸當侍童',home:'跟娘學手藝'},
  /* 結親對象 */
  marryFam:{rival:'同行',official:'官家',commoner:'町人'},
  marryKind:{rival:'同行聯姻',official:'政商聯姻',commoner:'町人家庭'}
};
/** 取名稱表裡的名稱：NM('rank','clerk')。找不到時回傳代號本身。 */
const NM=(g,k)=>{const t=NAMES[g];const v=t&&t[k];return v===undefined?k:v};
const rankName=k=>NM('rank',k);
const seasonName=k=>NM('season',k);
const statName=k=>NM('stat',k);
const weakName=k=>NM('weak',k);
const roleName=k=>NM('role',k);
