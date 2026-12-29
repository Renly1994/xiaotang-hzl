// 一日一记、桌面偏好和历册备份。
const repeats=['once','solar','lunar'],repeatWords=['仅当天','每年公历','每年农历'];
function writeLeaf(c){
  if(pane.name==='directory'){
    heading(c,'目 录');
    const commands=[
      ['picker','月历','查日子 · 看休班'],['studio','照相馆','照片 · 宠物 · 年历'],
      ['notes','一日一记','随记 · 生日 · 纪念日'],['terms','二十四节气','四时物候'],
      ['chronicle','通书','宜忌与方位'],['print','存日签','留作纪念'],
      ['settings','设置与备份','声音 · 动效 · 贴边'],['about','关于与支持','检查更新 · 感谢墙']
    ];
    for(const [i,[id,s,hint]] of commands.entries()){
      const y=103+i*55;
      label(c,s,38,y,147,20,hot==='@'+id?red:green,'left',true);
      label(c,hint,183,y,190,16,soft);
      icon(c,'next',386,y,hot==='@'+id?red:soft,15);
      hit(id,220,y,385,52,()=>navigate(id));rule(c,y+27);
    }
    if(pet?.active)foot(c,[switchBack?'回照片':'看原画',()=>navigate('swap')],['展开全卷',()=>navigate('expand'),'accent']);
    else foot(c,['展开全卷',()=>navigate('expand'),'accent']);
    return;
  }
  if(pane.name==='settings')return preferences(c);
  if(pane.name==='allNotes')return allNotes(c);
  notes(c);
}
function preferences(c){
  heading(c,'设置与备份');
  const o=book.options;
  const toggle=(id,s,y,on,run)=>{
    label(c,s,32,y,130,19,green,'left',true);
    action(c,id,on?'已开启':'已关闭',364,y,90,run,on?'circle':'soft',17,32);
  };
  toggle('startup','开机启动',97,options.login,()=>hostTask('login',{value:!options.login}));
  rule(c,123);
  toggle('power','省电模式',147,o.low,()=>{
    o.low=!o.low;if(!persist())o.low=!o.low;
    lastUse=Date.now();scene=true;
  });
  label(c,'静置约 15 秒释放内存，移入时唤醒。',33,182,370,16,soft);rule(c,204);
  toggle('motion','画面动效',231,options.motion,()=>go('motion'));rule(c,257);
  toggle('audio','声音',284,!options.muted,()=>go('sound'));
  range(c,'volume',284,0,100,o.volume,v=>{o.volume=v},97,135);
  label(c,o.volume+'%',249,284,52,16,brown);
  rule(c,310);label(c,'贴边收起',32,338,90,18,green,'left',true);
  const edges=['auto','top','left','right','off'];
  group(c,'edge',['自动','上','左','右','关'],edges.indexOf(o.edge),338,i=>{
    const old=o.edge;o.edge=edges[i];if(persist())hostTask('edge',{value:o.edge});else o.edge=old;
  },127,288,'circle',17,32);
  label(c,'自动时优先上收，拖到桌面中间可解除贴边。',33,373,374,16,soft);rule(c,395);
  action(c,'resetWindow','恢复默认大小和位置',220,421,295,()=>hostTask('position'),'soft');rule(c,445);
  label(c,'本机历册',32,473,94,18,green,'left',true);
  action(c,'backup','导出备份',211,473,124,()=>{if(persist())fileRequest('backup',{name:'画中历-'+day.ymd+'.ssbook'})},'line',17);
  action(c,'recover','恢复备份',349,473,114,()=>fileRequest('restore'),'',17);
  paragraph(c,'含相册、草稿、圈记、记事及显示偏好。备份含个人照片，请妥善保管。',510,{size:16,spacing:21});
  foot(c,['历法说明',()=>openLeaf('methods',{back:'settings'})],['关于与更新',()=>navigate('about'),'accent']);
}
let restorePending=null;
function recoveryPrompt(){
  confirmPaper('历册暂时只读','本机历册无法正常读取，原文件未改动。可选一份备份恢复，或留存旧文件后新建。',[
    ['先只读'],['新建历册',()=>confirmPaper('新建空白历册？','旧文件和照片保留在本机。新历册不含原来的圈记与相册。',[
      ['取消'],['留存并新建',()=>installBook(Ledger.blank()),'primary']])],
    ['恢复备份',()=>fileRequest('restore'),'primary']
  ]);
}
function installBook(b){
  if(!(readOnly?_recover(JSON.stringify(b),true):_save(JSON.stringify(b)))){
    notice('写入失败，原历册已保留');return;
  }
  book=b;readOnly=false;
  hostTask('edge',{value:b.options.edge});switchBack=false;previewTheme=0;imageMonth=0;
  closePane();newDay(day.ymd);notice('历册已载入');
}
function restoreBook(value){
  let b;
  try{b=Ledger.check(value)}catch{notice('备份内容不完整，已保留原历册');return}
  const stats=Object.keys(b.marks).length+' 天圈记、'+b.notes.length+' 条记事、'+Object.keys(b.albums).length+' 本相册';
  confirmPaper('恢复这份历册？','备份有 '+stats+'。恢复后将替换本机历册。',[['取消'],['确认恢复',()=>{
    restorePending=b;fileRequest('applyBackup');
  },'primary']]);
}
function startNote(n=null){
  openLeaf('notes',{date:n?.date||day.ymd,text:n?.text||'',kind:n?.kind||0,repeat:n?.repeat||'once',origin:n});
}
function memoChange(key,value){
  if(pane[key]!==value){pane[key]=value;pane.changed=true}
}
function saveMemo(){
  const {date,text,kind,repeat,origin}=pane;
  if(!text.trim()){notice('先写下想记住的事');return false}
  if(!Ledger.validDate(date)){notice('日期请按 2027-01-01 填写');return false}
  const previous=book.notes;
  const next={...origin,...DayBook.note(date,text,kind,repeat)};
  book.notes=origin?previous.map(n=>n===origin?next:n):previous.concat(next);
  if(!persist()){book.notes=previous;return false}
  pane.changed=false;day=Ledger.day(book,day.ymd);
  if(!options.muted)effects.sound='ink';
  return true;
}
function dayField(c,id,v,x,y,w,change){
  field(c,id,v,'年-月-日',x,y,w,34,10,value=>{
    const s=value.trim().replaceAll('/','-').replace(/^(\d{4})(\d\d)(\d\d)$/,'$1-$2-$3');
    if(!s||Ledger.validDate(s))change(s);
    else notice('请填写有效日期，如 2027-01-01');
  });
}
function row(c,index,n,s,y){
  const a='@row'+index,col=hot===a?red:green;
  if(hot===a)box(c,27,y-18,386,36,0,'#843c1410');
  label(c,s,34,y,98,16,soft);label(c,n.text.replaceAll('\n',' '),139,y,244,18,col);
  icon(c,'next',401,y,col,16);rule(c,y+21);
  hit('row'+index,220,y,388,41,()=>safeLeave(()=>startNote(n)));
}
function notes(c){
  heading(c,pane.origin?'改随记':'一日一记');
  const {origin,date,kind,repeat,text}=pane;
  dayField(c,'memoDate',date,30,81,138,v=>memoChange('date',v||day.ymd));
  const d=E.getDayData(date);
  label(c,d.lunar.monthStr+d.lunar.dayStr+'　'+d.weekday,401,99,208,18,brown,'right');
  field(c,'memo',text,'写一件小事，或给生日留个日子',30,128,380,101,80,v=>memoChange('text',v),true);
  group(c,'kind',DayBook.types,kind,256,i=>{
    memoChange('kind',i);
    if(!origin&&repeat==='once'&&(i===1||i===2))memoChange('repeat','solar');
  });rule(c,279);
  group(c,'repeat',repeatWords,repeats.indexOf(repeat),304,i=>memoChange('repeat',repeats[i]));rule(c,328);
  const hint=repeat==='once'?'只存在本机，月历上会留一颗朱点。':repeat==='lunar'?'按农历重复，缺闰月用平月，缺日取月末。':'按公历重复，遇到 2 月 29 日取当年月末。';
  label(c,hint,33,350,369,16,soft);
  label(c,'这一天',34,386,116,20,red,'left',true);
  action(c,'all','全部记事 〉',343,386,136,()=>safeLeave(()=>openLeaf('allNotes',{query:'',page:0})),'',17);
  line(c,26,406,414,406,green);
  const todays=DayBook.notesFor(book.notes,d);
  const keys=book.marks[date]?.keys||[];
  let y=432;
  if(keys.length){label(c,'圈记　'+keys.join('  '),33,y,374,16,soft);y+=40}
  for(const [i,n] of todays.entries()){
    if(y>526)break;
    row(c,i,n,n.repeat==='once'?DayBook.label(n):repeatWords[repeats.indexOf(n.repeat)],y);y+=43;
  }
  if(!todays.length){
    if(!keys.length){label(c,'还没有随记。',34,y,360,17,soft);y+=39}
    pane.upcoming??=Ledger.upcoming(book,day,2).filter(a=>a.days>0);
    for(const [i,a] of pane.upcoming.entries()){
      if(y>526)break;
      row(c,i,a.n,a.days+' 天后',y);y+=42;
    }
  }
  const remove=()=>confirmPaper('删除这条记事？',origin.repeat==='once'?origin.text:'这是每年重复的记事，删除后所有年份的标记都会一起移除。',[['取消'],['确认删除',()=>{
    const old=book.notes;book.notes=old.filter(n=>n!==origin);
    if(!persist()){book.notes=old;return}
    closePane();newDay(day.ymd);notice('记事已删除');
  },'primary']]);
  foot(c,[origin?'删除这条':'回历页',origin?remove:()=>navigate('home'),'soft'],[origin?'保存修改':'保存随记',()=>{
    if(saveMemo()){closePane();newDay(date);notice('已记在 '+date)}
  },'primary']);
}
function allNotes(c){
  heading(c,'我的记事',()=>startNote(),'回随记');
  field(c,'find',pane.query,'按内容查找',31,85,378,37,40,v=>{pane.query=v.trim();pane.page=0});
  const list=book.notes.filter(n=>n.text.includes(pane.query)).sort((a,b)=>b.date.localeCompare(a.date));
  list.slice(pane.page*9,pane.page*9+9).forEach((n,i)=>row(c,i,n,n.date,160+43*i));
  if(!list.length)words(c,pane.query?'没有相符的记事':'还没有记事',220,260,19,soft);
  foot(c,['上一页',pane.page?()=>pane.page--:null],['写一条',()=>startNote(),'primary'],['下一页',list.length>(pane.page+1)*9?()=>pane.page++:null]);
}
