// 桌面画板。每张纸只占用当前显示比例需要的像素。
const window=globalThis,performance={now:()=>Date.now()};
window.chrome={webview:true};
const document={createElement:()=>new Sheet()};
let printRatio=1.2;
window.inkDesk={petRatio:1,tile:i=>i<0?Math.min(1190,Math.max(675,printRatio*720)):Math.min(840,Math.max(568,printRatio*535))};
const assetSizes=new Map();
class Image{
  set src(value){
    this.name=value.replace(/^art\//,'');
    if(!assetSizes.has(this.name)){
      if(assetSizes.size>180)assetSizes.clear();
      assetSizes.set(this.name,_dimensions(this.name));
    }
    [this.width,this.height]=assetSizes.get(this.name);
    this.complete=true;this.naturalWidth=this.width;
    const limit=inkDesk.limit||Math.max(830,Math.min(1700,printRatio*940))*(this.name==='nianhua'?1.35:1);
    const k=Math.min(1,limit/Math.max(this.width,this.height));
    this.w=Math.max(1,Math.round(k*this.width));this.h=Math.max(1,Math.round(k*this.height));
  }
  get paper(){
    const cache=inkDesk.layers;
    if(!cache)return _asset(this.name,this.w,this.h);
    const k=this.name+':'+this.w+':'+this.h;
    if(!cache.has(k)){
      if(cache.size>=3)cache.delete(cache.keys().next().value);
      cache.set(k,_asset(this.name,this.w,this.h));
    }
    return cache.get(k);
  }
}
inkDesk.plate=(img,index,width,height)=>{
  const el=new Sheet();
  el.w=el.width=Math.round(width);el.h=el.height=Math.round(height);
  el.paper=_tile(img.name,index,el.w,el.h);
  if(!el.paper)throw Error('画版读取失败');
  return el;
};
class DOMMatrix{
  constructor(values){this.values=values}
  scale(n){this.k=n;return this}
}
class Path2D{
  constructor(data=''){this.data=data;this.ops=[]}
  add(op,args){this.ops.push([op,args]);this.data+=op+args.join(' ')}
  moveTo(...v){this.add('M',v)}
  lineTo(...v){this.add(this.data?'L':'M',v)}
  quadraticCurveTo(...v){this.add('Q',v)}
  bezierCurveTo(...v){this.add('C',v)}
  closePath(){this.add('Z',[])}
  addPath(path,matrix){
    const [a,b,c,d,e,f]=matrix.values;
    for(const [k,xy] of path.ops){
      const p=[];
      for(let i=0;i<xy.length;i+=2){
        const x=xy[i],y=xy[i+1];p.push(x*a+y*c+e,x*b+y*d+f);
      }
      this.add(k,p);
    }
  }
}
class Sheet{
  constructor(){this.width=this.height=1}
  getContext(){
    if(!this.context||this.w!==this.width||this.h!==this.height){
      if(!this.paper||this.w!==this.width||this.h!==this.height)this.paper=_sheet(this.width,this.height);
      this.w=this.width;this.h=this.height;this.context=new Ink(this);
    }
    return this.context;
  }
  release(){this.context=null;this.paper=null}
}
class Gradient{
  constructor(xy){this.xy=xy;this.stops=[];this.colors=[]}
  addColorStop(t,col){this.stops.push(t);this.colors.push(col)}
}
const brushDefaults={
  lineWidth:1,lineCap:'butt',lineJoin:'miter',globalAlpha:1,globalCompositeOperation:'source-over',
  fillStyle:'#000',strokeStyle:'#000',font:'16px SimSun',textAlign:'start',textBaseline:'alphabetic',
  dashed:false,filter:'none',shadowBlur:0,shadowOffsetX:0,shadowOffsetY:0,shadowColor:'transparent'
};
class Ink{
  constructor(sheet){
    this.canvas=sheet;this.paper=sheet.paper;this.stack=[];Object.assign(this,brushDefaults);
  }
  save(){
    const p={};for(const k in brushDefaults)p[k]=this[k];
    this.stack.push(p);_command(this.paper,0);
  }
  restore(){if(this.stack.length){Object.assign(this,this.stack.pop());_command(this.paper,1)}}
  translate(x,y){_command(this.paper,2,x,y)}
  scale(x,y){_command(this.paper,3,x,y)}
  rotate(a){_command(this.paper,4,a)}
  transform(...v){_command(this.paper,5,...v)}
  setTransform(...v){_command(this.paper,6,...v)}
  resetTransform(){_command(this.paper,6)}
  beginPath(){_command(this.paper,7)}
  moveTo(x,y){_command(this.paper,8,x,y)}
  lineTo(x,y){_command(this.paper,9,x,y)}
  quadraticCurveTo(...a){_command(this.paper,10,...a)}
  bezierCurveTo(...a){_command(this.paper,11,...a)}
  closePath(){_command(this.paper,12)}
  rect(...a){_command(this.paper,13,...a)}
  roundRect(x,y,w,h,r){_command(this.paper,14,x,y,w,h,r)}
  ellipse(x,y,rx,ry,angle,start,end,anti=false){_command(this.paper,15,x,y,rx,ry,angle,start,end,+anti)}
  arc(x,y,r,...a){this.ellipse(x,y,r,r,0,...a)}
  clip(p){if(p?.data)_svg(this.paper,p.data,true);else _command(this.paper,16)}
  setLineDash(values){this.dashed=values.length>0}
  brush(color,width=0){
    _style(this.paper,color,this.globalCompositeOperation,this.filter,this.globalAlpha,width,+(this.lineCap==='round'),+(this.lineJoin==='round'),+this.dashed);
  }
  fill(p){
    this.brush(this.fillStyle);
    if(p)_svg(this.paper,p.data,false);else _command(this.paper,17);
  }
  stroke(p){
    this.brush(this.strokeStyle,this.lineWidth);
    if(p)_svg(this.paper,p.data,false);else _command(this.paper,17);
  }
  fillRect(...v){this.brush(this.fillStyle);_command(this.paper,18,...v)}
  strokeRect(...v){this.brush(this.strokeStyle,this.lineWidth);_command(this.paper,18,...v)}
  clearRect(...v){_command(this.paper,19,...v)}
  createLinearGradient(...a){return new Gradient(a)}
  createRadialGradient(...a){return new Gradient(a)}
  createPattern(source){return {tile:source.paper,scale:1,setTransform(m){this.scale=m.k}}}
  curl(p,nx,ny,hinge,radius,pivot,slip){
    const [x,y,w,h]=p.zone;
    const sx=this.canvas.width/(x===20?480:1120),sy=this.canvas.height/(x===20?720:740);
    if(!p.rest){
      const saved=new Sheet();
      saved.width=this.canvas.width;saved.height=this.canvas.height;
      const c=saved.getContext();
      c.drawImage(this.canvas,0,0);c.scale(sx,sy);c.drawImage(p.base,x,y,w,h);
      p.rest=saved;
    }
    _curl(this.paper,p.rest.paper,p.face.paper,x,y,w,h,sx,sy,nx,ny,hinge,radius,pivot,slip,p.side);
  }
  grain(paper){_grain(this.paper,paper)}
  tint(n){_tint(this.paper,n)}
  green(x,y){return _green(this.paper,x,y)}
  measureText(str){
    const [width,actualBoundingBoxLeft,actualBoundingBoxRight,actualBoundingBoxAscent,actualBoundingBoxDescent]=_measure(this.font,String(str));
    return {width,actualBoundingBoxLeft,actualBoundingBoxRight,actualBoundingBoxAscent,actualBoundingBoxDescent};
  }
  fillText(s,x,y,w=1e5){
    this.brush(this.fillStyle);_text(this.paper,this.font,String(s),this.textAlign,this.textBaseline,x,y,w);
  }
  drawImage(img,...v){
    const src=img?.paper;
    if(!src)return;
    this.brush('#fff');
    if(v.length===2)v.push(img.width,img.height);
    if(v.length===4)v.unshift(0,0,img.width,img.height);
    if(img instanceof Image){
      v[0]*=img.w/img.width;v[2]*=img.w/img.width;
      v[1]*=img.h/img.height;v[3]*=img.h/img.height;
    }
    _draw(this.paper,src,...v);
  }
}
class Audio{
  constructor(url){this.name=url.split('/').pop()}
  play(){if(!this.muted)effects.sound=this.name;return {catch(){}}}
  pause(){}
}
const AlmanacAudio={
  isMuted:()=>options.muted,
  playPaperRustle(){if(!options.muted&&!effects.sound)effects.sound='paper'},
  playTearStep(){this.playPaperRustle()},
  playTearComplete(){this.playPaperRustle()}
};
