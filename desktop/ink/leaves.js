// 原生书页共用一套版心和命中区域，缩放时文字、按钮与指针使用同一组坐标。
const brown='#785536',hairline='#73572d58',soft='#795d42',jade='#154c36a5';
const E=AlmanacEngine;
let pane=null,question=null,fields=new Map(),focusField='',keyboardFocus='',fileTask='';
const hostTask=(op,extra={})=>{effects.request={op,...extra}};
const leaveNote=()=>!!(pane?.changed||pane?.studio?.changed);
function label(c,s,x,y,w=383,size=18,color=green,align='left',bold=false){
  c.save();c.fillStyle=color;c.font=(bold?'bold ':'')+size+'px '+kai;c.textAlign=align;c.textBaseline='middle';
  c.fillText(String(s),x,y,w);c.restore();
}
function wrap(s,n){
  const rows=[];
  for(const paragraph of s.split('\n')){
    let row='',length=0;
    for(const ch of paragraph){
      const space=ch.charCodeAt(0)<128?.55:1;
      if(length+space>n&&row&&!/[》。，、”）！]/.test(ch)){rows.push(row);row='';length=0}
      row+=ch;length+=space;
    }
    rows.push(row);
  }
  return rows;
}
function paragraph(c,s,y,{x=31,w=378,size=17,color=brown,spacing=27,lines=20}={}){
  const text=wrap(s,w/size);
  text.slice(0,lines).forEach((v,i)=>label(c,v+(i===lines-1&&text.length>lines?'…':''),x,y+i*spacing,w,size,color));
  return y+spacing*Math.min(lines,text.length);
}
function hit(id,x,y,w,h,run,drag,cursor='point'){
  if(!run&&!drag)return;
  fields.set('@'+id,{x:x-w/2,y:y-h/2,w,h,run,drag,cursor});
}
function hitKey(x,y){
  if(!pane&&!question||!question&&pane?.studio&&small)return null;
  const [a,b]=zone();
  for(const [k,f] of fields)if(x>=a+f.x&&x<a+f.x+f.w&&y>=b+f.y&&y<b+f.y+f.h)return k;
  return question||pane?.spread&&x>=29&&x<1093&&y>=69&&y<687||pane&&x>=a&&x<a+440&&y>=b&&y<b+616?'paper':null;
}
function action(c,id,s,x,y,w,run,style='',size=18,h=36){
  const hover=hot==='@'+id||keyboardFocus==='@'+id;
  let tone=hover||style==='accent'||style==='circle'||style==='line'?red:style==='soft'?soft:green;
  if(!run)tone='#72694b88';
  if(style==='primary'||style==='selected'){
    const color=run?(hover?'#8d2518':style==='primary'?red:green):'#88735265';
    box(c,x-w/2+1,y-h/2,w-2,h,1,color);
    if(style==='primary')box(c,x-w/2+4,y-h/2+3,w-8,h-6,0,null,'#f4d5a1',.8);
    tone=ivory;
  }else{
    if(hover&&run)box(c,x-w/2+1,y-h/2+1,w-2,h-2,1,'#b3311b0c');
    if(style==='circle'){
      c.save();c.translate(x,y);c.rotate(-.056);
      circle(c,0,0,Math.min(w*.46,size*(s.length+.9)*.5+3),null,tone,1.25,h*.46);c.restore();
    }
    if(style==='line')box(c,x-w/2+2,y-h/2+1,w-4,h-2,0,null,tone,1.1);
  }
  words(c,s,x,y+1,size,tone,w-7);
  hit(id,x,y,w,h,run);
}
function rule(c,y){line(c,26,y,414,y,hairline,.8)}
function heading(c,s,back,prev='回正面'){
  words(c,'◇',37,38,16,red);
  const w=Math.min(230,Math.max(54,s.length*24));
  words(c,s,56+w/2,38,25,red,w,brush);
  words(c,'◇',69+w,38,16,red);
  action(c,'back','〈 '+prev,367,38,98,back||(()=>navigate('home')),'',17);
  for(const y of [65,68])line(c,26,y,414,y,green,y===68?1.1:.65);
}
function foot(c,...buttons){
  const w=384/buttons.length;
  line(c,26,550,414,550,green);line(c,26,553,414,553,green,.7);
  buttons.forEach(([s,fn,style],i)=>{
    if(i)line(c,28+w*i,570,28+w*i,594,hairline);
    action(c,'foot'+i,s,28+w*(i+.5),582,w-4,fn,style,buttons.length>3?16:18,38);
  });
}
function group(c,id,labels,index,y,change,x=26,w=388,ink='circle',size=18,h=35){
  const step=w/labels.length;
  labels.forEach((s,i)=>action(c,id+i,s,x+step*(i+.5),y,step-1,()=>change(i),i===index?ink:'',size,h));
}
function range(c,id,y,a,b,n,change,x=45,w=350){
  const set=v=>change(Math.round(a+clamp((v-x)/w)*(b-a)));
  const p=x+w*(n-a)/(b-a);
  line(c,x,y,x+w,y,'#5a57404d',5);line(c,x,y,p,y,green,5);
  circle(c,p,y,7,hot==='@'+id?red:green,ivory,.7);
  hit(id,x+w/2,y,w+20,33,set,set,'grab');
}
function field(c,id,text,hint,x,y,w,h,limit,set,multi=false){
  box(c,x,y,w,h,0,'#fff9ea80',multi?hairline:null);
  line(c,x,y+h,x+w,y+h,hot==='@'+id?red:jade);
  if(multi)paragraph(c,text||hint,y+17,{x:x+7,w:w-14,size:17,spacing:22,lines:Math.floor(h/22),color:text?green:soft});
  else label(c,text||hint,x+6,y+h/2+1,w-12,18,text?green:soft);
  hit(id,x+w/2,y+h/2,w,h,()=>{
    focusField='@'+id;
    const [a,b]=zone();
    hostTask('input',{x:a+x,y:b+y,w,h,text,limit,multi});
  },null,'pen');
  fields.get('@'+id).edit=set;
}
function confirmPaper(title,message,buttons){
  question={title,message,buttons};keyboardFocus='';refresh=true;
}
function drawQuestion(c){
  fields.clear();
  c.save();c.translate(...zone().slice(0,2));
  box(c,-10,-8,460,632,1,'#251a1066');
  box(c,22,168,396,266,1,ivory,green,1.8);box(c,27,173,386,256,0,null,green,.7);
  words(c,question.title,220,212,23,red,342);
  line(c,48,236,392,236,hairline);
  paragraph(c,question.message,267,{x:49,w:340,spacing:26,lines:4});
  const step=354/question.buttons.length;
  question.buttons.forEach(([s,fn,col],i)=>action(c,'answer'+i,s,43+step*(i+.5),389,step-4,()=>{
    question=null;fn?.();
  },col,17,38));
  c.restore();
}
function closePane(){
  const restore=!!pane?.studio;
  if(restore)pane.studio.close();
  fields.clear();pane=question=null;focusField=keyboardFocus='';tip='';
  if(restore){imageMonth=0;preparePet(day.m)}
  effects.gc=true;refresh=scene=true;
}
function safeLeave(next){
  if(fileTask){notice('正在处理文件，请稍候');return}
  if(!leaveNote()){next();return}
  if(pane.studio){pane.studio.leave(next);return}
  confirmPaper('还有随记没有保存','保存后可在这一天的历页和月历中找回。',[['继续写'],['舍弃',next],['保存',()=>{if(saveMemo())next()},'primary']]);
}
function navigate(key){
  safeLeave(()=>{
    if(pane)closePane();
    menuMonth=null;
    if(!leaf)leaf=face();
    if(key==='home'){clock();refresh=true}
    else if(key==='quit')go('exit');
    else if(key==='compact')go('view');
    else click(key);
  });
}
function openLeaf(name,state={}){
  pane={name,...state};menuMonth=ring=null;keyboardFocus='';tip='';
  leaf=null;refresh=scene=effects.gc=true;
  if(small&&!['terms','years','festivalList','phenology','winters','moon','direction','clash','chronicle','methods','directory'].includes(name))go('view');
  if(!options.muted)effects.sound='paper';
}
function renderLeaf(c){
  fields.clear();
  const [x,y]=zone();
  c.save();c.translate(x,y);
  press.paper(c);
  if(pane.studio)pane.studio.draw(c);
  else if(pane.name==='print')printLeaf(c);
  else if(pane.name==='about')creditsLeaf(c);
  else if(['settings','notes','allNotes','directory'].includes(pane.name))writeLeaf(c);
  else readLeaf(c);
  if(keyboardFocus&&fields.has(keyboardFocus)){
    const f=fields.get(keyboardFocus);box(c,f.x+1,f.y+1,f.w-2,f.h-2,1,null,red,1);
  }
  c.restore();
}
function leafClick(key,x,y){
  if(key.startsWith('@')){
    const [a,b]=zone();
    fields.get(key)?.run?.(x-a,y-b);
    refresh=true;return true;
  }
  if(question)return true;
  if(!pane)return false;
  if(pane.studio&&pane.studio.click(key,x,y))return true;
  if(key==='art'&&!pane.spread)return false;
  if(['','paper','grab','pin','motion','sound','close','minimize','maximize'].includes(key))return false;
  if(key==='menu'){go('menu');return true}
  if(key==='escape')key='home';
  navigate(key===pane.name?'home':key);
  return true;
}
function leafKey(k){
  if(!pane&&!question)return false;
  if(k==='escape'&&small&&pane?.studio&&!question){go('view');return true}
  if(k==='escape'&&question){question=null;refresh=true;return true}
  if(['tab','shiftTab','up','down'].includes(k)){
    const list=[...fields.keys()],i=list.indexOf(keyboardFocus),step=k==='tab'||k==='down'?1:-1;
    keyboardFocus=list[i<0?(step===1?0:list.length-1):(i+step+list.length)%list.length]||'';refresh=true;return true;
  }
  if(k==='enter'){
    const f=fields.get(keyboardFocus);
    if(f)f.run?.(f.x+f.w/2,f.y+f.h/2);
    keyboardFocus='';refresh=true;return true;
  }
  if(k==='quit'&&!question){navigate('quit');return true}
  if(question)return true;
  if(k==='escape'&&fields.has('@back')){fields.get('@back').run();refresh=true;return true}
  if(k==='previous'||k==='next'){
    const id=k==='previous'?'@prev':'@next';
    if(fields.has(id))fields.get(id).run();
    refresh=true;return true;
  }
  return false;
}
function leafReply({op,value,cancel}){
  refresh=true;
  if(op==='input'){
    const f=fields.get(focusField);focusField='';
    if(!cancel)f?.edit?.(value);
  }else if(op==='status'){
    options.login=value;
  }else if(op==='wall'||op==='update')creditsReply(op,value);
  else if(op==='copied')notice(value?'提示词已复制':'复制失败，请重试');
  else if(op==='position')notice('已恢复默认大小和位置');
  else{
    if(op==='export'){delete globalThis._output;exportDraw=null}
    fileTask='';
    if(cancel)return;
    if(!value||value.error){
      if(op==='applyBackup')restorePending=null;
      notice(value?.error||'处理失败，请检查文件和存储空间',3200);return;
    }
    if(op==='image')pane?.studio?.importPhoto(value);
    if(op==='restore')restoreBook(value);
    if(op==='applyBackup'){const b=restorePending;restorePending=null;if(b)installBook(b)}
    if(op==='export'||op==='backup')notice(op==='backup'?'备份已保存':'图片已保存');
  }
}
function fileRequest(op,extra={}){
  if(fileTask)return;
  fileTask=op;hostTask(op,extra);
}
