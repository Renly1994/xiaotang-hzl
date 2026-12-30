// 常驻历页与书内各页共用同一张窗口画布。
const {kai,brush,box,path,circle,line,type,clamp,seal}=Cut;
const green='#164f36',red='#ac281f',ivory='#fff7e3';
const press=createPress();
let readOnly=false,recovered=false;
let book=(()=>{
  const current=_read(false);
  if(current)try{return Ledger.check(JSON.parse(current))}catch{}
  const prior=_read(true);
  if(prior)try{
    const backup=Ledger.check(JSON.parse(prior));
    recovered=_recover(prior,false);readOnly=!recovered;
    return backup;
  }catch{}
  readOnly=!!(current||prior);
  return Ledger.blank();
})();
let options={},effects={},day,now,chosenHour=null,small,screen,ratio=1,leaf,art,pet,imageMonth;
let switchBack=false,previewTheme=0,menuMonth,monthDays,guideEnd=0;
let tip='',until=0,hot='',hold,ring,refresh=false,scene=false,hover,petTime=0,lastUse=0;
const zone=()=>small?[20,73,440,616]:[646,70,440,616];
const sceneRect=()=>small?[40,91,400,224]:[48,85,550,532];
const motion=()=>options.motion&&(!book.options.low||Date.now()-lastUse<4500);
const hour=()=>chosenHour??now.hour;
const face=(d=day,selected=d.selected)=>press.face(d,selected,d===day?hour():now.hour,small,printRatio);
const hasPet=()=>!!pet?.active&&!switchBack;
const busy=()=>tear.busy||hold?.dragging;
const today=()=>{
  const s=new Date(Date.now()+8*3600000).toISOString();
  return {date:s.slice(0,10),hour:Math.floor((+s.slice(11,13)+1)/2)%12};
};
function persist(){
  if(readOnly){recoveryPrompt();return false}
  if(!_save(JSON.stringify(book))){notice('写入失败，请检查剩余磁盘空间');return false}
  return true;
}
function notice(text,ms=1800){tip=text;until=Date.now()+ms;refresh=true}
function go(command,panel=''){effects.action=command;effects.panel=panel}
function preparePet(m){
  if(pet&&imageMonth===m)return;
  imageMonth=m;
  pet=createPortrait({showPainting(){scene=true}});
  try{pet.load(Ledger.photo(book,m),m,previewTheme)}
  catch{notice('这张照片无法读取，可在照相馆重新选择')}
}
function newDay(date,ready){
  const d=ready?.d||Ledger.day(book,date);
  keyboardFocus='';
  chosenHour=ring=monthDays=menuMonth=hold=null;
  if(day?.m!==d.m)previewTheme=0;
  day=d;
  if(ready?.pet){pet=ready.pet;imageMonth=d.m}else preparePet(d.m);
  if(ready?.art)art=ready.art;
  else{art=createVignette(press);art.set(d,hour(),day.selected)}
  leaf=ready?.leaf||face();scene=refresh=effects.gc=true;
}
function geometry(w,h){
  small=options.mode!==2;
  const width=small?480:1120,height=small?720:740;
  ratio=Math.min(w/width,h/height);
  printRatio=Math.max(1.05,Math.min(2,ratio*1.12));
  inkDesk.landRatio=small?Math.min(1,Math.max(.52,ratio*.71)):1;
  window.inkDesk.petRatio=Math.max(.76,Math.min(1.6,ratio*(small?.79:1)));
  const el=new Sheet();el.width=w;el.height=h;
  screen=el.getContext();globalThis._screen=screen.paper;
  screen.scale(w/width,h/height);screen.lineCap=screen.lineJoin='round';
  refresh=scene=true;
}
function words(c,str,x,y,size,col=green,width=1000,font=kai){
  c.save();c.font='bold '+size+'px '+font;c.textAlign='center';c.textBaseline='middle';
  c.fillStyle=col;c.fillText(str,x,y,width);c.restore();
}
function icon(c,key,x,y,col,size=19){
  c.save();c.translate(x-size/2,y-size/2);c.scale(size/24,size/24);
  path(c,calendarGlyphs[key],null,col,1.8);c.restore();
}
function corner(c,hot){
  c.save();c.translate(440,616);if(hot)c.scale(1.31,1.31);c.translate(-44,-46);
  const wash=Cut.ramp(c.createLinearGradient(14,11,34,39),'#b79970',[.62,'#fff9e6'],'#b69764');
  path(c,'M0 46 Q33 40 44 0 V46Z','#ddcba4');
  path(c,'M0 46 Q18 43 18 24 Q38 23 44 0 Q37 38 0 46Z',wash,'#a3895e',.66);
  c.restore();
}
function titleBar(c){
  if(small){
    words(c,'画 中 历',240,49,30,green,133,brush);
    if(pane?.studio){
      box(c,32,26,416,46,0,'#fbf1db');
      fields.clear();
      for(const [k,v,x] of [['cancelStudio','取消',74],['returnStudio','返回相馆',240],['applyStudio','应用',403]]){
        box(c,x-(x===240?62:32),33,x===240?124:64,33,2,k==='applyStudio'?red:ivory,red,1);
        words(c,v,x,50,17,k==='applyStudio'?ivory:hot===k?red:green);
      }
      return;
    }
    for(const [id,label,x] of [['today','今日',72],['menu','目录',408]]){
      const on=hot===id;
      box(c,x-28,32,56,32,6,on?red:ivory,red,1);
      box(c,x-25,35,50,26,4,null,on?ivory:red,.8);
      words(c,label,x,49,17,on?ivory:red);
    }
    return;
  }
  seal(c,'曆',51,32,28,red);
  words(c,'画 中 历',145,32,32,green,131,brush);
  line(c,232,20,232,44,'#80624280');
  const hint={sound:options.muted?'开启声音 · M':'关闭声音 · M',settings:'设置与备份',compact:'收回小窗 · C',
    pin:options.pin?'取消置顶':'始终置顶',minimize:'最小化',close:'退出画中历'}[keyboardFocus||hot];
  const caption=hint||day.caption||landscapeTitle(day.termInfo);
  words(c,caption,254+Math.min(119,caption.length*9),33,18,hot==='phenology'?red:green,238);
  const info=DayBook.holidayText(day.ymd);
  if(info)words(c,info,548,33,15,day.holiday?red:'#67583b',154);
  const active=(id,on=false)=>hot===id||on?red:green;
  words(c,'关于',668,33,17,active('about'));
  icon(c,options.motion?'pause':'play',716,32,active('motion'),17);
  words(c,options.motion?'关闭动效':'开启动效',766,33,17,active('motion'));
  for(const [key,x] of [['sound',839],['settings',884],['compact',929],['pin',974],['minimize',1028],['close',1072]]){
    icon(c,key==='sound'&&options.muted?'muted':key,x,32,active(key,key==='pin'&&options.pin),21);
  }
  line(c,1000,21,1000,42,'#194b3155');
  for(const [key,label,x] of [['previous','前一日',84],['today','今日',179],['next','后一日',274],['studio','照相馆',641],
    ['picker','月历',742],['terms','节气',829],['chronicle','通书',916],['print','存日签',1024]]){
    const col=active(key,key==='today'&&day.ymd===now.date||key==='picker'&&menuMonth);
    const wide=label.length===3;
    icon(c,key,x-(wide?36:26),711,col,18);
    words(c,label,x+11,712,20,col);
    if(!['previous','studio'].includes(key))line(c,x-(wide?53:43),700,x-(wide?53:43),722,'#194b3155');
  }
  if(pet?.active&&!pane?.studio)words(c,switchBack?'回照片':'看原画',471,712,18,active('swap'));
}
function drawScene(c,mini=small,still=false){
  c.save();
  const [x,y,w,h]=mini?[40,91,400,224]:[48,85,550,532];
  c.beginPath();c.rect(x,y,w,h);c.clip();c.translate(x,y);
  petTime=0;
  if(hasPet()){
    petTime=pet.draw(c,mini,!still&&motion()&&!pane?.studio?.editing);
    if(!mini&&pane?.studio)pane.studio.overlay(c);
  }
  else if(mini||art.index<0)art.draw(c,mini,!still&&motion());
  c.restore();
}
function page(c){
  const [x,y]=zone();
  if(pane&&!(small&&pane.studio)){renderLeaf(c);return}
  if(menuMonth){monthPage(c,x,y);return}
  leaf??=face();c.drawImage(leaf,x,y,440,616);
  c.save();c.translate(x,y);
  corner(c,hot==='peel');
  if(hot.startsWith('mark')){
    const s=press.locations(day)[+hot.slice(4)];
    if(s&&!day.selected.includes(s.key)){
      c.globalAlpha=.08;circle(c,s.x,s.y,Math.min(40,s.w*.46),red,null,0,18);
    }
  }
  c.restore();
}
function show(){
  const c=screen;
  if(tear.busy){
    scene=refresh=false;
    tear.draw(c,Date.now()*.001);effects.dirty=true;
    if(tear.busy)return;
    refresh=scene=effects.gc=true;
  }
  if(refresh){
    press.foundation(c,small?0:2,day,hasPet()?-3:art.index,hasPet()?pet.title:art.title());
    titleBar(c);page(c);effects.dirty=true;
  }
  if((scene||refresh)&&!pane?.spread&&!(small&&(menuMonth||pane&&!pane.studio))){
    drawScene(c);
    if(!refresh)effects.scene=true;
  }
  if(ring){
    if(!ring.start)ring.start=Date.now();
    const t=clamp((Date.now()-ring.start)/390);
    const [x,y]=zone();
    c.save();c.translate(x,y);
    if(effects.stroke&&!refresh){
      const s=ring.spot;
      c.beginPath();c.rect(s.x-s.w/2,s.y-23,s.w,46);c.clip();
      c.drawImage(leaf,0,0,440,616);
    }
    press.ring(c,ring.spot,t);c.restore();
    effects.dirty=true;
    if(t===1){
      const ctx=leaf.getContext();press.ring(ctx,ring.spot,1);ring=null;
      effects.gc=true;
    }
  }
  if(guideEnd&&(refresh||small&&scene))guide(c);
  if(keyboardFocus&&!pane&&!question&&(refresh||effects.stroke)){
    const focus=pageStops().find(f=>f[0]===keyboardFocus);
    if(focus){
      const [,x,y,w,h]=focus;
      box(c,x-w/2,y-h/2,w,h,2,null,green,1.45);
    }
  }
  if(question&&refresh)drawQuestion(c);
  if(refresh&&tip&&until>Date.now()){
    const w=Math.min(383,tip.length*17+42),x=small?240:866,y=small?612:604;
    box(c,x-w/2,y-18,w,36,4,'#193d2ff5','#f6deb1',1);
    words(c,tip,x,y+1,16,'#fff5dd',w-19);
  }
  scene=refresh=false;
}
function guide(c){
  const x=small?240:866,y=small?183:244;
  c.save();c.translate(x,y);
  box(c,-163,-88,326,176,3,'#fff8e8fb',green,1.4);
  box(c,-159,-84,318,168,2,null,green,.7);
  seal(c,'初',-118,-52,27,red);words(c,'翻 历 小 笺',0,-51,24,green,193,brush);
  words(c,'×',139,-63,25,red);
  line(c,-134,-29,134,-29,'#154f3660');
  for(const [i,pair] of [['撕页','捏住右下纸角，向上撕'],['缩放','拖动窗口下方任一角'],['宠物','从目录进入照相馆']].entries()){
    const y=-6+31*i;
    words(c,pair[0],-112,y,17,red);words(c,pair[1],26,y,18,green,208);
  }
  c.restore();
}
function hideGuide(){
  if(!guideEnd)return;
  guideEnd=0;book.options.guide=false;persist();refresh=true;
}
function monthView(y=day.y,m=day.m){
  if(y<1901||y>2100)return;
  keyboardFocus='';
  menuMonth={y,m};monthDays=Ledger.month(book,y,m);ring=null;leaf=face();refresh=true;
}
function monthPage(c,x,y){
  const {y:year,m}=menuMonth;
  c.save();c.translate(x,y);
  box(c,0,0,440,616,0,ivory);
  box(c,6,6,428,604,1,null,green,1.3);
  box(c,9,9,422,598,1,null,green,.6);
  words(c,'月 历',61,38,26,red,82,brush);
  words(c,'回正面',370,39,18,hot==='home'?red:green);
  line(c,23,64,417,64,green);
  const action=(id,cold=green)=>hot===id?red:cold;
  icon(c,'previous',56,94,action('backward'),24);
  icon(c,'next',384,94,action('forward'),24);
  words(c,year+' 年 '+m+' 月',213,95,23,action('years'));
  icon(c,'down',305,94,action('years'),19);
  box(c,24,120,392,32,0,green);
  [...'日一二三四五六'].forEach((v,i)=>words(c,v,52+56*i,136,18,ivory));
  box(c,24,152,392,324,0,null,'#1658387e',.9);
  for(let i=1;i<6;i++)line(c,24,152+54*i,416,152+54*i,'#16583835');
  for(let i=1;i<7;i++)line(c,24+56*i,152,24+56*i,476,'#1658382e');
  for(const d of monthDays){
    const id=d.d+monthDays[0].dow-1,x=52+56*(id%7),y=179+54*Math.floor(id/7);
    const special=d.caption||'',selected=d.ymd===day.ymd,marked=d.holiday;
    if(hot==='d'+d.d||selected)box(c,x-27,y-26,54,52,0,selected?'#1b58361c':'#9d572113');
    if(selected)circle(c,x,y,24.5,null,green,1.5,23);
    const col=selected?green:marked?!marked.work?red:green:d.dow%6===0?red:green;
    words(c,d.d,x,y-8,20,col,27,'"Times New Roman"');
    words(c,special||(d.lunar.lunarDay===1?d.lunar.monthStr:d.lunar.dayStr),x,y+10,14,special&&!selected?red:green,selected?38:49);
    if(marked)words(c,marked.work?'班':'休',x+18,y-17,10,marked.work?green:red);
    if(d.dot)circle(c,x,y+19,2,red);
    if(d.ymd===now.date&&!selected)line(c,x-7,y+21,x+7,y+21,green,1.6);
  }
  words(c,year===day.y&&m===day.m&&DayBook.holidayText(day.ymd)||press.poems[m-1].join('　'),220,500,17,'#786040',376);
  const note=DayBook.notesFor(book.notes,day)[0];
  words(c,note?DayBook.label(note)+' · '+note.text:'朱点为圈记或随记，休与班按当年安排',220,531,16,note?red:green,375);
  line(c,23,554,417,554,green,1.1);
  for(const [id,v,x] of [['notes','一日一记',91],['festivalList','岁时节日',226],['today','今日',362]])words(c,v,x,581,19,action(id));
  c.restore();
}
// 月历的方向键按周、按日移动，回车才确定日期。
function pageStops(){
  const [left,top]=zone();
  const local=(id,x,y,w,h)=>[id,left+x,top+y,w,h];
  if(menuMonth){
    const list=monthDays.map(d=>{
      const n=d.d+monthDays[0].dow-1;
      return local('d'+d.d,52+56*(n%7),179+54*Math.floor(n/7),52,50);
    });
    return [...list,local('notes',91,581,132,39),local('festivalList',226,581,130,39),local('today',362,581,91,39),
      local('home',370,39,94,36),local('backward',56,94,35,36),local('years',220,94,209,36),local('forward',384,94,35,36)];
  }
  const list=[small?local('picker',79,283,106,58):local('picker',220,49,356,52),local('notes',220,594,130,36)];
  list.push(...press.locations(day).map((s,i)=>local('mark'+i,s.x,s.y,s.w-3,s.h-2)),
    local('restore',85,594,130,36),local('peel',337,594,103,36));
  if(small)return [...list,['today',72,48,65,41],['menu',408,48,65,41],local('expand',220,317,166,124)];
  for(const [k,x] of [['today',179],['studio',641],['terms',829],['chronicle',916],['print',1024]])list.push([k,x,712,k==='studio'||k==='print'?104:80,38]);
  for(const [k,x] of [['about',668],['motion',758],['sound',839],['settings',884],['compact',929],['pin',974]])list.push([k,x,32,k==='motion'?109:42,36]);
  return list;
}
function pageKey(k){
  if(k==='tab'||k==='shiftTab'){
    const list=pageStops(),i=list.findIndex(f=>f[0]===keyboardFocus),step=k==='tab'?1:-1;
    const first=step<0?list.length-1:menuMonth&&monthDays[day.d-1]?.ymd===day.ymd?day.d-1:0;
    keyboardFocus=list[i<0?first:(i+step+list.length)%list.length][0];
    hot='';refresh=true;return true;
  }
  if(k==='enter'){
    const focus=keyboardFocus;keyboardFocus='';refresh=true;
    if(focus)click(focus);
    return true;
  }
  if(menuMonth&&/^d\d+$/.test(keyboardFocus)){
    const delta={previous:-1,next:1,up:-7,down:7}[k];
    if(delta){
      const d=new Date(menuMonth.y,menuMonth.m-1,+keyboardFocus.slice(1)+delta);
      if(d.getFullYear()>=1901&&d.getFullYear()<=2100){
        if(d.getMonth()+1!==menuMonth.m)monthView(d.getFullYear(),d.getMonth()+1);
        keyboardFocus='d'+d.getDate();refresh=true;
      }
      return true;
    }
  }
  if(keyboardFocus){keyboardFocus='';refresh=true}
  return false;
}
function point(x,y){
  const key=hitKey(x,y);if(key)return key;
  if(pane?.studio&&small)return pane.studio.point(x,y);
  if(guideEnd&&Math.abs(x-(small?240:866))<=163&&Math.abs(y-(small?183:244))<=88)return 'guide';
  if(small&&y<74)return y<28?'grab':x>=40&&x<105?'today':x>=375&&x<440?'menu':'grab';
  if(!small){
    if(y<59){
      if(y<13||y>52||x>=1094)return 'grab';
      if(x>239&&x<463)return 'phenology';
      if(x>463&&x<625&&DayBook.holidayText(day.ymd))return 'picker';
      if(x<638)return 'grab';
      return x<699?'about':x<816?'motion':x<861?'sound':x<907?'settings':x<951?'compact':x<1001?'pin':x<1050?'minimize':'close';
    }
    if(y>=689){
      if(x>=35&&x<330)return x<137?'previous':x<224?'today':'next';
      if(x>410&&x<522&&pet?.active)return 'swap';
      if(x>580&&x<1088)return x<699?'studio':x<785?'picker':x<872?'terms':x<965?'chronicle':'print';
      return '';
    }
    if(x>=48&&x<598&&y>=85&&y<617)return 'art';
  }
  const [dx,dy]=zone();x-=dx;y-=dy;
  if(x<0||x>=440||y<0||y>=616)return '';
  if(menuMonth){
    if(y<64)return x>299?'home':'';
    if(y<120)return x<100?'backward':x>340?'forward':'years';
    if(y>=152&&y<476&&x>=24&&x<416){
      const d=1+Math.floor((y-152)/54)*7+Math.floor((x-24)/56)-monthDays[0].dow;
      return d>=1&&d<=monthDays.length?'d'+d:'';
    }
    if(y>=554)return x<155?'notes':x<300?'festivalList':'today';
    if(y>512)return 'notes';
    return '';
  }
  if(y>=573)return x<155?'restore':x<285?'notes':'peel';
  if(y>=536)return x<154?'moon':x<285?'direction':'clash';
  if(y>=490){const i=Math.floor((x-60)/29.55);return i>=0&&i<12?'hour'+i:''}
  if(y>=390){
    const i=press.locations(day).findIndex(s=>Math.abs(x-s.x)<s.w/2+1&&Math.abs(y-s.y)<s.h/2+1);
    return i<0?'chronicle':'mark'+i;
  }
  if(small){
    if(y>=18&&y<242&&x>=20&&x<420)return 'art';
    if(y>=250)return x<127?(y<315?'picker':'chronicle'):x<313?'expand':'phenology';
    return 'paper';
  }
  return y<84?'picker':y<309?'date':x<154?'chronicle':'phenology';
}
function circleEntry(n){
  const spot=press.locations(day)[n];
  if(!spot)return;
  const was=day.selected.includes(spot.key),prev=day.selected;
  const next=was?prev.filter(k=>k!==spot.key):[...prev,spot.key];
  Ledger.record(book,day,next);
  if(!persist()){Ledger.record(book,day,prev);return}
  day.selected=next;
  if(!options.muted)effects.sound=was?'rub':'ink';
  art.choose(next,motion()&&!was);
  const ringPending=!!ring;
  ring=motion()&&!was?{spot,start:0}:null;
  if(!ring||!leaf)leaf=face(day,ring?prev:day.selected);
  else if(ringPending)leaf=face(day,prev);
  refresh=true;
}
function offsetDay(n){
  const d=AlmanacEngine.parseYMD(day.ymd);d.setDate(d.getDate()+n);
  return AlmanacEngine.formatYMD(d);
}
function embedded(c,draw){
  const cx=c.getContext();cx.save();cx.setTransform(c.width/440,0,0,c.height/616,0,0);
  cx.translate(20,18);draw(cx);cx.restore();
}
const tear=createTear({
  animated:motion,wake(){refresh=true},
  prepare(dir){
    const date=offsetDay(dir);
    if(!Ledger.validDate(date)){notice('可翻阅 1901 至 2100 年');return null}
    const next=Ledger.day(book,date),ready={d:next};
    if(ring){ring=null;leaf=face()}
    if(!motion())return {current:leaf,under:leaf,zone:zone(),next:ready};
    const below=ready.leaf=face(next);
    if(small){
      embedded(leaf,c=>c.drawImage(screen.canvas,40*ratio,91*ratio,400*ratio,224*ratio,0,0,400,224));
      const photo=Ledger.photo(book,next.m);
      if(photo){
        if(hasPet()&&next.m===day.m)embedded(below,c=>c.drawImage(screen.canvas,40*ratio,91*ratio,400*ratio,224*ratio,0,0,400,224));
        else{
          const tmp=createPortrait({showPainting(){scene=true}});
          try{tmp.load(photo,next.m);embedded(below,c=>tmp.draw(c,true,false));ready.pet=tmp}
          catch{embedded(below,c=>c.drawImage(screen.canvas,40*ratio,91*ratio,400*ratio,224*ratio,0,0,400,224))}
        }
      }else{
        const pic=ready.art=createVignette(press);
        pic.set(next,now.hour,next.selected);embedded(below,c=>pic.draw(c,true,false));
      }
    }
    return {current:leaf,under:below,zone:zone(),next:ready};
  },
  commit(dir,ready){switchBack=false;newDay(ready.d.ymd,ready)}
});
function turn(dir,from){
  if(tear.busy||pane||question||fileTask)return false;
  menuMonth=null;tip='';
  return tear.start(dir,from);
}
function shiftMonth(n){
  const {y,m}=menuMonth,date=new Date(y,m-1+n,1);
  monthView(date.getFullYear(),date.getMonth()+1);
}
function click(key,x=0,y=0){
  if(!key||tear.busy||fileTask)return;
  if(leafClick(key,x,y))return;
  if(key.startsWith('mark'))return circleEntry(+key.slice(4));
  if(key.startsWith('hour')){
    const i=+key.slice(4),h=day.shichen[i];
    chosenHour=chosenHour===i?null:i;
    art.hour(hour());leaf=face();
    if(!options.muted)effects.sound='rub';
    return notice(chosenHour===null?'回到此时':h.branch+'时　'+h.range+'　'+h.god);
  }
  if(/^d\d+$/.test(key)){newDay(monthDays[+key.slice(1)-1].ymd);return}
  switch(key){
    case 'menu':openLeaf('directory');break;
    case 'about':openLeaf('about',{spread:true,page:0,wall:wallEdition});hostTask('update');break;
    case 'print':openLeaf('print',{format:0,marks:false,verse:''});break;
    case 'studio':startStudio();break;
    case 'settings':openLeaf(key);hostTask('status');break;
    case 'notes':startNote();break;
    case 'years':openLeaf(key,{year:menuMonth?.y||day.y,month:menuMonth?.m||day.m});break;
    case 'festivalList':case 'terms':openLeaf(key,{year:menuMonth?.y||day.y});break;
    case 'phenology':case 'chronicle':case 'direction':case 'clash':case 'moon':openLeaf(key);break;
    case 'motion':case 'sound':case 'pin':case 'minimize':case 'close':case 'maximize':go(key);break;
    case 'expand':case 'compact':go('view');break;
    case 'today':now=today();newDay(now.date);break;
    case 'peel':case 'next':turn(1);break;
    case 'restore':case 'previous':turn(-1);break;
    case 'picker':case 'date':if(menuMonth)menuMonth=null;else monthView();break;
    case 'home':menuMonth=null;break;
    case 'backward':shiftMonth(-1);break;
    case 'forward':shiftMonth(1);break;
    case 'art':
      if(hasPet()){
        const [a,b,w]=sceneRect();
        if(motion())pet.react((x-a)*550/w,(y-b)*550/w);
      }else{
        art.cycle();
        if(!options.muted)effects.sound='paper';
      }
      break;
    case 'swap':switchBack=!switchBack;break;
    case 'random':
      if(pet?.active){
        const m=previewTheme||day.m;previewTheme=(m+Math.floor(Math.random()*11))%12+1;
        imageMonth=0;preparePet(day.m);switchBack=false;notice('试景 · '+previewTheme+' 月');
      }
      break;
    case 'guide':case 'grab':case 'paper':case 'tab':case 'shiftTab':case 'enter':break;
    default:return;
  }
  refresh=true;
}
function input(kind,x,y){
  const key=point(x,y);
  if(kind==='leave'||kind==='cancel'){
    if(kind==='cancel'){if(hold?.key==='art')pane?.studio?.drag('cancel',x,y);hold=null;tear.end(true)}
    hot='';hover=false;pet?.move(null);art.pointer(null);refresh=true;
    return;
  }
  if(kind==='move'){
    if(hot!==key||keyboardFocus){hot=key;refresh=true;keyboardFocus=''}
    if(hold){
      if(hold.key==='art'&&pane?.studio?.drag(kind,x,y))return;
      const field=fields.get(hold.key);
      if(field?.drag){
        const [a,b]=zone();field.drag(x-a,y-b);hold.dragging=true;refresh=true;return;
      }
      if(!hold.dragging&&Math.hypot(x-hold.x,y-hold.y)>5){
        hold.moved=true;
        if(hold.key==='grab'){hold.dragging=true;go('drag')}
        else if(['peel','date','expand','paper'].includes(hold.key))hold.dragging=turn(1,hold);
      }
      if(hold.dragging&&tear.busy)tear.move({x,y});
    }
    if(key==='art'){
      const [a,b,w]=sceneRect();
      const p={x:(x-a)*550/w,y:(y-b)*550/w};hover=true;
      if(hasPet())pet.move(p);
      else art.pointer({clientX:x,clientY:y,currentTarget:{getBoundingClientRect:()=>({x:a,y:b,width:w})}});
      scene=true;
    }else if(hover){hover=false;pet?.move(null);art.pointer(null)}
  }
  if(kind==='down'){
    hideGuide();hot=key;
    if(!tear.busy)hold={x,y,key,dragging:false};
    if(key==='art')pane?.studio?.drag(kind,x,y);
  }
  if(kind==='up'){
    if(hold?.key==='art')pane?.studio?.drag(kind,x,y);
    const p=hold;hold=null;
    if(p?.dragging){if(tear.busy)tear.end()}
    else if(p?.key===key&&!p.moved&&Math.hypot(x-p.x,y-p.y)<=6)click(key,x,y);
    if(p?.key?.startsWith('@'))pane?.studio?.release();
    if(p?.key==='@volume'){persist();if(!options.muted)effects.sound='ink'}
  }
  if(kind==='double'&&key==='grab'&&!small)go('maximize');
}
function clock(){
  if(pane||menuMonth||busy())return;
  const read=today(),before=now;now=read;
  if(read.date!==before.date&&day.ymd===before.date&&!menuMonth&&!busy())newDay(read.date);
  if(before.hour!==now.hour&&chosenHour===null){art.hour(now.hour);refresh=true;leaf=face()}
}
function dispatch(kind,x,y,payload){
  effects={};
  const ms=Date.now();
  if(kind==='init'){
    options=JSON.parse(payload);now=today();lastUse=ms;
    geometry(x,y);
    switchBack=!!options.original;
    const activeDate=!options.follow&&Ledger.validDate(options.date)?options.date:now.date;
    newDay(activeDate);
    if(options.index!=null&&options.date===activeDate&&!hasPet()){
      for(let i=0;i<6&&art.index!==options.index;i++)art.cycle();
    }
    if(readOnly)recoveryPrompt();
    else if(recovered)notice('已从上次保存恢复，原文件已留存',4300);
    else if(book.options.guide&&options.guide)guideEnd=ms+12500;
    if(options.notice)notice(options.notice,3000);
    tear.mute(options.muted);
  }else if(kind==='size'){
    if(payload){options={login:options.login,...JSON.parse(payload)};tear.mute(options.muted)}
    tear.reset();ring=hold=null;keyboardFocus=hot='';hover=false;
    geometry(x,y);leaf=pane&&!(small&&pane.studio)?null:face();effects.gc=true;
  }else if(kind==='state'){
    const before=options;options={login:before.login,...JSON.parse(payload)};tear.mute(options.muted);
    if(before.mode!==options.mode||!options.motion&&before.motion){
      tear.reset();hold=ring=null;
      if(!pane)leaf=face();
    }
    refresh=refresh||before.mode!==options.mode||before.motion!==options.motion||before.pin!==options.pin||before.muted!==options.muted;
  }else if(kind==='reply')leafReply(JSON.parse(payload));
  else if(kind==='prepare')prepareRender();
  else if(kind==='clock')clock();
  else if(kind==='rest'){
    hot=keyboardFocus='';hover=false;art.pointer(null);pet?.move(null);refresh=true;
  }
  else if(kind==='tick'){
    if(tear.busy||pane?.studio?.scheduled)refresh=true;
    else if(ring)effects.stroke=true;
    else if(!question&&!pane?.spread&&!(small&&(menuMonth||pane&&!pane.studio)))scene=true;
  }else if(kind==='key'){
    hideGuide();lastUse=ms;
    const key=payload.trim();
    if(leafKey(key)||!pane&&!question&&pageKey(key)){}
    else if(key==='escape'){
      if(tear.busy){tear.reset();hold=null;refresh=true}
      else if(menuMonth)click('home');else if(!small)go('view');
    }else if(menuMonth&&['previous','next'].includes(key))shiftMonth(key==='previous'?-1:1);
    else click(key);
  }else if(kind!=='trim'){
    if(['move','down','up','double'].includes(kind))lastUse=ms;
    input(kind,x,y);
  }
  if(guideEnd&&ms>=guideEnd)hideGuide();
  if(ms-lastUse>4200&&book.options.low&&!hold&&hot==='art'){hover=false;pet?.move(null);art.pointer(null)}
  if(tip&&ms>=until){tip='';refresh=true}
  if(scene||refresh||effects.stroke)show();
  const staticArt=pane?.spread||question||small&&pane&&!pane.studio||(hasPet()?!petTime:art.quiet||!small&&art.index>=0);
  let delay=tear.active||ring?16:tear.busy||small&&menuMonth?0:
    motion()&&!staticArt?(hasPet()?Math.max(26,petTime):hover?42:110):0;
  if(pane?.studio?.scheduled)delay=22;
  if(guideEnd||tip)delay=delay?Math.min(delay,200):200;
  const cursor=hold?.dragging?'hold':fields.get(hot)?.cursor||(hot==='grab'||pane?.studio&&hot==='art'&&!small?'grab':hot==='peel'?'tear':hot.startsWith('mark')?'pen':hot&&hot!=='paper'?'point':'plain');
  return JSON.stringify({...effects,delay,cursor,pane:pane?.name||(question?'prompt':menuMonth?'picker':undefined),changed:leaveNote(),busy:!!busy(),follow:day.ymd===now.date,date:day.ymd,original:switchBack,index:art.index,
    selectedMonth:menuMonth?.m,selectedYear:menuMonth?.y,volume:book.options.volume,low:book.options.low,
    rest:!delay&&!menuMonth&&!pane&&!question&&!fileTask&&!readOnly&&!hold&&!keyboardFocus&&!tear.busy&&!previewTheme&&chosenHour===null&&(book.options.low||!options.motion),
    album:!!pet?.active,edgeChoice:book.options.edge});
}
