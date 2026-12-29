// 翻年、节令与通书都引用当前历册，返回时保留之前翻到的日期。
function readLeaf(c){
  switch(pane.name){
    case 'years':return yearLeaf(c);
    case 'terms':case 'festivalList':return annualLeaf(c);
    case 'chronicle':case 'methods':return folkLeaf(c);
    case 'phenology':return seasonLeaf(c);
    case 'winters':return nineLeaf(c);
    case 'moon':case 'direction':case 'clash':return dialLeaf(c);
  }
}
function visit(date){
  if(!Ledger.validDate(date)){notice('可翻阅 1901 至 2100 年');return}
  closePane();newDay(date);
  if(!options.muted)effects.sound='paper';
}
function turnIndex(c,labelText,previous,next,middle){
  action(c,'prev','〈',57,103,58,previous,'',22);
  action(c,'next','〉',383,103,58,next,'',22);
  if(middle)action(c,'period',labelText+'  ﹀',220,103,229,middle,'',21);
  else words(c,labelText,220,103,21);
  rule(c,133);
}
function yearLeaf(c){
  const a=pane;
  a.from??=1901+Math.floor((a.year-1901)/20)*20;
  heading(c,'选择年月');
  turnIndex(c,a.from+' — '+(a.from+19),a.from>1901?()=>a.from-=20:null,a.from<2081?()=>a.from+=20:null);
  for(let i=0;i<20;i++){
    const y=a.from+i;
    action(c,'y'+i,String(y),76+96*(i%4),166+43*Math.floor(i/4),90,()=>{a.year=y},y===a.year?'selected':'',20);
  }
  line(c,26,365,414,365,jade);
  for(let m=1;m<=12;m++)action(c,'m'+m,m+' 月',76+96*((m-1)%4),400+51*Math.floor((m-1)/4),80,()=>{
    a.month=m;if(!a.after)select();
  },m===a.month?'circle':'',18);
  function select(){
    if(a.after)openLeaf(a.after,{year:a.year});
    else{closePane();monthView(a.year,a.month)}
  }
  foot(c,['回到今年',()=>{a.from=null;a.year=+now.date.slice(0,4);a.month=+now.date.slice(5,7)}],[a.year+' 年'+(a.after?'':' '+a.month+' 月'),select,'primary']);
}
function annualLeaf(c){
  const {name}=pane,yr=pane.year??=day.y,terms=name==='terms';
  heading(c,terms?'二十四节气':'岁时节日');
  turnIndex(c,yr+' 年',yr>1901?()=>openLeaf(name,{year:yr-1}):null,yr<2100?()=>openLeaf(name,{year:yr+1}):null,
    ()=>openLeaf('years',{year:yr,month:day.m,after:name}));
  if(!pane.list){
    pane.list=[];
    if(terms){
      for(let m=0;m<12;m++)for(const i of [12,28])pane.list.push(E.getDayData(new Date(yr,m,i,12)).termInfo.currentTerm);
    }else{
      for(let i=0;i<366;i++){
        const date=new Date(yr,0,1+i,12);if(date.getFullYear()!==yr)break;
        const d=E.getDayData(date);
        if(d.festival)pane.list.push({ymd:d.ymd,meta:d.festival});
      }
    }
  }
  const count=pane.list.length,cols=terms||count>15?4:3,h=Math.min(77,385/Math.ceil(count/cols)),w=384/cols;
  pane.list.forEach((t,i)=>{
    const col=i%cols,row=Math.floor(i/cols),x=28+w*(col+.5),y=147+h*(row+.5);
    const active=terms?t.ymd===day.termInfo.currentTerm.ymd:t.ymd===day.ymd;
    const tone=hot==='@year'+i?red:active?ivory:green;
    box(c,x-w/2,y-h/2,w,h,0,active?green:null,'#1951345c',.65);
    words(c,t.meta.name,x,y-8,18,tone,w-8);
    words(c,t.ymd.slice(5).replace('-',' / '),x,y+13,14,active?ivory:soft,w-10);
    hit('year'+i,x,y,w-1,h-1,()=>visit(t.ymd));
  });
  foot(c,[terms?'当日物候':'二十四节气',()=>openLeaf(terms?'phenology':'terms',{year:yr})],
    [terms?'岁时节日':'月历',()=>terms?openLeaf('festivalList',{year:yr}):navigate('picker')],['今日',()=>visit(now.date),'accent']);
}
function folkLeaf(c){
  if(pane.name==='methods'){
    const prev=pane.back||'chronicle';
    heading(c,'历法说明');
    let y=103;
    for(const [name,s] of [
      ['日期和节令','可查 1901 至 2100 年。按北京时间换日，农历与节气按寿星天文历排算。月相按农历日期估算。'],
      ['干支与生肖','历面以正月初一换农历年。干支排月按节令，年柱以立春为界，两种年界在春节前后可能不同。'],
      ['宜忌与圈记','宜忌取自 6tail 的 lunar-javascript 1.8.3，各地通书版本有别。旧版圈过的日期保留原有条目，清空后再翻回即用新版。'],
      ['休息与补班','2026、2027 年按国务院办公厅放假通知标注。休为假期，班为调休上班。其他年份不推测放假安排。']
    ]){
      label(c,name,32,y,300,20,green,'left',true);
      y=paragraph(c,s,y+29,{size:16,spacing:22})+17;
    }
    foot(c,[prev==='settings'?'返回设置':'返回通书',()=>navigate(prev)],['回历页',()=>navigate('home'),'accent']);
    return;
  }
  const {directions:v,pengzu:p,chongsha:q}=day;
  heading(c,'通书 · '+day.gz.dayText+'日');
  words(c,day.ymd+'　'+day.lunarZodiac+'　'+day.lunar.monthStr+day.lunar.dayStr,220,98,18,green,372);rule(c,121);
  const groups=[day.allYi,day.allJi],rows=[];
  for(const [i,list] of groups.entries()){
    let text='',width=0,first=true;
    for(const item of list.length?list:['无']){
      if(width+item.length>18){rows.push([i,first,text]);text='';width=0;first=false}
      text+=item+'　';width+=item.length+1;
    }
    rows.push([i,first,text]);
  }
  const count=Math.max(1,Math.ceil(rows.length/6));
  pane.page??=0;
  rows.slice(pane.page*6,pane.page*6+6).forEach(([i,first,text],n)=>{
    const y=148+26*n;
    if(first||!n){circle(c,49,y,13.5,i?'#303c37':red);words(c,i?'忌':'宜',49,y,17,ivory)}
    label(c,text.trim(),77,y+1,331,17,i?'#333e37':red);
  });
  if(count>1)action(c,'more','更多宜忌  '+(pane.page+1)+' / '+count,323,304,171,()=>pane.page=(pane.page+1)%count,'soft',16,26);
  const rowsData=[['建除',day.jianchu.name+'日'],['纳音',day.nayin.name],['星宿',day.mansion.name],['冲煞',q.text],
    ...[v.caishen,v.xishen,v.fushen].map(a=>[a.label,a.dir]),['年柱',day.gz.yearText]];
  rowsData.forEach(([k,value],i)=>{
    const x=28+i%2*192,y=320+33*Math.floor(i/2);
    box(c,x,y,192,33,0,null,jade,.7);box(c,x,y,57,33,0,'#1b553b13');
    words(c,k,x+28,y+17,16);words(c,value,x+125,y+17,17,brown,122);
  });
  words(c,p.stemText+'　'+p.branchText,220,479,16,green,377);
  words(c,(day.legacy?'保留旧版圈记与条目':'正面选录常用条目')+'，宜忌仅供民俗参考。',220,519,15,soft,374);
  foot(c,['历法说明',()=>openLeaf('methods')],['一日一记',()=>startNote(),'accent']);
}
function seasonLeaf(c){
  const q=day.termInfo,t=q.currentTerm,meta=q.termMeta,index=pane.index??=q.pentadIdx;
  heading(c,meta.name+' · 三候');
  if(!pane.strip){
    const image=new Image();image.src='hou'+Math.floor(t.idx/4);
    const sheet=Cut.printPlate(image),w=sheet.width/4,h=sheet.height/3;
    const k=Cut.canvas(342,114,1.4);
    for(let i=0;i<3;i++){
      const n=t.idx%4*3+i;
      k.drawImage(sheet,n%4*w+6,Math.floor(n/4)*h+6,w-12,h-12,i*114,0,114,114);
    }
    pane.strip=k.canvas;
  }
  for(let i=0;i<3;i++){
    const x=92+i*128,col=index===i||hot==='@hou'+i?red:green;
    c.drawImage(pane.strip,i*panew(),0,panew(),pane.strip.height,x-56,96,112,112);
    box(c,x-58,94,116,116,0,null,col,index===i?2:1);
    words(c,meta.pentads[i],x,235,17,col,120);
    hit('hou'+i,x,172,125,164,()=>{pane.index=i;if(!options.muted)effects.sound='rub'});
  }
  function panew(){return pane.strip.width/3}
  rule(c,263);
  const a=E.parseYMD(t.ymd);a.setDate(a.getDate()+5*index);
  const date=E.formatYMD(a);
  words(c,meta.pentads[index],220,301,25,red,355,brush);
  words(c,date.replaceAll('-',' / '),220,336,17,soft);
  const end=paragraph(c,meta.pentadDesc[index]+'。',377,{size:18,lines:3,color:green});
  paragraph(c,meta.lore,end+14,{size:17,lines:Math.floor((530-end)/25),spacing:25});
  const buttons=[['节气表',()=>openLeaf('terms')]];
  if(q.shujiu)buttons.push(['数九',()=>openLeaf('winters')]);
  buttons.push(['翻到这一候',Ledger.validDate(date)?()=>visit(date):null,'accent']);foot(c,...buttons);
}
function nineLeaf(c){
  heading(c,'九九消寒图');
  const n=day.termInfo.shujiu;
  const i=pane.index??=n.index;
  c.save();c.translate(220,262);c.scale(1.12,1.12);nineFlowers(c,i);c.restore();
  hit('petals',220,244,322,298,(x,y)=>{
    for(let j=0;j<9;j++){
      const dx=(x-220)/1.12+81-81*(j%3),dy=(y-262)/1.12+96-77*Math.floor(j/3);
      if(Math.hypot(dx,dy)>36)continue;
      pane.index=j*9+(Math.round((Math.atan2(dx,-dy)-j*.23)*9/Cut.tau)+18)%9;
      if(!options.muted)effects.sound='ink';break;
    }
  });
  const date=offsetDay(i-n.index),valid=Ledger.validDate(date);
  words(c,(valid?E.getDayData(date).termInfo.shujiu?.label||'':'历书边界')+'　'+date,220,427,20,red);
  words(c,'自冬至起，日染一瓣，九九春回',220,466,17,brown);
  range(c,'nine',508,0,80,i,v=>pane.index=v);
  foot(c,['三候',()=>openLeaf('phenology')],['复位',()=>pane.index=n.index],['翻到这一天',valid?()=>visit(date):null,'accent']);
}
function dialLeaf(c){
  const moon=pane.name==='moon';
  heading(c,moon?'月 相':'吉神方位');
  const {lunarDay:start,monthDays:n}=day.lunar,i=pane.phase??=start;
  if(!pane.dial||pane.which!==i){
    pane.dial=Cut.canvas(640).canvas;pane.which=i;
    if(moon)Dials.moon(pane.dial,i,n);
    else Dials.compass(pane.dial);
  }
  c.drawImage(pane.dial,60,80,320,320);
  if(moon){
    const select=(x,y)=>{
      x-=220;y-=240;if(Math.hypot(x,y)<18)return;
      pane.phase=1+Math.round((Math.atan2(x,-y)/Cut.tau+1)*n)%n;
    };
    hit('wheel',220,240,320,320,select,select,'grab');
    range(c,'lunar',514,1,n,i,v=>pane.phase=v);
    const date=offsetDay(i-start),valid=Ledger.validDate(date);
    if(valid){
      const t=E.getDayData(date);
      words(c,t.lunar.monthStr+t.lunar.dayStr+' · '+t.moon.name+'　'+date,220,420,18,red,376);
      paragraph(c,t.moon.desc,456,{lines:2,size:16,spacing:22});
    }else words(c,'已到历书边界',220,440,18,soft);
    foot(c,['复位',()=>pane.phase=start],['翻到这一天',valid?()=>visit(date):null,'accent']);
    return;
  }
  const active=pane.direction??=pane.name==='clash'?'shafang':'caishen',value=day.directions[active];
  c.save();c.translate(220,240);c.rotate(value.angle*Math.PI/180);
  path(c,'M0 -89L13 0 0 89 -13 0Z','#fee6bf','#291811',2);
  path(c,'M0 -89L13 0 -13 0Z',red,'#28190c',1.5);
  circle(c,0,0,12,'#ca8438','#392715',1.6);circle(c,0,0,8,ivory);c.restore();
  const list=Object.keys(day.directions);
  group(c,'dir',list.map(k=>day.directions[k].label),list.indexOf(active),435,n=>{
    pane.direction=list[n];if(!options.muted)effects.sound='rub';
  });
  words(c,active==='shafang'?day.chongsha.text:value.label+'在'+value.dir,220,486,21,red);
  words(c,'通书方位仅供民俗参考',220,522,16,brown);
  foot(c,['查通书',()=>openLeaf('chronicle')],['回历页',()=>navigate('home'),'accent']);
}
