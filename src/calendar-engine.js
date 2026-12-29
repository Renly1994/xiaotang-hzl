/**
 * 画中历 · 传统历法引擎
 * 1901–2100 年历日按寿星天文历 2.0.7 排算。
 * 2026–2028 年的农历日期和交节日已按香港天文台公历与农历日期对照表核对。
 */
window.AlmanacEngine = (function () {
  'use strict';

  const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const ZODIAC = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];
  const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  const CN_NUM = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const LUNAR_MONTHS = ['', '正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '冬月', '腊月'];
  const LUNAR_DAYS = [
    '', '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
    '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
    '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'
  ];

  // 以 1900 年正月初一为基点，按北京时间的朔日逐月累加。
  // 每年低四位为闰月序号，余下各位按实际月份顺序记录大小月。
  const MONTHS = [
    93480,29984,59984,91301,25776,43440,87396,22176,46480,95522,29984,111190,
    45648,42160,84661,10960,22192,46738,55952,121127,59680,53840,107733,42336,
    11104,88916,27968,60048,125218,59680,53862,21168,42352,76645,46496,27968,
    60563,29840,92471,43312,21168,42422,43728,22176,111956,47680,46224,108850,
    43344,86743,21344,43728,88741,23328,55888,119971,54432,43352,43376,21856,
    43862,44368,27936,59988,59984,25760,51571,43440,87463,22176,46736,95525,
    46368,45648,91316,42160,84664,10960,22224,46742,55952,55584,119380,53840,
    107738,42336,11104,23382,27984,60048,125221,59680,53856,42339,42352,85352,
    13728,27984,93333,29840,26928,86708,21168,42416,87458,22176,111959,47680,
    46224,108853,43344,21200,43732,43856,88745,23840,55888,119974,54432,51536,
    86756,21856,43856,88866,27936,59990,29264,25776,51573,51888,21920,44387,
    46736,95531,46368,45648,107702,42160,19120,21941,23248,46752,111906,55584,
    119383,53840,42320,84693,19296,23376,55971,60560,125224,59680,53856,42342,
    42352,21856,27988,30032,29840,59699,26928,86711,21168,42416,87461,22176,
    46672,95396,46240,108888,43344,21200,43734,43856,23200,47700,55888,54432,
    117075,51552,103655,21856,43856,88869,27936,59984,58532,26800,51576,19120,
    21936,44390,46752,29984,94804,46160,43184,84402,19120
  ];
  const LUNAR_MONTH_STARTS = [];
  let epoch = Date.UTC(1900, 0, 31);
  MONTHS.forEach((code, i) => {
    const leap = code & 15;
    for (let j = 0; j < (leap ? 13 : 12); j++) {
      const monthDays = 29 + ((code >> (4 + j)) & 1);
      LUNAR_MONTH_STARTS.push({
        epoch, lunarYear: 1900 + i, lunarMonth: leap && j >= leap ? j : j + 1,
        isLeap: !!leap && j === leap, monthDays
      });
      epoch += monthDays * 86400000;
    }
  });

  // 二十四节气元数据（按年内顺序：小寒起至冬至，附带七十二候、季节、物候解说与互动提示）
  const SOLAR_TERMS_META = [
    {
      id: 'xiaohan', name: '小寒', season: 'winter', order: 23,
      poem: '月初寒尚小，腊梅暗递香',
      pentads: ['一候雁北乡', '二候鹊始巢', '三候雉始雊'],
      pentadDesc: ['大雁感知阳气微萌，开始朝北迁徙的念头', '喜鹊衔枯枝筑巢，且巢门常背向当年岁风', '野鸡在严寒清晨听见阳气萌动而鸣叫'],
      hint: '轻点梅枝抖落残雪，听寒鹊报春',
      lore: '冷气积久而寒，虽名“小寒”，民间却有“小寒胜大寒”之说。此时腊梅初放、喜鹊始巢，正是二九三九最清冽的时节。'
    },
    {
      id: 'dahan', name: '大寒', season: 'winter', order: 24,
      poem: '岁末冰坚极，红纸剪新春',
      pentads: ['一候鸡乳', '二候征鸟厉疾', '三候水泽腹坚'],
      pentadDesc: ['母鸡开始孵育小鸡，春意已在寒极处萌生', '鹰隼之类猛禽在严冬高空盘旋捕食最为迅猛', '河湖深处冰层冻得结实厚重，寒气至此达顶峰'],
      hint: '轻触冰窗剪红纸窗花，迎岁末春意',
      lore: '二十四节气之终。冰冻透彻而春信已近，旧俗扫尘、糊窗、剪窗花、备年货，静候岁末更替。'
    },
    {
      id: 'lichun', name: '立春', season: 'spring', order: 1,
      poem: '东风解薄冰，柳眼破新绿',
      pentads: ['一候东风解冻', '二候蛰虫始振', '三候鱼陟负冰'],
      pentadDesc: ['和暖东风拂过水面，冻土与河冰渐渐消融', '冬眠在土里的虫蚁感受到暖意开始微动', '河底游鱼上浮贴近将融未融的碎冰，如背负冰片'],
      hint: '指尖化春风划过纸面，令薄冰裂解、春芽抽枝',
      lore: '岁首第一气。古人以立春为干支纪年真正分界，阳气初升，春风解冻，万物由此启新。'
    },
    {
      id: 'yushui', name: '雨水', season: 'spring', order: 2,
      poem: '好雨润宣纸，草木暗萌动',
      pentads: ['一候獭祭鱼', '二候鸿雁来', '三候草木萌动'],
      pentadDesc: ['水獭捕鱼常陈列岸边，古人视作报本祭天', '南飞越冬的大雁趁暖风陆续北归', '春雨沁入泥土，草芽树梢在细雨里悄悄抽出'],
      hint: '移动光标撑伞拨雨，看雨落纸面晕墨生草',
      lore: '东风解冻，散而为雨。此时冰雪渐少、春雨始降，润物无声，正是一年农事润土之始。'
    },
    {
      id: 'jingzhe', name: '惊蛰', season: 'spring', order: 3,
      poem: '春雷一声振，桃夭醒蛰虫',
      pentads: ['一候桃始华', '二候仓庚鸣', '三候鹰化为鸠'],
      pentadDesc: ['山野红桃应时舒展，灼灼其华', '黄鹂感春气而清啼，林间始喧', '古人见春深鹰隐鸠现，遂谓鹰化为布谷'],
      hint: '轻点纸面唤一声春雷，惊醒蛰虫、催开红桃',
      lore: '古称“启蛰”。春雷始震，蛰伏泥土一冬的昆虫闻声苏醒，桃花灼开，天地生机至此彻底翻涌。'
    },
    {
      id: 'chunfen', name: '春分', season: 'spring', order: 4,
      poem: '昼夜均平刻，立蛋试东风',
      pentads: ['一候玄鸟至', '二候雷乃发声', '三候始电'],
      pentadDesc: ['燕子衔泥归来，寻访旧年屋檐', '阳气渐盛，春雷开始清晰可闻', '云间初见闪电，阴阳相激雨意渐丰'],
      hint: '左右微调稳住立蛋，体悟「春分到，蛋儿俏」',
      lore: '春分者，阴阳相半也，故昼夜均而寒暑平。民间盛行“春分立蛋”，以一蛋之稳应天地均平之气。'
    },
    {
      id: 'qingming', name: '清明', season: 'spring', order: 5,
      poem: '细雨润柳丝，风纸上青云',
      pentads: ['一候桐始华', '二候田鼠化为鴽', '三候虹始见'],
      pentadDesc: ['白桐花开，清芬满枝', '喜阴的田鼠隐匿，喜阳的鹌鹑小鸟活跃田间', '雨后天晴水汽丰沛，天空开始出现彩虹'],
      hint: '拖动牵线放飞纸鸢，感受春风拂柳润墨',
      lore: '气清景明，万物皆显。清明既是踏青放鸢的生机之日，也是扫墓追远的慎终之时，生与念在此相逢。'
    },
    {
      id: 'guyu', name: '谷雨', season: 'spring', order: 6,
      poem: '雨生百谷润，采撷雨前茶',
      pentads: ['一候萍始生', '二候鸣鸠拂其羽', '三候戴胜降于桑'],
      pentadDesc: ['池塘雨足，浮萍初生水面', '布谷鸟抖动羽翼呼唤农人抓紧播种', '戴胜鸟落在桑树枝头，正是采桑养蚕时节'],
      hint: '轻拂茶枝采摘雨前嫩芽，入盏漾开青烟',
      lore: '春之末气，雨生百谷。谷雨前采制的春茶最为鲜醇，古人亦有仓颉造字“天雨粟”的传说。'
    },
    {
      id: 'lixia', name: '立夏', season: 'summer', order: 7,
      poem: '小荷才露角，清蛙鸣初塘',
      pentads: ['一候蝼蝈鸣', '二候蚯蚓出', '三候王瓜生'],
      pentadDesc: ['田间青蛙蝼蝈在暖夜齐鸣，宣告入夏', '地温渐暖，蚯蚓掘土而出', '攀援藤蔓的王瓜迅速舒展爬藤'],
      hint: '轻点纸塘漾开碧波，惊起墨蛙与点水蜻蜓',
      lore: '斗指东南，维为立夏，万物至此皆长大。旧俗立夏称人、尝三新、斗蛋，祈愿一夏安康不苦夏。'
    },
    {
      id: 'xiaoman', name: '小满', season: 'summer', order: 8,
      poem: '麦穗将盈满，风吹千顷波',
      pentads: ['一候苦菜秀', '二候靡草死', '三候麦秋至'],
      pentadDesc: ['田野苦菜抽苔开花，清苦解暑', '喜阴柔弱的野草在强阳下渐渐枯萎', '北方冬小麦灌浆饱满将熟，对麦而言已至“秋”'],
      hint: '指尖轻拂麦田，看千重麦浪顺风低头摇曳',
      lore: '二十四节气有小暑大暑、小雪大雪，唯独有“小满”无“大满”。物致于此小得盈满，满招损、谦受益，藏着古人最深的分寸感。'
    },
    {
      id: 'mangzhong', name: '芒种', season: 'summer', order: 9,
      poem: '梅雨新秧绿，水田插满天',
      pentads: ['一候螳螂生', '二候鵙始鸣', '三候反舌无声'],
      pentadDesc: ['深秋产下的螳螂卵破壳而出，新生命竞发', '喜阴的伯劳鸟开始在枝头鸣叫', '能学百鸟叫的反舌鸟感阴气微生而渐止鸣'],
      hint: '划过水田格亲手插秧，水波映出连天绿意',
      lore: '有芒之谷可稼种，是一年农事最忙碌的“忙种”时节。南方青梅初熟，古人有煮梅消夏之雅事。'
    },
    {
      id: 'xiazhi', name: '夏至', season: 'summer', order: 10,
      poem: '日北至影短，石圭测天心',
      pentads: ['一候鹿角解', '二候蜩始鸣', '三候半夏生'],
      pentadDesc: ['鹿属阳，夏至一阴生而老角脱落', '雄蝉开始在浓荫高枝上放声长鸣', '喜阴的药草半夏在沼泽水边生出'],
      hint: '拖动红日或拨动时辰，观石圭日影缩至全年最短',
      lore: '最早被古人以圭表测定的节气！夏至日太阳直射北回归线，正午立竿影最短、白昼全年最长。'
    },
    {
      id: 'xiaoshu', name: '小暑', season: 'summer', order: 11,
      poem: '轻摇蒲扇风，流萤满夏庭',
      pentads: ['一候温风至', '二候蟋蟀居宇', '三候鹰始鸷'],
      pentadDesc: ['吹过田野的风都裹着温热暑气', '田野酷热，蟋蟀躲到农家屋檐墙角乘凉', '幼鹰离巢，在清凉高空试飞搏击'],
      hint: '摇动光标如挥蒲扇，唤风铃叮当、流萤旋舞',
      lore: '暑热初盛，“小暑大暑，上蒸下煮”。旧时小暑晒书晒衣、食新米，摇一把蒲扇听檐下风铃。'
    },
    {
      id: 'dashu', name: '大暑', season: 'summer', order: 12,
      poem: '荷盘滚玉珠，骤雨洗天晴',
      pentads: ['一候腐草为萤', '二候土润溽暑', '三候大雨时行'],
      pentadDesc: ['夏夜萤火虫从湿草间翩跹飞起', '泥土湿润蒸腾，天地进入一年最闷热的湿暑', '雷阵雨时常倾盆而下，雨后暑气暂消'],
      hint: '轻点荷叶滚玉珠，连点唤来夏日阵雨现霓虹',
      lore: '一年最热之际，亦是万物荣华至极之时。烈日配骤雨、碧荷映彩虹，尽显盛夏的淋漓痛快。'
    },
    {
      id: 'liqiu', name: '立秋', season: 'autumn', order: 13,
      poem: '一叶知秋意，凉风动梧桐',
      pentads: ['一候凉风至', '二候白露降', '三候寒蝉鸣'],
      pentadDesc: ['早晚刮过的风脱去燥热，带起一丝清爽', '昼夜温差拉大，清晨大地开始浮现轻雾白露', '感秋寒的寒蝉开始凄清鸣唱'],
      hint: '轻拂枝头梧桐叶，观一叶飘零落纸知秋',
      lore: '古有“梧桐一叶落，天下尽知秋”。立秋虽仍处三伏余威，但天地气机已悄然由盛转敛。'
    },
    {
      id: 'chushu', name: '处暑', season: 'autumn', order: 14,
      poem: '残暑至此止，河灯渡秋水',
      pentads: ['一候鹰乃祭鸟', '二候天地始肃', '三候禾乃登'],
      pentadDesc: ['老鹰捕鸟陈列如祭，秋气肃杀初现', '天地万物开始收敛萧肃，云层高远洁净', '稻谷黍稷渐次成熟，迎来丰收前奏'],
      hint: '轻推水墨纸灯顺水漂流，拨散云层见秋月',
      lore: '“处”即止也，暑气至此告终。秋高气爽、云淡风轻，正是中元放河灯、登高迎秋的好时节。'
    },
    {
      id: 'bailu', name: '白露', season: 'autumn', order: 15,
      poem: '蒹葭凝白露，雁字过秋霄',
      pentads: ['一候鸿雁来', '二候玄鸟归', '三候群鸟养羞'],
      pentadDesc: ['北方大雁列阵南飞过冬', '春来筑巢的燕子此时启程南归', '百鸟感肃杀之气，忙着储藏干果珍馐过冬'],
      hint: '指尖划过纸面聚拢晶莹露珠，看鸿雁排空',
      lore: '秋属金、金色白，阴气渐重，清晨水汽在草叶上凝结成晶莹白露，是一年昼夜温差最大的节气。'
    },
    {
      id: 'qiufen', name: '秋分', season: 'autumn', order: 16,
      poem: '金桂簌簌落，平分九十秋',
      pentads: ['一候雷始收声', '二候蛰虫坯户', '三候水始涸'],
      pentadDesc: ['阳气日衰，雷声至此隐退不再轰鸣', '昆虫衔细土封严洞口，预备抵御将至的寒冬', '降雨渐少，浅洼河溪水流开始干涸'],
      hint: '轻摇纸端桂枝，令满树金桂簌簌落纸生香',
      lore: '平分秋色，昼夜再均。秋分之后夜渐长而露渐凉，金桂满枝，蟹肥稻黄，正是古人祭月酬秋之时。'
    },
    {
      id: 'hanlu', name: '寒露', season: 'autumn', order: 17,
      poem: '露冷将成霜，独点寒菊黄',
      pentads: ['一候鸿雁来宾', '二候雀入大水为蛤', '三候菊有黄华'],
      pentadDesc: ['最后一批晚秋大雁如宾客南来', '深秋雀鸟隐去、海边多见条纹蛤蜊，古人浪漫联翩', '百花凋零之际，唯有秋菊凌寒吐出金蕊'],
      hint: '轻点墨菊花瓣，蘸淡金朱砂点染一纸寒香',
      lore: '露水更寒，将欲凝结。此时登高望远、赏菊饮茶，感受深秋清冽而沉静的风骨。'
    },
    {
      id: 'shuangjiang', name: '霜降', season: 'autumn', order: 18,
      poem: '手温融薄霜，丹枫映古纸',
      pentads: ['一候豺乃祭兽', '二候草木黄落', '三候蛰虫咸俯'],
      pentadDesc: ['豺狼狩猎陈兽备冬，如陈祭礼', '秋风扫叶，大地草木尽染金黄飘落', '蛰虫低头蜷伏洞中，不食不动进入冬眠'],
      hint: '将指尖停留在纸面以暖温融霜，露出霜下红枫',
      lore: '秋之终章，气肃露凝为霜。经霜打过的枫叶最红、柿子最甜，寒意里藏着秋日最后的浓烈色彩。'
    },
    {
      id: 'lidong', name: '立冬', season: 'winter', order: 19,
      poem: '水始凝薄冰，围炉煮清茶',
      pentads: ['一候水始冰', '二候地始冻', '三候雉入大水为蜃'],
      pentadDesc: ['静水浅潭清晨开始结起薄冰', '北方表土渐次上冻，天地归于收藏', '野鸡隐迹，海滨大蛤显现，冬藏之象既成'],
      hint: '轻点纸脚泥炉扇火，看红炭微明、陶壶生烟',
      lore: '冬者终也，万物收藏也。辛苦一年的五谷入仓，人间添炭煮茶、进补御寒，转入安静休养的节律。'
    },
    {
      id: 'xiaoxue', name: '小雪', season: 'winter', order: 20,
      poem: '疏雪点檐冰，天地闭成冬',
      pentads: ['一候虹藏不见', '二候天气上升地气下降', '三候闭塞而成冬'],
      pentadDesc: ['气温转寒，彩虹彻底隐去难见', '阳气上腾、阴气下沉，天地之气不再交汇', '万物归藏封固，正式进入沉静严冬'],
      hint: '轻触檐下细冰棱叮咚轻响，赏初冬疏雪',
      lore: '气寒将雪，地寒未甚而雪未大。此时腌菜、晒腊肉、温一壶小酒，最有“晚来天欲雪”的闲情。'
    },
    {
      id: 'daxue', name: '大雪', season: 'winter', order: 21,
      poem: '瑞雪积墨字，轻扫落琼瑶',
      pentads: ['一候鹖鴠不鸣', '二候虎始交', '三候荔挺出'],
      pentadDesc: ['严寒至此，连寒号鸟也噤声不再啼鸣', '阴气盛极而阳气微动，山林猛虎始有求偶之象', '名为“荔挺”的马兰草感到微阳抽出新芽'],
      hint: '看瑞雪在日期笔画上越积越厚，滑过纸面轻扫积雪',
      lore: '至此而雪盛矣。大雪覆盖田野如棉被护麦，古人称为“瑞雪兆丰年”，扫雪烹茶正是冬日雅事。'
    },
    {
      id: 'dongzhi', name: '冬至', season: 'winter', order: 22,
      poem: '日南至影长，点梅数九寒',
      pentads: ['一候蚯蚓结', '二候麋角解', '三候水泉动'],
      pentadDesc: ['地底寒透，蚯蚓盘曲如绳结御寒', '麋属阴，冬至一阳初生而感阳解角', '山中深井泉水受地底初生阳气而开始微温流动'],
      hint: '亲手蘸朱砂点染《九九消寒图》素梅，看圭表影全年最长',
      lore: '冬至大如年！这一天白昼最短、日影最长，但极阴之中一阳复生。古人画九朵九瓣素梅（共81瓣），日染一瓣，染尽春回。'
    }
  ];

  // 每行四年，从 1900 年小寒开始。每字以三十六进制记录交节的日期。
  const TERM_DAYS = [
    '6k4j6l5k6l6m7n8n8n9o8n7m','6l4j6l5l6m6m8n8o8o9o8n8m','6l5j6l6l6m7m8o8o8o9o8n8n','6l5k7m6l7m7m8o9o9o9o8n8n',
    '7l5k6l5k6l6m7n8n8n9o8n7m','6l4j6l5l6m6m8n8o8o9o8n8m','6l5j6l6l6m6m8o8o8o9o8n8n','6l5k7m6l7m7m8o9o9o9o8n8n',
    '7l5k6l5k6l6m7n8n8n9o8n7m','6l4j6l5l6m6m8n8o8o9o8n8m','6l5j6l6l6m6m8o8o8o9o8n8n','6l5k7m6l7m7m8o9o9o9o8n8n',
    '7l5k6l5k6l6m7n8n8n9o8m7m','6k4j6l5l6m6m8n8o8n9o8n8m','6l4j6l5l6m6m8o8o8o9o8n8n','6l5k6m6l6m7m8o8o9o9o8n8n',
    '6l5k6l5k6l6m7n8n8n8o8m7m','6k4j6l5l6l6m8n8o8n9o8n8m','6l4j6l5l6m6m8o8o8o9o8n8m','6l5k6m6l6m7m8o8o9o9o8n8n',
    '6l5k6l5k6l6m7n8n8n8o8m7m','6k4j6l5k6l6m8n8o8n9o8n7m','6l4j6l5l6m6m8o8o8o9o8n8m','6l5j6l6l6m7m8o8o9o9o8n8n',
    '6l5k6l5k6l6m7n8n8n8o8m7m','6k4j6l5k6l6m8n8o8n9o8n7m','6l4j6l5l6m6m8n8o8o9o8n8m','6l5j6l6l6m7m8o8o9o9o8n8n',
    '6l5k6l5k6l6m7n8n8n8n7m7m','6k4j6l5k6l6m7n8n8n9o8n7m','6l4j6l5l6m6m8n8o8o9o8n8m','6l5j6l6l6m7m8o8o8o9o8n8n',
    '6l5k6l5k6l6l7n8n8n8n7m7m','6k4j6l5k6l6m7n8n8n9o8n7m','6l4j6l5l6m6m8n8o8o9o8n8m','6l5j6l6l6m6m8o8o8o9o8n8n',
    '6l5k6l5k6l6l7n8n8n8n7m7m','6k4j6l5k6l6m7n8n8n9o8n7m','6l4j6l5l6m6m8n8o8o9o8n8m','6l5j6l6l6m6m8o8o8o9o8n8n',
    '6l5k6l5k6l6l7n8n8n8n7m7m','6k4j6l5k6l6m7n8n8n9o8n7m','6l4j6l5l6m6m8n8o8o9o8n8m','6l5j6l6l6m6m8o8o8o9o8n8n',
    '6l5k6l5k5l6l7n8n8n8n7m7m','6k4j6l5k6l6m7n8n8n8o8m7m','6k4j6l5l6m6m8n8o8n9o8n8m','6l4j6l5l6m6m8o8o8o9o8n8n',
    '6l5k5l5k5l6l7n7n8n8n7m7m','5k4j6l5k6l6m7n8n8n8o8m7m','6k4j6l5k6l6m8n8o8n9o8n8m','6l4j6l5l6m6m8o8o8o9o8n8n',
    '6l5k5l5k5l6l7n7n8n8n7m7m','5k4j6l5k6l6m7n8n8n8o8m7m','6k4j6l5k6l6m8n8o8n9o8n7m','6l4j6l5l6m6m8n8o8o9o8n8m',
    '6l5k5k5k5l6l7n7n8n8n7m7m','5k4j6l5k6l6m7n8n8n8o8m7m','6k4j6l5k6l6m7n8n8n9o8n7m','6l4j6l5l6m6m8n8o8o9o8n8m',
    '6l5j5k5k5l6l7n7n7n8n7m7m','5k4j6l5k6l6l7n8n8n8n7m7m','6k4j6l5k6l6m7n8n8n9o8n7m','6l4j6l5l6m6m8n8o8o9o8n8m',
    '6l5j5k5k5l6l7n7n7n8n7m7m','5k4j6l5k6l6l7n8n8n8n7m7m','6k4j6l5k6l6m7n8n8n9o8n7m','6l4j6l5l6m6m8n8o8o9o8n8m',
    '6l5j5k5k5l5l7n7n7n8n7m7m','5k4j6l5k6l6l7n8n8n8n7m7m','6k4j6l5k6l6m7n8n8n9o8n7m','6l4j6l5l6m6m8n8o8o9o8n8m',
    '6l5j5k5k5l5l7n7n7n8n7m7m','5k4j6l5k5l6l7n8n8n8n7m7m','6k4j6l5k6l6m7n8n8n9o8n7m','6l4j6l5l6m6m8n8o8n9o8n8m',
    '6l5j5k4k5l5l7n7n7n8n7m7m','5k4j6l5k5l6l7n7n8n8n7m7m','6k4j6l5k6l6m7n8n8n8o8n7m','6k4j6l5l6l6m8n8o8n9o8n8m',
    '6l5j5k4k5l5l7n7n7n8n7m7m','5k4j6l5k5l6l7n7n8n8n7m7m','6k4j6l5k6l6m7n8n8n8o8m7m','6k4j6l5k6l6m8n8o8n9o8n8m',
    '6l4j5k4k5l5l7m7n7n8n7m7m','5k4j5l5k5l6l7n7n8n8n7m7m','5k4j6l5k6l6m7n8n8n8o8m7m','6k4j6l5k6l6m7n8o8n9o8n7m',
    '6l4j5k4k5l5l7m7n7n8n7m7l','5k4j5k5k5l6l7n7n7n8n7m7m','5k4j6l5k6l6l7n8n8n8o8m7m','6k4j6l5k6l6m7n8n8n9o8n7m',
    '6l4j5k4k5l5l7m7n7n8n7m7l','5k4i5k5k5l6l7n7n7n8n7m7m','5k4j6l5k6l6l7n8n8n8n7m7m','6k4j6l5k6l6m7n8n8n9o8n7m',
    '6l4j5k4k5l5l7m7n7n8n7m7l','5k4i5k5k5l5l7n7n7n8n7m7m','5k4j6l5k6l6l7n8n8n8n7m7m','6k4j6l5k6l6m7n8n8n9o8n7m',
    '6l4j5k4k5l5l7m7n7n8n7m7l','5k4i5k5k5l5l7n7n7n8n7m7m','5k4j6l5k6l6l7n8n8n8n7m7m','6k4j6l5k6l6m7n8n8n9o8n7m',
    '6l4j5k4k5l5l7m7n7n8n7m7l','5k4i5k5k5l5l7n7n7n8n7m7m','5k4j6l5k5l6l7n7n8n8n7m7m','6k4j6l5k6l6m7n8n8n9o8n7m',
    '6l4j5k4k5l5l7m7n7m8n7m7l','5k4i5k4k5l5l7n7n7n8n7m7m','5k4j6l5k5l6l7n7n8n8n7m7m','6k4j6l5k6l6m7n8n8n8o8n7m',
    '6l4j5k4k5k5l7m7n7m8n7m7l','5k4i5k4k5l5l7m7n7n8n7m7m','5k4j6l5k5l6l7n7n8n8n7m7m','6k4j6l5k6l6m7n8n8n8o8m7m',
    '6k4j5k4j5k5l7m7n7m8n7m7l','5k3i5k4k5l5l7m7n7n8n7m7m','5k4j5l5k5l6l7n7n8n8n7m7m','5k4j6l5k6l6l7n8n8n8o8m7m',
    '6k4j5k4j5k5l6m7m7m8n7m7l','5k3i5k4k5l5l7m7n7n8n7m7l','5k4j5k5k5l6l7n7n7n8n7m7m','5k4j6l5k6l6l7n8n8n8o8m7m',
    '6k4j5k4j5k5l6m7m7m8n7m6l','5k3i5k4k5l5l7m7n7n8n7m7l','5k4i5k5k5l5l7n7n7n8n7m7m','5k4j6l5k6l6l7n8n8n8n7m7m',
    '6k4j5k4j5k5l6m7m7m8n7m6l','5k3i5k4k5l5l7m7n7n8n7m7l','5k4i5k5k5l5l7n7n7n8n7m7m','5k4j6l5k6l6l7n8n8n8n7m7m',
    '6k4j5k4j5k5l6m7m7m8n7m6l','5k3i5k4k5l5l7m7n7n8n7m7l','5k4i5k5k5l5l7n7n7n8n7m7m','5k4j6l5k5l6l7n7n8n8n7m7m',
    '6k4j5k4j5k5l6m7m7m8n7m6l','5k3i5k4k5l5l7m7n7n8n7m7l','5k4i5k5k5l5l7n7n7n8n7m7m','5k4j6l5k5l6l7n7n8n8n7m7m',
    '6k4j5k4j5k5l6m7m7m8n7m6l','5k3i5k4k5k5l7m7n7m8n7m7l','5k4i5k4k5l5l7n7n7n8n7m7m','5k4j6l5k5l6l7n7n8n8n7m7m',
    '6k4j5k4j5k5l6m7m7m7n7m6l','5k3i5k4j5k5l7m7n7m8n7m7l','5k4i5k4k5l5l7m7n7n8n7m7m','5k4j6l5k5l6l7n7n8n8n7m7m',
    '6k4j5k4j5k5k6m7m7m7n7l6l','5j3i5k4j5k5l6m7m7m8n7m7l','5k3i5k4k5l5l7m7n7n8n7m7m','5k4j5k5k5l6l7n7n7n8n7m7m',
    '5k4j5k4j5k5k6m7m7m7n7l6l','5j3i5k4j5k5l6m7m7m8n7m7l','5k3i5k4k5l5l7m7n7n8n7m7m','5k4j5k5k5l5l7n7n7n8n7m7m',
    '5k4j5k4j5k5k6m7m7m7n7l6l','5j3i5k4j5k5l6m7m7m8n7m6l','5k3i5k4k5l5l7m7n7n8n7m7l','5k4j5k5k5l5l7n7n7n8n7m7m',
    '5k4j5k4j5k5k6m7m7m7m6l6l','5j3i5k4j5k5l6m7m7m8n7m6l','5k3i5k4k5l5l7m7n7n8n7m7l','5k4i5k5k5l5l7n7n7n8n7m7m',
    '5k4j5k4j5k5k6m7m7m7m6l6l','5j3i5k4j5k5l6m7m7m8n7m6l','5k3i5k4k5l5l7m7n7n8n7m7l','5k4i5k5k5l5l7n7n7n8n7m7m',
    '5k4j5k4j4k5k6m6m7m7m6l6l','5j3i5k4j5k5l6m7m7m8n7m6l','5k3i5k4k5k5l7m7n7m8n7m7l','5k4i5k5k5l5l7n7n7n8n7m7m',
    '5k4j5k4j4k5k6m6m7m7m6l6l','5j3i5k4j5k5l6m7m7m7n7m6l','5k3i5k4k5k5l7m7n7m8n7m7l','5k4i5k4k5l5l7m7n7n8n7m7m',
    '5k4j5k4j4k5k6m6m7m7m6l6l','5j3i5k4j5k5l6m7m7m7n7m6l','5k3i5k4j5k5l6m7n7m8n7m7l','5k4i5k4k5l5l7m7n7n8n7m7m',
    '5k4j5k4j4k5k6m6m7m7m6l6l','5j3i5k4j5k5k6m7m7m7n7l6l','5k3i5k4j5k5l6m7m7m8n7m7l','5k3i5k4k5l5l7m7n7n8n7m7m',
    '5k4j4j4j4k5k6m6m6m7m6l6l','4j3i5k4j5k5k6m7m7m7n7l6l','5j3i5k4j5k5l6m7m7m8n7m7l','5k3i5k4k5l5l7m7n7n8n7m7m',
    '5k4j4j4j4k4k6m6m6m7m6l6l','4j3i5k4j5k5k6m7m7m7n7l6l','5j3i5k4j5k5l6m7m7m8n7m6l','5k3i5k4k5l5l7m7n7n8n7m7l',
    '5k4j4j4j4k4k6m6m6m7m6l6l','4j3i5k4j5k5k6m7m7m7m6l6l','5j3i5k4j5k5l6m7m7m8n7m6l','5k3i5k4k5l5l7m7n7n8n7m7l',
    '5k4i4j4j4k4k6m6m6m7m6l6l','4j3i5k4j5k5k6m6m7m7m6l6l','5j3i5k4j5k5l6m7m7m8n7m6l','5k3i5k4k5l5l7m7n7n8n7m7l',
    '5k4i5k5k5l5l7n7n7n8n7m7m'
  ];
  const SOLAR_TERM_DATES = {};
  TERM_DAYS.forEach((days, i) => {
    const y = 1900 + i;
    SOLAR_TERM_DATES[y] = Array.from(days, (day, j) =>
      formatYMD(new Date(y, Math.floor(j / 2), parseInt(day, 36), 12)));
  });

  // 六十甲子纳音五行 (每2个干支共用一组，共30组)
  const NAYIN = [
    ['海中金', '金藏沧海，内敛含光，待时而鸣'],
    ['炉中火', '火炼精金，聚于方寸，温暖有力'],
    ['大林木', '繁木成林，根深叶茂，可堪大用'],
    ['路旁土', '承车履足，厚德载物，朴实安稳'],
    ['剑锋金', '百炼青锋，刚毅明决，利断葛藤'],
    ['山头火', '霞映峰峦，气象明朗，照耀远方'],
    ['涧下水', '山涧清泉，澄澈细流，润物无声'],
    ['城头土', '筑垒安民，稳固守成，宜于定基'],
    ['白蜡金', '温润素金，未受雕琢，纯净质朴'],
    ['杨柳木', '柔枝随风，韧而不折，巧借天时'],
    ['泉中水', '井泉甘冽，取之不竭，静水深流'],
    ['屋上土', '瓦覆广厦，遮风挡雨，安居护佑'],
    ['霹雳火', '龙雷激电，势若破竹，革故鼎新'],
    ['松柏木', '岁寒后凋，风骨挺拔，久而弥坚'],
    ['长流水', '江河浩荡，昼夜不舍，贵在恒久'],
    ['沙中金', '披沙沥金，淘尽浮尘，真质自显'],
    ['山下火', '余晖温煦，萤火微明，贵在守静'],
    ['平地木', '沃野嘉木，舒展向阳，欣欣向荣'],
    ['壁上土', '粉壁承画，宜于修饰，重在文雅'],
    ['金箔金', '轻金饰器，华彩动人，妙在点睛'],
    ['覆灯火', '寒夜孤灯，照亮一室，静思明理'],
    ['天河水', '星汉银波，润泽四方，高洁明净'],
    ['大驿土', '通衢大道，四方交会，宜于往来'],
    ['钗钏金', '良工琢玉，玲珑雅致，重在巧心'],
    ['桑柘木', '桑麻衣被，实用惠民，务实耕耘'],
    ['大溪水', '山溪奔涌，逢石生花，活泼明快'],
    ['沙中土', '疏松沃沙，宜植花果，贵在滋养'],
    ['天上火', '日月丽天，光明磊落，普照万物'],
    ['石榴木', '秋实累累，多子多福，蓄力成实'],
    ['大海水', '百川归宗，气度恢弘，兼容并蓄']
  ];

  // 建除十二神（传统老黄历核心值神系统）
  const JIANCHU = [
    { name: '建', tag: '黑道', meaning: '万物初建之日，气盛宜启新、出行、拜访，但旧俗不轻动土破屋。',
      yi: ['出行', '会友', '祈福', '读书', '裁衣'], ji: ['动土', '破屋', '作灶'] },
    { name: '除', tag: '黄道', meaning: '除旧布新之日，最宜扫除积尘、沐浴理发、求医问诊、了结旧事。',
      yi: ['沐浴', '理发', '祭祀', '求医', '出行'], ji: ['嫁娶', '远行', '开市'] },
    { name: '满', tag: '黑道', meaning: '丰盈满溢之日，宜开市纳财、祭祀祈福、会友宴饮，忌再贪求大兴土木。',
      yi: ['开市', '纳财', '祈福', '裁衣', '会友'], ji: ['动土', '词讼', '破屋'] },
    { name: '平', tag: '黑道', meaning: '平稳均衡之日，宜修补、栽种、整理家务，诸事循序渐进则安。',
      yi: ['栽种', '修造', '安床', '读书', '会友'], ji: ['破屋', '词讼', '远行'] },
    { name: '定', tag: '黄道', meaning: '安定落定之日，古人最喜于此日签约、纳采、安床、会友，忌生事端。',
      yi: ['纳采', '安床', '会友', '祈福', '交易'], ji: ['词讼', '远行', '动土'] },
    { name: '执', tag: '黄道', meaning: '执持守正之日，宜栽种、祭祀、定约、立规，忌仓促搬迁远行。',
      yi: ['栽种', '祭祀', '交易', '读书', '祈福'], ji: ['移徙', '远行', '开市'] },
    { name: '破', tag: '黑道', meaning: '月建相冲之“大耗”日，破旧立新只宜拆卸破屋、治病去疾，大事多避之。',
      yi: ['破屋', '求医', '沐浴', '理发'], ji: ['嫁娶', '开市', '入宅', '出行'] },
    { name: '危', tag: '黄道', meaning: '危者高也，居安思危之日。宜祭祀、安床、静读自省，忌登高涉险远行。',
      yi: ['祭祀', '安床', '祈福', '读书', '沐浴'], ji: ['远行', '伐木', '动土'] },
    { name: '成', tag: '黄道', meaning: '万物成就大吉之日！天喜常临，开业、嫁娶、入宅、出行、交易皆佳。',
      yi: ['开市', '嫁娶', '入宅', '出行', '纳财'], ji: ['词讼', '破屋'] },
    { name: '收', tag: '黑道', meaning: '收获归藏之日，宜纳财、入库、整理成果、读书笔记，忌轻率开拓放债。',
      yi: ['纳财', '交易', '栽种', '祭祀', '读书'], ji: ['破屋', '动土', '远行'] },
    { name: '开', tag: '黄道', meaning: '天地通达大吉之日，百事顺畅，宜开市、出行、移徙、会友、修造。',
      yi: ['开市', '出行', '移徙', '会友', '栽种'], ji: ['破屋', '伐木', '词讼'] },
    { name: '闭', tag: '黑道', meaning: '闭藏收敛之日，宜静养、整理、补漏、筑堤藏物，忌开张大动与求医开刀。',
      yi: ['祭祀', '安床', '读书', '沐浴', '裁衣'], ji: ['开市', '出行', '动土', '求医'] }
  ];

  // 二十八宿（东方青龙7、北方玄武7、西方白虎7、南方朱雀7）
  const MANSIONS = [
    ['角木蛟', '东方青龙首宿，主造化生机，宜嫁娶出行'],
    ['亢金龙', '苍龙之颈，宜静守整顿，忌贸然兴作'],
    ['氐土貉', '苍龙之胸，宜筑基整理，贵在踏实'],
    ['房日兔', '东方吉宿，天驷光明，宜开市入宅'],
    ['心月狐', '大火之星，宜清心自省，忌急躁争执'],
    ['尾火虎', '苍龙之尾，气象昂扬，宜开业添喜'],
    ['箕水豹', '主风播谷，宜收成纳财、整理书卷'],
    ['斗木獬', '北方玄武首宿，主爵禄文昌，宜读书祈福'],
    ['牛金牛', '牵牛之星，宜耕作栽种，忌怠惰误时'],
    ['女土蝠', '织女之邻，宜裁衣理家，重在细巧'],
    ['虚日鼠', '主岁寒清虚，宜沐浴扫尘，忌大兴土木'],
    ['危月燕', '屋檐之象，宜检修安居，忌登高涉险'],
    ['室火猪', '营室吉宿，古人看此星定农桑修造，宜入宅'],
    ['壁水貐', '东壁图书府！古称文昌吉星，最宜读书创作'],
    ['奎木狼', '西方白虎首宿，主文章武库，宜立规读书'],
    ['娄金狗', '聚众之象，宜会友商议、开市结缘'],
    ['胃土雉', '天仓丰足，宜纳财囤粮、家宴聚首'],
    ['昴日鸡', '白虎之首，星团明朗，宜整装筹划'],
    ['毕月乌', '毕星好雨，吉宿利农桑、修造与嫁娶'],
    ['觜火猴', '主谨言慎行，宜静思少言，忌口舌是非'],
    ['参水猿', '参商星宿，气象雄浑，宜出行远谋'],
    ['井木犴', '南方朱雀首宿，主清泉明法，宜栽种祭祀'],
    ['鬼金羊', '主清净怀远，宜祭祀扫墓，忌嫁娶喜宴'],
    ['柳土獐', '柳垂水畔，宜修整枝叶，忌贸然拆建'],
    ['星日马', '七星明朗，宜造作启程，忌拖泥带水'],
    ['张月鹿', '张宿吉星，主宴乐喜庆，宜会友开市'],
    ['翼火蛇', '朱雀之翼，主礼乐文采，宜雅集游艺'],
    ['轸水蚓', '车乘之象，吉宿利出行、移徙与安居']
  ];

  // 彭祖百忌（十干 + 十二支传统口诀与白话）
  const PENGZU_STEM = {
    '甲': ['甲不开仓财物耗散', '甲日木气初发，旧俗认为仓廪宜固守盘点，不宜仓促散财。'],
    '乙': ['乙不栽植千株不长', '乙为柔木，古人以此提醒移栽花木需择湿润稳妥之时。'],
    '丙': ['丙不修灶必见灾殃', '丙属阳火，火旺之日不动炉灶烟道，实为古人防火警示。'],
    '丁': ['丁不剃头头必生疮', '丁为灯烛微火，旧俗此日多静养少动锋刃。'],
    '戊': ['戊不受田田主不祥', '戊属厚土，旧俗买卖田宅契约避开戊日以防反复。'],
    '己': ['己不破券二比并亡', '己主信诺，提醒世人已立之约不可轻毁。'],
    '庚': ['庚不经络织机虚张', '庚属刚金，刚劲之日不宜牵引细密丝线，恐易崩断。'],
    '辛': ['辛不合酱主人不尝', '辛主辛辣燥气，旧俗酿酱发酵讲究温润，避开燥日。'],
    '壬': ['壬不泱水更难提防', '壬为大水，治水疏浚须格外谨慎，不可轻决堤口。'],
    '癸': ['癸不词讼理弱敌强', '癸水收尾，遇事以和为贵，莫意气用事兴讼。']
  };
  const PENGZU_BRANCH = {
    '子': ['子不问卜自惹祸殃', '子时夜半人心未定，此时占问反添焦虑，不如先安睡。'],
    '丑': ['丑不冠带主不还乡', '丑为寒土之末，古人讲究衣冠礼仪另择明朗之日。'],
    '寅': ['寅不祭祀神鬼不尝', '寅时阳气初升，旧俗多安排晨起筹划而非大祭。'],
    '卯': ['卯不穿井水泉不香', '卯属木克土，旧时打井避卯日，求井水清甘。'],
    '辰': ['辰不哭泣必主重丧', '辰为龙跃之象，提醒人心胸豁达，莫沉溺悲戚。'],
    '巳': ['巳不远行财物伏藏', '巳火多变，出远门前多检查行囊路况，以防遗落。'],
    '午': ['午不苫盖屋主更张', '午火正烈，旧俗修补草屋房顶避开午日以防燥裂。'],
    '未': ['未不服药毒气入肠', '未日提醒调养重在饮食清淡，不可乱投猛药。'],
    '申': ['申不安床鬼祟入房', '申属金动荡，安放睡床讲究宁静稳妥，另择定成日更佳。'],
    '酉': ['酉不会客醉坐颠狂', '酉字从酒，古人幽默提醒：酉日小酌怡情，切忌贪杯失态。'],
    '戌': ['戌不吃犬作怪上床', '戌为犬位，旧俗护生惜物，此日戒食犬肉。'],
    '亥': ['亥不嫁娶不利新郎', '亥为十二支之终，婚嫁取万物生发之意，多避终末之支。']
  };

  // 吉神方位表（按日干查表，附带罗盘角度：0=正北 45=东北 90=正东 135=东南 180=正南 225=西南 270=正西 315=西北）
  const DIR_ANGLES = {
    '正北': 0, '东北': 45, '正东': 90, '东南': 135,
    '正南': 180, '西南': 225, '正西': 270, '西北': 315
  };
  // 传统口诀：甲己东北(喜)、乙庚西北、丙辛西南、丁壬正南、戊癸东南
  const XISHEN_MAP = ['东北', '西北', '西南', '正南', '东南', '东北', '西北', '西南', '正南', '东南'];
  // 财神口诀：甲乙东北、丙丁西南、戊己正北、庚辛正东、壬癸正南
  const CAISHEN_MAP = ['东北', '东北', '西南', '西南', '正北', '正北', '正东', '正东', '正南', '正南'];
  // 福神口诀：甲己正北、乙庚西南、丙辛西北、丁壬东南、戊癸东北
  const FUSHEN_MAP = ['正北', '西南', '西北', '东南', '东北', '正北', '西南', '西北', '东南', '东北'];

  // 冲煞表（按日支索引 0..11）
  const SHA_BY_BRANCH = ['正南', '正东', '正北', '正西', '正南', '正东', '正北', '正西', '正南', '正东', '正北', '正西'];

  // 十二时辰数据（含古称、时间段、对应经络与简短生活注）
  const SHICHEN_INFO = [
    { branch: '子', alias: '夜半', range: '23:00–01:00', hourCenter: 0,  note: '胆经当令，万籁俱寂，宜沉睡养初生之阳。' },
    { branch: '丑', alias: '鸡鸣', range: '01:00–03:00', hourCenter: 2,  note: '肝经藏血，熟睡之时，静待东方既白。' },
    { branch: '寅', alias: '平旦', range: '03:00–05:00', hourCenter: 4,  note: '肺经布气，夜色将尽，天地初显微光。' },
    { branch: '卯', alias: '日出', range: '05:00–07:00', hourCenter: 6,  note: '旭日初升，推窗见晨光，饮温水启新日。' },
    { branch: '辰', alias: '食时', range: '07:00–09:00', hourCenter: 8,  note: '胃经受纳，古人此时用早膳，一日元气所系。' },
    { branch: '巳', alias: '隅中', range: '09:00–11:00', hourCenter: 10, note: '脾气运化，晨光朗照，思虑清明宜办要事。' },
    { branch: '午', alias: '日中', range: '11:00–13:00', hourCenter: 12, note: '日中阳盛，古人讲究子午觉，小憩一刻养心神。' },
    { branch: '未', alias: '日昳', range: '13:00–15:00', hourCenter: 14, note: '太阳偏西，午茶消食，适合处理细致杂务。' },
    { branch: '申', alias: '哺时', range: '15:00–17:00', hourCenter: 16, note: '天光渐暖，气血畅达，宜读书写作与运动。' },
    { branch: '酉', alias: '日入', range: '17:00–19:00', hourCenter: 18, note: '斜阳晚照，归家掌炊，一日奔波渐归宁静。' },
    { branch: '戌', alias: '黄昏', range: '19:00–21:00', hourCenter: 20, note: '华灯初上，心包护心，宜闲话家常、散步消食。' },
    { branch: '亥', alias: '人定', range: '21:00–23:00', hourCenter: 22, note: '百脉归藏，收起俗务，温水濯足安然入梦。' }
  ];

  // 黄道黑道十二神（按日支起青龙：子午起申、丑未起戌、寅申起子、卯酉起寅、辰戌起辰、巳亥起午）
  const HOUR_GODS = [
    { name: '青龙', auspicious: true },
    { name: '明堂', auspicious: true },
    { name: '天刑', auspicious: false },
    { name: '朱雀', auspicious: false },
    { name: '金匮', auspicious: true },
    { name: '天德', auspicious: true },
    { name: '白虎', auspicious: false },
    { name: '玉堂', auspicious: true },
    { name: '天牢', auspicious: false },
    { name: '玄武', auspicious: false },
    { name: '司命', auspicious: true },
    { name: '钩陈', auspicious: false }
  ];
  const QINGLONG_START = [8, 10, 0, 2, 4, 6, 8, 10, 0, 2, 4, 6];

  // 宜忌活版画百科库（每项都配独立动效 key + 古注白话 + 忌日劝止语）
  const ACTIVITIES_DICT = {
    '出行': { icon: 'boat',   yiDesc: '《协纪辨方》谓出行主顺途无阻。今日天时清明，适合出门远游、访友办事或换一条没走过的路散步。', jiDesc: '今日行途气机略滞，若非要事不必匆忙远行；已定行程则提前半刻钟出门，留出从容余地。' },
    '栽种': { icon: 'sprout', yiDesc: '土润木旺之日，宜播下花籽、移栽绿植，也寓意种下一个长期的念头，静待发芽。', jiDesc: '今日土气偏躁，花木移盆易伤根脉，不如只浇点温水、松松表土。' },
    '沐浴': { icon: 'bath',   yiDesc: '老黄历里的“沐浴”指斋戒净身、涤去尘劳。今晚泡个热水澡、换套干净床单，把疲惫留在今天。', jiDesc: '今日不宜久浸冷水或深夜贪凉洗发，简净擦洗即可。' },
    '理发': { icon: 'comb',   yiDesc: '古称“剃头整容”，修剪繁丝、焕然一新，最适合整理仪容与断舍离。', jiDesc: '旧俗此日少动锋刃，头发不妨缓一两日再修。' },
    '开市': { icon: 'abacus', yiDesc: '商铺启张、项目上线、开启新计划之吉日。算盘一响，万象更新。', jiDesc: '今日气机宜守不宜大张旗鼓，新计划不妨先在小范围试跑打磨。' },
    '纳财': { icon: 'coin',   yiDesc: '宜收账、结算、储蓄、整理账本，财气归仓最稳妥。', jiDesc: '今日防冲动花销与轻信高利，管住钱袋就是纳福。' },
    '会友': { icon: 'tea',    yiDesc: '良辰宜煮茶叙旧、约三五知己小聚，一句闲谈或许就能解开缠绕多日的心结。', jiDesc: '今日宜留白独处，减少无效寒暄，把精力留给自己。' },
    '祈福': { icon: 'incense',yiDesc: '焚一缕清香、许一愿心安。不在形式繁复，而在静下心来向内看清自己所求。', jiDesc: '心绪浮躁时不强求仪式，先安顿好眼前一餐一饭。' },
    '祭祀': { icon: 'incense',yiDesc: '慎终追远、感念先人与天地恩泽。点一盏清茶，不忘来处。', jiDesc: '今日气机偏动，庄重仪礼宜改择静肃之日。' },
    '嫁娶': { icon: 'knot',   yiDesc: '同心结缘、喜气盈门之日，宜订盟、迎亲、拍合影，或给身边人说一句真心话。', jiDesc: '大事讲究和顺从容，谈婚论嫁、重要表白可另择“成/定”吉日。' },
    '安床': { icon: 'bed',    yiDesc: '古人极重安床，谓一夜安眠胜过百药。今日适合整理卧室、调整睡姿与作息。', jiDesc: '今日不必大挪床榻家具，保持卧房安静原样最安稳。' },
    '裁衣': { icon: 'needle', yiDesc: '旧时“裁衣”是全家喜事，今日宜添置新衣、整理衣橱或动手做点细致手工。', jiDesc: '今日手感偏急，精细裁剪或贵重衣物改动不妨改日。' },
    '移徙': { icon: 'cart',   yiDesc: '迁居换境、整理工位之吉日，挪一挪桌椅换个朝向，心境也随之豁然。', jiDesc: '今日气脉未定，大动干戈搬家挪窝容易丢三落四。' },
    '入宅': { icon: 'house',  yiDesc: '乔迁新居、点亮万家灯火之吉日，宜先带米缸茶壶进门，寓意衣食无忧。', jiDesc: '入宅乃安身大事，今日值神相冲，建议另择黄道吉日。' },
    '纳采': { icon: 'knot',   yiDesc: '古礼“六礼”之首，意为诚心缔约、送礼定情，也适合敲定重要合作意向。', jiDesc: '重要定约今日略嫌仓促，多核对一遍细节再落笔。' },
    '读书': { icon: 'scroll', yiDesc: '文昌朗照，展卷静读最易入心。读上十页纸书、写一段笔记，皆是润物清欢。', jiDesc: '今日心易旁骛，不必硬啃大部头，翻翻闲书即可。' },
    '交易': { icon: 'abacus', yiDesc: '立券交割、互利互通之吉日，买卖讲诚信、条款看分明，顺水推舟。', jiDesc: '大额交易与签字落款今日多留心眼，切莫急于一时。' },
    '求医': { icon: 'herb',   yiDesc: '除旧去疾之日，适合体检、看牙、调理旧毛病，早治早安心。', jiDesc: '若非急症，大动调养方子或盲目进补宜先遵医嘱缓行。' },
    '动土': { icon: 'shovel', yiDesc: '开工奠基、破土动工之日，阳气顺达，宜开启长期大工程。', jiDesc: '旧历云“太岁头上不动土”，今日土气宜静，敲墙钻孔、大拆大建易惹纷扰。' },
    '破屋': { icon: 'hammer', yiDesc: '唯有“破日”宜破旧拆违，该断舍离的坏东西趁今日一并清理干净。', jiDesc: '好端端的梁柱莫轻拆，今日忌冲动推倒重来，先修补再决定。' },
    '修造': { icon: 'hammer', yiDesc: '修缮门窗、维护器物之日，小修小补令旧物重焕光彩。', jiDesc: '今日动斧斤易出返工小错，装修施工不妨避开此日。' },
    '词讼': { icon: 'gavel',  yiDesc: '理明气正，宜据理力争、厘清边界。', jiDesc: '今日争执最易两败俱伤，遇事退半步、等气消了再谈，反而更占理。' },
    '远行': { icon: 'boat',   yiDesc: '长风破浪，宜启程远游见天地。', jiDesc: '今日长途奔波易遇误点疲乏，短途无碍，远行宜多备一份预案。' },
    '作灶': { icon: 'stove',  yiDesc: '修砌炉灶、添置厨具，烟火气足则家宅安暖。', jiDesc: '今日火气偏旺，厨灶改动、明火检修须格外留神，能缓则缓。' },
    '伐木': { icon: 'axe',    yiDesc: '采木备料，取之有度。', jiDesc: '今日木气生发，忌折花伤树，留一片青翠养眼。' }
  };

  // 月相名称（按农历初一到三十）
  function getMoonPhaseInfo(lunarDay, monthDays) {
    const t = (lunarDay - 1) / (monthDays || 29.53); // 0 = 朔, 0.5 = 望
    let name = '蛾眉月', desc = '新月如钩，银光初露西天';
    if (lunarDay === 1) { name = '朔月'; desc = '日月合朔，夜空隐月，农历新月由此起算'; }
    else if (lunarDay <= 3) { name = '朏月'; desc = '初生微光如细眉，古称“朏”，象征新生之象'; }
    else if (lunarDay <= 6) { name = '蛾眉月'; desc = '弯月清瘦挂黄昏，潮势渐起'; }
    else if (lunarDay <= 9) { name = '上弦月'; desc = '月面半明如张弓，正值小潮平缓'; }
    else if (lunarDay <= 14) { name = '盈凸月'; desc = '清辉渐圆，夜色明亮如水'; }
    else if (lunarDay <= 16) { name = lunarDay === 15 ? '望月' : '既望'; desc = '日月相望，满月银盘高悬，引海潮大涨'; }
    else if (lunarDay <= 21) { name = '亏凸月'; desc = '月满渐亏，东升稍晚，仍见清光'; }
    else if (lunarDay <= 24) { name = '下弦月'; desc = '后夜半月挂东天，晓风残月最清幽'; }
    else if (lunarDay < monthDays) { name = '残月'; desc = '晨光将至前的细钩残月，静待重圆'; }
    else { name = '晦月'; desc = '一月之尽，月影隐没，明日重启新朔'; }
    return { phase: t, name, desc };
  }

  // 解析本地 YYYY-MM-DD（防时区偏移）
  function parseYMD(str) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0);
  }
  function formatYMD(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  function toCnYear(y) {
    return String(y).split('').map(c => CN_NUM[+c]).join('');
  }
  function dayDiff(d1, d2) {
    const utc1 = Date.UTC(d1.getFullYear(), d1.getMonth(), d1.getDate());
    const utc2 = Date.UTC(d2.getFullYear(), d2.getMonth(), d2.getDate());
    return Math.round((utc1 - utc2) / 86400000);
  }

  // 公历日期转农历（基于精确北京时间定朔表）
  function getLunarDate(date) {
    const targetUTC = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    let lo = 0, hi = LUNAR_MONTH_STARTS.length;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (LUNAR_MONTH_STARTS[mid].epoch <= targetUTC) lo = mid;
      else hi = mid;
    }
    const { epoch, lunarYear, lunarMonth, isLeap, monthDays } = LUNAR_MONTH_STARTS[lo];
    const chosen = { lunarYear, lunarMonth, isLeap, monthDays, lunarDay: (targetUTC - epoch) / 86400000 + 1 };
    const monthStr = (chosen.isLeap ? '闰' : '') + LUNAR_MONTHS[chosen.lunarMonth];
    const dayStr = LUNAR_DAYS[Math.min(30, Math.max(1, chosen.lunarDay))];
    const sizeStr = chosen.monthDays === 30 ? '大' : '小';
    return { ...chosen, monthStr, dayStr, sizeStr };
  }

  // 获取所有相邻节气列表（用于精确查找当日节气、所属节气与七十二候）
  function getAllSolarTermsFlat() {
    const arr = [];
    for (const yStr of Object.keys(SOLAR_TERM_DATES)) {
      const y = Number(yStr);
      const list = SOLAR_TERM_DATES[y];
      list.forEach((ymd, idx) => {
        arr.push({
          year: y,
          ymd,
          date: parseYMD(ymd),
          idx,
          meta: SOLAR_TERMS_META[idx]
        });
      });
    }
    arr.sort((a, b) => a.date - b.date);
    return arr;
  }
  const FLAT_SOLAR_TERMS = getAllSolarTermsFlat();

  // 计算立春后的干支年、节气月干支、精确日干支
  function getGanzhi(date, termInfo) {
    // 1. 日干支：锚点 2026-12-28 = 丙子日 (stem=2, branch=0, idx=12)
    // 核验：2026-12-28 丙子日 -> idx=12 (甲子=0, 乙丑=1 ... 丙子=12 -> 12%10=2丙, 12%12=0子!)
    const anchor = new Date(2026, 11, 28, 12, 0, 0);
    const diff = dayDiff(date, anchor);
    const dayIdx = ((12 + diff) % 60 + 60) % 60;
    const dayStem = dayIdx % 10;
    const dayBranch = dayIdx % 12;

    // 2. 年干支：以当年立春为界 (立春 idx=2)
    const y = date.getFullYear();
    const lichunYMD = (SOLAR_TERM_DATES[y] && SOLAR_TERM_DATES[y][2]) || `${y}-02-04`;
    const gzYear = date >= parseYMD(lichunYMD) ? y : y - 1;
    const yearIdx = ((gzYear - 1984) % 60 + 60) % 60; // 1984=甲子, 2026=42(丙午), 2027=43(丁未)
    const yearStem = yearIdx % 10;
    const yearBranch = yearIdx % 12;

    // 3. 月干支：按十二“节”起月 (立春寅月=0, 惊蛰卯月=1, ... 小寒丑月=11)
    // SOLAR_TERMS_META idx: 0小寒(丑),1大寒(丑),2立春(寅),3雨水(寅),4惊蛰(卯)...22大雪(子),23冬至(子)
    const curTermIdx = termInfo.currentTerm.idx;
    const monthOrderFromYin = Math.floor(((curTermIdx - 2) + 24) % 24 / 2); // 0=寅月 .. 10=子月, 11=丑月
    const monthBranch = (2 + monthOrderFromYin) % 12;
    // 五虎遁年起月：甲己之年丙作首(2), 乙庚戊(4), 丙辛庚(6), 丁壬壬(8), 戊癸甲(0)
    const yinStem = ((yearStem % 5) * 2 + 2) % 10;
    const monthStem = (yinStem + monthOrderFromYin) % 10;

    return {
      yearIdx, yearStem, yearBranch,
      yearText: STEMS[yearStem] + BRANCHES[yearBranch],
      zodiac: ZODIAC[yearBranch],
      monthStem, monthBranch,
      monthText: STEMS[monthStem] + BRANCHES[monthBranch],
      dayIdx, dayStem, dayBranch,
      dayText: STEMS[dayStem] + BRANCHES[dayBranch]
    };
  }

  // 查找当日节气、所属节气、第几候、以及数九/三伏标记
  function getSolarTermAndPentad(date) {
    const j = (date.getFullYear() - 1900) * 24 + date.getMonth() * 2;
    let index = j + 1;
    while (index > j - 1 && date < FLAT_SOLAR_TERMS[index].date) index--;
    const current = FLAT_SOLAR_TERMS[index];
    const exactTerm = dayDiff(date, current.date) === 0 ? current : null;
    const daysSinceTerm = Math.max(0, dayDiff(date, current.date));
    const pentadIdx = Math.min(2, Math.floor(daysSinceTerm / 5));

    // 数九计算（从最近一次冬至起算 81 天）
    let shujiu = null;
    for (let i = index; i >= index - 6; i--) {
      if (FLAT_SOLAR_TERMS[i].meta.id === 'dongzhi') {
        const dd = dayDiff(date, FLAT_SOLAR_TERMS[i].date);
        if (dd >= 0 && dd < 81) {
          const nineNames = ['一九', '二九', '三九', '四九', '五九', '六九', '七九', '八九', '九九'];
          const jiuNum = Math.floor(dd / 9);
          shujiu = {
            index: dd, // 0..80，对应九九消寒图第几瓣
            label: `${nineNames[jiuNum]}第${CN_NUM[dd % 9 + 1]}天`,
            jiuName: nineNames[jiuNum],
            dayInJiu: dd % 9 + 1
          };
          break;
        }
      }
    }

    return {
      exactTerm: exactTerm ? exactTerm.meta : null,
      currentTerm: current,
      termMeta: current.meta,
      daysSinceTerm,
      pentadIdx,
      pentadName: current.meta.pentads[pentadIdx],
      pentadDesc: current.meta.pentadDesc[pentadIdx],
      shujiu
    };
  }

  // 识别传统大节与公历大节
  function getFestival(date, lunar) {
    const gm = date.getMonth() + 1;
    const gd = date.getDate();
    if (!lunar.isLeap) {
      if (lunar.lunarMonth === 12 && lunar.lunarDay === lunar.monthDays) {
        return { id: 'chuxi', name: '除夕', redPage: true, poem: '爆竹辞旧岁，围炉守灯明', hint: '轻点红炮仗引线迎春守岁，辞旧迎新' };
      }
      if (lunar.lunarMonth === 1 && lunar.lunarDay === 1) {
        return { id: 'chunjie', name: '春节', redPage: true, poem: '屠苏迎新岁，万户桃符红', hint: '轻点岁首炮仗与瑞云，迎新春' };
      }
      if (lunar.lunarMonth === 1 && lunar.lunarDay === 15) {
        return { id: 'yuanxiao', name: '元宵', redPage: true, poem: '东风夜放花千树，纸灯升明月', hint: '轻点纸面放飞孔明灯，寄一愿入春夜' };
      }
      if (lunar.lunarMonth === 5 && lunar.lunarDay === 5) {
        return { id: 'duanwu', name: '端午', redPage: true, poem: '艾叶清风动，龙舟破墨波', hint: '轻划墨波助龙舟竞渡，拂过艾叶生香' };
      }
      if (lunar.lunarMonth === 7 && lunar.lunarDay === 7) {
        return { id: 'qixi', name: '七夕', redPage: true, poem: '银汉秋期近，星桥渡鹊声', hint: '指尖划过纸面点亮星河鹊桥' };
      }
      if (lunar.lunarMonth === 8 && lunar.lunarDay === 15) {
        return { id: 'zhongqiu', name: '中秋', redPage: true, poem: '海上生明月，桂影落寒窗', hint: '拨开墨云见满月桂影，赏中秋月圆' };
      }
      if (lunar.lunarMonth === 9 && lunar.lunarDay === 9) {
        return { id: 'chongyang', name: '重阳', redPage: true, poem: '茱萸插满头，登高赏秋菊', hint: '点染重阳秋菊，遥寄登高秋思' };
      }
      if (lunar.lunarMonth === 12 && lunar.lunarDay === 8) {
        return { id: 'laba', name: '腊八', redPage: false, poem: '小炉温腊粥，岁暮渐闻年', hint: '轻点泥炉暖火，温一碗腊八粥' };
      }
    }
    if (gm === 1 && gd === 1) {
      return { id: 'yuandan', name: '元旦', redPage: true, poem: '一元复始日，万象起新光', hint: '晨光破纸，轻触瑞云迎新岁开篇' };
    }
    return null;
  }

  // 计算完整单日黄历信息
  function getDayData(dateInput) {
    const date = (dateInput instanceof Date)
      ? new Date(dateInput.getFullYear(), dateInput.getMonth(), dateInput.getDate(), 12, 0, 0)
      : parseYMD(dateInput);

    const y = date.getFullYear();
    const m = date.getMonth() + 1;
    const d = date.getDate();
    const dow = date.getDay();
    const ymd = formatYMD(date);
    const daysInGregMonth = new Date(y, m, 0).getDate();

    const lunar = getLunarDate(date);
    const termInfo = getSolarTermAndPentad(date);
    const gz = getGanzhi(date, termInfo);
    const festival = getFestival(date, lunar);
    const moon = getMoonPhaseInfo(lunar.lunarDay, lunar.monthDays);

    // 建除十二神：(日支 - 月支 + 12) % 12
    const jianchuIdx = (gz.dayBranch - gz.monthBranch + 12) % 12;
    const jianchu = JIANCHU[jianchuIdx];

    // 纳音五行
    const nayinPair = NAYIN[Math.floor(gz.dayIdx / 2)];
    const nayin = { name: nayinPair[0], desc: nayinPair[1] };

    // 二十八宿按日轮转，2026 年 12 月 28 日为毕宿。
    const anchor = new Date(2026, 11, 28, 12, 0, 0);
    const mIdx = ((18 + dayDiff(date, anchor)) % 28 + 28) % 28;
    const mansion = { name: MANSIONS[mIdx][0], desc: MANSIONS[mIdx][1] };

    // 彭祖百忌
    const pStem = PENGZU_STEM[STEMS[gz.dayStem]];
    const pBranch = PENGZU_BRANCH[BRANCHES[gz.dayBranch]];
    const pengzu = {
      text: `${pStem[0]}  ${pBranch[0]}`,
      stemText: pStem[0],
      branchText: pBranch[0],
      desc: `${pStem[1]} ${pBranch[1]}`
    };

    // 冲煞
    const chongBranch = (gz.dayBranch + 6) % 12;
    const chongsha = {
      chong: `冲${ZODIAC[chongBranch]}`,
      sha: `煞${SHA_BY_BRANCH[gz.dayBranch].replace('正', '')}`,
      shaDir: SHA_BY_BRANCH[gz.dayBranch],
      shaAngle: DIR_ANGLES[SHA_BY_BRANCH[gz.dayBranch]],
      text: `冲${ZODIAC[chongBranch]}(${STEMS[(gz.dayStem + 4) % 10]}${BRANCHES[chongBranch]}) 煞${SHA_BY_BRANCH[gz.dayBranch].replace('正', '')}`,
      desc: `日支「${BRANCHES[gz.dayBranch]}」与「${BRANCHES[chongBranch]}」相冲，传统通书提醒属${ZODIAC[chongBranch]}之人今日大事多一分从容；煞方在${SHA_BY_BRANCH[gz.dayBranch]}，修造动土多避此向。`
    };

    // 吉神方位
    const directions = {
      caishen: { label: '财神', dir: CAISHEN_MAP[gz.dayStem], angle: DIR_ANGLES[CAISHEN_MAP[gz.dayStem]], color: '#b8221c' },
      xishen:  { label: '喜神', dir: XISHEN_MAP[gz.dayStem],  angle: DIR_ANGLES[XISHEN_MAP[gz.dayStem]],  color: '#c97a20' },
      fushen:  { label: '福神', dir: FUSHEN_MAP[gz.dayStem],  angle: DIR_ANGLES[FUSHEN_MAP[gz.dayStem]],  color: '#1f6448' },
      shafang: { label: '煞方', dir: chongsha.shaDir,         angle: chongsha.shaAngle,                  color: '#2b2520' }
    };

    // 十二时辰黄道吉凶
    const qlStart = QINGLONG_START[gz.dayBranch];
    const shichen = SHICHEN_INFO.map((sc, i) => {
      const god = HOUR_GODS[(i - qlStart + 12) % 12];
      return { ...sc, index: i, god: god.name, auspicious: god.auspicious };
    });

    // 宜忌列表（结合建除十二神 + 节气/大节自然微调，保留 4 宜 3 忌，保证生动且无冲突）
    let yiList = [...jianchu.yi];
    let jiList = [...jianchu.ji];
    if (festival) {
      if (festival.id === 'chunjie' || festival.id === 'yuandan') {
        yiList = ['祈福', '会友', '出行', '裁衣'];
        jiList = ['词讼', '破屋', '动土'];
      } else if (festival.id === 'chuxi') {
        yiList = ['祭祀', '沐浴', '会友', '安床'];
        jiList = ['远行', '词讼', '破屋'];
      } else if (festival.id === 'zhongqiu') {
        yiList = ['会友', '祈福', '祭祀', '纳采'];
        jiList = ['远行', '词讼', '动土'];
      }
    } else if (termInfo.exactTerm) {
      const tid = termInfo.exactTerm.id;
      if (tid === 'lichun' || tid === 'guyu' || tid === 'mangzhong') {
        if (!yiList.includes('栽种')) yiList.unshift('栽种');
      } else if (tid === 'qingming') {
        yiList = ['祭祀', '出行', '栽种', '会友'];
      } else if (tid === 'dongzhi') {
        yiList = ['祭祀', '会友', '安床', '读书'];
      }
    }
    // 去重并确保宜忌不冲突
    yiList = [...new Set(yiList)].slice(0, 4);
    jiList = [...new Set(jiList)].filter(x => !yiList.includes(x)).slice(0, 3);
    // 补足至3项忌
    const fallbackJi = ['动土', '破屋', '词讼', '远行', '作灶', '伐木'];
    for (const f of fallbackJi) {
      if (jiList.length >= 3) break;
      if (!yiList.includes(f) && !jiList.includes(f)) jiList.push(f);
    }

    const yi = yiList.map(name => ({ name, ...(ACTIVITIES_DICT[name] || ACTIVITIES_DICT['祈福']) }));
    const ji = jiList.map(name => ({ name, ...(ACTIVITIES_DICT[name] || ACTIVITIES_DICT['动土']) }));

    // 是否为红页（星期六日、二十四节气交节日、传统大节/元旦 -> 童年老黄历经典大红套印页！）
    const isRedPage = (dow === 0 || dow === 6 || !!termInfo.exactTerm || !!(festival && festival.redPage));

    // 当前画面主题 sceneId：大节优先于节气，否则继承当前所处节气的物候画境
    const sceneId = festival ? festival.id : termInfo.termMeta.id;
    const isExactSpecial = !!(festival || termInfo.exactTerm);
    const scenePoem = festival ? festival.poem : termInfo.termMeta.poem;
    const sceneHint = festival ? festival.hint : termInfo.termMeta.hint;

    return {
      date, ymd, y, m, d, dow,
      cnYear: toCnYear(y),
      weekday: WEEKDAYS[dow],
      gregMonthSize: daysInGregMonth === 31 ? '阳历大' : (daysInGregMonth === 30 ? '阳历小' : '阳历平'),
      lunar,
      gz,
      termInfo,
      festival,
      moon,
      jianchu,
      nayin,
      mansion,
      pengzu,
      chongsha,
      directions,
      shichen,
      yi,
      ji,
      isRedPage,
      sceneId,
      isExactSpecial,
      scenePoem,
      sceneHint
    };
  }

  // 获取 2027 岁时快捷签（包含 2026 年底今日/元旦 + 2027 全年 24 节气 + 主要传统大节）
  function getShowcaseBookmarks() {
    const terms2027 = SOLAR_TERM_DATES[2027].map((ymd, idx) => ({
      ymd,
      label: SOLAR_TERMS_META[idx].name,
      season: SOLAR_TERMS_META[idx].season,
      kind: 'term'
    }));
    const festivals = [
      { ymd: '2026-12-28', label: '今日', season: 'winter', kind: 'today' },
      { ymd: '2027-01-01', label: '元旦', season: 'festival', kind: 'festival' },
      { ymd: '2027-02-05', label: '除夕', season: 'festival', kind: 'festival' },
      { ymd: '2027-02-06', label: '春节', season: 'festival', kind: 'festival' },
      { ymd: '2027-02-20', label: '元宵', season: 'festival', kind: 'festival' },
      { ymd: '2027-06-09', label: '端午', season: 'festival', kind: 'festival' },
      { ymd: '2027-09-15', label: '中秋', season: 'festival', kind: 'festival' }
    ];
    return { terms2027, festivals };
  }

  return {
    getDayData,
    getShowcaseBookmarks,
    parseYMD,
    formatYMD,
    SOLAR_TERMS_META,
    SHICHEN_INFO,
    ACTIVITIES_DICT
  };
})();
