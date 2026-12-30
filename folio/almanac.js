(function almanac(){
  'use strict';
  const E=AlmanacEngine,A=AlmanacAudio;
  const $=id=>document.getElementById(id);
  const host=window.chrome?.webview;
  const send=(action,data={})=>host?.postMessage({action,...data});
  const commands=calendarGlyphs;
  const icon=id=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${commands[id]}"/></svg>`;
  for(const id of ['sound','settings','compact','pin','minimize','close','previous','next','today','studio','picker','terms','print','chronicle'])$(id).innerHTML=icon(id)+$(id).textContent;
  if(host)document.body.classList.add('desktop');
  const press=createPress();
  const picture=createVignette(press);
  const portrait=createPortrait({panel,home,foundation,showPainting,notice,savePNG,view,send,motionEnabled:()=>motion});
  const about=createAbout({press,host,send,notice,icon,showPainting});
  let under=null,motionTimer,hovering=false,navigation=0;
  let current=now(),day,mode=0,stage='',hour=null,afterView,noticeTimer,zoom=100;
  let ground,air,frame=0,drawRing=null,previousImage=null,covered=false,bleed=false;
  let pull=null,dragStart=null,pendingButton=null,clickTimer,cursorName='';
  const first='1901-01-01',last='2100-12-31';
  const bound=s=>s<first?first:s>last?last:s;
  const zone=()=>mode===2?[646,70,440,616]:[20,73,440,616];
  const dims=()=>mode===2?[1120,740]:[480,720];
  const dateAt=n=>{const a=E.parseYMD(day.ymd);a.setDate(a.getDate()+n);return E.formatYMD(a)};
  function now(){
    const z=new Date(Date.now()+8*3600000).toISOString();
    return {date:z.slice(0,10),time:z.slice(11,16),hour:Math.floor((+z.slice(11,13)+1)/2)%12};
  }
  let marked=[],motion=true;
  const pages=createPages({panel,home,notice,render,send,host,day:()=>day,optionsChanged,choose,write});
  let returning,started=false,settingsSync,changing=false,lastAction=performance.now(),duringBoot=true;
  const marks=d=>d.selected.slice();
  function saveMarks(){
    day.selected=marked;
    Ledger.record(Archive.book,day,marked);
    Archive.save().catch(()=>notice('圈记仅在本次打开时保留'));
  }
  function optionsChanged(){
    A.setVolume(Archive.book.options.volume/100);lastAction=performance.now();showPainting();
  }
  function toDesk(){
    if(!host||!started||Archive.boot.panel==='fallback')return;
    clearTimeout(returning);
    returning=setTimeout(async()=>{
      if(stage||about.visible||portrait.previewing||!$('guard').hidden)return;
      if(tear.busy||drawRing){toDesk();return}
      try{await Archive.flush()}catch{notice('本次修改未保存，请检查本机存储空间');return}
      if(!stage&&!about.visible)send('front',{date:day.ymd,original:portrait.original,index:picture.index,
        notice:$('notice').style.opacity==='1'?$('notice').textContent:''});
    },110);
  }
  async function leave(){
    if(changing||!$('guard').hidden)return false;
    changing=true;
    try{return await pages.leave()&&await portrait.leave()}finally{changing=false}
  }
  async function choose(name){
    if(name==='about'){if(!about.visible)about.open(stage==='studio');return}
    if(name==='studio'&&stage==='studio'){view(2);return}
    if(!await leave())return;
    about.close();
    if(mode!==2&&name!=='fallback'){view(2,()=>choose(name));return}
    switch(name){
      case 'studio':return portrait.open(day);
      case 'notes':pages.journal();break;
      case 'settings':settingsSync=pages.settings();break;
      case 'years':years(Archive.boot.year||day.y,Archive.boot.month||day.m,calendar);break;
      case 'festivalList':festivalList(Archive.boot.year||day.y);break;
      case 'picker':calendar();break;
      case 'print':card();break;
      case 'terms':terms();break;
      case 'phenology':phenology();break;
      case 'chronicle':lore();break;
      case 'direction':compass('caishen');break;
      case 'clash':compass('shafang');break;
      case 'moon':lunarPhase();break;
    }
  }
  window.addEventListener('returnFromAbout',toDesk);
  const strokeMs=390;
  const sounds=['ink','rub'].map(name=>new Audio(window.embeddedArt?.[name]||(host?'art/'+name:'art/'+name+'.mp3')));
  function write(erase=false){
    if(A.isMuted())return;
    const clip=sounds[erase?1:0];
    for(const sound of sounds)if(!sound.paused)sound.pause();
    clip.currentTime=0;clip.volume=(erase?.76:.69)*A.volume();
    clip.playbackRate=erase?1:1+(Math.random()-.5)*.045;
    clip.play().catch(()=>A.playPaperRustle(.38));
  }
  function setMotion(enabled){
    motion=enabled;
    document.body.classList.toggle('still',!motion);
    const name=motion?'关闭动效':'开启动效';
    $('motion').innerHTML=icon(motion?'pause':'play')+name;
    $('motion').title=name;$('motion').setAttribute('aria-pressed',String(motion));
    $('effects').textContent=name;
    if(!day)return;
    if(!motion){
      for(const a of $('sheet').getAnimations())a.finish();
      resetMotion();reprint();
    }
    showPainting();
  }
  function notice(s){
    clearTimeout(noticeTimer);$('notice').textContent=s;$('notice').style.opacity=1;
    noticeTimer=setTimeout(()=>$('notice').style.opacity=0,1450);
  }
  function cursor(name){
    if(name===cursorName)return;
    cursorName=name;
    if(host)send('cursor',{name});
    else document.body.style.setProperty('--pointer',almanacPointer(name));
  }
  function pointer(el){
    if(!el?.closest)return 'plain';
    if(pull?.moved||dragStart?.active)return 'hold';
    const v=el.closest('[data-cursor],button,input,#moonArt,#plums');
    if(!v)return 'plain';
    if(v.id==='moonArt'||v.tagName==='INPUT')return 'grab';
    if(v.dataset.cursor==='grab'&&document.body.classList.contains('locked')&&!mode)return 'plain';
    return v.dataset.cursor||'point';
  }
  function size(){
    const [w,h]=dims(),scale=Math.min(innerWidth/w,innerHeight/h);
    $('room').style.transform='translate(-50%,-50%) scale('+scale+')';
  }
  function layer(id){
    const [w,h]=dims(),el=$(id);
    el.width=w*2;el.height=h*2;
    const c=el.getContext('2d');c.scale(2,2);c.lineJoin=c.lineCap='round';return c;
  }
  function point(e){
    const r=$('room').getBoundingClientRect(),[w,h]=dims();
    return {x:(e.clientX-r.left)*w/r.width,y:(e.clientY-r.top)*h/r.height};
  }
  function closePop(){$('pop').hidden=true;$('more').setAttribute('aria-expanded','false')}
  function sound(muted){
    A.setMuted(muted);tear.mute(muted);
    if(muted)for(const clip of sounds)clip.pause();
    $('sound').innerHTML=icon(muted?'muted':'sound');
    $('sound').title=(muted?'开启声音':'静音')+' · M';
    $('mute').textContent=muted?'开启声音':'关闭声音';
  }
  function home(){
    stage='';closePop();$('daily').hidden=false;$('sheet').hidden=true;
    portrait.close();toDesk();
    for(const id of ['picker','print','terms','chronicle','settings'])$(id).classList.remove('active');
  }
  function resetMotion(){
    if(tear.busy)tear.reset();
    under=null;
    pull=dragStart=drawRing=previousImage=null;
    if(bleed){send('bleed',{on:false});bleed=false}
    air?.clearRect(0,0,1120,740);
  }
  function setSize(n){
    about.close();
    resetMotion();mode=n===2?2:0;
    document.body.dataset.view=String(mode);
    size();ground=layer('ground');air=layer('air');
    cursorName='';cursor('plain');
    if(stage==='studio')portrait.previewSize(mode===0);else home();
    foundation();reprint();
    if(day)dateLabel();
    const f=afterView;afterView=null;f?.();
  }
  function view(n,f){
    if(tear.busy)return;
    if(mode===n){f?.();return}
    afterView=f;
    if(host)send('view',{mode:n});else setSize(n);
  }
  function foundation(){
    if(!ground||!day)return;
    const photo=portrait.update(),title=photo||picture.title();
    const hint=title+(photo?(stage==='studio'&&mode?' · 拖动调整位置':' · 轻点互动'):' · 轻点换画');
    ground.clearRect(0,0,1120,740);press.foundation(ground,mode,day,photo?-3:picture.index,title);
    $('painting').setAttribute('aria-label',hint);
    $('painting').title=hint;
    const cv=$('scene'),w=mode===2?825:800,h=mode===2?798:448;
    if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
    showPainting();
  }
  function showPainting(){
    clearTimeout(motionTimer);
    if(!day||covered||about.visible||document.hidden&&!duringBoot||!$('tongue').hidden||tear.busy)return;
    const cv=$('scene');
    cv.hidden=!portrait.active&&mode===2&&picture.index>=0;
    if(cv.hidden)return;
    const c=cv.getContext('2d'),k=mode===2?1.5:2;
    const animate=motion&&(!Archive.book.options.low||performance.now()-lastAction<4500);
    c.setTransform(k,0,0,k,0,0);
    if(portrait.active){
      const delay=portrait.draw(c,mode===0,animate);
      if(animate&&delay)motionTimer=setTimeout(showPainting,hovering?Math.min(30,delay):delay);
    }else{
      picture.draw(c,mode===0,animate);
      if(animate&&!picture.quiet)motionTimer=setTimeout(showPainting,hovering?41:80);
    }
  }
  function face(d=day,values=marked){
    return press.face(d,values,d===day?hour??current.hour:current.hour,!mode);
  }
  function reprint(){
    if(!day)return;
    const page=face(day,drawRing?marked.filter(m=>m!==drawRing.spot.key):marked);
    $('face').getContext('2d').drawImage(page,0,0);
    for(const b of $('rules').children)b.setAttribute('aria-pressed',String(marked.includes(b.dataset.key)));
  }
  function turn(dir){
    if(tear.busy)return;
    if(stage&&!portrait.previewing)home();
    tear.start(dir);
  }
  function printUnder(){
    if(!under?.picture)return;
    const c=under.page.getContext('2d');
    c.save();c.setTransform(2.5,0,0,2.5,50,45);
    if(under.photo)c.drawImage(under.photo,0,0,400,224);
    else under.picture.draw(c,true);
    c.restore();
  }
  const tear=createTear({
    wake,animated:()=>motion,
    prepare(dir){
      const date=dateAt(dir);
      if(date!==bound(date)){notice('可翻阅 1901 至 2100 年');return null}
      const currentPage=drawRing||!mode?face():$('face');
      drawRing=previousImage=null;
      const next=Ledger.day(Archive.book,date),values=marks(next),page=face(next,values);
      navigation++;
      under={page};
      if(!mode){
        const c=currentPage.getContext('2d');
        c.setTransform(2.5,0,0,2.5,0,0);c.drawImage($('scene'),20,18,400,224);
        under.picture=createVignette(press);
        under.photo=portrait.active?$('scene'):null;
        under.picture.set(next,current.hour,values);printUnder();
      }
      // 纸底与翻完后的正面共用同一份月景，避免落页时短暂画回旧月。
      const ready=next.m!==day.m&&portrait.prepareMonth(next.m).then(album=>{
        if(under?.page!==page)return;
        under.album=album;
        if(!mode){under.photo=portrait.nextScene(album);printUnder()}
      });
      return {current:currentPage,under:page,zone:zone(),ready};
    },
    commit(dir){render(dateAt(dir),under?.album)}
  });
  function wake(){
    if(!frame&&!document.hidden&&!covered)frame=requestAnimationFrame(paint);
  }
  function paint(time){
    frame=0;if(covered||document.hidden)return;
    air.clearRect(0,0,1120,740);
    if(previousImage){
      const {canvas,x,y,w,h,start}=previousImage;
      const u=Cut.ease((time-start)/450);
      if(u>=1)previousImage=null;
      else{
        air.save();air.globalAlpha=1-u*u;
        air.beginPath();air.moveTo(x+w,y);air.lineTo(x+w,y+h);
        for(let dy=h;dy>=0;dy-=2){
          const brush=(Cut.rand(dy)-.5)*16+Math.sin(.055*dy)*6+.09*(dy-h/2);
          air.lineTo(x+u*w+brush*Math.sin(u*Math.PI),y+dy);
        }
        air.closePath();air.clip();air.drawImage(canvas,x,y,w,h);air.restore();
      }
    }
    if(drawRing){
      const u=Cut.clamp((time-drawRing.time)/strokeMs);
      const [x,y]=zone();
      air.save();air.translate(x,y);press.ring(air,drawRing.spot,u);air.restore();
      if(u===1){drawRing=null;reprint();wake()}
    }
    tear.draw(air,time/1000);
    if(bleed!==(motion&&tear.busy)){
      bleed=motion&&tear.busy;send('bleed',{on:bleed});
      if(!bleed){under=null;showPainting()}
    }
    if(tear.active||drawRing||previousImage)wake();
  }
  function visibility(){
    if(document.hidden||covered){
      cancelGesture();cancelAnimationFrame(frame);frame=0;
    }else{checkClock();showPainting();wake()}
  }
  function liftPrint(){
    if(!motion)return;
    const [x,y,w,h]=mode===2?[48,85,550,532]:[40,91,400,224];
    const c=Cut.canvas(w,h,1.5);
    if($('scene').hidden)c.drawImage($('ground'),x*2,y*2,w*2,h*2,0,0,w,h);
    else c.drawImage($('scene'),0,0,w,h);
    previousImage={canvas:c.canvas,x,y,w,h,start:performance.now()};
    wake();
  }
  function mark(spot){
    if(tear.busy)return;
    const active=marked.includes(spot.key);
    marked=active?marked.filter(s=>s!==spot.key):[...marked,spot.key];
    saveMarks();
    if(!portrait.active)liftPrint();
    picture.choose(marked,motion&&!active);foundation();
    drawRing=motion&&!active?{spot}:null;
    reprint();
    if(drawRing)drawRing.time=performance.now();
    write(active);wake();
  }
  function dateLabel(){
    const title=day.ymd+' · '+(mode===2?'翻阅月历':'展开全卷');
    $('date').title=title;$('date').setAttribute('aria-label',title);
  }
  async function render(date,album){
    const next=Ledger.day(Archive.book,bound(date)),id=++navigation;
    if(day&&day.m!==next.m&&!album){
      album=await portrait.prepareMonth(next.m);
      if(id!==navigation)return;
    }
    resetMotion();
    if(!portrait.previewing)home();
    day=next;
    marked=marks(day);hour=null;
    portrait.set(day,album);
    picture.set(day,current.hour,marked);
    $('number').textContent=day.d;
    dateLabel();
    $('caption').textContent=day.caption||landscapeTitle(day.termInfo);
    $('rules').replaceChildren();
    for(const s of press.locations(day)){
      const b=document.createElement('button');b.dataset.key=s.key;b.dataset.cursor='pen';
      b.textContent=s.name;b.setAttribute('aria-label',s.key);b.title='圈记 · '+s.key;
      Object.assign(b.style,{left:s.x-s.w/2+'px',top:s.y-s.h/2+'px',width:s.w+'px',height:s.h+'px'});
      b.onclick=()=>mark(s);$('rules').append(b);
    }
    $('branches').replaceChildren();
    for(const a of day.shichen){
      const b=document.createElement('button');b.style.left=60+29.55*a.index+'px';
      b.title=a.branch+'时 '+a.range+' · '+a.god;
      b.setAttribute('aria-label',b.title);b.onclick=()=>{
        hour=hour===a.index?null:a.index;picture.hour(hour??current.hour);showPainting();reprint();write(true);
        notice(hour===null?'回到此时':a.branch+'时　'+a.range+'　'+a.god);
      };
      $('branches').append(b);
    }
    $('today').classList.toggle('active',date===current.date);
    foundation();reprint();
  }
  function today(){
    current=now();hour=null;
    if(!stage&&dateAt(-1)===current.date)turn(-1);
    else render(current.date);
  }
  function checkClock(){
    if(!day||stage||about.visible||tear.busy)return;
    const before=current;current=now();
    if(before.date!==current.date&&day.ymd===before.date){hour=null;render(current.date)}
    else if(current.hour!==before.hour&&hour===null){picture.hour(current.hour);showPainting();reprint()}
  }
  setInterval(checkClock,10000);
  function cancelGesture(){
    pull=dragStart=pendingButton=null;clearTimeout(clickTimer);tear.end(true);
    cursor('plain');wake();
  }
  // 在纸上点击保留文字和日期的原有功能。开始拖动后才把手势交给纸角。
  $('daily').onpointerdown=e=>{
    if(e.button!==0||tear.busy||e.target.closest('#notes,#rules,#branches,#direction,#moon,#clash,#sexagenary,#phenology,#month'))return;
    const el=e.target.closest('button')||e.target;
    if(el.id==='restore')return;
    pull={start:point(e),id:e.pointerId,el,moved:false};el.setPointerCapture(e.pointerId);
  };
  window.addEventListener('pointermove',e=>{
    if(pull?.id===e.pointerId){
      const p=point(e);
      if(!pull.moved&&Math.hypot(p.x-pull.start.x,p.y-pull.start.y)>6)pull.moved=tear.start(1,pull.start);
      if(pull.moved)tear.move(p);
    }
    if(dragStart&&e.buttons===1&&!dragStart.active&&Math.hypot(e.clientX-dragStart.x,e.clientY-dragStart.y)>3){
      dragStart.active=true;send('drag');
    }
    cursor(pointer(e.target));
    if(Archive.book.options.low){
      const quiet=performance.now()-lastAction>=4500;
      lastAction=performance.now();if(quiet)showPainting();
    }
  });
  window.addEventListener('pointerover',e=>cursor(pointer(e.target)));
  window.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    lastAction=performance.now();
    if(!e.target.closest('#pop,#more'))closePop();
    if(!e.target.closest('button')&&e.target.closest('#handle,#rail'))dragStart={x:e.clientX,y:e.clientY};
    pendingButton=e.target.closest('button');
  });
  window.addEventListener('pointerup',e=>{
    if(e.button!==0)return;
    const button=pendingButton;
    pendingButton=dragStart=null;
    const moved=pull?.moved;
    if(pull){pull=null;if(moved)tear.end()}
    cursor(pointer(e.target));
    if(!moved&&host&&button&&button===e.target.closest('button')&&e.pointerType==='mouse')
      clickTimer=setTimeout(()=>{if(button.isConnected&&button.getClientRects().length)button.click()},0);
  });
  window.addEventListener('click',e=>{
    clearTimeout(clickTimer);
    if(about.visible&&e.target.closest('footer,#caption,#miniStudio,#settings'))about.close();
    const target=e.target.closest('#exit,#previous,#next,#today,#caption,#picker,#terms,#chronicle,#print,#notes,#studio,#settings,#proofCancel,#miniSettings,#thisDay,#photoSwap,#miniSwap');
    if(target&&(pages.changed||portrait.changed)&&!(target.id==='studio'&&stage==='studio')){
      e.preventDefault();e.stopPropagation();
      leave().then(ok=>{if(ok&&target.isConnected)target.click()});
      return;
    }
    if(e.target.closest('#compact')&&stage!=='studio'&&pages.changed){
      e.preventDefault();e.stopPropagation();leave().then(ok=>{if(ok)view(0)});return;
    }
    if(tear.busy&&e.target.closest('#daily,#rail,footer,#painting')){e.preventDefault();e.stopPropagation()}
  },true);
  $('daily').addEventListener('lostpointercapture',e=>{if(pull?.id===e.pointerId)cancelGesture()});
  window.addEventListener('pointercancel',cancelGesture);
  window.addEventListener('blur',cancelGesture);
  window.addEventListener('resize',size);
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('printed',()=>{
    if(under)printUnder();
    if(!tear.busy)foundation();
  });
  window.addEventListener('wheel',e=>{
    if(mode!==0||!host||!e.ctrlKey||!e.deltaY)return;
    e.preventDefault();send('scale',{delta:-10*Math.sign(e.deltaY)});
  },{passive:false});
  function docking(m){
    const edge=m.edge||0,tab=$('tongue');
    $('dock').classList.toggle('active',!!edge);
    $('dock').textContent=edge?'取消贴边':'贴边收起';
    tab.hidden=!m.tucked;
    if(m.tucked){
      tab.className=edge===2?'top':edge<0?'left':'right';
      tab.innerHTML=edgeMarks[m.mark]??edgeMarks[0];
      closePop();
    }else showPainting();
  }
  if(host){
    host.addEventListener('message',({data:m})=>{
      if(m.action==='confirmClose')leave().then(ok=>{if(ok)send('exitConfirmed')});
      if(m.action==='panel')choose(m.panel);
      if(m.action==='state'){
        document.body.classList.toggle('locked',m.locked);
        document.body.dataset.embedded=m.embedded?'1':'0';
        $('pin').classList.toggle('active',m.pin);$('pin').title=m.pin?'取消置顶':'置顶';
        if(motion!==m.motion)setMotion(m.motion);
        sound(m.muted);docking(m);
        if(mode!==m.mode)setSize(m.mode);
        if(stage==='settings')settingsSync?.();
        if(zoom!==m.zoom){zoom=m.zoom;notice('缩放 '+zoom+'%')}
      }
      if(m.action==='docking')docking(m);
      if(m.action==='menu')closePop();
      if(m.action==='studio')$('miniStudio').click();
      if(m.action==='about'&&!about.visible)$('miniAbout').click();
      if(m.action==='update')about.update(m);
      if(m.action==='shopError')notice('无法打开浏览器，请检查默认浏览器设置');
      if(m.action==='cancel')cancelGesture();
      if(m.action==='covered'){covered=m.on;visibility()}
      if(m.action==='save'&&m.ok)notice(m.backup?'备份已保存':'图片已保存');
    });
    for(const id of ['pin','minimize','close','dock','chooseMark'])$(id).onclick=()=>{closePop();send(id)};
    $('handle').ondblclick=e=>{if(!e.target.closest('button'))send('maximize')};
  }
  function panel(kind,title,content,foot=''){
    const s=$('sheet');
    home();stage=kind;
    if(['terms','picker','print','settings'].includes(kind))$(kind).classList.add('active');
    $('daily').hidden=true;s.hidden=false;
    s.innerHTML=`<canvas class="panelPaper" width="880" height="1232" aria-hidden="true"></canvas><div class="panelHead"><h2>${title}</h2><button class="exit" id="exit">${icon('previous')}回正面</button></div>`+content+(foot?`<div class="actions">${foot}</div>`:'');
    press.panelPaper(s.firstChild);
    $('exit').onclick=home;
    if(motion)s.animate([{opacity:.15,transform:'perspective(900px) rotateY(-13deg)'},{opacity:1,transform:'none'}],{duration:235});
    A.playPaperRustle(.28);
  }
  function pager(label,atFirst,atLast){
    if(!label.includes("—"))label='<button id="chooseYear" title="选择年份月份">'+label+icon("down")+'</button>';
    return `<div class="pager"><button id="backward" title="向前" ${atFirst?'disabled':''}>${icon('previous')}</button>${label}<button id="forward" title="向后" ${atLast?'disabled':''}>${icon('next')}</button></div>`;
  }
  function years(y,m,after,firstYear=1901+Math.floor((y-1901)/20)*20){
    const byYear=Array.from({length:20},(_,i)=>firstYear+i);
    const months=['一月','二月','三月','四月','五月','六月','七月','八月','九月','十月','十一月','十二月'];
    panel('years','择年月',pager(firstYear+' — '+(firstYear+19),firstYear===1901,firstYear===2081)+
      '<div class="byYear">'+byYear.map(n=>'<button data-y="'+n+'" class="'+(n===y?'active':'')+'">'+n+'</button>').join('')+
      '</div><div id="pickedYear">'+y+' 年</div><div class="byMonth">'+months.map((s,j)=>'<button data-m="'+(j+1)+'" class="'+(j+1===m?'active':'')+'">'+s+'</button>').join('')+'</div>',
      '<button id="backMonth">返回</button><button id="currentYear">今年</button>');
    $('backward').onclick=()=>years(y,m,after,firstYear-20);
    $('forward').onclick=()=>years(y,m,after,firstYear+20);
    $('currentYear').onclick=()=>years(+current.date.slice(0,4),m,after);
    $('backMonth').onclick=()=>after(y,m);
    for(const b of $('sheet').querySelectorAll('[data-y]'))b.onclick=()=>{
      y=+b.dataset.y;
      if(after!==calendar){after(y);return}
      for(const el of $('sheet').querySelectorAll('[data-y]'))el.classList.toggle('active',el===b);
      $('pickedYear').textContent=y+' 年';write(true);
    };
    if(after===calendar){
      for(const b of $('sheet').querySelectorAll('[data-m]'))b.onclick=()=>after(y,+b.dataset.m);
    }else{
      $('pickedYear').hidden=true;
      $('sheet').querySelector('.byMonth').hidden=true;
    }
  }
  function festivalList(y){
    const entries=[];
    for(let i=0;i<366;i++){
      const date=new Date(y,0,1+i);
      if(date.getFullYear()!==y)break;
      const d=E.getDayData(date);
      if(d.festival)entries.push(d);
    }
    const tiles=entries.map(d=>'<button data-date="'+d.ymd+'"><b>'+d.festival.name+'</b><small>'+d.m+'月'+d.d+'日</small></button>').join('');
    panel('festivalList','岁时节日',pager(y+' 年',y===1901,y===2100)+'<div id="festivals">'+tiles+'</div>',
      '<button id="showTerms">二十四节气</button><button id="goToday">回到今日</button>');
    $('backward').onclick=()=>festivalList(y-1);$('forward').onclick=()=>festivalList(y+1);
    $('chooseYear').onclick=()=>years(y,1,festivalList);
    $('showTerms').onclick=()=>terms(y);$('goToday').onclick=today;
    for(const b of $('festivals').querySelectorAll('button')){
      b.onclick=()=>render(b.dataset.date);
    }
  }
  function calendar(y=day.y,m=day.m){
    const start=new Date(y,m-1,1),days=new Date(y,m,0).getDate();
    let grid=[...'日一二三四五六'].map(s=>`<b>${s}</b>`).join('')+'<i></i>'.repeat(start.getDay());
    for(let i=1;i<=days;i++){
      const q=Ledger.day(Archive.book,E.formatYMD(new Date(y,m-1,i)));
      const tag=q.festival?.name||q.termInfo.exactTerm?.name;
      grid+=`<button data-date="${q.ymd}" aria-pressed="${q.ymd===day.ymd}" class="${q.ymd===day.ymd?'selected':''}" title="${q.caption||q.ymd}">${i}${q.dot?'<i class="calendarDot"></i>':''}${q.holiday?'<i class="calendarFlag">'+(q.holiday.work?'班':'休')+'</i>':''}<small class="${tag?'special':''}">${tag||(q.lunar.lunarDay===1?q.lunar.monthStr:q.lunar.dayStr)}</small></button>`;
    }
    panel('picker','月历',pager(y+' 年 '+m+' 月',y===1901&&m===1,y===2100&&m===12)+`<div class="grid" id="grid">${grid}</div><div class="monthVerse">${(y===day.y&&m===day.m&&DayBook.holidayText(day.ymd))||press.poems[m-1].join("　")}</div>`,
      '<button id="showTerms">节气</button><button id="festive">岁时节日</button><button id="goToday">今日</button>');
    $('chooseYear').onclick=()=>years(y,m,calendar);
    $('festive').onclick=()=>festivalList(y);
    $('backward').onclick=()=>calendar(m===1?y-1:y,m===1?12:m-1);
    $('forward').onclick=()=>calendar(m===12?y+1:y,m===12?1:m+1);
    $('grid').onclick=e=>{const date=e.target.closest('button')?.dataset.date;if(date){render(date);write()}};
    $('goToday').onclick=today;$('showTerms').onclick=()=>terms(y);
  }
  function terms(y=day.y){
    const list=[];
    for(let m=0;m<12;m++){
      for(const i of [12,28]){
        const t=E.getDayData(new Date(y,m,i)).termInfo.currentTerm;list.push(t);
      }
    }
    let html='';
    for(const [j,s] of [...'春夏秋冬'].entries()){
      html+=`<b>${s}</b>`;
      for(let i=0;i<6;i++){
        const q=list[(j*6+i+2)%24];
        html+=`<button title="${q.ymd}" data-date="${q.ymd}" class="${q.ymd===day.termInfo.currentTerm.ymd?'selected':''}">${q.meta.name}</button>`;
      }
    }
    panel('terms','二十四节气',pager(y+' 年',y===1901,y===2100)+`<div id="termList" class="termList">${html}</div>`,
      '<button id="readTerm">当日物候</button><button id="festive">岁时节日</button><button id="goToday">今日</button>');
    $('chooseYear').onclick=()=>years(y,1,terms);$('festive').onclick=()=>festivalList(y);
    $('backward').onclick=()=>terms(y-1);$('forward').onclick=()=>terms(y+1);
    $('goToday').onclick=today;$('readTerm').onclick=phenology;
    $('termList').onclick=e=>{if(e.target.dataset.date)render(e.target.dataset.date)};
  }
  function phenology(){
    const q=day.termInfo,idx=q.currentTerm.idx,meta=q.termMeta;
    panel('lore',meta.name+' · 三候','<div id="hou">'+meta.pentads.map((s,j)=>'<button data-i="'+j+'"><canvas width="242" height="242"></canvas>'+s+'</button>').join('')+'</div><div class="info" id="houText"></div>',
      '<button id="toList">二十四节气</button>'+(q.shujiu?'<button id="winters">数九</button>':'')+'<button id="goHou">翻到这一候</button>');
    if(q.shujiu)$('winters').onclick=winters;
    const photos=[...$('hou').querySelectorAll('canvas')];
    const img=new Image();
    img.onload=()=>photos.forEach((el,j)=>{
      const k=idx%4*3+j,plate=Cut.printPlate(img),a=plate.width/4,b=plate.height/3;
      el.getContext('2d').drawImage(plate,k%4*a+7,Math.floor(k/4)*b+7,a-14,b-14,0,0,242,242);
    });
    img.src=Cut.src('hou'+Math.floor(idx/4));
    function choose(j){
      const a=E.parseYMD(q.currentTerm.ymd);a.setDate(a.getDate()+5*j);
      const when=E.formatYMD(a);
      $('goHou').disabled=when!==bound(when);
      $('goHou').onclick=()=>render(when);
      photos.forEach((el,i)=>el.parentNode.classList.toggle('active',i===j));
      $('houText').innerHTML='<h3>'+meta.pentads[j]+'</h3><small>'+when.replaceAll('-',' / ')+'</small><p>'+meta.pentadDesc[j]+'。</p><p>'+meta.lore+'</p>';
    }
    $('hou').onclick=e=>{
      const v=e.target.closest('button')?.dataset.i;
      if(v!==undefined){choose(+v);write(true)}
    };
    $('toList').onclick=()=>terms();
    choose(q.pentadIdx);
  }
  function winters(){
    const q=day.termInfo.shujiu,origin=E.parseYMD(day.ymd);
    origin.setDate(origin.getDate()-q.index);
    const start=Math.max(0,Math.round((E.parseYMD(first)-origin)/86400000));
    const end=Math.min(80,Math.round((E.parseYMD(last)-origin)/86400000));
    panel('winters','九九消寒图',
      `<canvas id="plums" title="轻点一瓣，翻看那天" width="580" height="570"></canvas><div id="coldDate"></div>
      <input id="countDays" aria-label="冬至起的第几天" type="range" min="${start}" max="${end}" value="${q.index}">`,
      '<button id="backHou">三候</button><button id="thisNine">复位</button><button id="goNine">翻到这一天</button>');
    const plums=$('plums'),c=plums.getContext('2d'),slider=$('countDays');
    function select(){
      const i=+slider.value,date=new Date(origin);
      date.setDate(origin.getDate()+i);
      const d=E.getDayData(date);
      c.setTransform(2,0,0,2,290,320);c.clearRect(-145,-160,290,285);
      nineFlowers(c,i);
      $('coldDate').innerHTML='<b>'+d.termInfo.shujiu.label+'</b>　'+d.ymd.replaceAll('-',' / ')+'<small>自冬至起，日染一瓣，九九春回</small>';
      $('goNine').onclick=()=>render(d.ymd);
    }
    plums.onclick=e=>{
      const r=plums.getBoundingClientRect();
      for(let j=0;j<9;j++){
        const x=290*(e.clientX-r.left)/r.width-64-81*(j%3),y=285*(e.clientY-r.top)/r.height-64-77*Math.floor(j/3);
        if(Math.hypot(x,y)>36)continue;
        const k=Math.round(9*(Math.atan2(x,-y)-j*.23)/Cut.tau);
        slider.value=9*j+(k+18)%9;select();A.playStampThud();break;
      }
    };
    slider.oninput=select;$('backHou').onclick=phenology;
    $('thisNine').onclick=()=>{slider.value=q.index;select()};select();
  }
  function lore(){pages.lore()}
  function compass(key){
    const places=Object.entries(day.directions);
    panel('compass','吉神方位',
      '<div id="luopan"><canvas width="640" height="640"></canvas><svg viewBox="0 0 640 640" aria-hidden="true"><path d="M320 142L346 320 320 497 294 320Z" fill="#f9e3b8" stroke="#231610" stroke-width="4"/><path d="M320 142L346 320H294Z" fill="#e73722" stroke="#331c0e" stroke-width="3"/><path d="M320 142L320 497 295 320Z" opacity=".17"/><circle cx="320" cy="320" r="27" fill="#cb8834" stroke="#40230f" stroke-width="4"/><circle cx="320" cy="320" r="17" fill="#663017" stroke="#ffcf76" stroke-width="2"/></svg></div>'+
      '<div id="sectors">'+places.map(([k,p])=>'<button data-point="'+k+'">'+p.label+'<b>'+p.dir+'</b></button>').join('')+'</div><p id="bearing"></p>',
      '<button id="readBook">通书详解</button><button id="backDay">回历页</button>');
    const needle=$('luopan').querySelector('svg');
    Dials.compass($('luopan').firstChild);
    let angle=0;
    function aim(key){
      const p=day.directions[key];
      angle+=((p.angle-angle)%360+540)%360-180;
      needle.style.transform='rotate('+angle+'deg)';
      for(const b of $('sectors').children)b.classList.toggle('active',b.dataset.point===key);
      $('bearing').textContent=key==='shafang'?day.chongsha.text+' · 仅供民俗参考':'通书方位 · '+p.label+'在'+p.dir;
    }
    $('readBook').onclick=lore;$('backDay').onclick=home;
    for(const b of $('sectors').children)b.onclick=()=>{aim(b.dataset.point);write(true)};
    requestAnimationFrame(()=>{if(stage==='compass'&&needle.isConnected)aim(key)});
  }
  function lunarPhase(){
    const {lunarDay:l,monthDays:m,monthStr:s}=day.lunar;
    panel('phase','月相',`<canvas id="moonArt" title="沿月轮拖动，查看一月盈亏" width="640" height="640"></canvas><div id="phaseText" class="info"></div><input id="phase" aria-label="农历日期" type="range" min="1" max="${m}" value="${l}">`,
      '<button id="resetMoon">复位</button><button id="goMoon">翻到这一天</button>');
    const ring=$('moonArt'),phase=$('phase');
    let date,lastRub=-Infinity;
    function show(){
      const i=+$('phase').value;
      Dials.moon(ring,i,m);
      const a=E.parseYMD(day.ymd);a.setDate(a.getDate()+i-l);
      date=E.formatYMD(a);$('goMoon').disabled=bound(date)!==date;
      if(bound(date)!==date){$('phaseText').textContent='已到历书边界';return}
      const q=E.getDayData(date);
      $('phaseText').innerHTML=`<b>${s}${q.lunar.dayStr} · ${q.moon.name}</b><small>${date.replaceAll('-',' / ')}</small><p>${q.moon.desc}</p>`;
    }
    function dial(e){
      const r=ring.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
      if(Math.hypot(x,y)<r.width*.08)return;
      const n=1+(Math.round((Math.atan2(x,-y)/Cut.tau+1)*m)%m);
      if(n!==+phase.value){
        phase.value=n;show();
        if(performance.now()-lastRub>140){lastRub=performance.now();write(true)}
      }
    }
    ring.onpointerdown=e=>{if(e.button===0){ring.setPointerCapture(e.pointerId);dial(e)}};
    ring.onpointermove=e=>{if(ring.hasPointerCapture(e.pointerId))dial(e)};
    if(!Cut.load('critters')){
      const img=new Image();img.onload=()=>{if(ring.isConnected)show()};img.src=Cut.src('critters');
    }
    $('phase').oninput=show;$('resetMoon').onclick=()=>{$('phase').value=l;show()};
    $('goMoon').onclick=()=>render(date);show();
  }

  function savePNG(name,cv){
    const data=cv.toDataURL();
    if(host)send('save',{data,name});
    else{const a=document.createElement('a');a.download=name;a.href=data;a.click()}
  }
  function card(){
    panel('print','岁时日签',`<div id="cardTools">
      <div><button>方笺 3∶4</button><button>长笺 9∶16</button><button>对开横版</button></div>
      <canvas id="preview"></canvas><output id="printSize"></output>
      <label>题字<input id="motto" maxlength="20" autocomplete="off"></label>
      <label><input type="checkbox" id="withMarks">印上圈记<small>不会印出私人随记</small></label>
    </div>`,'<button id="backDay">回历页</button><button id="saveCard">保存图片</button>');
    $('backDay').onclick=home;
    const cv=$('preview'),buttons=$('cardTools').querySelectorAll('button'),motto=$('motto'),marks=$('withMarks');
    let f=0;
    marks.disabled=!marked.length;
    function image(preview){
      const photo=portrait.update();
      return press.card(day,marks.checked?marked:[],hour??current.hour,photo?-3:picture.index,photo||picture.title(),
        (c,wide)=>photo?portrait.print(c,wide):picture.draw(c,wide,false),f,motto.value,preview);
    }
    function print(){
      if(!cv.isConnected)return;
      const next=image(true);
      cv.width=next.width;cv.height=next.height;cv.getContext('2d').drawImage(next,0,0);
      buttons.forEach((a,i)=>a.setAttribute('aria-pressed',String(i===f)));
      motto.placeholder=f===2?press.poems[day.m-1].join('　'):day.scenePoem;
      $('printSize').textContent=['1200 × 1600','1080 × 1920','2240 × 1480'][f]+'　·　PNG';
    }
    buttons.forEach((b,i)=>b.onclick=()=>{f=i;print()});
    marks.onchange=motto.oninput=print;
    if(picture.index>=0&&!Cut.load('nianhua'))window.addEventListener('printed',print,{once:true});
    print();
    $('saveCard').onclick=()=>savePNG('画中历·日签-'+day.ymd+'.png',image(false));
  }
  $('settings').onclick=$('miniSettings').onclick=()=>stage==='settings'?home():choose('settings');
  $('notes').onclick=()=>choose('notes');
  $('motion').onclick=()=>{
    if(host)send('motion');
    else{
      setMotion(!motion);
      try{localStorage.setItem('suishi.motion',motion?'1':'0')}catch{}
    }
  };
  $('effects').onclick=()=>{$('motion').click();closePop()};
  $('sound').onclick=()=>{if(host)send('mute');else sound(!A.isMuted())};
  $('mute').onclick=()=>{$('sound').click();closePop()};
  $('compact').onclick=()=>view(0);
  $('expand').onclick=()=>view(2);
  $('date').onclick=()=>mode===2?calendar():view(2);
  $('studio').onclick=$('miniStudio').onclick=()=>choose('studio');
  $('about').onclick=$('miniAbout').onclick=()=>{
    closePop();
    if(about.visible)about.close();
    else view(2,()=>about.open(stage==='studio'));
  };
  $('proofApply').onclick=()=>$('photoApply')?.click();
  $('proofBack').onclick=()=>view(2);
  $('proofCancel').onclick=home;
  $('photoSwap').onclick=$('miniSwap').onclick=()=>{
    if(stage==='print')home();
    closePop();liftPrint();portrait.toggle();
  };
  $('painting').onpointermove=e=>{hovering=true;if(portrait.active)portrait.move(e);else picture.pointer(e)};
  $('painting').onpointerleave=()=>{hovering=false;portrait.move(null);picture.pointer(null)};
  $('painting').onclick=e=>{
    if(stage==='print')home();
    if(portrait.active){portrait.tap(e);return}
    liftPrint();picture.cycle();foundation();A.playPaperRustle(.54);
  };
  $('previous').onclick=$('restore').onclick=()=>turn(-1);
  $('peel').onclick=$('next').onclick=()=>turn(1);
  $('today').onclick=$('thisDay').onclick=today;
  $('caption').onclick=phenology;
  $('more').onclick=()=>{
    if(!$('pop').hidden){closePop();return}
    $('pop').hidden=false;$('more').setAttribute('aria-expanded','true');
  };
  $('seeMonth').onclick=$('month').onclick=()=>view(2,()=>calendar());
  $('seeTerm').onclick=$('phenology').onclick=()=>view(2,phenology);
  $('sexagenary').onclick=()=>view(2,lore);
  $('direction').onclick=()=>view(2,()=>compass('caishen'));
  $('clash').onclick=()=>view(2,()=>compass('shafang'));
  $('moon').onclick=()=>view(2,lunarPhase);
  $('download').onclick=()=>view(2,card);
  $('picker').onclick=()=>stage==='picker'?home():calendar();
  $('terms').onclick=()=>stage==='terms'?home():terms();
  $('chronicle').onclick=()=>stage==='lore'?home():lore();
  $('print').onclick=()=>stage==='print'?home():card();
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||!day||e.isComposing||!$('guard').hidden)return;
    if(about.visible&&about.key(e.key)){e.preventDefault();return}
    if(e.key==='Escape'){
      if(tear.busy){resetMotion();showPainting()}else if(stage)leave().then(ok=>{if(ok)home()});else if(!$('pop').hidden)closePop();else if(mode===2)view(0);
      return;
    }
    if(e.target.closest('input,textarea,select')||stage==='studio')return;
    if(e.key.toLowerCase()==='n'){choose('notes');return}
    if(pages.changed)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();const back=e.key==='ArrowLeft';
      if(['picker','terms','festivalList','years'].includes(stage))$(back?'backward':'forward').click();else turn(back?-1:1);
    }
    if(e.key.toLowerCase()==='m')$('sound').click();
    if(e.key.toLowerCase()==='c')view(mode===0?2:0);
    if(e.key==='Home')today();
  });
  async function boot(){
    try{
      const data=await Archive.load();
      if(data.panel==='migrate'){send('pageReady');return}
      if(!host)motion=localStorage.getItem('suishi.motion')!=='0';
      setMotion(data.motion??motion);sound(data.muted??A.isMuted());
      optionsChanged();setSize(data.mode||0);
      await render(Ledger.validDate(data.date)?data.date:current.date);
      await portrait.ready();
      if(data.original&&portrait.saved)portrait.toggle();
      if(data.index!=null&&!portrait.active){
        for(let i=0;i<6&&picture.index!==data.index;i++)picture.cycle();
      }
      foundation();reprint();
      if(data.panel)await choose(data.panel);
      duringBoot=false;started=true;send('pageReady');
    }catch(e){
      console.error(e);
      if(host){send('bootError',{message:String(e.message||e)});return}
      $('notice').textContent=e.message||'历册暂时无法打开，请重试';
      $('notice').style.opacity=1;
    }
  }
  boot();
})();
// 节令小戏只在点按时出现，纸面空闲时仍是一幅完整的山水。
const termLabels='唤鹊 剪窗花 看冰开 撑伞 听雷 立蛋 放纸鸢 沏茶 惊蛙 拂麦 插秧 量日影 风铃 骤雨 拾秋 放河灯 凝露 摇桂 赏菊 融霜 煮水 敲冰凌 扫雪 数九'.split(' ');
