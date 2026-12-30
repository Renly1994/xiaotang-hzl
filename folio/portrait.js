function createPortrait({panel,home,foundation,showPainting,notice,savePNG,motionEnabled,view,send}){
  const $=id=>document.getElementById(id);
  const {clamp,canvas,box,circle,vertical,seal,ease,rand}=Cut;
  const pet=PetLayers;
  const captions=['铃铛叮当','新春纳福','海风来信','冬日暖阳','花猫迎春','瑞犬纳福','花狸小憩','黄犬听风','斑犬侧耳','狸奴凝眸','玉兔垂耳'];
  const landscapes=['红梅迎春','灯市春宵','桃风纸鸢','紫藤烟雨','牡丹蝶影','蒲叶龙舟','荷塘清露','晴海瓜甜','桂月流金','柿红枫晚','银杏煮茶','松雪人家'];
  // 全卷的中心横坐标和主体高度，给花灯、纸鸢、龙舟和圆月留出空间。
  const framing=[[275,480],[321,400],[247,415],[242,433],[260,418],[222,395],
    [262,438],[248,418],[219,395],[285,427],[229,420],[242,437]];
  const onSilk=d=>d.silk??!!Silk.pets[d.main.preset];
  const sceneNames=d=>onSilk(d)?Silk.months:landscapes;
  const landscapeKey=(d,m)=>onSilk(d)?'juan'+String(m).padStart(2,'0'):
    m===1?'huachuang':'yue'+String(m).padStart(2,'0');
  const miniHeight=550*224/400;
  const art=window.inkDesk?null:$('painting');
  let month,loading,common,special,curtain=false,edit,slot=0,part='main',picking=null,drag;
  let cache,mouse,stamp,year,studio,lastScene,pressPoint,fitting,proof=false,pane='photo';
  let dancing=pet.movement();
  let sill,sillLoad;
  const backdrops=[[],[]];
  const saved=()=>special||common;
  const current=()=>edit?.[slot]||(!curtain&&saved());
  const refresh=()=>{cache=null;stamp=null;dancing=pet.movement();foundation()};

  const record=key=>Archive.read(Archive.album.slots[key]);
  async function asset(name){
    const img=new Image();img.src=Cut.src(name);await img.decode();return img;
  }
  // 只缓存最近一次取景。保存时只写月份，原画始终从本地资源取用。
  async function dress(data,m){
    if(!data)return null;
    if(data.main.cut&&!onSilk(data)&&!pet.prints[data.main.preset]&&!sill){
      sill=await (sillLoad??=asset('muchuang'));
    }
    if(data.main.cut&&data.theme>=0){
      const n=data.theme||m,key=landscapeKey(data,n);
      if(data.scene?.key===key)return data;
      if(lastScene?.key!==key)lastScene={key,image:asset(key)};
      return {...data,scene:{key,n,silk:onSilk(data),img:await lastScene.image}};
    }
    if(!studio&&(data.main.cut||data.alt?.cut))studio=await Promise.all([asset('studio'),asset('hengjing')]);
    return {...data,scene:null};
  }
  async function mount(data,m=month){
    if(!data)return null;
    await Promise.all(['main','alt'].map(async key=>{
      const pic=data[key];
      if(!pic)return;
      if(!pic.blob&&key==='main')pic.preset??=data.outfit||0;
      if(pic.blob&&pic.sway==null&&pic.head)pic.sway=1;
      delete pic.fit;
      pic.img=pic.blob?await createImageBitmap(pic.blob):await asset(key==='main'?pet.samples[pic.preset]:'pleased');
      if(pic.top)pic.top.img=await createImageBitmap(pic.top.blob);
    }));
    delete data.outfit;
    data.theme??=!data.main.blob&&(!data.tone||pet.prints[data.main.preset])?0:-1;
    return dress(data,m);
  }
  const specific=(key,m=key)=>record(key).then(d=>mount(d,m));
  async function prepareMonth(m){
    const draft=edit;
    try{
      const [base,own,previews]=await Promise.all([
        common?dress(common,m):specific(0,m),specific(m),
        draft&&Promise.all(draft.map(d=>dress(d,m)))
      ]);
      return {base,own,previews,draft};
    }catch{notice('照片读取失败，暂用原画');return {}}
  }
  function nextScene({base,own,previews}){
    const d=previews?.[slot]||own||base;
    if(!d)return null;
    const c=canvas(550,miniHeight,1.6);
    compose(c,d,d.main,1.6,false,true);
    return c.canvas;
  }
  function set(d,album){
    curtain=false;stamp=null;mouse=null;
    if(month===d.m)return;
    month=d.m;cache=null;
    function apply({base,own,previews,draft}){
      common=base;special=own;
      if(draft&&draft===edit){
        for(const [i,p] of previews.entries())if(p&&p.main===edit[i]?.main)edit[i].scene=p.scene;
        sync();
      }
    }
    if(album)apply(album);
    else loading=prepareMonth(month).then(data=>{
      if(month===d.m){apply(data);refresh()}
    });
  }
  function sampleData(preset=6){
    const print=Silk.pets[preset]||pet.prints[preset];
    const pose={cut:true,bounds:print?.bounds||[.13,.02,.887,.925],zoom:1,x:0,y:0};
    if(print)return {name:print.name,verse:'',theme:0,effect:0,tone:0,main:{...pose,preset,eyes:print.eyes}};
    return {name:'橘子',verse:'',theme:0,effect:0,tone:0,
      main:{...pose,preset,eyes:[[.407,.256],[.569,.226]]},alt:pose};
  }
  function sample(preset){
    return mount(sampleData(preset));
  }
  function copy(data){
    const duplicate=p=>p&&{...p};
    return {...data,main:duplicate(data.main),alt:duplicate(data.alt)};
  }
  function pack(data){
    const packOne=p=>p&&({...p,img:undefined,top:p.top&&{...p.top,img:undefined}});
    return {...data,scene:undefined,main:packOne(data.main),alt:packOne(data.alt)};
  }
  async function read(file,headLayer){
    if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('请选择 JPG、PNG 或 WebP 图片');
    if(file.size>32*1024*1024)throw Error('请选用 32 MB 以内的图片');
    let img=await createImageBitmap(file);
    const scale=Math.min(1,2560/Math.max(img.width,img.height));
    const c=canvas(Math.max(1,Math.round(img.width*scale)),Math.max(1,Math.round(img.height*scale)));
    c.imageSmoothingQuality='high';
    c.drawImage(img,0,0,c.canvas.width,c.canvas.height);img.close();
    const test=canvas(80);
    test.drawImage(c.canvas,0,0,80,80);
    const alpha=test.getImageData(0,0,80,80).data;
    let blanks=0,left=80,top=80,right=0,bottom=0,edges=0;
    for(let j=3;j<alpha.length;j+=4){
      const x=(j>>2)%80,y=Math.floor(j/320);
      if(alpha[j]<32){
        blanks++;
        if(!x)edges|=1;
        if(x===79)edges|=2;
        if(!y)edges|=4;
        if(y===79)edges|=8;
      }
      if(alpha[j]>=32){
        left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x+1);bottom=Math.max(bottom,y+1);
      }
    }
    if(!right)throw Error('这张图片全透明，请换一张');
    // 防止照片的透明圆角、窄框或中间镂空被认作抠好的宠物。
    const cut=blanks>120&&(headLayer||((edges&3)===3||(edges&12)===12)&&6400-blanks<(right-left)*(bottom-top)*.94);
    const bounds=[left,top,right,bottom].map(v=>v/80);
    const blob=await new Promise(resolve=>c.canvas.toBlob(resolve,'image/webp',.96));
    if(!blob)throw Error('图片读取失败，请换一张');
    const neck=cut?pet.outline(alpha,left,top,right,bottom,c.canvas.width/c.canvas.height):null;
    return {img:await createImageBitmap(blob),blob,cut,bounds,neck,full:!cut,zoom:1,x:0,y:0};
  }
  // 所有标注都相对照片本身，调整裁切后眼神仍在原位。
  function rect(pic,small=false,scene=current()?.scene){
    const {width:w,height:h}=pic.img,height=small?miniHeight:532;
    const [l,t,r,b]=pic.top?pic.bounds.map((a,i)=>(i<2?Math.min:Math.max)(a,pic.top.bounds[i])):pic.bounds;
    if(!pic.cut){
      const z=pic.zoom*(pic.full?Math.min:Math.max)(550/w,height/h);
      const W=w*z,H=h*z,dx=Math.max(0,(W-550)/2),dy=Math.max(0,(H-height)/2);
      const focus=pic.eyes?(pic.eyes[0][1]+pic.eyes[1][1])/2:
        pic.top?(pic.top.bounds[1]+pic.top.bounds[3])/2:pic.head?pic.head.y-pic.head.h*.45:null;
      const shift=small&&dy?(focus!=null?(.5-focus)*H-height*.08:Math.min(dy*.78,145)):0;
      return {x:275-W/2+clamp(pic.x,-dx,dx),y:height/2-H/2+clamp(shift+pic.y,-dy,dy),w:W,h:H};
    }
    // 卧姿按足底取景。花木在绢本左侧，窗槛和影棚各有自己的落脚高度。
    const lying=Silk.pets[pic.preset]||w*(r-l)>1.13*h*(b-t);
    if(scene?.silk||lying){
      const [center,floor,maxW,maxH]=scene?.silk?(small?[308,267,282,245]:[343,453,313,381]):
        scene?(small?[275,277,335,231]:[276,477,368,326]):
        small?[285,267,334,234]:[284,459,375,332];
      const z=pic.zoom*Math.min(maxW/(w*(r-l)),maxH/(h*(b-t)));
      const W=w*z,H=h*z,cx=center+clamp(pic.x,-210,155);
      const base=floor+clamp(pic.y,-295,65)*(small ? .57 : 1);
      return {x:cx-W*(l+r)/2,y:base-H*b,w:W,h:H,cx,base,span:W*(r-l),lying};
    }
    const print=pet.prints[pic.preset];
    const [center,limit]=print&&!small?framing[(scene?.n||1)-1]:[275,414];
    const maxW=small?360:print?435:330,maxH=small?(print?286:528):limit;
    const z=pic.zoom*Math.min(maxW/(w*(r-l)),maxH/(h*(b-t)));
    const W=w*z,H=h*z,cx=center+clamp(pic.x,-210,210);
    const base=small?Math.max(height-4,H*(b-t)+18)+clamp(pic.y*.58,-175,38):
      (print?520:458)+clamp(pic.y,-300,64);
    return {x:cx-W*(l+r)/2,y:base-H*b,w:W,h:H,cx,base,span:W*(r-l)};
  }
  // 只给青色布幕套色，保留灯笼、果子和瓷器的颜色。
  function backdrop(tone,small){
    const cloth=studio[+small],cache=backdrops[+small];
    if(!tone)return cloth;
    if(cache[tone])return cache[tone];
    const layer=canvas(cloth.width,cloth.height);
    layer.drawImage(cloth,0,0);
    if(layer.tint){layer.tint(3+tone);return cache[tone]=layer.canvas}
    const image=layer.getImageData(0,0,cloth.width,cloth.height),a=image.data;
    for(let i=0;i<a.length;i+=4){
      const r=a[i],g=a[i+1],b=a[i+2],v=(r+2*g+b)/4;
      const k=clamp((g-r)/18)*clamp((g-b+13)/14);
      a[i]+=k*((tone===1?v*1.28+25:v*.68)-r);
      a[i+1]+=k*((tone===1?v*.77-6:v*.96)-g);
      a[i+2]+=k*((tone===1?v*.69:v*1.26+13)-b);
    }
    layer.putImageData(image,0,0);
    return cache[tone]=layer.canvas;
  }
  function scenery(c,scene,small,height,print,lying){
    const windowArt=scene.img;
    if(small){
      const h=550*windowArt.height/windowArt.width;
      const offset=scene.n===3||scene.n===5?-6:(height-h)*.42;
      c.drawImage(windowArt,0,offset,550,h);
    }else{
      // 横版年画中间是留白，竖版收窄这段水面，保留两端的梅枝和灯笼。
      const w=windowArt.width,h=windowArt.height;
      // 桂月一幅让两侧等比取景，圆月在方幅里也保持正圆。
      const edge=scene.n===9 ? .33-233*h/(532*w) : 0,side=scene.n===9 ? .33 : .35;
      for(const [a,b,x,y] of [[edge,side,0,233],[side,1-side,233,317],[1-side,1-edge,317,550]]){
        c.drawImage(windowArt,w*a,0,w*(b-a),h,x,0,y-x+.5,532);
      }
    }
    if(!print){
      const edge=small?242:413;
      if(!small||lying){
        c.drawImage(sill,0,edge,550,height-edge);
        Cut.line(c,0,edge,550,edge,'#76411d',1);
      }
      return;
    }
    // 朱漆窗槛承住前爪，保留原画纸纹。
    const edge=height-(small?20:44),wash=c.createLinearGradient(0,edge,0,height);
    for(const [s,color] of [[0,'#792d1d'],[.06,'#e6a45d'],[.44,'#c7643b'],[.49,'#ffce7d'],[.55,'#872618'],[.9,'#ab3d26'],[1,'#6b251a']])wash.addColorStop(s,color);
    c.save();c.globalAlpha=.93;c.fillStyle=wash;c.fillRect(0,edge,550,height-edge);c.restore();
  }
  function compose(c,data,pic,k,animate,small=false){
    const frame=rect(pic,small,data.scene),{x,y,w,h,cx,base,span}=frame;
    const height=small?miniHeight:532,print=pet.prints[pic.preset];
    const filter=pic.cut&&!data.scene?'none':['none','sepia(34%) contrast(95%) saturate(105%)','grayscale(100%) contrast(105%)'][data.tone];
    c.save();c.beginPath();c.rect(0,0,550,height);c.clip();
    c.imageSmoothingQuality='high';
    if(pic.cut){
      c.filter=filter;
      if(data.scene?.silk)Silk.paper(c,data.scene.img,small,data.verse);
      else if(data.scene){
        if(frame.lying&&!data.tone)c.filter='saturate(84%) contrast(95%) sepia(7%)';
        scenery(c,data.scene,small,height,print,frame.lying);
      }
      else c.drawImage(backdrop(data.tone,small),0,small?0:-10,550,small?height:550);
      c.filter='none';
      if(frame.lying||data.scene?.silk)Silk.ground(c,frame,!data.scene);
      else{
        c.save();c.translate(cx,base-4);c.scale(span*.58,span*.073);
        if(print)c.globalAlpha=.45;
        Cut.glow(c,0,0,1,'#221b17ca');
        c.scale(.77,.42);Cut.glow(c,0,0,1,'#100b05e4');c.restore();
      }
    }else{
      box(c,0,0,550,height,0,'#f0dfbd');
      if(pic.full&&(w<549.99||h<height-.01)){
        const z=Math.max(550/w,height/h)*1.12;
        c.save();c.filter='blur(18px) brightness(78%) '+(filter==='none'?'':filter);
        c.drawImage(pic.img,275-w*z/2,(height-h*z)/2,w*z,h*z);c.restore();
      }
    }
    function paint(ctx,p){
      ctx.filter=filter;ctx.drawImage(p.img,x,y,w,h);ctx.filter='none';
    }
    let layers;
    const moving=animate&&pet.sway(pic);
    if(moving)layers=Silk.pets[pic.preset]?Silk.split(pic,frame,filter):pet.split(c,pic,frame,k,paint);
    else{
      paint(c,pic);
      if(pic.top)paint(c,{...pic,img:pic.top.img});
    }
    c.restore();
    return layers;
  }
  function lettering(c,data,pic){
    c.save();
    if(data.verse){
      const n=Array.from(data.verse).length;
      const silk=data.scene?.silk;
      const top=silk?48:data.main.cut||data.alt?.cut?182:46;
      const gap=Math.min(35,280/n);
      if(!pic.cut){
        const g=c.createLinearGradient(446,0,550,0);
        g.addColorStop(0,'#20140900');g.addColorStop(1,'#20140988');box(c,446,0,104,532,0,g);
      }
      if(!silk){c.shadowBlur=3;c.shadowColor='#351606';c.shadowOffsetY=1}
      vertical(c,data.verse,500,top,Math.min(29,gap),gap,silk?'#432817':'#ffe1a1',Cut.brush);
      c.shadowBlur=c.shadowOffsetY=0;
      seal(c,'福',500,top+(n-1)*gap+38,23,'#b4251e');
    }
    c.restore();
  }
  function plate(data,pic,moving,small){
    const k=window.inkDesk?.petRatio||1.6;
    const layer=canvas(550,532,k),frame=rect(pic,small,data.scene);
    const layers=compose(layer,data,pic,k,moving,small);
    const ink=!small&&data.verse?canvas(550,532,k):null;
    if(ink)lettering(ink,data,pic);
    const smile=!pic.blob&&data.alt&&!data.alt.blob&&pic!==data.alt?pet.smile(data.alt.img,frame,k):null;
    return {pic,frame,small,layer:layer.canvas,layers,ink:ink?.canvas,moving,smile};
  }
  function gaze(c,pic,r){
    if(!pic.eyes)return;
    const eyes=pic.eyes.map(([x,y])=>[r.x+x*r.w,r.y+y*r.h]);
    const radius=clamp(Math.hypot(eyes[1][0]-eyes[0][0],eyes[1][1]-eyes[0][1])*.077,1.2,9);
    for(const [x,y] of eyes){
      const dx=mouse.x-x,dy=mouse.y-y,k=radius*.87/Math.max(120,Math.hypot(dx,dy));
      const px=x+dx*k,py=y+dy*k;
      c.save();
      Cut.glow(c,px,py,radius*1.35,'#120b09ef');
      circle(c,px,py,radius*.8,'#190e09b0',null,0,radius);
      circle(c,px-radius*.38,py-radius*.49,radius*.33,'#fffce0ec');
      circle(c,px+radius*.44,py+radius*.20,radius*.16,'#fff8dbac');c.restore();
    }
  }
  function breeze(c,effect,t,m,height){
    // 让风物停在画面两翼，留出眼睛、耳朵和前爪。
    const lights=effect===1||m===2||m===7;
    const rain=!lights&&m===4;
    for(let i=0;i<(rain?48:14);i++){
      const phase=rand(i+12),size=rand(i+30);
      const v=(phase+t*(rain ? .68+.54*size : .034+.034*size))%1;
      const x=(i%2?441:18)+rand(i+2)*91+Math.sin(7*v+i)*15,y=v*(height+32)-16;
      if(lights){
        c.save();c.globalAlpha=.33+.28*Math.sin(i+t*1.42);
        Cut.glow(c,x,height-y,14,'#ffbd49ae');circle(c,x,height-y,1.5,'#fff4ab');c.restore();
      }else if(rain){
        Cut.line(c,x,y,x-2,y+7+size*6,'#fffced90',.85);
      }else if(m===12){
        circle(c,x,y,.9+size*1.7,'#ffffffd9');
      }else if(m===8){
        const glint=Math.max(0,Math.sin(t*1.8+i*7))**4;
        if(glint)circle(c,x,(.47+.21*size)*height,glint*5,'#ffffedc4',null,0,.8);
      }else{
        c.save();c.translate(x,y);c.rotate(i+t*.75);c.scale(.4+.6*Math.abs(Math.sin(t+i)),.75);
        if(m===10)Cut.path(c,'M0 8L-1 3-7 0-4-1-6-6-1-3 0-9 2-3 7-6 5-1 8 0 1 3Z','#bd3f18cf');
        else if(m===11)Cut.path(c,'M0 7L-1 2-7-4Q-4-8 0-6Q4-8 7-4L1 2Z','#e5a22ae6');
        else if(m===6)Cut.path(c,'M-2 -9Q5 -1 1 9Q-3 1 -2 -9Z','#698848ce');
        else if(m===9)circle(c,0,0,2.8,'#ffc146dd');
        else Cut.path(c,'M-2 -5Q-8 1 0 7Q7 3 4 -5Q2 -6 1 -3Z',i%3?'#ffded0c5':m===5?'#c83042ce':'#f59a83ce');
        c.restore();
      }
    }
  }
  function paw(c,u){
    c.save();c.translate(stamp.x,stamp.y);c.rotate(-.26);
    const k=.72+.32*ease(u*7);c.scale(k,k);c.globalAlpha=.9*(1-ease((u-.48)*2));
    const ink='#b63421',rim='#ffebbd';
    circle(c,0,0,24,ink,rim,1.3);circle(c,0,0,20.8,null,rim,.65);
    Cut.path(c,'M-10 6Q-1 -9 10 6Q15 15 4 12Q0 10 -4 12Q-15 15 -10 6Z',rim);
    for(const x of [-12,-4,4,12])circle(c,x,Math.abs(x)===12?-4:-10,2.85,rim,null,0,4);
    c.restore();
  }
  function draw(c,small,motion){
    const data=current(),t=performance.now()/1000;
    const still=!motion||data.effect===2||!!picking||fitting==='head'||fitting==='trace';
    const elapsed=stamp?t-stamp.t:3.75+t;
    const u=elapsed/1.35;
    const pic=(window.inkDesk||edit)&&part==='alt'?data.alt:data.main;
    c.save();
    if(small)c.scale(400/550,400/550);
    c.beginPath();c.rect(0,0,550,small?miniHeight:532);c.clip();
    const moving=!still&&!drag;
    if(!cache||cache.pic!==pic||cache.moving!==moving||cache.small!==small)cache=plate(data,pic,moving,small);
    if(Silk.pets[pic.preset]){
      c.drawImage(cache.layer,0,0,550,532);
      if(cache.layers)Silk.draw(c,cache.layers,t,elapsed,stamp?.side||1,pet.sway(pic),data.effect===3);
      if(cache.ink)c.drawImage(cache.ink,0,0,550,532);
      const lights=!still&&data.effect===1;
      if(lights)breeze(c,1,t,null,small?miniHeight:532);
      c.restore();
      if(!lights&&(!cache.layers||data.effect===3&&elapsed>2.2))return 0;
      return elapsed<2?28:64;
    }
    const change=moving&&data.alt&&pic!==data.alt&&u<1;
    const aim=mouse&&{x:clamp((mouse.x-275)/225,-1,1),y:clamp((mouse.y-(small?130:205))/225,-1,1)};
    const pose=moving&&cache.layers?dancing.step(t,pic,aim):null;
    c.drawImage(cache.layer,0,0,550,532);
    c.save();
    if(pose)pet.nod(c,cache.layers,pose);
    const blink=pose&&!change?(elapsed+1.7)%5.73:1;
    cache.closed=change?((stamp.closed||0)+(1-(stamp.closed||0))*ease((elapsed-.065)/.11))*ease((1.02-elapsed)/.125):
      ease(blink/.085)*ease((.215-blink)/.105);
    if(moving&&!change&&mouse&&!cache.closed)gaze(c,pic,cache.frame);
    if(cache.smile&&cache.closed)pet.expression(c,cache.smile,cache.frame,cache.closed,!change);
    c.restore();
    if(change&&!cache.smile){
      cache.alt??=plate(data,data.alt,false,small);
      c.save();c.globalAlpha=ease(u*9)*ease((1-u)*5);
      c.drawImage(cache.alt.layer,0,0,550,532);c.restore();
    }
    if(cache.ink)c.drawImage(cache.ink,0,0,550,532);
    if(!still){
      if(data.effect<2)breeze(c,data.effect,t,data.scene?.n,small?miniHeight:532);
      if(!data.alt&&!pet.sway(pic)&&u<1)paw(c,u);
    }
    if(fitting==='head'||fitting==='trace')pet.guide(c,pic,rect(pic),drag?.points);
    if(picking)for(const [x,y] of picking){
      circle(c,x,y,8,null,'#ffedc1',2);circle(c,x,y,2,'#be2a1c');
    }
    c.restore();
    if(still||data.effect===3&&!pose&&!pic.eyes&&u>=1)return 0;
    return u<1.4||pose?.active||blink<.22?24:65;
  }
  function close(){
    if(!edit&&!$('photoForm'))return;
    drafts.stop();edit=drag=picking=fitting=null;part='main';proof=false;
    $('rail').removeAttribute('data-proof');art.dataset.cursor='point';
    $('sheet').replaceChildren();refresh();
  }
  function coords(e){
    const r=art.getBoundingClientRect();
    const height=document.body.dataset.view==='0'?miniHeight:532;
    return {x:(e.clientX-r.x)*550/r.width,y:(e.clientY-r.y)*height/r.height};
  }
  function react(x=275,y=230){
    const pic=current()[part],mode=pet.sway(pic),t=performance.now()/1000;
    const direction=Math.abs(x-275)>22?Math.sign(x-275):-(stamp?.side||-1);
    stamp={x,y,t,side:direction,closed:cache?.closed};
    dancing.play(t,mode,direction,true);showPainting();
  }
  if(window.inkDesk){
    function local(name){
      const img=new Image();img.src=name;
      if(!img.naturalWidth)throw Error('底片读取失败');
      return img;
    }
    function load(data,m,theme,focus='main'){
      part=focus;dancing=pet.movement();
      month=m;cache=stamp=mouse=null;common=null;
      if(!data)return;
      const pic=p=>p&&{...p,img:local(p.blob||pet.samples[p.preset]||'pleased'),
        top:p.top&&{...p.top,img:local(p.top.blob)}};
      const main=pic(data.main),alt=pic(data.alt);
      const n=theme||data.theme||m,silk=onSilk(data);
      let scene=null;
      if(main.cut&&n>0)scene={n,silk,img:local(landscapeKey(data,n))};
      if((main.cut||alt?.cut)&&!scene)studio=[local('studio'),local('hengjing')];
      if(main.cut&&scene&&!silk&&!pet.prints[main.preset])sill=local('muchuang');
      common={...data,main,alt,scene};
    }
    return {draw,load,react,move(p){mouse=p},get active(){return !!common},
      sampleData,captions,sceneNames,onSilk,landscapeKey,rect,
      get photo(){return common},
      get subject(){return common?.[part]},
      staticPrint(c,small=false,withVerse=true){
        compose(c,common,common.main,1,false,small);
        if(withVerse&&!small)lettering(c,common,common.main);
      },
      get title(){return common?(common.name||'我的照片')+(common.scene?' · '+sceneNames(common)[common.scene.n-1]:''):''}};
  }
  const drafts=createPhotoBook({send,notice,pack});
  function adjust(field,value){
    const p=current()[part];
    p.head={...pet.head(p),[field]:value};
    cache=null;showPainting();
  }
  function move(e){
    if(!e){mouse=null;return}
    mouse=coords(e);
    if(drag&&e.pointerId===drag.id){
      const p=current()[part],ox=rect(p);
      if(drag.points){
        const last=drag.points.at(-1);
        if(Math.hypot(mouse.x-last.x,mouse.y-last.y)>2){drag.points.push(mouse);showPainting()}
        return;
      }
      if(fitting){
        const dx=mouse.x-drag.x,dy=mouse.y-drag.y;
        p.head={...drag.head,x:clamp(drag.head.x+dx/ox.w),y:clamp(drag.head.y+dy/ox.h)};
        cache=null;showPainting();return;
      }
      p.x+=mouse.x-drag.x;p.y+=mouse.y-drag.y;
      const after=rect(p);
      p.x=drag.px+after.x-ox.x;p.y=drag.py+after.y-ox.y;
      drag={...mouse,id:e.pointerId,px:p.x,py:p.y};
      cache=null;showPainting();
    }
  }
  art.addEventListener('pointerdown',e=>{
    pressPoint=coords(e);
    if(!edit||proof||e.button!==0||picking)return;
    const p=current()[part];
    drag={...coords(e),id:e.pointerId,px:p.x,py:p.y};
    if(fitting==='trace')drag.points=[pressPoint];
    if(fitting)drag.head=pet.head(p);
    art.setPointerCapture(e.pointerId);
  });
  art.addEventListener('pointerup',e=>{
    if(drag&&drag.id===e.pointerId&&!drag.points)drafts.changedAt(slot);
    if(!drag?.points||drag.id!==e.pointerId)return;
    const p=current()[part],head=pet.trace(drag.points,rect(p));
    if(!head){notice('请沿头部画一整圈');return}
    p.head=head;p.sway||=1;fitting='head';drag=null;sync();refresh();
  });
  art.addEventListener('lostpointercapture',()=>{const redraw=drag?.points;drag=null;if(redraw)showPainting()});
  function tap(e){
    const {x,y}=!e.detail&&pressPoint?pressPoint:coords(e);
    if(!picking){
      if(edit&&!proof&&pressPoint&&Math.hypot(pressPoint.x-x,pressPoint.y-y)>4)return;
      if(fitting==='head'||fitting==='trace'||!motionEnabled()||current().effect===2)return;
      if(edit&&part==='alt'){part='main';sync();refresh()}
      react(x,y);return;
    }
    const pic=current()[part],r=rect(pic);
    if(x<r.x||x>r.x+r.w||y<r.y||y>r.y+r.h){notice('请点在照片里的眼睛上');return}
    picking.push([x,y]);
    if(picking.length===2){
      pic.eyes=picking.map(([a,b])=>[(a-r.x)/r.w,(b-r.y)/r.h]);
      picking=null;
    }
    sync();cache=null;showPainting();
  }
  function sync(){
    const d=current(),p=d[part];
    drafts.changedAt(slot);
    const head=fitting==='head'||fitting==='trace';
    $('photoOptions').hidden=pane!=='photo';
    $('samples').hidden=pane!=='samples';
    $('monthScenes').hidden=pane!=='themes';
    const guide=pane==='guide';
    $('photoTools').querySelector('.pFiles').hidden=guide||pane==='themes'||pane==='samples';
    $('photoForm').querySelector('.pScopes').hidden=guide;
    $('uploadGuide').hidden=$('copyPrompt').hidden=$('choosePhoto').hidden=!guide;
    $('photoTip').hidden=$('dropPhoto').hidden=$('photoApply').hidden=$('photoProof').hidden=guide;
    $('petMoves').hidden=pane!=='pet';
    const demo=!d.main.blob;
    $('petAction').textContent=pane!=='photo'?'返回相馆':demo?'试动作':'分层动作';
    $('sampleTitle').hidden=!demo;
    $('sampleTitle').textContent=captions[d.main.preset];
    $('pickAlt').hidden=demo;
    $('eyeRow').hidden=demo;
    if(demo)$('yearRow').before($('gestureRow'));else $('petMoves').prepend($('gestureRow'));
    $('seeSample').textContent=pane==='samples'?'返回相馆':'样片册';
    $('sheet').querySelector('h2').textContent=({themes:'四时画册',pet:'分层动作',samples:'样片册',guide:'选图指南'})[pane]||'照相馆';
    $('layerHint').textContent=p.top?'头层随动作移动，底图保持原位。':'底图保留身体和背景，头部单独导出为同尺寸透明图。';
    $('fitHead').setAttribute('aria-pressed',String(head));
    $('traceHead').textContent=fitting==='trace'?'取消手描':'手描轮廓';
    $('fitReset').disabled=!p.head;
    $('singleLayer').hidden=!!p.top;
    $('layerPick').textContent=p.top?'更换头部图层':'导入透明头层';
    $('dropTop').hidden=!p.top;
    $('layerTools').hidden=!p.blob;
    $('fitSize').value=Math.round(pet.head(p).w*100);
    $('fitShape').value=Math.round(pet.head(p).h*100);
    $('previewPet').textContent=pet.sway(p)?'试动作':'试歪头';
    $('photoPick').textContent=d.main.blob?'更换图片':'上传图片';
    $('pickAlt').textContent=d.alt?'换互动照':'＋ 互动照';
    $('dropAlt').hidden=demo||!d.alt;
    $('petName').value=d.name;$('petVerse').value=d.verse;
    $('photoScale').min=p.cut?55:100;$('photoScale').value=Math.round(p.zoom*100);
    $('photoFit').hidden=p.cut;$('photoFit').textContent=p.full?'铺满':'全图';
    const cloth=p.cut&&!d.scene,silk=Silk.pets[d.main.preset];
    $('themeRow').hidden=!d.main.cut;
    $('artSilk').hidden=$('artPrint').hidden=demo&&!silk;
    $('artSilk').setAttribute('aria-pressed',String(onSilk(d)&&!!d.scene));
    $('artPrint').setAttribute('aria-pressed',String(!onSilk(d)&&!!d.scene));
    $('studioCloth').hidden=!!pet.prints[d.main.preset];
    $('openScenes').textContent=(d.scene?d.scene.n+'月 · '+sceneNames(d)[d.scene.n-1]:'照相馆布景')+' 〉';
    $('monthPrints').querySelectorAll('span').forEach((el,i)=>el.lastChild.textContent=sceneNames(d)[i]);
    $('photoForm').querySelector('[data-group="effect"][data-key="0"]').textContent=silk?'轻息':d.scene?'随景':'落梅';
    $('photoRange').textContent=cloth?'布景':'印色';
    const styles=cloth?['松石青','海棠红','靛蓝']:['原色','旧相纸','黑白'];
    for(const b of $('photoForm').querySelectorAll('[data-group]')){
      const {group,key}=b.dataset;
      const value=group==='slot'?slot:group==='preset'?d.main.preset:group==='sway'?pet.sway(p):d[group];
      if(group==='tone')b.textContent=styles[key];
      if(group==='sway')b.textContent=(silk?['关闭','小憩','听声',silk.tail?'摆尾':'动耳']:['关闭','歪头','点头','蹭蹭'])[key];
      b.setAttribute('aria-pressed',String(value===+key));
    }
    for(const key of ['main','alt']){
      const el=$(key+'Thumb'),p=d[key],c=el.getContext('2d');
      el.parentElement.hidden=!p||demo&&key==='alt';
      if(!p)continue;
      el.parentElement.classList.toggle('active',key===part);
      const r=Math.min(el.width/p.img.width,el.height/p.img.height);
      c.clearRect(0,0,el.width,el.height);
      const w=p.img.width*r,h=p.img.height*r;
      c.drawImage(p.img,(el.width-w)/2,(el.height-h)/2,w,h);
      if(p.top)c.drawImage(p.top.img,(el.width-w)/2,(el.height-h)/2,w,h);
    }
    $('pickEyes').textContent=picking?'取消标记':p.eyes?'重选双眼':'标记双眼';
    $('clearEyes').hidden=!p.eyes;
    $('tryPhoto').disabled=d.effect===2;
    $('photoTip').textContent=picking?'请在左图依次点两只眼睛的中心 · '+picking.length+'/2':
      d.alt?(part==='alt'?'正在调整互动照 · 轻点左图试换表情':'拖动左图调整位置 · 轻点照片换表情'):
      p.cut?'透明主体 · 拖动调整位置，点月景换布景':p.full?'保留原图 · 选「铺满」可放大裁切':'铺满画框 · 拖动左图调整取景';
    if(demo)$('photoTip').textContent=d.effect===2?'静照中 · 选择动作后恢复':'轻点照片试动作 · 鼠标移近时它会看向你';
    if(silk&&d.effect!==2)$('photoTip').textContent='轻点画中小兽试动作 · 进月景可换三种布景';
    if(pane==='themes')$('photoTip').textContent='选一幅固定布景，或让风景随月份更换';
    if(pane==='samples')$('photoTip').textContent='轻点一张样片，看看它的小动作';
    if(pane==='pet')$('photoTip').textContent=fitting==='trace'?'沿耳尖、脸颊和下巴画一圈，松手收笔':
      head?'拖动虚线框围住头部 · 红点对准下巴':
      p.top?'头部与底图已对齐 · 轻点左图试看':
      p.head||p.cut?'选择动作后轻点左图 · 可手描头部微调':'先手描头部轮廓，或导入透明头层';
    if(pane==='pet'&&d.effect===2)$('photoTip').textContent='静照已暂停动作 · 选择动作后恢复';
    $('photoYear').textContent=year+' 年';
    $('minusYear').disabled=year<=1901;$('plusYear').disabled=year>=2100;
    $('dropPhoto').disabled=!(slot?special:common);
    $('dropPhoto').textContent='移除照片';
    art.dataset.cursor=proof||picking||fitting==='trace'?'point':'grab';
  }
  const choices=(group,labels)=>labels.map((s,i)=>'<button data-group="'+group+'" data-key="'+i+'">'+s+'</button>').join('');
  async function open(day){
    if(edit)return;
    pane='photo';
    panel('studio','照相馆',`<div id="photoForm">
      <div class="pScopes">${choices('slot',['通用照片',day.m+' 月专属'])}<button id="profileBook" title="新建相册、换宠物或记录生日">我的相册</button><button id="seeSample">样片册</button></div>
      <fieldset id="photoTools" disabled>
        <input type="file" id="photoFile" accept="image/png,image/jpeg,image/webp" hidden>
        <div class="pFiles">
          <button id="mainPhoto" title="调整主照"><canvas id="mainThumb" width="90" height="98"></canvas></button>
          <b id="sampleTitle" hidden></b>
          <button id="photoPick" title="选图说明、宠物生图提示词和本机图片">上传图片</button>
          <i></i>
          <button id="altPhoto" title="调整互动照" hidden><canvas id="altThumb" width="90" height="98"></canvas></button>
          <button id="pickAlt" title="轻点主照时短暂显示这张照片">＋ 互动照</button>
          <button id="dropAlt" hidden aria-label="移除互动照">×</button>
        </div>
        <p id="photoTip" role="status">正在装裱照片…</p>
        <div id="uploadGuide" hidden></div>
        <div id="photoOptions">
        <div class="pRow"><b>大小</b><input type="range" id="photoScale" aria-label="照片大小" min="55" max="230"><button id="photoFit">全图</button><button id="photoReset">复位</button></div>
        <div class="pRow"><label for="petName">名字</label><input id="petName" placeholder="小名" maxlength="8"><label for="petVerse">题字</label><input id="petVerse" placeholder="留空可隐藏" maxlength="10"></div>
        <div class="pRow" id="themeRow"><b>月景</b><button data-group="theme" data-key="0" title="跟随日历月份更换布景">随月换景</button><button id="openScenes" title="翻看十二个月的布景"></button></div>
        <div class="pRow"><b id="photoRange">布景</b>${choices('tone',['松石青','海棠红','靛蓝'])}</div>
        <div class="pRow"><b>动效</b>${choices('effect',['落梅','流萤','静照','仅互动'])}</div>
        <div class="pRow" id="eyeRow"><b>眼神</b><button id="pickEyes">标记双眼</button><button id="clearEyes">清除</button><button id="tryPhoto">试互动</button></div>
        <div class="pRow pYear" id="yearRow"><button id="minusYear" aria-label="上一年">〈</button><strong id="photoYear"></strong><button id="plusYear" aria-label="下一年">〉</button><button id="yearPrint">导出年历</button></div>
        </div>
        <div id="monthScenes" hidden>
          <div class="pRow"><button id="artSilk">绢本</button><button id="artPrint">年画</button><button id="studioCloth" data-group="theme" data-key="-1">影棚</button>${choices('theme',['随月换景'])}</div>
          <div id="monthPrints">${landscapes.map((name,i)=>'<button data-group="theme" data-key="'+(i+1)+'"><canvas width="224" height="126"></canvas><span><em>'+(i+1)+'</em>'+name+'</span></button>').join('')}</div>
        </div>
        <div id="samples" hidden>
          ${[8,9,10,6,7,4,5,0,1,2,3].map(i=>'<button data-group="preset" data-key="'+i+'"><canvas width="352" height="196"></canvas>'+captions[i]+'</button>').join('')}
        </div>
        <div id="petMoves" hidden>
          <div class="pRow" id="gestureRow"><b>动作</b>${choices('sway',['关闭','歪头','点头','蹭蹭'])}</div>
          <div id="singleLayer">
            <div class="pRow"><button id="fitHead">框选头部</button><button id="traceHead">手描轮廓</button><button id="fitReset">复位</button></div>
            <div class="pRow"><label for="fitSize">头宽</label><input type="range" id="fitSize" min="6" max="145"></div>
            <div class="pRow"><label for="fitShape">头高</label><input type="range" id="fitShape" min="6" max="135"></div>
          </div>
          <div class="pRow" id="layerTools">
            <button id="layerPick">导入透明头层</button><button id="dropTop">移除头层</button>
          </div>
          <div class="pPreview"><small id="layerHint"></small><button id="previewPet">试动作</button></div>
        </div>
      </fieldset>
    </div>`,'<button id="dropPhoto">移除照片</button><button id="petAction" disabled>分层动作</button><button id="photoApply" disabled>用到日历</button><button id="copyPrompt" hidden>复制提示词</button><button id="choosePhoto" hidden>选择图片</button>');
    const root=$('photoForm'),tools=$('photoTools'),apply=$('photoApply');
    $('exit').insertAdjacentHTML('beforebegin','<button id="photoProof">小窗预览</button>');
    $('photoProof').onclick=()=>view(0);
    const live=()=>root.isConnected;
    const busy=on=>{
      tools.disabled=root.inert=on;
      for(const id of ['photoApply','petAction','photoProof','proofApply','choosePhoto','copyPrompt'])$(id).disabled=on;
      $('dropPhoto').disabled=on||!(slot?special:common);
    };
    busy(true);$('exit').innerHTML=$('exit').querySelector('svg').outerHTML+'取消';
    let start;
    try{await loading;start=saved()||await sample()}catch{if(live()){home();notice('样片未加载，请重新打开')}return}
    if(!live())return;
    slot=special?1:0;year=day.y;part='main';picking=null;
    edit=[copy(common||start),special?copy(special):null];
    let recovered=[];
    const a=Archive.album;
    try{
      for(const key of [0,day.m])recovered.push(await mount(await Archive.read(a.drafts[key])));
    }catch{notice('有草稿读取失败，原文件已保留')}
    if(!live())return;
    if(recovered[1])slot=1;else if(recovered[0])slot=0;
    drafts.start(edit,day.m,recovered);
    busy(false);sync();refresh();
    if(drafts.changed)notice('已恢复上次草稿');
    $('profileBook').onclick=async()=>{
      if(!await drafts.leave())return;
      showAlbums({panel,notice,open:async()=>{
        month=common=special=loading=null;
        set(day);
        await open(day);
      }});
    };
    $('photoTools').addEventListener('input',()=>drafts.changedAt(slot));
    function select(key='main'){
      if(fitting==='trace')fitting='head';
      part=key;picking=drag=null;sync();refresh();
    }
    function section(name){
      pane=name;fitting=null;select(part);
    }
    $('petAction').onclick=()=>{
      if(pane==='photo'&&!current().main.blob){preview();return}
      section(pane==='photo'?'pet':'photo');
    };
    function preview(){
      if(!motionEnabled()){notice('请先开启动效');return}
      if(current().effect===2)current().effect=3;
      fitting=null;sync();cache=null;react();
    }
    $('fitHead').onclick=()=>{fitting=fitting==='head'?null:'head';select(part)};
    $('traceHead').onclick=()=>{fitting=fitting==='trace'?'head':'trace';sync();showPainting()};
    function resize(field,e){
      fitting='head';const value=+e.target.value/100;
      adjust(field,value);sync();
    }
    $('fitSize').oninput=e=>resize('w',e);
    $('fitShape').oninput=e=>resize('h',e);
    $('fitReset').onclick=()=>{delete current()[part].head;fitting='head';select(part)};
    $('previewPet').onclick=()=>{
      const p=current()[part];p.sway||=1;preview();
    };
    for(const b of root.querySelectorAll('[data-group]'))b.onclick=async()=>{
      const {group,key}=b.dataset;
      if(group==='slot'){
        slot=+key;edit[slot]??=copy(edit[0]);fitting=null;select();return;
      }
      if(group==='theme'){
        const d=current();
        busy(true);
        try{
          const next=await dress({...d,theme:+key,tone:(d.theme<0)!==(+key<0)?0:d.tone},month);
          if(!live())return;
          edit[slot]=next;section('photo');
        }catch{notice('布景未能载入')}finally{if(live())busy(false)}
        return;
      }
      if(group==='preset'){
        busy(true);
        try{
          const next=await sample(+key);if(!live())return;
          edit[slot]=next;pane='photo';fitting=null;select();
          if(motionEnabled())react();
        }catch{notice('样片未能载入')}finally{if(live())busy(false)}
        return;
      }
      if(group==='sway'){
        const p=current()[part];p.sway=+key;
        if(+key&&!p.top&&!p.head&&!p.cut&&!p.eyes){
          fitting='head';select(part);return;
        }
        fitting=null;select(part);
        if(+key)preview();
        return;
      }
      current()[group]=+key;picking=null;sync();refresh();
    };
    let galleryId=0;
    async function gallery(){
      part='main';section('themes');
      const d=current(),id=++galleryId;
      for(const el of $('monthPrints').querySelectorAll('canvas')){
        if(id!==galleryId||!live()||pane!=='themes'||d!==current())return;
        const n=+el.parentElement.dataset.key;
        const c=el.getContext('2d');
        c.setTransform(el.width/550,0,0,el.height/miniHeight,0,0);
        c.clearRect(0,0,550,miniHeight);
        try{
          const img=await asset(landscapeKey(d,n));
          if(id===galleryId&&live()&&pane==='themes'&&d===current())compose(c,{...d,scene:{n,img,silk:onSilk(d)}},d.main,1,false,true);
        }catch{if(live()&&pane==='themes')notice(n+'月布景未能载入')}
      }
    }
    $('openScenes').onclick=gallery;
    $('artSilk').onclick=$('artPrint').onclick=async e=>{
      const d=current(),silk=e.currentTarget.id==='artSilk';
      busy(true);
      try{
        const next=await dress({...d,silk,theme:Math.max(0,d.theme),tone:d.theme<0?0:d.tone},month);
        if(live()){edit[slot]=next;gallery()}
      }catch{notice('布景未能载入')}finally{if(live())busy(false)}
    };
    $('seeSample').onclick=async()=>{
      if(pane==='samples'){section('photo');return}
      section('samples');
      const id=++galleryId;
      for(const el of root.querySelectorAll('#samples canvas')){
        if(id!==galleryId||!live()||pane!=='samples')return;
        try{
          const c=el.getContext('2d'),d=await sample(+el.parentElement.dataset.key);
          if(id!==galleryId||!live()||pane!=='samples')return;
          c.setTransform(el.width/550,0,0,el.height/miniHeight,0,0);
          compose(c,d,d.main,1,false,true);
        }catch{if(live())notice('样片未能载入')}
      }
    };
    $('mainPhoto').onclick=()=>select();
    $('altPhoto').onclick=()=>select('alt');
    $('dropAlt').onclick=()=>{current().alt=null;select()};
    const file=$('photoFile');
    let target,guide;
    function pick(key){
      target=key;file.value='';
      file.accept=key==='top'?'image/png,image/webp':'image/png,image/jpeg,image/webp';
      file.click();
    }
    $('layerPick').onclick=()=>pick('top');
    $('dropTop').onclick=()=>{
      const p=current()[part];delete p.top;p.sway=0;fitting=null;select(part);
    };
    $('photoPick').onclick=()=>{
      guide??=photoGuide($('sheet'),notice);
      guide.choose(0,0);
      section('guide');
    };
    $('choosePhoto').onclick=()=>pick('main');
    $('pickAlt').onclick=()=>pick('alt');
    file.onchange=async()=>{
      if(!file.files[0])return;
      busy(true);
      try{
        const next=await read(file.files[0],target==='top');if(!live())return;
        const d=current();
        if(target==='top'){
          const p=d[part];
          if(!next.cut)throw Error('头层请用透明底 PNG 或 WebP');
          if(next.img.width!==p.img.width||next.img.height!==p.img.height)throw Error('头层尺寸需与底图相同');
          p.top={img:next.img,bounds:next.bounds,blob:next.blob};
          delete p.head;p.sway||=1;fitting=null;select(part);preview();return;
        }
        if(target==='main'){
          const silk=next.cut&&(guide?.silk??onSilk(d));
          const theme=next.cut?(d.main.blob&&d.main.cut?d.theme:0):-1;
          const incoming=await dress({...d,main:next,theme,silk,scene:null,alt:null},month);
          if(!live())return;
          if(!d.main.blob){
            if(d.name===(Silk.pets[d.main.preset]?.name||pet.prints[d.main.preset]?.name||'橘子'))incoming.name='';
            if(d.verse==='岁岁平安')incoming.verse='';
            incoming.effect=3;
          }
          incoming.tone=0;
          edit[slot]=incoming;
        }else{
          const incoming=await dress({...d,alt:next},month);
          if(!live())return;
          edit[slot]=incoming;
        }
        fitting=null;pane='photo';
        select(target);
      }catch(e){if(live())notice(e.name==='Error'?e.message:'图片无法读取，请换一张')}
      finally{if(live())busy(false)}
    };
    $('petName').oninput=e=>{current().name=e.target.value;foundation()};
    $('petVerse').oninput=e=>{current().verse=e.target.value;refresh()};
    $('photoScale').oninput=e=>{
      const p=current()[part];p.zoom=e.target.value/100;
      if(!p.cut){
        const r=rect(p);p.x=r.x+(r.w-550)/2;p.y=r.y+(r.h-532)/2;
      }
      picking=null;cache=null;showPainting();
    };
    $('photoReset').onclick=()=>{Object.assign(current()[part],{x:0,y:0,zoom:1});select(part)};
    $('photoFit').onclick=()=>{const p=current()[part];p.full=!p.full;$('photoReset').click()};
    $('pickEyes').onclick=()=>{picking=picking?null:[];sync();showPainting()};
    $('clearEyes').onclick=()=>{current()[part].eyes=null;picking=null;sync();cache=null;showPainting()};
    $('tryPhoto').onclick=()=>{select();react();if(!motionEnabled())notice('请先开启动效')};
    $('minusYear').onclick=()=>{year--;sync()};
    $('plusYear').onclick=()=>{year++;sync()};
    $('yearPrint').onclick=()=>{
      const d=current();
      const picture=portraitYear(year,d.name,c=>{
        compose(c,d,d.main,2400/550,false);
        lettering(c,d,d.main);
      });
      savePNG('画中历·年历-'+year+(d.name?'-'+d.name.replace(/[\\/:*?"<>|]/g,''):'')+'.png',picture);
    };
    async function commit(remove){
      busy(true);
      const data=remove?null:current(),key=slot?day.m:0;
      await loading;
      try{
        await drafts.commit(slot,remove);
        if(!key)common=data;else if(month===key)special=data;
        curtain=false;
        if(live()){home();notice(remove?'已移除照片':key&&key!==month?'已保存到 '+key+' 月':!key&&special?'通用照已保存，本月沿用专属照':'照片已装裱')}
        else refresh();
      }catch{if(live()){busy(false);notice('未能保存，请检查本机存储空间')}}
    }
    apply.onclick=()=>commit(false);
    $('dropPhoto').onclick=e=>{
      if(e.currentTarget.textContent==='确认移除')commit(true);
      else e.currentTarget.textContent='确认移除';
    };
  }
  function previewSize(small){
    proof=small;
    $('daily').hidden=!small;
    $('rail').toggleAttribute('data-proof',small);
    if(!edit)return;
    if(small){picking=fitting=drag=null;part='main';mouse=null}
    sync();cache=null;
  }
  function update(){
    const d=current();
    for(const id of ['miniSwap','photoSwap']){
      const el=$(id);el.hidden=!!edit||!saved();el.textContent=d?'看原画':'回照片';
    }
    $('studio').classList.toggle('active',!!edit);
    return d?(d.name.trim()||'我的照片')+(d.scene?' · '+sceneNames(d)[d.scene.n-1]:''):null;
  }
  return {open,close,update,draw,set,tap,move,previewSize,prepareMonth,nextScene,
    leave:drafts.leave,ready:()=>loading,
    print(c,small){
      const d=current();c.save();if(small)c.scale(400/550,400/550);
      compose(c,d,d.main,2,false,small);if(!small)lettering(c,d,d.main);
      c.restore();
    },
    get changed(){return drafts.changed},
    get original(){return curtain},
    get saved(){return !!saved()},
    get active(){return !!current()},
    get previewing(){return proof},
    toggle(){curtain=!curtain;refresh()}
  };
}
