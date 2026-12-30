// 画版以 620 为一边。加载时只取当前季节，按原印版上的四格切换景别。
const Cut = (() => {
  const {sin,cos,sqrt,PI,max,min}=Math;
  const ink='#251e18',red='#b52b1c',rice='#ffebc9',gold='#e8ba79',tau=2*PI;
  const kai='"STKaiti","KaiTi","LXGW WenKai",serif',brush='"STXingkai","华文行楷","KaiTi",serif';
  const clamp=(v,a=0,b=1)=>max(a,min(b,v)),mix=(a,b,x)=>a+(b-a)*x;
  const ease=v=>(v=clamp(v),v*v*(3-2*v));
  const rand=n=>{const v=sin(12.9898*n+4.42)*43758.5453;return v-Math.floor(v)};
  const images=new Map();
  const originals=['winter','spring','summer','autumn'];
  const src=name=>window.embeddedArt?.[name]||(window.chrome?.webview?'art/'+name:(originals.includes(name)?'plates/':'art/')+name+'.png');
  function load(name){
    let img=images.get(name);
    const now=performance.now();
    if(!img){
      const limit=window.inkDesk?2:5;
      if(images.size>=limit)images.delete(images.keys().next().value);
      img=new Image();
      img.onload=()=>window.dispatchEvent(new Event('printed'));
      img.src=src(name);
      images.set(name,img);
    }
    if(img.touched!==now){images.delete(name);images.set(name,img);img.touched=now}
    return img.complete&&img.naturalWidth?img:null;
  }
  // 只给被用到的画格套色。棕版保留轮廓，绿版落在中间调，朱版留给暖红色。
  const prints=new WeakMap();
  function printPlate(img,i=-1){
    if(!prints.has(img))prints.set(img,new Map());
    const cache=prints.get(img);
    if(cache.has(i))return cache.get(i);
    const w=i<0?img.width:img.width/2,h=i<0?img.height:img.height/2;
    const k=min(1,(window.inkDesk?window.inkDesk.tile(i):i<0?1240:780)/w);
    if(window.inkDesk){
      const paper=inkDesk.plate(img,i,w*k,h*k);
      cache.clear();cache.set(i,paper);return paper;
    }
    const out=canvas(w,h,k);
    if(i<0)out.drawImage(img,0,0);
    else out.drawImage(img,i%2*w+3,(i>>1)*h+3,w-6,h-6,0,0,w,h);
    const pixels=out.getImageData(0,0,out.canvas.width,out.canvas.height),p=pixels.data;
    for(let j=0;j<p.length;j+=4){
      if(!p[j+3])continue;
      const r=p[j],g=p[j+1],b=p[j+2],v=(r+2*g+b)/1020;
      const mid=4*v*(1-v),vermilion=clamp((r-g-30)/66),warm=clamp((r-b-24)/47);
      const leaf=mid*(1-warm)*(1-vermilion)*clamp((v-.13)*4.6);
      p[j]=mix(43+212*v-68*leaf,60+.70*r,vermilion);
      p[j+1]=mix(25+221*v-8*mid+3*leaf,13+.62*g,vermilion);
      p[j+2]=mix(15+196*v-28*mid+5*leaf,13+.46*g,vermilion);
    }
    out.putImageData(pixels,0,0);if(cache.size>=2)cache.delete(cache.keys().next().value);cache.set(i,out.canvas);
    return out.canvas;
  }
  function draw(c,name,i,x=0,y=0,w=620,h=w){
    const a=load(name);
    if(!a)return false;
    c.drawImage(printPlate(a,i),x,y,w,h);
    return true;
  }
  function canvas(w,h=w,k=1){
    const el=document.createElement('canvas');
    el.width=Math.round(w*k);el.height=Math.round(h*k);
    const c=el.getContext('2d');
    c.scale(k,k);c.lineJoin=c.lineCap='round';
    return c;
  }
  function color(c,fill,stroke,lw=1){
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.lineWidth=lw;c.strokeStyle=stroke;c.stroke()}
  }
  function circle(c,x,y,r,fill,stroke,lw=1,ry=r){
    c.beginPath();c.ellipse(x,y,max(0,r),max(0,ry),0,0,tau);
    color(c,fill,stroke,lw);
  }
  function path(c,data,fill,stroke,lw=1){
    const p=new Path2D(data);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(stroke){c.lineWidth=lw;c.strokeStyle=stroke;c.stroke(p)}
  }
  function line(c,x,y,u,v,col,lw=1){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);color(c,null,col,lw);
  }
  function box(c,x,y,w,h,r,fill,stroke,lw=1){
    c.beginPath();c.roundRect(x,y,w,h,r);color(c,fill,stroke,lw);
  }
  function ramp(g,...tones){
    tones.forEach((t,i)=>typeof t==='string'?g.addColorStop(i/(tones.length-1),t):g.addColorStop(t[0],t[1]));
    return g;
  }
  function glow(c,x,y,r,col='#ffb03999'){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function type(c,s,x,y,font,fill=ink){
    c.font=font;c.textAlign='center';c.textBaseline='middle';c.fillStyle=fill;c.fillText(s,x,y);
  }
  function vertical(c,s,x,y,size,gap,fill=ink,font=kai){
    for(const [i,ch] of Array.from(s).entries())type(c,ch,x,y+i*gap,'bold '+size+'px '+font,fill);
  }
  function seal(c,label,x,y,size,col=red){
    c.save();c.translate(x,y);c.scale(size/40,size/40);c.rotate(-.047);
    box(c,-20,-20,40,40,3,col);
    box(c,-18.4,-18.4,36.8,36.8,2,null,rice,.86);
    if(label.length===1)type(c,label,0,2,'bold 32px '+kai,rice);
    else if(label.length===3){
      type(c,label[0],8,1,'bold 16px '+kai,rice);
      vertical(c,label.slice(1),-8,-7,16,16,rice);
    }else [...label].forEach((s,i)=>type(c,s,i<2?8:-8,i%2?8:-7,'bold 16px '+kai,rice));
    for(let i=1;i<95;i++){
      c.fillStyle=i%4?'#ffebc959':'#3a110750';
      c.fillRect(rand(i)*39-19.5,rand(i+342)*39-19.5,.25+rand(i+13)*1.3,.24+rand(i+84)*.85);
    }
    c.restore();
  }
  function lantern(c,x,y,size,sky=false){
    c.save();c.translate(x,y);c.scale(size/40,size/40);
    glow(c,0,0,54,'#ffac3899');
    const g=ramp(c.createLinearGradient(0,-20,0,20),'#bf301e','#fa7131','#ffd270','#e04b23');
    if(sky){
      path(c,'M-13 19Q-24 -9 -17 -18Q0 -23 17 -18Q24 -9 13 19Z',g,'#ffe3a3',.9);
      path(c,'M-7 18Q-12 0 -9 -19 M7 18Q12 0 9 -19',null,'#84251499',.8);
      circle(c,0,18,13,'#ad3b18','#ffe1a3',.9,3.2);
      circle(c,0,17,3,'#fff8c9',null,0,2.5);
    }else{
      line(c,0,-30,0,28,ink,1.7);
      circle(c,0,0,16,g,ink,1.6,20);
      for(let i=1;i<4;i++)circle(c,0,0,i*4,null,'#70200f',.75,20);
      for(let i of [-1,1])box(c,-8,i*19-2,16,4,1,ink,gold,.6);
      for(let i=-2;i<=2;i++)line(c,i*.5,24,i*1.3,35+2*cos(i),red,1.6);
    }
    c.restore();
  }
  function spark(c,x,y,s,col=rice){
    c.beginPath();c.moveTo(x,y-s);
    for(const i of [0,1,2,3])c.quadraticCurveTo(x,y,x+s*cos(i*PI/2),y+s*sin(i*PI/2));
    color(c,col);
  }
  return {ink,red,rice,gold,tau,kai,brush,clamp,mix,ease,rand,src,load,originals,draw,printPlate,canvas,color,circle,path,line,box,ramp,glow,type,vertical,seal,lantern,spark};
})();
