// 头部以照片内的下巴为锚点。换布景、缩放和印年历共用这一组坐标。
const PetLayers=(()=>{
  const {canvas,clamp,rand,circle}=Cut;
  const samples=['kitten','jacket','sailor','scarf','huamao','fuwang','mianmao','mianquan','huadian','mili','tuantuan'];
  // 两张年画沿下颌分层，红绳和前爪始终留在底层。轮廓坐标对应 1254 方形原稿。
  const prints={
    4:{name:'花生',bounds:[.089,.003,.884,.999],eyes:[[.402,.418],[.620,.373]],
      head:{x:.519,y:.635,w:.87,h:.635},
      face:'M0 0H1254V706L936 721Q770 811 643 802Q410 798 276 704H0Z',
      body:'M0 0H1254V716L940 722Q830 634 655 651Q410 650 270 706H0Z'},
    5:{name:'旺仔',bounds:[.06,.006,.952,.999],eyes:[[.38,.329],[.622,.259]],
      head:{x:.526,y:.614,w:.86,h:.614},
      face:'M0 0H1254V634L956 639Q813 799 657 777Q425 749 287 690H0Z',
      body:'M0 0H1254V644L948 639Q785 608 659 630Q429 644 296 695H0Z'}
  };
  const sway=p=>p.sway??(p.blob?0:1);
  // 从透明轮廓的肩颈收窄处估算分界，保留耳尖到脸颊的最大宽度。
  function outline(alpha,l,t,r,b,aspect){
    if((r-l)*aspect>1.13*(b-t)){
      // 卧姿在背部与耳朵之间找肩颈的凹处，避免把整个背部选进头层。
      const rim=[];
      for(let x=l;x<r;x++){
        let y=t;
        while(y<b&&alpha[(y*80+x)*4+3]<105)y++;
        rim.push((y-t)/(b-t));
      }
      const side=rim.indexOf(Math.min(...rim))<rim.length/2?1:-1;
      if(side<0)rim.reverse();
      const from=Math.round(rim.length*.35),to=Math.round(rim.length*.61);
      const depth=Math.max(...rim.slice(from,to));
      if(depth>.105&&depth<.48){
        const end=rim.indexOf(depth,from),w=(end+3)/80;
        const x=side>0?l/80+.53*w:r/80-.53*w;
        const y=(t+(b-t)*clamp(.71-.43*depth,.54,.65))/80;
        return [x,y,w,{side,depth}];
      }
    }
    let min=r,max=l,chin,score=0;
    for(let y=t;y<t+(b-t)*.59;y++){
      let a=r,z=l;
      for(let x=l;x<r;x++)if(alpha[(y*80+x)*4+3]>96){a=Math.min(a,x);z=x+1}
      if(z<=a)continue;
      min=Math.min(min,a);max=Math.max(max,z);
      const f=(y-t)/(b-t),gain=1-(z-a)/(max-min)-Math.abs(f-.37)*.88;
      if(f>.24&&gain>score){chin=[(a+z)/160,(y+.047*(b-t))/80,(max-min+4)/80];score=gain}
    }
    return chin;
  }
  function head(p){
    if(p.head)return p.head;
    if(prints[p.preset])return prints[p.preset].head;
    if(p.top){const [l,t,r,b]=p.top.bounds;return {x:(l+r)/2,y:b,w:r-l,h:b-t}}
    if(!p.blob)return {x:.509,y:.394,w:.646,h:.407};
    const [l,t,r,b]=p.bounds;
    if(p.cut){
      const [x,y,w]=p.neck||[(l+r)/2,t+.42*(b-t),.9*(r-l)];
      return {x,y,w,h:y-t+.035};
    }
    if(p.eyes){
      const [[a,b],[c,d]]=p.eyes;
      const span=Math.hypot((c-a)*p.img.width,(d-b)*p.img.height);
      return {x:(a+c)/2,y:clamp((b+d)/2+1.35*span/p.img.height),
        w:clamp(4*span/p.img.width,.06,1.45),h:clamp(3.86*span/p.img.height,.06,1.35)};
    }
    const w=Math.min(.65,.54*p.img.height/p.img.width),h=w*p.img.width/p.img.height;
    return {x:.5,y:.44+h/2,w,h};
  }
  function joint(p,r){
    const a=head(p);
    return {x:r.x+a.x*r.w,y:r.y+a.y*r.h,w:a.w*r.w,h:a.h*r.h};
  }
  function contour(p,j,under=false){
    const {x,y,w,h}=j,mask=new Path2D();
    if(p.head?.line){
      for(const [u,v] of p.head.line){
        const overlap=under ? .115*clamp(1+v*3)*clamp(2.25-4.5*Math.abs(u)) : 0;
        mask.lineTo(x+w*u,y+h*(v-overlap));
      }
    }else if(p.neck?.[3]){
      const {side,depth}=p.neck[3],edge=clamp(1-depth*1.55,.4,.85);
      const curve=new Path2D();
      curve.moveTo(-.64,-1.08);curve.lineTo(.54,-1.08);
      if(under){
        curve.lineTo(.42,-edge);curve.quadraticCurveTo(.18,-.23,-.19,-.26);
        curve.lineTo(-.33,-.39);curve.lineTo(-.39,.04);curve.lineTo(-.64,.04);
      }else{
        curve.lineTo(.49,-edge);
        curve.bezierCurveTo(.42,-.22,.27,0,0,0);
        curve.quadraticCurveTo(-.22,0,-.32,-.12);
        curve.lineTo(-.37,.07);curve.lineTo(-.64,.07);
      }
      mask.addPath(curve,new DOMMatrix([w*side,0,0,h,x,y]));
    }else{
      const left=x-w*(p.cut ? .6 : .54),right=x+w*(p.cut ? .48 : .54);
      mask.moveTo(left,y-.32*h);mask.lineTo(left,y-.86*h);
      mask.quadraticCurveTo(left,y-h,left+.14*w,y-h);
      mask.lineTo(right-.14*w,y-h);mask.quadraticCurveTo(right,y-h,right,y-.86*h);
      if(under){
        mask.lineTo(right,y-.008*h);
        mask.bezierCurveTo(x+.25*w,y-.008*h,x+.34*w,y-.116*h,x+.18*w,y-.116*h);
        mask.lineTo(x-.18*w,y-.116*h);
        mask.bezierCurveTo(x-.34*w,y-.116*h,x-.25*w,y-.008*h,left,y-.008*h);
      }else{
        mask.lineTo(right,y-.32*h);
        mask.bezierCurveTo(x+.36*w,y-.1*h,x+.21*w,y,x,y);
        mask.bezierCurveTo(x-.26*w,y,x-.42*w,y-.1*h,left,y-.32*h);
      }
    }
    mask.closePath();
    return mask;
  }
  function trace(points,r){
    if(points.length<8)return;
    const xs=points.map(a=>a.x),ys=points.map(a=>a.y);
    const y=Math.max(...ys);
    const w=Math.max(...xs)-Math.min(...xs),h=y-Math.min(...ys);
    if(w<24||h<24)return;
    const chin=points.filter(a=>a.y>=y-h*.024).map(a=>a.x);
    const x=(Math.min(...chin)+Math.max(...chin))/2;
    return {x:(x-r.x)/r.w,y:(y-r.y)/r.h,w:w/r.w,h:h/r.h,line:points.map(a=>[(a.x-x)/w,(a.y-y)/h])};
  }
  function guide(c,p,r,points){
    const j=joint(p,r),path=points?new Path2D():contour(p,j);
    if(points)for(const a of points)path.lineTo(a.x,a.y);
    c.save();c.lineWidth=2.6;c.strokeStyle='#5432199a';c.stroke(path);
    c.lineWidth=1.6;c.setLineDash([6,4]);c.strokeStyle='#fff3cc';c.stroke(path);
    c.setLineDash([]);if(!points)circle(c,j.x,j.y,4,'#b62b23','#fff5ce',1.6);c.restore();
  }
  // 普通照片挖掉原头部后，从外圈逐级向内补景，转头露出的位置不会留下一对旧耳朵。
  function fillBehind(body){
    const levels=[body];
    let w=body.canvas.width,h=body.canvas.height;
    while(w>3){
      const next=canvas(w=Math.ceil(w/2),h=Math.ceil(h/2));
      next.drawImage(levels.at(-1).canvas,0,0,w,h);levels.push(next);
    }
    while(levels.length>1){
      const level=levels.pop(),base=levels.at(-1);
      base.globalCompositeOperation='destination-over';
      base.drawImage(level.canvas,0,0,base.canvas.width,base.canvas.height);
    }
  }
  // 成品分两种。分层底片直接合成；整张照片按所选轮廓分离，颈下保留绒毛搭接。
  function split(c,p,r,k,paint){
    const j=joint(p,r),face=canvas(550,532,k);
    face.imageSmoothingQuality='high';
    if(p.top){
      paint(c,p);paint(face,{...p,img:p.top.img});
      return {j,face:face.canvas};
    }
    paint(face,p);
    const mask=canvas(550,532,k);
    const print=prints[p.preset],dressed=!print&&!p.blob&&p.preset&&!p.head;
    function cutPrint(ctx,path){
      ctx.save();ctx.translate(r.x,r.y);ctx.scale(r.w/1254,r.h/1254);
      ctx.fill(new Path2D(path));ctx.restore();
    }
    const outline=contour(p,dressed?{...j,y:j.y-.06*j.h,h:.94*j.h}:j);
    if(print)cutPrint(mask,print.face);
    else mask.fill(outline);
    if(p.head?.line){
      mask.lineWidth=Math.min(j.w,j.h)*.025;mask.stroke(outline);
    }
    face.globalCompositeOperation='destination-in';
    face.filter='blur('+Math.max(.6,Math.min(j.w,j.h)*(p.cut ? .011 : .023)*k)+'px)';
    face.drawImage(mask.canvas,0,0,550,532);
    const body=canvas(550,532,k);body.imageSmoothingQuality='high';
    paint(body,p);
    body.globalCompositeOperation='destination-out';
    if(p.cut)body.filter='blur('+1.1*k+'px)';
    if(print)cutPrint(body,print.body);
    else if(dressed){
      body.save();
      body.translate(r.x,r.y);body.scale(r.w/1024,r.h/1536);
      body.fill(new Path2D('M0 0H1024V570H708 C653 548 685 490 580 490 H438 C362 490 358 548 312 578 L0 595Z'));
      body.restore();
    }else body.fill(p.cut||p.head?.line?contour(p,j,true):outline);
    if(!p.cut){
      body.save();
      body.beginPath();body.rect(0,0,550,j.y-j.h*.18);body.clip();
      body.lineWidth=Math.min(j.w,j.h)*.05;body.stroke(outline);body.restore();
      body.resetTransform();body.imageSmoothingQuality='low';
      fillBehind(body);
    }
    c.save();c.beginPath();c.rect(r.x,r.y,r.w,r.h);c.clip();
    c.drawImage(body.canvas,0,0,550,532);c.restore();
    return {j,face:face.canvas};
  }

  // 表情只取样片眼鼻附近的毛发，衣领和身子始终用原底片。
  function smile(img,r,k){
    const face=canvas(550,532,k);
    face.drawImage(img,r.x,r.y,r.w,r.h);
    face.globalCompositeOperation='destination-in';
    face.translate(r.x+r.w*.49,r.y+r.h*.272);
    face.rotate(-.26);face.scale(.21*r.w,.124*r.h);
    const g=face.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,'black');g.addColorStop(.74,'black');g.addColorStop(1,'transparent');
    face.fillStyle=g;face.fillRect(-8,-8,16,16);
    return face.canvas;
  }
  // 逆时针的椭圆，四段曲线拼成。
  function hole(c,x,y,rx,ry,angle){
    const k=.5523,co=Math.cos(angle),si=Math.sin(angle);
    const at=(u,v)=>[x+u*rx*co-v*ry*si,y+u*rx*si+v*ry*co];
    c.moveTo(...at(1,0));
    c.bezierCurveTo(...at(1,-k),...at(k,-1),...at(0,-1));
    c.bezierCurveTo(...at(-k,-1),...at(-1,-k),...at(-1,0));
    c.bezierCurveTo(...at(-1,k),...at(-k,1),...at(0,1));
    c.bezierCurveTo(...at(k,1),...at(1,k),...at(1,0));
    c.closePath();
  }
  // 眼睑由上下合拢，眨眼只取双眼的区域。点按时才连同嘴角一起笑。
  function expression(c,face,r,closed,blink){
    c.save();
    const eyes=[[.407,.256],[.569,.226]];
    if(blink){
      c.beginPath();
      for(const [x,y] of eyes){
        c.moveTo(r.x+x*r.w,r.y+y*r.h);
        c.ellipse(r.x+x*r.w,r.y+y*r.h,.074*r.w,.045*r.h,-.26,0,Math.PI*2);
      }
      c.clip();
    }
    // 眼孔与外框反向走线，按默认的非零规则镂空。桌面版的画布没有 evenodd。
    c.beginPath();c.rect(0,0,550,532);
    const open=1-closed;
    if(open>.01)for(const [x,y] of eyes)hole(c,r.x+x*r.w,r.y+y*r.h,.047*r.w*Math.sqrt(open),.029*r.h*open,-.26);
    c.clip();
    c.globalAlpha=clamp(2.2*closed);
    c.drawImage(face,0,0,550,532);
    c.restore();
  }
  function nod(c,layers,pose){
    const {x,y,h}=layers.j;
    const neck=y-.065*h;
    c.translate(x+pose.dx*h,neck+pose.dy*h);
    c.rotate(pose.turn);c.translate(-x,-neck);
    c.drawImage(layers.face,0,0,550,532);
  }
  // 眼神先到，头部随后。每次点按从上一帧的姿态和速度接着走。
  function movement(){
    let last=0,turn=0,v=0,dy=0,vy=0,dx=0,vx=0,next=0,start=0,side=1,action=0,press=false;
    function play(t,mode,direction,clicked){
      start=t;side=direction;press=clicked;action=mode;next=t+5.8+3.8*rand(t);
    }
    function step(t,p,aim){
      if(!last||t-last>.35){
        turn=dy=dx=vy=v=vx=0;
        if(!next||t>next)next=t+2.5;
      }
      if(t>=next)play(t,sway(p),-side,false);
      const u=t-start,amount=(p.cut||p.top?1:.64)*(press?1:.67);
      const beat=(a,b)=>Math.exp(-(((u-a)/b)**2));
      const breath=Math.sin(t*2.7+.33*Math.sin(t*1.6));
      let angle=0,lift=0,lean=0;
      if(action&&u<2.4){
        if(action===2){
          angle=.047*beat(.42,.32);
          lift=-.021*beat(.1,.1)+.056*beat(.32,.125)+.031*beat(.69,.12);
        }else if(action===3){
          angle=.15*beat(.47,.31)-.083*beat(.98,.29);
          lean=.04*beat(.42,.32)-.022*beat(1,.35);
          lift=-.036*beat(.33,.24)+.024*beat(.8,.22);
        }else{
          angle=-.027*beat(.08,.069)+.171*beat(.41,.23)-.096*beat(.91,.24)+.031*beat(1.33,.20);
          lift=-.019*beat(.29,.18)+.018*beat(.68,.17)-.011*beat(1.06,.22);
          lean=.012*beat(.54,.26)-.008*beat(.98,.22);
        }
      }
      const limit=p.neck?.[3]&&!p.top&&!p.head?.line?.length ? .49 : 1;
      const goal=(side*angle*amount+(aim?.x||0)*.058+.008*breath)*limit;
      const down=(lift*amount+.004*breath+(aim?.y||0)*.009)*limit;
      let dt=clamp(t-last,0,.08);last=t;
      while(dt>0){
        const s=Math.min(dt,1/120);dt-=s;
        v+=((goal-turn)*224-23*v)*s;turn+=v*s;
        vy+=((down-dy)*315-28*vy)*s;dy+=vy*s;
        vx+=((side*lean*amount*limit-dx)*175-20*vx)*s;dx+=vx*s;
      }
      return {turn,dy,dx,active:u<2||Math.abs(v)>.045};
    }
    return {step,play};
  }
  return {samples,prints,sway,outline,head,guide,trace,split,nod,smile,expression,movement};
})();
