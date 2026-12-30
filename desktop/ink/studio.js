// 装裱时只取当前底片。预览缩回桌面后仍然用同一个相册和一组图层。
function startStudio(){
  const P=PetLayers,dup=v=>v&&JSON.parse(JSON.stringify(v));
  const album=book.albums[book.active],month=day.m,keys=[0,month];
  const loaded=keys.map(k=>dup(album.drafts[k]||album.slots[k]));
  const dirty=new Set(keys.filter(k=>album.drafts[k]));
  let slot=album.drafts[month]?1:album.drafts[0]?0:album.slots[month]?1:0;
  let part='main',section='main',fit='',pick=null,style=0,output=0,target='',year=day.y;
  let start,trace,fieldData,thumbs,drawIndex=0,scheduled=false,profile;
  let oldOriginal=switchBack,oldTheme=previewTheme;
  pet=createPortrait({showPainting(){scene=true}});
  loaded[0]??=pet.sampleData();
  const current=()=>loaded[slot],member=()=>current()[part];
  const key=()=>keys[slot];
  const tool=()=>['moves','fine'].includes(section);
  function load(keep=false){
    switchBack=false;previewTheme=0;
    if(!keep){inkDesk.layers=null;part=part==='alt'&&current().alt?part:'main'}
    try{pet.load(current(),month,null,part)}
    catch{
      part='main';loaded[slot]=pet.sampleData();pet.load(current(),month);
      notice('底片读取失败，暂时展示样片');
    }
    scene=refresh=true;
  }
  function draft(){
    if(!dirty.size)return true;
    const old=album.drafts;album.drafts={...old};
    for(const i of dirty)album.drafts[i]=dup(loaded[keys.indexOf(i)]);
    if(persist())return true;
    album.drafts=old;return false;
  }
  function touch(draw=true,drag=false){
    if(drag)inkDesk.layers??=new Map();fieldData=null;
    dirty.add(key());
    if(!drag)draft();
    if(draw)load(drag);
  }
  function change(name,value){
    if(current()[name]===value)return;
    current()[name]=value;touch();
  }
  function sectionTo(name){
    fit='';pick=trace=start=null;section=name;
    thumbs=null;drawIndex=0;scheduled=false;
    if(!tool())part='main';
    inkDesk.layers=null;load();
    if(name==='samples'||name==='themes'||name==='import')scheduled=true;
    effects.gc=true;
  }
  function leave(next){
    confirmPaper('照片还没有用到日历','保留草稿后，原来的照片会继续显示，下次进入相馆可接着调整。',[['继续编辑'],['舍弃修改',()=>{
      const old=album.drafts;album.drafts={...old};for(const i of dirty)delete album.drafts[i];
      if(persist()){dirty.clear();next()}else album.drafts=old;
    }],['保留草稿',()=>{if(draft()){dirty.clear();next()}},'primary']]);
  }
  function close(){
    inkDesk.limit=inkDesk.layers=null;
    switchBack=oldOriginal;previewTheme=oldTheme;
    imageMonth=0;
  }
  function apply(remove=false){
    const k=key(),slots=album.slots,drafts=album.drafts;
    album.slots={...slots};album.drafts={...drafts};delete album.drafts[k];
    if(remove)delete album.slots[k];else album.slots[k]=dup(current());
    if(!persist()){album.slots=slots;album.drafts=drafts;return}
    dirty.clear();oldOriginal=false;oldTheme=0;
    closePane();newDay(day.ymd);hostTask('compact');
    notice(remove?'照片已移除':!k&&album.slots[month]?'通用照已保存，本月沿用专属照':'照片已装裱');
  }
  function remove(){
    confirmPaper('移除照片？',key()?'将移除本月专属照，改用通用照或日历原画。':'所有没有专属照片的月份都会恢复日历原画。',[['取消'],['确认移除',()=>apply(true),'primary']]);
  }
  function preview(){
    if(!options.motion){notice('请先开启动效');return}
    if(current().effect===2)change('effect',3);
    fit='';pick=null;lastUse=Date.now();pet.react();scene=true;
  }
  function shuffle(){
    const d=current(),n=d.theme>0?d.theme:month;
    d.theme=1+(n+Math.floor(Math.random()*11))%12;d.tone=0;touch();
  }
  function showName(c){
    const d=current(),isDemo=!d.main.blob;
    const a=isDemo?pet.captions[d.main.preset]:d.main.cut?'透明主体':'完整画面';
    label(c,a,104,172,135,18,green,'left',true);
    const img=thumb('cover',()=>pet.photo.main.img);
    if(img){
      const w=53,h=53,r=Math.min(w/img.width,h/img.height);
      box(c,31,144,57,57,0,'#ecdbb963',jade,1);
      c.drawImage(img,59-img.width*r/2,173-img.height*r/2,img.width*r,img.height*r);
    }
    action(c,'import',isDemo?'上传照片':'更换照片',334,174,134,()=>sectionTo('import'),'line',18,36);
    rule(c,211);
  }
  function main(c){
    const d=current(),p=d.main,automatic=!p.blob,artwork=Silk.pets[p.preset];
    group(c,'slot',['通用照片',month+' 月专属'],slot,105,i=>{
      if(i===slot)return;
      slot=i;loaded[i]??=dup(loaded[0]);sectionTo('main');
    },26,198,'selected',17,33);
    action(c,'profiles','我的相册',284,105,100,()=>{
      safeLeave(()=>{closePane();startStudio();pane.studio.profiles()});
    },'soft',16);
    action(c,'samples','样片册',375,105,78,()=>sectionTo('samples'),'soft',16);
    rule(c,132);showName(c);
    label(c,'小名',32,242,47,17,brown);
    field(c,'petName',d.name,'名字',78,224,112,33,8,v=>change('name',v.trim()));
    label(c,'题字',210,242,47,17,brown);
    field(c,'petVerse',d.verse,'留空可隐藏',252,224,155,33,10,v=>change('verse',v.trim()));
    rule(c,273);
    if(p.cut){
      label(c,'布景',32,305,45,17,brown);
      action(c,'follow','随月换景',135,305,107,()=>{if(d.theme<0)d.tone=0;change('theme',0)},d.theme===0?'circle':'',17);
      const title=d.theme<0?'影棚':(d.theme||month)+'月 · '+pet.sceneNames(d)[(d.theme||month)-1];
      action(c,'themes',title+' 〉',306,305,201,()=>sectionTo('themes'),'accent',17);
    }else{
      label(c,'取景',32,305,45,17,brown);
      group(c,'frame',['完整照片','铺满画框'],p.full?0:1,305,i=>{p.full=!i;p.zoom=1;p.x=p.y=0;touch()},86,315);
    }
    rule(c,336);
    label(c,automatic?'动作':'互动',32,368,46,17,brown);
    if(automatic)group(c,'sway',artwork?['关','小憩','听声',artwork.tail?'摆尾':'动耳']:['关','歪头','点头','蹭蹭'],P.sway(p),368,i=>{
      p.sway=i;touch();if(i)preview();
    },78,330,'circle',17);
    else{
      action(c,'moves','分层动作 〉',158,368,145,()=>sectionTo('moves'),'accent');
      action(c,'altPhoto',d.alt?'调整互动照 〉':'＋ 互动照',325,368,153,()=>{if(d.alt){part='alt';sectionTo('fine')}else upload('alt')},'',17);
    }
    rule(c,398);
    action(c,'fine','精细调整 〉',107,429,156,()=>sectionTo('fine'),'',18);
    action(c,'try','试动作',254,429,90,preview,'accent',17);
    if(p.cut)action(c,'random','换一景',363,429,90,shuffle,'soft',17);
    else action(c,'eyes','标双眼',363,429,91,()=>{sectionTo('fine');pick=[]},'soft',17);
    rule(c,458);
    label(c,dirty.has(key())?'草稿 · '+album.label:'相册 · '+album.label,31,482,191,16,brown);
    action(c,'year','导出年历 〉',341,482,143,()=>sectionTo('year'),'',16);
    words(c,pane.warn||'拖动画中照片调整位置，轻点试动作',220,523,16,soft,372);
    foot(c,['移除照片',album.slots[key()]?remove:null,'soft'],['小窗预览',()=>go('view')],['用到日历',()=>apply(),'primary']);
  }
  function thumb(id,get){
    thumbs??=new Map();
    if(thumbs.has(id))return thumbs.get(id);
    const prev=inkDesk.limit;inkDesk.limit=185;
    const image=get();
    if(!image?.width){inkDesk.limit=prev;return}
    const k=Math.min(1,125/Math.max(image.width,image.height));
    const out=Cut.canvas(image.width,image.height,k);
    out.drawImage(image,0,0);inkDesk.limit=prev;thumbs.set(id,out.canvas);return out.canvas;
  }
  function roll(c,samples){
    const d=current(),presets=[6,8,9,7,10,4,5,0,1,2,3];
    const n=samples?11:12,top=samples?93:139,h=samples?108:94;
    if(!samples){
      const style=pet.onSilk(d);
      const choices=[['绢本',true],['年画',false],['影棚',null]];
      group(c,'media',choices.map(v=>v[0]),d.theme<0?2:style?0:1,103,i=>{
        d.silk=!!choices[i][1];d.theme=i===2?-1:Math.max(0,d.theme);d.tone=0;
        touch();sectionTo(i===2?'main':'themes');
      },26,383,'selected',17,33);
    }
    thumbs??=new Map();
    if(drawIndex<n){
      const id=drawIndex++,next=samples?pet.sampleData(presets[id]):{...d,theme:id+1,tone:d.theme<0?0:d.tone};
      const board=Cut.canvas(550,308,.36);
      const tiny=createPortrait({showPainting(){}});
      inkDesk.limit=244;
      try{tiny.load(next,month);tiny.staticPrint(board,true);thumbs.set(id,board.canvas)}
      catch{notice('有一幅底片读取失败')}
      finally{inkDesk.limit=null}
    }
    scheduled=drawIndex<n;
    for(let i=0;i<n;i++){
      const x=92+i%3*128,y=top+Math.floor(i/3)*h;
      const on=samples?d.main.preset===presets[i]:d.theme===i+1;
      box(c,x-59,y,118,h-7,0,'#e5d4af52',on?red:hairline,on?1.6:.8);
      const cv=thumbs.get(i);
      if(cv)c.drawImage(cv,x-54,y+5,108,h-39);
      words(c,samples?pet.captions[presets[i]]:(i+1)+' '+pet.sceneNames(d)[i],x,y+h-22,15,on||hot==='@sample'+i?red:green,108);
      hit('sample'+i,x,y+h/2-4,121,h-6,()=>{
        if(samples)loaded[slot]=pet.sampleData(presets[i]);
        else{if(d.theme<0)d.tone=0;d.theme=i+1}
        touch(false);sectionTo('main');if(options.motion)preview();
      });
    }
    if(samples){
      words(c,'自家',347,top+3*h+34,18,soft);words(c,'毛孩子 ＋',347,top+3*h+64,17,red);
      hit('own',347,top+3*h+47,112,96,()=>sectionTo('import'));
    }
    words(c,samples?'轻点样片，试试它的小动作':'选一张固定布景，或让画面跟着月份走',220,531,15,soft);
    foot(c,['返回相馆',()=>sectionTo('main')],samples?['上传照片',()=>sectionTo('import'),'primary']:['随月换景',()=>{change('theme',0);sectionTo('main')},'primary']);
  }
  function guide(c){
    scheduled=false;
    words(c,'JPG  ·  PNG  ·  WebP　　每张不超过 32 MB',220,101,17,brown,370);
    for(let i=0;i<2;i++){
      const x=124+i*192;
      const image=thumb('demo'+i,()=>{
        const a=Cut.canvas(200,100);
        let img=new Image();
        if(i){img.src=style?'huachuang':'juan12';a.drawImage(img,0,0,200,115)}
        else {
          box(a,0,0,200,100,0,'#f3e8cd');
          for(let row=0;row<10;row++)for(let col=row%2;col<20;col+=2)box(a,col*10,row*10,10,10,0,'#dcd1b8');
        }
        img=new Image();img.src=style?'huamao':'mianmao';
        const w=97*img.width/img.height;
        a.drawImage(img,101-w/2,2,w,97);return a.canvas;
      });
      c.drawImage(image,x-87,130,174,87);
      box(c,x-90,127,180,125,0,null,i===output?red:hairline,i===output?1.7:1);
      words(c,i?'完整画面':'透明主体',x,235,17,output===i?red:green);
      hit('output'+i,x,190,180,126,()=>output=i);
    }
    paragraph(c,output?'普通照片或插画保留原背景，可显示全图或铺满画框。':'透明 PNG 或 WebP 可换绢本、年画或影棚。白底和方格背景会保留。',279,{size:16,spacing:22});
    rule(c,326);label(c,'画风',31,352,55,17,brown);
    group(c,'style',['绢本工笔','彩印年画'],style,352,i=>{style=i;thumbs=null},95,312);
    paragraph(c,'将提示词与一张清晰宠物照交给生图工具，花纹复杂可补侧面照。选透明主体时请开启透明背景，下载 PNG 原图。',393,{size:16,spacing:23});
    paragraph(c,'想让它摇头？在分层动作里手描轮廓，或另备一张与身体同尺寸的透明头层。',464,{size:16,spacing:22,color:green});
    words(c,'原照只在本机处理，应用前可预览小窗',220,528,16,red,372);
    foot(c,['复制提示词',()=>hostTask('copy',{value:petPrompt(style,output)})],['选择图片',()=>upload('main'),'primary']);
  }
  function upload(k){target=k;fileRequest('image')}
  function importPhoto({blob,mask,w,h}){
    let blank=0,left=80,top=80,right=0,bottom=0,edges=0;
    const a=new Uint8Array(4*6400);
    for(let i=0;i<6400;i++){
      const x=i%80,y=Math.floor(i/80);a[i*4+3]=mask[i];
      if(mask[i]<32){
        blank++;if(!x)edges|=1;if(x===79)edges|=2;if(!y)edges|=4;if(y===79)edges|=8;
      }else{
        left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x+1);bottom=Math.max(bottom,y+1);
      }
    }
    const cut=blank>120&&(target==='top'||((edges&3)===3||(edges&12)===12)&&6400-blank<(right-left)*(bottom-top)*.94);
    const bounds=[left,top,right,bottom].map(v=>v/80);
    const neck=cut?P.outline(a,left,top,right,bottom,w/h):null;
    const next={blob,bounds,cut,neck,full:!cut,zoom:1,x:0,y:0};
    const d=current();
    if(target==='top'){
      if(!cut){notice('头层请用透明 PNG 或 WebP');return}
      if(w!==pet.subject.img.width||h!==pet.subject.img.height){notice('头层尺寸应与底图一致');return}
      const p=member();p.top={blob,bounds};delete p.head;p.sway||=1;
      fit='';touch();preview();return;
    }
    if(target==='alt'){
      d.alt=next;part='alt';touch(false);sectionTo('fine');return;
    }
    const demo=!d.main.blob;
    const name=demo&&d.name===pet.sampleData(d.main.preset).name?'':d.name;
    loaded[slot]={main:next,name,verse:d.verse,tone:0,silk:cut&&!style,theme:cut?0:-1,effect:3};
    touch(false);sectionTo('main');
    notice(cut?'透明主体已装裱，可挑选布景':'保留原图，可在精细调整里取景');
  }
  function fine(c){
    const d=current(),p=member(),custom=!!p.blob;
    const cloth=d.main.cut&&d.theme<0;
    label(c,'调整',32,105,70,18,brown);
    group(c,'side',d.alt&&custom?['主照','互动照']:['主照'],part==='alt'?1:0,105,i=>{part=i?'alt':'main';sectionTo('fine')},100,178,'selected',17,33);
    action(c,'reset','复位',361,105,85,()=>{Object.assign(p,{zoom:1,x:0,y:0});touch()});
    rule(c,134);
    label(c,'大小',32,166,52,17,brown);
    range(c,'zoom',166,p.cut?55:100,230,Math.round(p.zoom*100),v=>{
      if(p.zoom===v/100)return;
      p.zoom=v/100;touch(true,true);
    },106,222);
    label(c,Math.round(p.zoom*100)+'%',346,166,58,17);
    rule(c,197);
    label(c,cloth?'布景':'印色',32,226,50,17,brown);
    group(c,'tone',cloth?['松石青','海棠红','靛蓝']:['原色','旧相纸','黑白'],d.tone,226,i=>change('tone',i),90,318,'circle',17);
    rule(c,255);label(c,'动效',32,286,50,17,brown);
    group(c,'fx',[pet.onSilk(d)?'轻息':d.theme>=0?'随景':'落梅','流萤','静照','仅互动'],d.effect,286,i=>change('effect',i),82,332,'circle',17);
    rule(c,317);
    if(custom){
      action(c,'eyes',pick?'取消标记':p.eyes?'重选双眼':'标记双眼',98,346,133,()=>{pick=pick?null:[]},pick?'circle':'');
      action(c,'dropEyes','清除',218,346,68,p.eyes?()=>{delete p.eyes;pick=null;touch()}:null);
      action(c,'layer','分层动作 〉',341,346,133,()=>sectionTo('moves'),'accent');
      rule(c,375);
      action(c,'replaceAlt',d.alt?'更换互动照':'＋ 互动照',118,407,170,()=>upload('alt'));
      action(c,'removeAlt','移除互动照',307,407,166,d.alt?()=>{delete d.alt;part='main';touch()}:null,'soft');
    }else{
      words(c,'样片已按耳、头、身体等部位分层。',220,360,17,green,356);
      words(c,'可回相馆切换动作，或上传自己的照片。',220,398,16,soft,369);
    }
    rule(c,437);
    paragraph(c,pick?'请在画面中依次点两只眼睛的中心，已选 '+pick.length+' / 2。':part==='alt'?'正在调整互动照。点击试动作，会短暂显示互动照后回到主照。':'拖动左图调整取景。静照会暂停所有动作，仅互动时轻点才有回应。',477,{size:17,lines:3});
    foot(c,['试动作',()=>{part='main';load();preview()}],['调好了',()=>sectionTo('main'),'primary']);
  }
  function moves(c){
    const p=member(),j=P.head(pet.subject);
    group(c,'sway',['关闭','歪头','点头','蹭蹭'],P.sway(p),107,i=>{
      p.sway=i;fit='';touch();
      if(i&&!p.top&&!p.head&&!p.cut&&!p.eyes)fit='head';
      else if(i)preview();
    });
    rule(c,139);
    if(!p.top){
      action(c,'outline','框选头部',91,177,128,()=>{fit=fit==='head'?'':'head'},fit==='head'?'circle':'');
      action(c,'trace','手描轮廓',230,177,129,()=>{fit=fit==='trace'?'':'trace'},fit==='trace'?'circle':'');
      action(c,'clear','复位',366,177,75,p.head?()=>{delete p.head;fit='head';touch()}:null,'soft');
      for(let i=0;i<2;i++){
        const y=233+i*55,k=i?'h':'w';
        label(c,i?'头高':'头宽',34,y,60,17,brown);
        range(c,'head'+i,y,6,i?135:145,Math.round(j[k]*100),v=>{
          fit='head';p.head={...P.head(pet.subject),[k]:v/100};p.sway||=1;touch(true,true);
        },121,264);
      }
      const tip=fit==='trace'?'贴着耳尖、脸颊和下巴描一圈，松手收笔。':fit==='head'?'拖动虚线框围住头部，红点对准下巴。':'普通照片建议先手描头部。透明主体可直接选动作。';
      paragraph(c,tip,335,{color:green,size:17,spacing:24});
    }else{
      words(c,'已装裱透明头层',220,223,24,red,345,brush);
      paragraph(c,'头层随动作移动，底图留在原位。对齐后轻点左图，看看它的动作。',286,{size:18});
    }
    rule(c,392);
    action(c,'headPhoto',p.top?'更换头层':'导入透明头层',143,427,207,()=>upload('top'),'line');
    action(c,'dropTop','移除头层',332,427,131,p.top?()=>{delete p.top;p.sway=0;touch()}:null);
    paragraph(c,'分层底图请保留身体，头部单独导出为同尺寸、同位置的透明图。',479,{size:17,spacing:26});
    foot(c,['试动作',()=>{p.sway||=1;touch();preview()}],['调好了',()=>sectionTo('main'),'primary']);
  }
  function yearPrint(c){
    turnIndex(c,year+' 年',year>1901?()=>year--:null,year<2100?()=>year++:null);
    const d=current();
    if(!fieldData||fieldData.year!==year){
      const cv=portraitYear(year,d.name,a=>pet.staticPrint(a),.102);
      fieldData={year,cv};
    }
    const cv=fieldData.cv,w=215,h=w*cv.height/cv.width;
    c.drawImage(cv,220-w/2,149,w,h);
    box(c,219-w/2,148,w+2,h+2,0,null,hairline);
    words(c,'高清 PNG · '+(d.name?'2400 × 3856':'2400 × 3776'),220,523,16,brown);
    foot(c,['返回相馆',()=>sectionTo('main')],['导出年历',()=>{
      const outputName='画中历·年历-'+year+(d.name?'-'+d.name.replace(/[\\/:*?"<>|]/g,''):'')+'.png';
      prepareExport(outputName,()=>portraitYear(year,d.name,a=>printPet(d,month).staticPrint(a)));
    },'primary']);
  }
  function profiles(id=book.active){
    const item=book.albums[id],birthday=book.notes.find(n=>n.album===id);
    profile={id,label:item?.label||'',date:birthday?.date||'',repeat:birthday?.repeat||'solar',first:Math.max(0,Math.floor(Object.keys(book.albums).indexOf(id)/4)*4)};
    sectionTo('albums');
  }
  function albumLeaf(c){
    const m=profile,ids=Object.keys(book.albums);
    ids.slice(m.first,m.first+4).forEach((id,i)=>{
      const a=book.albums[id],y=109+49*i,focus=m.id===id,col=focus?ivory:hot==='@album'+i?red:green;
      if(focus)box(c,31,y-22,378,44,0,green);
      label(c,a.label,41,y,178,18,col,'left',true);
      const count=Object.keys(a.slots).length;
      label(c,(count?count+' 张':'空册')+(Object.keys(a.drafts).length?' · 草稿':'')+(id===book.active?'　使用中':''),395,y,168,16,col,'right');
      hit('album'+i,220,y,375,44,()=>profiles(id));
    });
    rule(c,290);
    action(c,'prev','上一页',70,314,88,m.first>0?()=>m.first-=4:null,'soft',16);
    action(c,'next','下一页',198,314,88,m.first+4<ids.length?()=>m.first+=4:null,'soft',16);
    action(c,'new','＋ 新建相册',345,314,133,()=>profiles(''),'accent',17);rule(c,337);
    label(c,'册名',34,368,63,18,brown);
    field(c,'name',m.label,'为相册起个名字',105,351,295,34,12,v=>m.label=v.trim());
    label(c,'生日',34,422,63,18,brown);
    dayField(c,'birthday',m.date,104,405,139,v=>m.date=v);
    group(c,'calendar',['公历','农历'],m.repeat==='solar'?0:1,422,i=>m.repeat=i?'lunar':'solar',254,151,'circle',17);
    paragraph(c,'每册可存一张通用照和十二张月照。生日选填，填写后每年自动在日历里标记。',478,{size:17});
    function use(drop=false){
      if(!drop&&!m.label){notice('请先填写册名');return}
      const old={active:book.active,albums:book.albums,notes:book.notes};
      const id=m.id||'p'+Date.now().toString(36);
      book.albums={...old.albums};book.notes=old.notes.filter(n=>n.album!==id);
      if(drop){
        delete book.albums[id];
        if(id===book.active)book.active=Object.keys(book.albums)[0];
      }else{
        book.albums[id]={...(old.albums[id]||Ledger.album(m.label)),label:m.label};
        book.active=id;
        if(m.date)book.notes.push({...DayBook.note(m.date,m.label+'的生日',1,m.repeat),album:id});
      }
      if(!persist()){Object.assign(book,old);return}
      dirty.clear();closePane();newDay(day.ymd);startStudio();
      notice('当前相册 · '+book.albums[book.active].label);hostTask('compact');
    }
    foot(c,['删除',m.id&&ids.length>1?()=>confirmPaper('删除这本相册？','“'+book.albums[m.id].label+'”中的照片、草稿和生日标记也会移除。',[['取消'],['确认删除',()=>use(true),'primary']]):null,'soft'],
      ['返回相馆',()=>sectionTo('main')],[m.id===book.active?'保存':m.id?'选用此册':'新建并选用',()=>use(),'primary']);
  }
  function draw(c){
    const title=({main:'照相馆',fine:'精细调整',themes:'四时画册',import:'选图指南',year:'画中年历',samples:'样片册',moves:'分层动作',albums:'我的相册'})[section];
    heading(c,title,section==='main'?()=>navigate('home'):()=>sectionTo('main'),section==='main'?'回正面':'回相馆');
    if(section==='main')main(c);
    if(section==='fine')fine(c);
    if(section==='moves')moves(c);
    if(section==='themes'||section==='samples')roll(c,section==='samples');
    if(section==='import')guide(c);
    if(section==='year')yearPrint(c);
    if(section==='albums')albumLeaf(c);
  }
  function point(x,y){
    if(!small)return null;
    if(y<76)return x<121?'cancelStudio':x>355?'applyStudio':'returnStudio';
    if(y>=90&&y<=318&&x>40&&x<440)return 'art';
    return 'returnStudio';
  }
  function click(k,x,y){
    if(k==='studio'){if(small)go('view');else sectionTo('main');return true}
    if(k==='returnStudio'||k==='expand'||k==='compact'){
      if(k==='compact'&&small)return true;
      if(!small){part='main';fit='';pick=null;load()}
      fields.clear();go('view');return true;
    }
    if(k==='cancelStudio'){navigate('home');return true}
    if(k==='applyStudio'){apply();return true}
    if(k==='art'){
      if(pick){
        const r=pet.rect(pet.subject),a=(x-48-r.x)/r.w,b=(y-85-r.y)/r.h;
        if(a<0||a>1||b<0||b>1){notice('请点在照片里的眼睛上');return true}
        pick.push([a,b]);
        if(pick.length===2){member().eyes=pick;pick=null;touch()}
        scene=refresh=true;return true;
      }
      if(!fit&&motion()&&current().effect!==2){
        const [a,b,w]=sceneRect();
        pet.react((x-a)*550/w,(y-b)*550/w);scene=true;
      }
      return true;
    }
    return false;
  }
  function drag(kind,x,y){
    if(small||pick||!['main','fine','moves'].includes(section))return false;
    x-=48;y-=85;
    const p=member();
    if(kind==='down'){
      const r=pet.rect(pet.subject),head=P.head(pet.subject);
      start={x,y,px:p.x,py:p.y,r,head};
      if(fit==='trace')trace=[{x,y}];
    }else if(kind==='move'&&start){
      const {r,head}=start;
      const dx=x-start.x,dy=y-start.y;
      if(!hold.dragging&&Math.hypot(dx,dy)<3)return true;
      hold.dragging=true;
      if(trace){
        if(trace.length<4000)trace.push({x:clamp(x,0,550),y:clamp(y,0,532)});
        scene=true;
      }else{
        if(fit==='head'){
          p.head={...head,x:clamp(head.x+dx/r.w,-.2,1.2),y:clamp(head.y+dy/r.h,0,1.4)};p.sway||=1;
        }else{
          p.x=clamp(start.px+dx,-600,600);p.y=clamp(start.py+dy,-600,600);
        }
        touch(true,true);
      }
    }else if(start&&(kind==='up'||kind==='cancel')){
      if(trace){
        const h=kind==='up'&&trace.length>4&&P.trace(trace,start.r);
        if(h&&h.w<5&&h.h<5&&h.x>=-1&&h.x<=2&&h.y>=-1&&h.y<=2){p.head=h;p.sway||=1;fit='head';touch()}
        else if(kind==='up')notice('请沿头部描一整圈');
      }else if(hold?.dragging)draft();
      inkDesk.layers=null;trace=start=null;scene=true;
    }
    return true;
  }
  function overlay(c){
    const p=pet.subject,r=pet.rect(p);
    if(fit)P.guide(c,p,r,trace);
    if(pick)for(const [x,y] of pick)circle(c,r.x+r.w*x,r.y+r.h*y,5,red,ivory,1.5);
  }
  openLeaf('studio',{studio:{draw,point,click,drag,overlay,importPhoto,profiles,close,leave,
    release(){if(!start&&inkDesk.layers){inkDesk.layers=null;draft();scene=true}},
    get editing(){return !!fit||!!pick||!!start&&!!hold?.dragging},
    get changed(){return dirty.size>0},
    get scheduled(){return scheduled}
  }});
  load();
  if(dirty.size)notice('已恢复上次草稿');
}
