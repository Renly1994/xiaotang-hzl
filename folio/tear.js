// 纸页绕一根随手势偏转的圆柱翻卷。正面、纸背和纤维共用同一条折痕。
function createTear(events){
  const {sin,cos,atan2,hypot,abs,max,min,PI}=Math;
  const clamp=(v,a=0,b=1)=>max(a,min(b,v));
  const time=()=>performance.now()*.001;
  const smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
  const rand=i=>{const n=sin(i*41.12+32)*13573.7;return n-Math.floor(n)};
  const A=AlmanacAudio;
  const rip=new Audio(window.embeddedArt?.fibers||(window.chrome?.webview?'art/fibers':'art/fibers.mp3'));
  rip.volume=.64;
  const sheet=document.createElement('canvas');
  let page=null;
  function start(dir=1,point=null){
    if(page)return false;
    const data=events.prepare(dir);
    if(!data)return false;
    const {current,under,zone}=data,[x,,w,h]=zone;
    const side=point?(point.x<x+w/2?-1:1):dir;
    const scale=min(1.65,current.width/w);
    const size=window.inkDesk?1:Math.ceil((hypot(w,h)+w*.2+4)*scale);
    if(sheet.width!==size)sheet.width=sheet.height=size;
    const now=time();
    page={dir,zone,side,scale,ready:data.next,roll:sheet.getContext('2d'),
      face:dir>0?current:under,base:dir>0?under:current,
      down:point,angle:point ? .6 : .39,velocity:0,last:now,
      start:now,from:point ? .013 : 0,travel:0,
      duration:dir>0 ? .94 : .79,commit:!point,ripped:false};
    page.travel=page.from;
    if(data.ready){
      const p=page;
      p.waiting=true;
      data.ready.finally(()=>{
        if(page!==p)return;
        p.waiting=false;p.start=time();events.wake();
      });
    }
    if(!rip.muted)A.playPaperRustle(.38);
    events.wake();return true;
  }
  function move(point){
    const p=page;
    if(!p?.down)return;
    const h=p.zone[3],now=time();
    const dx=max(0,(p.down.x-point.x)*p.side),dy=max(0,p.down.y-point.y);
    const a=clamp(atan2(dx+11,dy+16),.018,1.04);
    const d=(dx*sin(a)+dy*cos(a))/h;
    const next=.013+min(.61,d/2.24);
    const dt=max(.004,now-p.last);
    p.velocity=p.velocity*.32+(next-p.travel)/dt*.68;
    if(!rip.muted&&abs(next-(p.rustle||0))>.044){
      p.rustle=next;
      if(next>.325&&next>p.travel)A.playTearStep(next);
      else A.playPaperRustle(.16+next*.4);
    }
    p.angle=a;p.last=now;p.travel=next;events.wake();
  }
  function end(cancel=false){
    const p=page;
    if(!p?.down)return;
    if(cancel){reset();events.wake();return}
    p.down=null;p.start=time();p.from=p.travel;
    const flick=p.start-p.last<.105&&p.velocity>.55&&p.travel>.049;
    p.commit=p.travel>.125||flick;
    p.duration=p.commit?(.91-.69*p.from)*(flick ? .76 : 1):.29;
    if(!p.commit&&!rip.muted)A.playPaperRustle(.24);
    events.wake();
  }
  function reset(){
    page=null;
    sheet.width=sheet.height=1;sheet.release?.();
    if(!rip.paused)rip.pause();
  }
  function ripSound(){
    if(A.isMuted()||rip.muted)return;
    rip.volume=.64*(A.volume?.()??1);
    rip.currentTime=0;rip.playbackRate=1.02+Math.random()*.055;
    rip.play().catch(()=>A.playTearComplete());
  }

  // 顶端沿装订线从起角的一侧逐齿绷开，纸屑受惯性和重力飘落。
  function fibers(c,w,u){
    if(u<.33)return;
    for(let i=0;i<61;i++){
      const d=(u-.33-.34*i/61)/.32;
      if(d<=0||d>=1)continue;
      c.save();
      c.translate(w*(1-i/61)+d*(rand(i)*48-27),3+d*(rand(i+99)*37-24)+d*d*84);
      c.rotate(i*3+d*11);
      c.globalAlpha*=1-smooth((d-.21)/.79);
      c.beginPath();c.moveTo(-2,-.4);c.lineTo(1,-1);c.lineTo(2+rand(i+17)*3,.6);c.lineTo(-.7,1.2);c.closePath();
      c.fillStyle=i%3?'#fff9e9':'#dcc7a5';c.fill();
      c.strokeStyle='#7c562936';c.lineWidth=.6;c.stroke();c.restore();
    }
  }
  function turn(c,p,u){
    const [x,y,w,h]=p.zone;
    const mirror=p.side<0;
    const tear=smooth((u-.325)/.36);
    const tilt=p.angle+(.125-p.angle)*smooth((u-.27)/.47);
    const nx=sin(tilt),ny=cos(tilt);
    const slip=(.16+.008*sin(tear*PI*24))*smooth((u-.275)/.17)*(1-smooth((u-.66)/.21));
    const loose=tear*w,pivot=w-loose,extra=slip*loose;
    const distance=u*h*2.24;
    const radius=min(.212*distance,h*(.033+.056*sin(PI*u)));
    const length=w*nx+(h+extra)*ny;
    const hinge=length-(distance+PI*radius)*.5;
    const crest=hinge+radius;
    if(c.curl){
      c.curl(p,nx,ny,hinge,radius,pivot,slip);
      if(u>.33){
        c.save();c.translate(x,y);
        if(mirror){c.translate(w,0);c.scale(-1,1)}
        fibers(c,w,u);c.restore();
      }
      return;
    }
    c.save();c.translate(x,y);
    c.drawImage(p.base,0,0,w,h);
    if(mirror){c.translate(w,0);c.scale(-1,1)}
    if(crest<0){fibers(c,w,u);c.restore();return}
    const k=p.scale,r=p.roll,bitmap=r.canvas;
    const inset=nx*(h+extra)+1,span=inset+w*ny+1;
    // 先把墨版转入折痕坐标系。断开的纸沿重力方向下坠，未断部分仍然紧贴书脊。
    r.resetTransform();r.clearRect(0,0,bitmap.width,bitmap.height);
    r.setTransform(k*ny,k*nx,-k*nx,k*ny,inset*k,0);
    function panel(left,right,torn){
      if(right<=left)return;
      r.save();
      if(torn)r.transform(1,slip,0,1,0,-pivot*slip);
      r.beginPath();r.moveTo(left,h);r.lineTo(left,0);
      if(torn){
        for(let j=1;j<(right-left)/2;j++){
          const i=Math.floor(left/2)+j;
          r.lineTo(i*2,rand(i)*2.7+(i%4===0?2.2:0));
        }
      }
      r.lineTo(right,0);r.lineTo(right,h);r.closePath();
      if(torn){r.strokeStyle='#9d793e4c';r.lineWidth=1.5;r.stroke()}
      r.clip();
      if(mirror){r.translate(w,0);r.scale(-1,1)}
      r.drawImage(p.face,0,0,w,h);r.restore();
    }
    panel(0,pivot+.65,false);panel(pivot,w,true);
    c.save();
    c.beginPath();c.rect(0,0,w,h);c.clip();
    const shade=c.createLinearGradient(0,0,0,extra+9);
    shade.addColorStop(0,'#5331184e');shade.addColorStop(1,'#46231600');
    c.fillStyle=shade;c.fillRect(pivot,0,loose,extra+9);
    c.transform(ny,-nx,nx,ny,0,0);
    const shadow=c.createLinearGradient(0,crest-1,0,crest+radius*1.55+8);
    shadow.addColorStop(0,'#47281281');shadow.addColorStop(.24,'#50291242');shadow.addColorStop(1,'#4d2b1100');
    c.fillStyle=shadow;c.fillRect(-inset,crest-1,span,radius*1.55+10);
    c.restore();
    c.save();c.transform(ny,-nx,nx,ny,0,0);c.translate(-inset,0);
    // 投影 s → R sin(s/R)。靠近卷边处行距逐渐收窄，过顶后再展开成镜像纸背。
    function rows(a,b,top,bottom){
      if(b<=a||b<=0||a>=length)return;
      const factor=(bottom-top)/(b-a),lo=max(0,a),hi=min(b,length);
      c.drawImage(bitmap,0,k*lo,span*k,(hi-lo)*k,0,top+(lo-a)*factor,span,(hi-lo)*factor+.64);
    }
    function arc(first){
      const project=z=>first?flat-radius*sin(z):hinge+radius*sin(z);
      for(let i=0;i<13;i++){
        const a=first+i*PI/26,b=first+(i+1)*PI/26;
        rows(hinge+radius*a,hinge+radius*b,project(a),project(b));
      }
    }
    const middle=hinge+radius*PI*.5,flat=hinge+radius*PI;
    rows(0,hinge,0,hinge);
    arc(0);
    const back=r.createLinearGradient(0,middle,0,flat+radius*2.5);
    back.addColorStop(0,'#8d6846f2');back.addColorStop(.08,'#dfc5a6ed');
    back.addColorStop(.23,'#fffef0e1');back.addColorStop(.40,'#fff8e8d2');
    back.addColorStop(.75,'#faf0dccc');back.addColorStop(1,'#ede3cebf');
    r.save();
    r.setTransform(k,0,0,k,0,0);r.globalCompositeOperation='source-atop';
    r.fillStyle=back;r.fillRect(0,middle,span,length-middle);r.restore();
    c.save();c.translate(0,hinge+flat);c.scale(1,-1);
    c.save();c.shadowColor='#48261170';
    c.shadowBlur=7+radius*.47;c.shadowOffsetY=radius*.23;c.shadowOffsetX=-p.side*radius*.13;
    rows(flat,length,flat,length);c.restore();
    arc(PI/2);c.restore();
    // 卷边最薄处只剩一线纸白。两端算到斜页真实边界，避免越过纸角。
    const atY=(y,k)=>(ny*middle-y-k*(nx*middle-pivot))/(nx+k*ny);
    const left=max(-nx*middle/ny,min(atY(h,0),atY(h,slip)));
    const right=min((w-nx*middle)/ny,atY(0,0),atY(0,slip));
    if(right>left){
      c.fillStyle='#986a4280';c.fillRect(inset+left,crest-.18,right-left,1.08);
      c.fillStyle='#fff9e9db';c.fillRect(inset+left,crest-.73,right-left,.8);
    }
    c.restore();
    fibers(c,w,u);
    c.restore();
  }
  function draw(c,t){
    const p=page;
    if(!p||p.waiting)return;
    const animated=events.animated();
    if(!animated&&p.down)return;
    if(!p.down){
      const f=animated?clamp((t-p.start)/p.duration):1;
      const ease=p.commit ? .24*f+.76*smooth(f) : 1-(1-f)**3;
      p.travel=p.from+((p.commit?1:0)-p.from)*ease;
      if(f>=1){
        page=null;
        sheet.width=sheet.height=1;sheet.release?.();
        if(p.commit){
          if(!p.ripped&&p.dir===1)ripSound();
          if(animated&&!c.curl)c.drawImage(p.dir>0?p.base:p.face,...p.zone);
          events.commit(p.dir,p.ready);
        }
        return;
      }
    }
    if(p.commit&&!p.ripped&&p.travel>.31){
      p.ripped=true;
      if(p.dir===1)ripSound();else if(!rip.muted)A.playPaperRustle(.54);
    }
    turn(c,p,p.dir>0?p.travel:1-p.travel);
  }
  return {start,move,end,draw,reset,mute(on){rip.muted=on},
    get busy(){return !!page},get active(){return !!page&&!page.down&&!page.waiting}};
}
