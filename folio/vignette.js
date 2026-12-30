// 物候延续数日，节气题款只落在交节当天。
function landscapeTitle({exactTerm,pentadName}){
  return exactTerm?exactTerm.name+'　'+pentadName:pentadName;
}

// 桌面取画心，展开看全幅。两处共享同一幅画的时辰、笔记与动画时钟。
function createVignette(press){
  const env=createSeasons(),story=createStories();
  // 横景取远山与市井。人物画两边配对句，给画心留足高度。
  const framed={栽种:61,理发:0,纳财:22,祈福:14,裁衣:64,求医:20,动土:16,作灶:19,交易:67,移徙:70,修造:105};
  const positions={会友:139,读书:80,出行:49,远行:140,开市:93,破屋:105,嫁娶:93,沐浴:159,元旦:86,纳采:34,安床:134,入宅:65,词讼:113,伐木:155};
  const names={会友:'围炉会友',读书:'一灯如豆',祈福:'灯火祈福',出行:'踏歌出行',远行:'行过万重山',开市:'开市大吉',纳财:'招财进宝',作灶:'人间烟火',栽种:'春种秋收',嫁娶:'花好月圆'};
  let day,index,order,key,choice,top=0,inset=0,mouse;
  const selected=()=>choice&&(index===-2||index===-1&&!storyPlate(key));
  const taboo=()=>selected()&&choice==='忌';
  function set(d,h,marked){
    const t=performance.now()/1000;
    day=d;mouse=null;
    env.set(d,h,t);story.set(d,t,h);
    choose(marked);
  }
  function choose(marked,play=false){
    const t=performance.now()/1000;
    const latest=marked.at(-1);
    choice=latest?.[0];
    key=latest?.slice(1)||story.base;
    story.stop();
    if(latest&&storyPlate(key)){
      story.play(key,latest[0]==='宜',t,true);
      if(play&&choice==='宜')story.tap(t,{x:310,y:363},true);
    }
    const g=press.plate(day);
    const landscape=!day.festival||day.termInfo.exactTerm||latest&&!storyPlate(key);
    order=[...(storyPlate(key)?[-2]:[]),...(landscape?[-1]:[]),g,(g+1)%4,(g+2)%4,(g+3)%4];
    index=day.festival&&!latest?g:order[0];
    if(index>=0)Cut.load('nianhua');
  }
  function cycle(){
    index=order[(order.indexOf(index)+1)%order.length];
    if(index>=0)Cut.load('nianhua');
    if(index===-1)env.gust(160,166,true);
    if(index===-2&&!taboo())story.tap(performance.now()/1000,{x:310,y:344},true);
  }
  function title(){
    if(index>=0)return press.gifts[index][0];
    if(index===-1)return selected()?choice+'　'+key:landscapeTitle(day.termInfo);
    if(taboo())return '忌　'+key;
    if(story.scene==='听琴')return '月下听琴';
    if(key==='会友'&&day.termInfo.termMeta.season!=='winter')return '把盏会友';
    return names[key]||key;
  }
  function pointer(e){
    if(!e){mouse=null;return}
    const r=e.currentTarget.getBoundingClientRect();
    const pad=r.width*inset/400,k=620/(r.width-pad*2);
    mouse={x:(e.clientX-r.x-pad)*k,y:top+(e.clientY-r.y)*k};
  }
  function emblem(c,small){
    c.save();c.translate(inset+(small?11:21),small?11:20);
    if(!small)c.scale(1.3,1.3);
    const ink=taboo()?'#333a3b':'#a52a1e',paper='#fff1cf';
    Cut.box(c,0,0,32,84,2,paper,ink,1.4);
    Cut.box(c,2,2,28,80,1,null,ink,.65);
    Cut.box(c,3,3,26,26,1,ink);
    Cut.type(c,choice,16,16.5,'bold 21px '+Cut.kai,paper);
    const gap=Math.min(21,47/key.length);
    Cut.vertical(c,key,16,55-gap*(key.length-1)/2,Math.min(18,gap),gap,ink);
    c.restore();
  }
  function draw(c,small,animate=true){
    const t=performance.now()/1000;
    env.update(t,mouse,animate);story.tick(t);
    if(index===-2&&!story.ready())return false;
    if(index>=0&&!Cut.load('nianhua'))return false;
    const width=small?400:550,height=small?224:532;
    inset=small&&index===-2&&key in framed?52:0;
    top=small?(index===-2?framed[key]??positions[key]??107:70):10;
    c.save();c.beginPath();c.rect(0,0,width,height);c.clip();
    if(inset){
      const color=press.tone(day);
      Cut.box(c,0,0,width,height,0,'#fcf2d9');
      for(const [i,v] of press.poems[day.m-1].entries()){
        const x=i?26:374;
        Cut.vertical(c,v,x,34,19,26,color);
        for(const y of [11,213]){
          c.save();c.translate(x,y);c.rotate(Math.PI/4);
          Cut.box(c,-3,-3,6,6,0,Cut.red);c.restore();
        }
        const line=i?inset-3:width-inset+3;
        Cut.line(c,line,0,line,height,color,1.1);
      }
    }
    const k=(width-inset*2)/620;
    c.save();c.beginPath();c.rect(inset,0,width-inset*2,height);c.clip();
    c.translate(inset,0);c.scale(k,k);c.translate(0,-top);
    if(index===-2){
      if(taboo())c.filter='grayscale(96%) sepia(10%) contrast(92%) brightness(94%)';
      story.draw(c,t,env,mouse,2,animate&&!taboo());
      if(taboo()){
        c.filter='none';
        const shade=c.createRadialGradient(310,top+height/k/2,70,310,top+height/k/2,427);
        shade.addColorStop(0,'#12344008');shade.addColorStop(1,'#071c2a8c');
        Cut.box(c,0,0,620,620,0,shade);
      }
    }else{
      if(taboo())c.filter='grayscale(96%) sepia(10%) contrast(92%) brightness(94%)';
      env.sky(c,t,2);
      if(animate&&!taboo()){env.birds(c,t);env.weather(c,t,false);env.drift(c,t)}
    }
    c.restore();
    if(index>=0){
      const wash=Cut.ramp(c.createLinearGradient(0,0,400,0),'#fbf0d7eb','#fff7ddbe','#faf0d64d');
      Cut.box(c,0,0,400,224,0,wash);
      press.printGift(c,index,13,4,221);
      Cut.vertical(c,title(),335,43,37,44,press.tone(day),Cut.brush);
      Cut.seal(c,'吉祥',282,163,31,Cut.red);
    }
    if(selected())emblem(c,small);
    c.restore();return true;
  }
  return {set,choose,cycle,draw,pointer,title,get index(){return index},get quiet(){return taboo()||(index===-2&&story.settled)},
    hour(h){story.hour(h);env.hour(h)}};
}
