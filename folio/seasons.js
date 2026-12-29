// 昼夜共用一套墨线，月夜在原画上分层套色。
function createSeasons(){
  const {sin,cos,abs,floor,hypot,max,min,PI}=Math;
  const {ink,red,rice,gold,tau,clamp,mix,ease,rand,draw,load,canvas,circle,path,line,ramp,glow,seal,spark}=Cut;
  const A=AlmanacAudio;
  const atlas=['thaw','bloom','field','breeze','harvest','snow'];
  const lights=[[313,133],[165,170],[384,104],[302,115],[453,123],[316,139],[391,74],[343,86],
    [312,96],[225,76],[311,92],[291,128],[348,140],[314,79],[140,151],[188,110],
    [380,68],[292,99],[210,78],[352,154],[318,173],[257,190],[256,155],[497,76]];
  // 交节日和每过三日回到节令主景。沿途山峡、市镇、江岸、旧刻各有泊船与日月位置。
  const stops=['cliffs','towns','shores'];
  const ways=[
    [[344,256,570,444,58],[356,297,585,263,83],[308,322,566,474,76],[296,309,535,361,72]],
    [[235,311,516,174,108],[269,302,529,196,96],[308,294,545,303,117],[281,314,511,122,171]],
    [[195,272,428,176,177],[327,330,575,116,102],[376,252,578,343,88],[287,275,465,342,74]],
    [[294,340,550,456,149],[299,319,547,467,100],[336,300,559,482,128],[317,319,535,464,131]]
  ];
  let stop,route,paper,cell,day,idx,season,term,weatherKey=0,sun={x:0,y:0},back,nightPlate,plateId=-1;
  let hour=6,light=1,theta=6,clock=0,last=-1,pointer,fx=[],gustAt=-20,stormAt=-20;
  let strength=0,drizzle=0,snow=0,warm=0,night=0,wind=0,stars=[];
  function set(d,h,t){
    day=d;term=d.termInfo;idx=term.currentTerm.idx;
    season=['winter','spring','summer','autumn'].indexOf(term.termMeta.season);
    // 山色按历日轮换，交节当天保留原版套色。
    weatherKey=term.exactTerm?0:(d.d+d.m+2)%7;
    hour=theta=h;light=h>2&&h<10?1:0;night=1-light;
    last=clock=t;fx=[];gustAt=stormAt=t-30;
    const dd=term.daysSinceTerm;
    stop=dd%3===0?0:1+(idx+2*floor(dd/3)+dd%3)%4;
    route=ways[stop-1]?.[season];
    paper=stop===0?atlas[idx>>2]:stop===4?Cut.originals[season]:stops[stop-1];
    cell=stop===0?idx%4:stop===4?-1:season;
    load(paper);
    if(!window.inkDesk)plates();
  }
  function plates(){
    const scale=window.inkDesk?.landRatio||1;
    const id=(idx*5+stop)*1000+Math.round(scale*620);
    if(plateId===id&&(back||night>=.999&&nightPlate))return true;
    const img=load(paper);if(!img)return false;
    let a;
    if(window.inkDesk){
      a=inkDesk.plate(img,cell,620*scale,620*scale).getContext();
      a.scale(scale,scale);
    }else{
      a=canvas(620,620,stop===4?2:1);
      draw(a,paper,cell);
    }
    if(stop===4){
      a.globalCompositeOperation='multiply';
      a.fillStyle=ramp(a.createLinearGradient(0,0,0,620),'#f6e1c0','#fdf2d8','#f5e6c8');
      a.fillRect(0,0,620,620);
    }
    plateId=id;back=a.canvas;nightPlate=null;return true;
  }
  function engrave(){
    if(nightPlate||!back)return;
    const scale=window.inkDesk?.landRatio||1;
    const n=canvas(620,620,scale);
    n.drawImage(back,0,0,620,620);
    const image=n.tint?null:n.getImageData(0,0,620,620),p=image?.data;
    // 星点只落在天空留白处，避开枝叶和山石的墨线。
    stars=[];
    for(let i=1;i<78;i++){
      const x=floor(rand(i+1)*620),y=floor(rand(i+43)*218);
      if((p?p[(y*620+x)*4+1]:n.green(Math.floor(x*scale),Math.floor(y*scale)))>195)stars.push([x,y,i]);
    }
    if(n.tint){n.tint(season);nightPlate=n.canvas;if(night>=.999)back=null;return}
    // 冬靛、春青、夏碧、秋赭。朱砂保留原来的深浅。
    const [ochre,jade,blue]=[[-9,-14,34],[4,0,0],[-24,-5,16],[38,-10,-21]][season];
    for(let y=0,i=0;y<620;y++){
      const sky=ease(1-y/295),water=ease((y-375)/239);
      const wash=1-.55*sky-.72*water;
      const R=163-118*sky-119*water+ochre*wash,G=160-105*sky-86*water+jade*wash,B=131-49*sky-55*water+blue*wash;
      for(let x=0;x<620;x++,i+=4){
        const r=p[i],g=p[i+1],b=p[i+2];
        const v=clamp((g-23)/210),redInk=clamp((r-g-35)/60);
        const color=(r-g)*.64,leaf=(g-b-19)*.4;
        p[i]=mix(10+R*v+color,r*.96,redInk);
        p[i+1]=mix(25+G*v+leaf,g*.82+8,redInk);
        p[i+2]=mix(32+B*v-color*.47-leaf,b*.66+18,redInk);
      }
    }
    n.putImageData(image,0,0);nightPlate=n.canvas;
  }
  function update(t,p,animate=true){
    const dt=clamp(t-last,0,.13);last=t;pointer=p;clock=t;
    const f=animate?1-Math.exp(-dt*5.4):1;
    theta=(theta+(((hour-theta+18)%12)-6)*f+12)%12;
    light+=((hour>2&&hour<10?1:0)-light)*f;
    night=1-light;
    const dawn=min(1,abs(((theta+12)%12)-6)/3);
    warm=dawn**2*light;
    const [x,y]=route?[route[3],route[4]]:lights[idx],travel=sin((theta-6)*PI/6);
    sun.x=x+travel*min(56,550-x,x-64)+[0,-14,12,-25,19,4,28][weatherKey];
    sun.y=y+42*abs(travel)**1.6+2*cos(t*.39)+[0,32,11,-9,4,35,17][weatherKey];
    const since=t-gustAt,storm=t-stormAt;
    strength=since<4?Math.exp(-since*1.1):0;
    wind=clamp(1.23*strength+sin(t*.64+idx)*.065+(weatherKey===5?.32:.05));
    const cloud=ease(storm*2.2)*ease((6.2-storm)/1.8);
    drizzle=season===0?0:max(cloud,weatherKey===4?.8:[3,6,7].includes(idx)?.4:weatherKey===6?.17:0);
    snow=season===0?max(cloud,[.48,.12,.55,.19,.98,.27,.68][weatherKey],idx===22?.81:0):0;
    fx=fx.filter(f=>t-f.born<f.duration);
  }
  function sky(c,t,mode){
    const round=mode===1;
    if(!plates()){
      c.fillStyle='#f3ddbb';c.fillRect(0,0,620,620);
      if(!back)return;
    }
    const up=round?-86:0;
    if(night<.999)c.drawImage(back,0,up,620,620);
    if(night>.002){
      engrave();
      c.save();c.globalAlpha=night>.999?1:night;c.drawImage(nightPlate,0,up,620,620);c.restore();
    }
    if(warm>.01||drizzle>.3){
      const a=ramp(c.createLinearGradient(0,0,0,620),drizzle>.3?'#2d536a52':'#fe80296c',
        '#ffe49829',drizzle>.3?'#64828549':'#d3451112');
      c.save();c.globalAlpha=max(warm,drizzle);c.fillStyle=a;c.fillRect(0,0,620,620);c.restore();
    }
    if(light>.02&&weatherKey){
      c.save();c.globalAlpha=light;
      const wash=['','#ff933864','#83a9bf46','#edce733a','#53778852','#ffd5864e','#abbcb737'][weatherKey];
      c.fillStyle=ramp(c.createLinearGradient(0,0,97,610),wash,'#fff1d804',wash);
      c.fillRect(0,0,620,620);
      if(weatherKey===1||weatherKey===3||weatherKey===5){
        const x=sun.x+35*sin(t*.19);
        for(let i=0;i<5;i++){
          const v=x-185*rand(i)-87;
          c.fillStyle=ramp(c.createLinearGradient(0,96,0,489),'#ffe09618','#fff6d63b','#fff9da00');
          c.beginPath();c.moveTo(v+190,0);c.lineTo(v+209,0);
          c.lineTo(v-43,490);c.lineTo(v-90,490);c.closePath();c.fill();
        }
      }
      c.restore();
    }
    if(night>.08&&drizzle<.3&&snow<.3){
      c.save();
      for(const [x,y,i] of stars){
        c.globalAlpha=night*(.56+.38*sin(2.6*t+i));
        if(i%13)spark(c,x,y,1+rand(i+7)*1.65);
        else{glow(c,x,y,9,'#ffe79f88');spark(c,x,y,4.5)}
      }
      c.restore();
    }
    const x=round?clamp(sun.x,205,415):sun.x,y=round?max(212,sun.y):mode===0?max(104,sun.y):sun.y,r=round?24:28+3.7*warm;
    sun.x=x;
    sun.y=y;
    c.save();c.globalAlpha=1-.47*drizzle;
    if(night>.08)glow(c,x,y,r*2.5,'#ffc5605e');
    if(night<.55){
      c.globalCompositeOperation='multiply';
      circle(c,x,y,r,'#e93b24');
      c.globalCompositeOperation='source-over';
      c.save();c.clip();
      for(let i=1;i<=5;i++){
        const u=x-r+4*sin(t*.67)+i*3;
        line(c,u-12,y+r-i*3,u+12+sin(i*2)*6,y+r-i*3,rice,1.4-i*.14);
      }
      for(let i=0;i<105;i++){
        c.fillStyle='#ffedcc45';c.fillRect(x+rand(i*2)*r*2-r,y+rand(i*2+1)*r*2-r,1.1,1.1);
      }
      c.restore();
    }else{
      const k=cos(tau*(day.lunar.lunarDay-1)/day.lunar.monthDays);
      const dir=day.lunar.lunarDay<=15?1:-1;
      circle(c,x,y,r,'#183748','#ffedbad0',1.1);
      c.beginPath();c.arc(x,y,r,-PI/2,PI/2,dir<0);
      c.ellipse(x,y,r*abs(k),r,0,PI/2,-PI/2,dir*k>0);
      c.fillStyle=ramp(c.createLinearGradient(x,y-r,x,y+r),'#fff9d9','#ffedbc','#f9dc9f');c.fill();
      // 在江心留几缕碎金，缺月时水光也随之收敛。
      c.globalAlpha*=night*(1-k)*.36;
      const reflection=clamp(x,181,428);
      for(let i=0;i<29;i++){
        const v=rand(7+i*41),u=reflection+(rand(i*53)-.5)*(25+v*63);
        const w=(4+v*13)*(.82+.18*sin(t*1.4+i));
        line(c,u-w,467+139*v,u+w,467+139*v,'#ffebb7',.65+rand(i)*1.3);
      }
    }
    c.restore();
    if(stop===0&&(idx===11||idx===22)){
      c.save();c.globalAlpha=.53;
      for(let i=0;i<40;i++){
        const ix=idx===22?82:493,yy=idx===22?260:264;
        const a=ix+rand(i)*57+sin(i)*7,b=yy+(t*109+rand(i+121)*160)%155;
        line(c,a,b,a-.7,b+5+i%6,'#fff2dc',.9);
      }
      c.restore();
    }
    // 云气在远山之间流动，随雨势和候次加浓。
    c.save();
    const mist=clamp((.065+.035*term.pentadIdx+drizzle*.18+(weatherKey===2?.32:0))*(1-night*.64));
    for(let i=0;i<4;i++){
      const x=(t*(6+i)+i*273+day.d*15)%1190-280,y=227+i*38+7*sin(t*.36+i);
      c.save();c.translate(x,y);c.scale(1,.108+i*.013);
      c.globalAlpha=mist;glow(c,0,0,318,'#fff5dbff');c.restore();
    }
    c.restore();
  }
  function crane(c,x,y,s,phase) {
    c.save();c.translate(x,y);c.scale(s,s);c.rotate(-.07);
    function wing(z) {
      const a=sin(phase+z*.29), w=sin(phase-.63+z*.29);
      c.save();c.translate(z*3,0);c.scale(z===1?.84:1,z===1?.85:1);
      c.beginPath();c.moveTo(3,-1);
      c.quadraticCurveTo(4,-13+a*14, -9,-8+a*21);
      c.lineTo(-32,-2+a*16+w*18);
      c.quadraticCurveTo(-30,1+a*13+w*15,-11,1+a*19);c.lineTo(-8,2);
      c.closePath();c.fillStyle=rice;c.fill();c.lineWidth=1.2;c.strokeStyle=ink;c.stroke();
      for(let j=0;j<7;j++) {
        const X=-33+j*2.5,Y=-4+j*.8+a*(15-j*.3)+w*(22-j*1.6);
        c.fillStyle=ink;c.beginPath();c.moveTo(-8+j*.9,a*21-8+j*1.3);
        c.quadraticCurveTo(X+8,Y-3,X,Y);c.quadraticCurveTo(X+5,Y+3,-8+j,a*18+j-4);c.fill();
      }
      c.restore();
    }
    wing(1);
    line(c,-12,1,-39,6,ink,1.2);line(c,-12,2,-36,8,ink,1.1);
    path(c,'M-22 4Q-10 -6 7 -2Q15 0 27 -6Q31 -9 34 -6L46 -5L32 -4Q29 -4 24 -2Q17 3 8 3Q0 7 -12 4Z',rice,ink,1.3);
    path(c,'M7 0Q16 2 29 -6L34 -6C19 2 18 3 9 3ZM-22 4L-12 -1L-9 4Z',ink);
    circle(c,30,-6,3,red,null,0,1.5);wing(0);c.restore();
  }

  function birds(c,t){
    if(night>.78)return;
    const across=(t*(13+term.pentadIdx*3)+day.d*33+146)%970-80;
    const y=231+sin(across*.006+idx)*58+sin(t*.37)*9;
    c.save();c.globalAlpha=1-night;
    const n=1+(day.d+term.pentadIdx)%4;
    for(let i=n-1;i>=0;i--){
      const x=across-i*52;
      if(x<-40||x>660)continue;
      crane(c,x,y-13*i+6*sin(i*2+t*1.7),i?.32-i*.042:.44,t*3.6-i*.8);
    }
    c.restore();
  }
  function petal(c,x,y,w,a,k,i){
    c.save();c.translate(x,y);c.rotate(a);c.scale(w,w*(.56+.4*abs(sin(a*.79))));
    const fill=k===3?['#c13719','#ce7816','#ac3216'][i%3]:k===2?'#67742d':k===1?'#e78171':'#cf371f';
    if(k===3){
      path(c,'M0 5L-8 4L-5 1L-11 -4L-4 -3L-5 -9L-1 -5L1 -14L3 -4L8 -9L6 -2L11 -3L7 2L9 3Z',fill,'#732114',.5);
      line(c,0,9,1,-11,'#ffcd73',.68);line(c,0,2,-7,-2,'#f0b55e',.54);line(c,0,2,7,-2,'#ffcb7b',.6);
    }else{
      path(c,k===2?'M-1 7Q-9 -9 4 -16Q6 -4 -1 7Z':'M0 6C-12 -3 -4 -13 0 -8C4 -13 11 -3 0 6Z',fill,k===2?'#34391a':'#973221',.69);
      line(c,0,6,1,-4,'#ffc399',.68);
    }
    c.restore();
  }
  function sprite(c,x,y,s,t){
    c.save();c.translate(x,y);c.scale(s,s);c.rotate(-.17+.18*sin(t));
    const wings=.58+.39*sin(t*33);
    for(let i of [-1,1]){
      c.save();c.scale(1,i*wings);c.rotate(.25*sin(t*6));
      path(c,'M0 0Q-9 -11 -21 -18Q-26 -10 -3 1M1 0Q-7 -15 7 -21Q10 -14 1 0','#fff4cfb5',ink,.75);
      line(c,-2,0,-19,-16,'#643416',.5);c.restore();
    }
    line(c,-23,0,3,0,red,2.3);
    for(let i=-21;i<=1;i+=4)line(c,i,-1,i,1,ink,.62);
    circle(c,4,0,2.7,red,ink,.9);circle(c,5,-1.5,1.1,ink);
    c.restore();
  }
  function evening(c,t,intensity=1){
    for(let i=0;i<26;i++){
      let x=rand(i*3)*620+19*sin(i*2+t*.53),y=250+rand(i*4)*286+34*sin(i*11+t*.81);
      if(pointer){
        const k=max(0,1-hypot(x-pointer.x,y-pointer.y)/128);
        x+=k*(x-pointer.x)*2.4;y+=k*(y-pointer.y)*2.4;
      }
      c.save();c.globalAlpha*=intensity*(.63+.36*sin(t*1.9+i));
      glow(c,x,y,13,'#ffbf35c5');circle(c,x,y,1.9,'#ffeab3');
      c.restore();
    }
  }
  function storm(){
    stormAt=clock;
    if(season!==0)A.playThunder();else A.playSnowBrush();
  }
  function gust(x=126,y=138,silent=false){
    gustAt=clock;
    if(!silent){
      if([4,13].includes(idx))storm();
      else if(season===0)A.playSnowBrush();
      else A.playWindChime();
    }
    for(let i=0;i<(silent?7:25);i++){
      const n=fx.length+floor(clock*10);
      fx.push({x:x+rand(n+3)*113-51,y:y+rand(n+7)*54-22,born:clock+rand(n+9)*.23,duration:2+rand(n+1)*2.1,
        n,k:season===0&&i%3?4:season});
    }
    if(fx.length>86)fx.splice(0,fx.length-86);
  }
  function drift(c,t){
    for(const {x,y,born,duration,n,k} of fx){
      const dt=t-born;
      if(dt<=0)continue;
      const v=dt/duration;
      const a=x+dt*(57+rand(n+9)*55)+38*sin(dt*2.9+n)+24*wind;
      const b=y+dt*(22+rand(n+7)*39)+v*v*534-21*sin(dt*5+n);
      c.save();c.globalAlpha*=ease((1-v)*5);
      if(k===4)circle(c,a,b,1.5+rand(n)*3.6,'#fff9e9ec');
      else petal(c,a,b,.43+rand(n)*.83,n*3+t*2.25,k,n);
      c.restore();
    }
  }
  function weather(c,t,playing){
    if(snow>.01){
      c.save();
      for(let i=0;i<161*snow;i++){
        const v=rand(i+941),s=1+v*2.1;
        const x=(rand(i)*730+t*9+27*sin(i+t*.72)+35*wind)%735-50;
        const y=(rand(i+1)*660+t*(21+32*v))%650-15;
        c.globalAlpha=.41+.52*v;
        circle(c,x,y,s,'#fffcf4',v>.78?'#62411936':null,.5);
      }
      c.restore();
    }
    if(drizzle>.02){
      c.save();
      for(let i=0;i<350*drizzle;i++){
        const k=rand(i+900),u=t*(495+k*170);
        const x=(rand(i*23)*850+760-(u*.27)%760)%760-20,y=(rand(i+80)*676+u)%680-30;
        line(c,x,y,x-3-k*3,y+11+k*11,i%3?'#1529353b':'#fff4ce7c',k*.45+.52);
      }
      const dt=t-stormAt;
      if(dt<.61){
        const energy=max(0,sin(dt*24))*(1-dt/.61);
        c.fillStyle='rgba(255,249,221,'+energy*.54+')';c.fillRect(0,0,620,620);
        c.globalAlpha=energy;
        path(c,'M443 0L386 88L412 80L345 154L367 147L298 262L389 137L366 140L428 63L403 75L452 0','#fffceb');
      }
      c.restore();
    }
    if(season!==0&&season!==2){
      for(let i=0;i<6+term.pentadIdx;i++){
        const x=(i*179+t*16+sin(t*.84+i)*48+40)%770-50;
        const y=((day.d*41+i*87+t*(24+i*1.23))%640)-10;
        petal(c,x,y,.43+rand(i)*.45,t*1.34+i,season,i);
      }
    }
    if(night>.12&&season!==0)evening(c,t,night*(season===2?1:.46));
    if(season===2&&night<.5){
      for(let i=0;i<term.pentadIdx+1;i++){
        const x=277+sin(t*.59+i*7.8)*207,y=409+cos(t+i*3)*38;
        sprite(c,x,y,.72+i*.15,t+i);
      }
    }
    if(idx===6&&!playing){
      c.save();
      const x=187+sin(t*.49)*88,y=183+sin(t*.84)*35;
      path(c,'M315 436 Q333 266 '+x+' '+y,null,ink,.9);
      c.translate(x,y);c.rotate(-.33+sin(t)*.27);
      path(c,'M0 0Q-7 -23 -42 -21Q-31 0 -7 5L-16 23L0 12L17 25L6 6Q28 3 38 -19Q11 -24 0 0',red,ink,1.2);
      line(c,-33,-15,32,-15,rice,1);circle(c,0,0,5,rice,ink,.8);
      c.restore();
    }
    if(idx===15||idx===13&&!playing&&drizzle>.36){
      c.save();c.globalAlpha*=.31;
      ['#d85030','#eda738','#ecce83','#7e9659','#66879b'].forEach((col,i)=>{
        c.beginPath();c.arc(306,351,264-i*6,PI*1.12,PI*1.88);c.lineWidth=5.2;c.strokeStyle=col;c.stroke();
      });
      c.restore();
    }
  }
  return {set,update,sky,birds,weather,drift,evening,crane,gust,storm,
    hour(h){hour=h},hit(p){return hypot(p.x-sun.x,p.y-sun.y)<52},
    get berth(){return route},get sun(){return sun},get night(){return night},get rain(){return drizzle},get wind(){return wind},
    get active(){return clock-gustAt<4.2||clock-stormAt<6.3}};
}
