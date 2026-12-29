// 历面只选录日常事项。通书保留该日的完整条目，空项不补造。
const DayBook=(()=>{
  const E=AlmanacEngine,classic=E.getDayData;
  // 国务院办公厅放假调休通知，国办发明电〔2025〕7号、〔2026〕10号。
  const periods=[
    [2026,101,3,'元旦',[104]],[2026,215,9,'春节',[214,228]],[2026,404,3,'清明'],
    [2026,501,5,'劳动节',[509]],[2026,619,3,'端午'],[2026,925,3,'中秋'],[2026,1001,7,'国庆',[920,1010]],
    [2027,101,3,'元旦'],[2027,205,9,'春节',[131,214]],[2027,403,3,'清明'],
    [2027,501,5,'劳动节',[508]],[2027,609,1,'端午'],[2027,915,1,'中秋'],[2027,1001,7,'国庆',[926,1009]]
  ];
  const holidays=new Map(),pad=v=>String(v).padStart(2,'0');
  const ymd=(y,m,d)=>y+'-'+pad(m)+'-'+pad(d);
  const key=(y,v)=>ymd(y,Math.floor(v/100),v%100);
  const breaks=periods.map(([y,first,length,name,work=[]])=>{
    const start=key(y,first),end=key(y,first+length-1);
    const range={start,end,length,name,extra:work.map(v=>key(y,v))};
    for(let i=0;i<length;i++)holidays.set(key(y,first+i),{...range,work:false,index:i+1});
    for(const day of range.extra)holidays.set(day,{...range,work:true});
    return range;
  });
  function holidayText(date){
    const info=holidays.get(date);
    if(info?.work)return info.name+'调休 · 今日上班';
    if(info)return info.name+'假期 · '+info.index+' / '+info.length+' 天';
    const next=breaks.find(i=>i.start>date);
    if(!next||date<'2026-01-01')return '';
    const days=(Date.parse(next.start)-Date.parse(date))/86400000;
    return '距'+next.name+'假期 '+days+' 天';
  }
  const familiar=new Set('沐浴 理发 会亲友 出行 裁衣 纳财 开市 交易 祈福 栽种 扫舍 入学 习艺 纳采 移徙 入宅 嫁娶 安床 修造 动土 破屋 伐木 作灶 祭祀 赴任 纳畜 置产 开仓 问名 出火 安门 解除 立券 订盟'.split(' '));
  const omit=new Set(['针灸','求医','治病','探病']);
  function select(list,limit){
    const daily=list.filter(k=>!omit.has(k));
    const choices=[...daily.filter(k=>familiar.has(k)),...daily.filter(k=>!familiar.has(k))];
    return (choices.length?choices.slice(0,limit):['无']).map(name=>({name}));
  }
  function getDayData(input,old=false){
    const d=classic(input);
    const index=(d.lunar.lunarYear-1984+240)%60;
    d.lunarZodiac='甲乙丙丁戊己庚辛壬癸'[index%10]+'子丑寅卯辰巳午未申酉戌亥'[index%12]+'鼠牛虎兔龙蛇马羊猴鸡狗猪'[index%12]+'年';
    d.holiday=holidays.get(d.ymd);
    d.caption=[d.festival?.name,d.termInfo.exactTerm?.name].filter(Boolean).join('·');
    d.legacy=old;
    if(old){
      d.allYi=d.yi.map(a=>a.name);d.allJi=d.ji.map(a=>a.name);
    }else{
      [d.allYi,d.allJi]=folkDays(d.gz.monthBranch,d.gz.dayIdx);
      d.yi=select(d.allYi,4);d.ji=select(d.allJi,3);
    }
    return d;
  }
  E.getDayData=getDayData;
  const types=['随记','生日','纪念日','要事'];
  function note(date,text,kind=0,repeat='once'){
    const {lunar:l}=classic(date);
    return {date,text:text.trim(),kind,repeat,month:l.lunarMonth,day:l.lunarDay,leap:l.isLeap};
  }
  function occurs(n,d){
    if(n.date===d.ymd)return true;
    if(n.repeat==='once'||d.ymd<n.date)return false;
    if(n.repeat==='solar'){
      return d.m===Number(n.date.slice(5,7))&&d.d===Math.min(Number(n.date.slice(8)),new Date(d.y,d.m,0).getDate());
    }
    const l=d.lunar;
    if(n.month!==l.lunarMonth||l.lunarDay!==Math.min(n.day,l.monthDays))return false;
    if(n.leap&&!l.isLeap){
      const next=classic(new Date(d.y,d.m-1,d.d+l.monthDays-l.lunarDay+1)).lunar;
      return !next.isLeap;
    }
    return l.isLeap===n.leap;
  }
  function notesFor(items,d){return items.filter(n=>occurs(n,d))}
  function label(n){return types[n.kind]||types[0]}
  function extra(d,notes){
    const a=notesFor(notes,d);
    return a.length?label(a[0])+(a.length>1?'等 '+a.length+' 条':''):'一日一记';
  }
  return {types,note,notesFor,label,extra,occurs,holidays,holidayText,breaks,classic};
})();
