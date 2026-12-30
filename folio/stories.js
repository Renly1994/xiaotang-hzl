const storyPlate=(()=>{
  const plates={
    river:'会友 读书 祈福 远行',street:'开市 纳财 交易 求医',craft:'裁衣 理发 沐浴 安床',
    house:'嫁娶 纳采 移徙 入宅',earth:'栽种 动土 破屋 修造',folk:'词讼 作灶 伐木 祭祀',
    winterfest:'元旦 除夕 春节 元宵',feast:'端午 七夕 中秋 重阳'
  };
  const pages={};
  for(const [name,s] of Object.entries(plates))s.split(' ').forEach((key,i)=>pages[key]=[name,i]);
  pages['腊八']=pages['作灶'];
  pages['会亲友']=pages['会友'];
  pages['入学']=pages['读书'];
  pages['出行']=['traveler',-1];
  return label=>pages[label];
})();

// 节日先用节庆图，交节看本令山水，平日从宜事中轮选一幅。
function dailySubject(d){
  function subject(date){
    const slot=[3,2,1,-1,0][(date.gz.dayIdx+date.m%12)%5];
    const label=date.festival?.name||(date.termInfo.exactTerm?'':date.yi[slot]?.name);
    return storyPlate(label)?label:'';
  }
  const key=subject(d);
  if(!key||d.festival||d.gz.dayIdx%2===0)return key;
  // 奇偶日交替，跨月和倒翻时也保持同一天同一幅画。
  const adjacent=[];
  for(const delta of [-1,1]){
    const date=new Date(d.y,d.m-1,d.d+delta,12);
    if(date.getFullYear()>=1901&&date.getFullYear()<=2100)adjacent.push(subject(AlmanacEngine.getDayData(date)));
  }
  return adjacent.includes(key)?d.yi.find(item=>storyPlate(item.name)&&!adjacent.includes(item.name))?.name||'':key;
}
function createStories(){
  const {ink,rice,red,gold,brush,kai,tau,clamp,ease,mix,rand,draw,load,circle,line,path,box,glow,spark,type,lantern}=Cut;
  const {sin,cos,hypot,max,min,abs,PI}=Math;
  const A=AlmanacAudio;
  let base='',season=0,night=false,landscape=false,name='',begin=0,now=0,until=0,click=-40,origin,hover=false;
  const label=()=>name||(landscape?'':base);
  // 圆窗在顶部收窄，每张版按人物的眼睛和手势重新取景。
  const focus={读书:84,祈福:59,远行:20,开市:74,纳财:120,交易:135,求医:125,裁衣:103,理发:137,
    嫁娶:38,纳采:90,移徙:110,入宅:130,栽种:101,动土:124,修造:-50,词讼:59,作灶:122,腊八:122,
    伐木:68,祭祀:53,元旦:61,除夕:50,春节:62,元宵:90,端午:83,七夕:109,中秋:106,重阳:41};
  let offset=0;
  function plate(k){
    if(k==='会友'&&season===0)return ['teahouse',-1];
    if(k==='会友'&&night)return ['journeys',3];
    if(k==='出行'&&season!==0)return ['journeys',season-1];
    return storyPlate(k);
  }
  function hour(h){night=h<3||h>=10}
  function set(d,t,h){
    hour(h);
    season=['winter','spring','summer','autumn'].indexOf(d.termInfo.termMeta.season);
    base=dailySubject(d);
    landscape=false;name='';now=begin=t;click=-40;hover=false;
    if(base)load(plate(base)[0]);
  }
  function play(key,good,t,hold){
    if(!plate(key))return;
    name=key;hover=hold;now=begin=t;until=t+6.9;click=-40;
    load(plate(name)[0]);
    if(hold&&key===base&&key!=='理发'&&key!=='裁衣')tap(t,{x:310,y:381},true);
    if(hold!==true){
      if(good)A.playBambooTick(1.13);else A.playWoodenDeny();
    }
  }
  function tick(t){
    now=t;
    if(name&&!hover&&t>until)stop();
  }
  function stop(){
    if(name){name='';begin=now;click=-40}
    hover=false;
  }
  function tap(t,p,silent=false){
    origin={x:p.x,y:p.y-offset};click=t;until=t+5;
    if(silent)return;
    const k=label();
    if(['除夕','春节','元旦','开市','嫁娶'].includes(k))A.playFirecracker();
    else if(['动土','破屋','伐木'].includes(k))A.playIceCrack();
    else if(k==='会友'&&season===0&&origin.y<264)A.playSnowBrush();
    else if(['出行','沐浴','端午','会友','作灶'].includes(k))A.playRainDrop(1.2);
    else if(['读书','祈福','祭祀','元宵','七夕'].includes(k))A.playWindChime();
    else A.playBambooTick();
  }
  function burst(c,x,y,u,n){
    if(u<0||u>=1)return;
    const r=(1-(1-u)**3)*111;
    c.save();c.translate(x,y+u*u*57);c.globalAlpha*=1-u*u;
    for(let i=0;i<48;i++){
      const a=i*tau/48+.2*n,s=r*(.48+.52*rand(i+n)),col=i%2?'#fff4b0':'#f37b39';
      line(c,s*cos(a),s*sin(a),s*.83*cos(a),s*.83*sin(a),col,1.06);
      if(i%6===0)spark(c,s*cos(a),s*sin(a),4,col);
    }
    c.restore();
  }
  function vapor(c,x,y,r,t,high){
    for(let j=0;j<6;j++){
      c.save();c.translate(x+(j%3-1)*r*.21,y);c.globalAlpha*=.19;
      for(let i=0;i<19;i++){
        const a=(i/19+t*.21+j*.15)%1;
        const u=sin(a*7.3+t+j*.45)*a*r*.68+sin(t+a*18)*9;
        c.save();c.globalAlpha*=(1-a)*.78;
        glow(c,u,-a*high,r*(a*.74+.2),'#fff5dacc');c.restore();
      }
      c.restore();
    }
  }
  function flame(c,x,y,r,t){
    c.save();c.translate(x,y);c.scale(r,r);
    glow(c,0,-9,64+sin(t*8)*6,'#ff9d16ab');
    const dx=3*sin(t*9.3);
    c.beginPath();c.moveTo(0,3);
    c.bezierCurveTo(-10,0,-4,-11,dx,-23+sin(t*5.8)*3);
    c.bezierCurveTo(1,-11,10,-2,0,3);
    c.fillStyle='#ffdf77';c.fill();circle(c,0,-3,2.5,'#fffdec',null,0,6);
    c.restore();
  }
  function cash(c,x,y,r,a){
    c.save();c.translate(x,y);c.scale(.15+.85*abs(cos(a)),1);c.rotate(a*.27);
    circle(c,0,0,r,'#d59136',ink,1.2);circle(c,0,0,r*.85,'#eeb057','#fff1a4',1.4);
    const s=r*.27;
    box(c,-s,-s,2*s,2*s,.1,ink,'#fbe6ac',1.2);
    for(let j=0;j<4;j++){
      c.rotate(PI/2);line(c,-3,-s*2,3,-s*2,ink,.83);line(c,-2,-s*2.3,2,-s*2.3,ink,.83);
    }
    c.restore();
  }
  function dust(c,k,t){
    const love=['嫁娶','纳采','入宅','会友'].includes(k);
    const shards=['破屋','伐木','动土','修造'].includes(k);
    for(let i=0;i<36;i++){
      const v=(rand(i)*1.3+t*(shards?.48:.22))%1;
      const x=rand(i*2+4)*630+28*sin(i+t*1.9);
      const y=shards?534-156*sin(PI*v)+v*124:668*v-22;
      c.save();c.translate(x,y);c.rotate(5*v+i);
      const fill=love?(i%2?'#ac2417':'#ffbb9b'):i%2?gold:'#b37e41';
      c.globalAlpha*=.85;
      if(shards){
        c.scale(.4+rand(i)*1.1,.5+rand(i+1));path(c,'M-5 2L-1 -6L6 -2L2 4Z',i%2?'#a46a34':'#f5c675',ink,.73);
      }else if(love)path(c,'M0 8C-10 1 -4 -7 0 -5Q9 -5 0 8',fill,'#9d271a',.58);
      else spark(c,0,0,1+rand(i+1)*5,fill);
      c.restore();
    }
  }
  function shoot(c,t){
    c.save();c.translate(368,607);
    const growth=ease(t*.62);
    for(let i=-2;i<3;i++){
      const h=133+rand(i)*71;
      const x=i*51+sin(t*3+i)*11,y=-h*growth;
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(x*.23,-h*.66*growth,x,y);
      c.strokeStyle='#415021';c.lineWidth=2.9;c.stroke();
      for(let j=0;j<2;j++){
        c.save();c.translate(x,y);c.rotate((j?-1:1)*(.64+i*.18));c.scale(growth,growth);
        path(c,'M0 0Q-28 -22 1 -54Q24 -19 0 0',j?'#6d8a45':'#97a554',ink,1);
        line(c,0,-1,0,-44,rice,1);c.restore();
      }
    }
    c.restore();
  }
  function fissure(c,t){
    for(let i=0;i<5;i++){
      let x=308,y=478;
      const a=i*1.48;
      for(let j=1;j<ease(t*2.2)*14;j++){
        const u=x+cos(a)*21+21*(rand(37*i+j)-.5),v=y+sin(a)*12+16*(rand(i*8+j)-.5);
        line(c,x-1,y+2,u-1,v+2,rice,(15-j)*.41);
        line(c,x,y,u,v,ink,(15-j)*.35);x=u;y=v;
      }
    }
  }
  // 窗外的雪只从木窗背后经过，水汽分别从壶嘴和杯口升起。
  function tea(c,t,p,u,env){
    const near=(x,y,r)=>p?ease(1-hypot(x-p.x,y-p.y)/r):0;
    const hot=near(311,443,146)+ease(1-u/3.4);
    const draft=p?clamp((p.x-263)/146,-1,1)*near(271,338,205):0;
    c.save();
    c.clip(new Path2D(
      'M109 60H431Q442 82 462 82L482 96H488Q482 132 522 148L520 171H573V149L582 141V244'+
      'Q570 237 552 251Q506 239 491 304L491 321Q473 324 461 348L425 391L394 397L391 421H358'+
      'Q357 396 335 393L310 393Q292 394 282 409L264 396L255 400L270 421H193L181 391'+
      'Q226 379 229 344L197 342L175 348L185 313Q173 260 145 254L113 256L109 234Z'+
      ' M542 171L542 196L539 240L553 240L550 198L551 171Z'),'evenodd');
    if(env.night>.01){
      c.save();c.globalAlpha=env.night;
      c.globalCompositeOperation='multiply';
      c.fillStyle=Cut.ramp(c.createLinearGradient(0,63,0,422),'#273d62',[.56,'#63799a'],[.65,'#a69998'],[.76,'#8595aa'],'#b4acb1');
      c.fillRect(100,54,490,374);c.globalCompositeOperation='source-over';
      for(let i=0;i<30;i++)spark(c,119+rand(7*i)*367,64+53*rand(i),.7+abs(sin(i+t))*1.6);
      for(const x of [467,488,523]){
        glow(c,x,226,21,'#f9a43099');
        for(let i=0;i<4;i++)line(c,x+i*3,223,x+i*3,235,'#ffcd7566',1.65);
        for(let i=0;i<16;i++){
          const a=x+sin(i*1.62+t*1.84)*5,y=295+i*1.87;
          line(c,a-8,y,a+8+4*sin(i+t*2),y,'#ffd07d80',.96);
        }
      }
      c.restore();
    }
    for(let j=0;j<25;j++){
      const x=208+rand(j)*258+sin(t*.92+j)*14,y=290+rand(j+54)*84;
      line(c,x-8,y,x+7*sin(j+t*.93),y,'#fff6d45e',.77);
    }
    const flurry=near(155,143,134)+ease(1-u/3)*(origin?.y<267?1:0);
    for(let i=0;i<102;i++){
      const r=rand(17*i+21);
      const x=90+rand(i+79)*464+12*sin(t+i)+56*flurry*r;
      const y=(rand(i*11)*258+(18+22*r)*t)%256+47;
      circle(c,x,y,.72+1.16*r,'#fffdf0ee');
    }
    if(flurry>.01){
      c.save();c.globalAlpha*=flurry;
      for(let i=0;i<16;i++){
        const v=(rand(i)+t*.34)%1;
        c.save();c.translate(131+rand(i*49)*73+85*v+19*cos(t*2+i),97+184*v*v+33*sin(i));
        c.rotate(t*3+i);circle(c,0,0,2.1,i%3?'#ad351e':'#fff7e7',null,0,3.9);c.restore();
      }
      c.restore();
    }
    const x=110+(t*28)%537;
    env.crane(c,x,134+sin(t*.9)*14,.49,t*3);env.crane(c,x-54,149+sin(t*.86)*8,.32,t*3.3);
    c.restore();
    if(env.night>.01){
      c.save();c.globalAlpha=env.night;
      const g=c.createRadialGradient(320,469,38,320,472,462);
      c.fillStyle=Cut.ramp(g,'#fda53825','#14203b44','#070d2588');c.fillRect(0,0,620,620);c.restore();
    }
    c.save();c.globalCompositeOperation='screen';
    glow(c,546,95,74+22*near(545,95,167)+4*sin(t*3.1),'#ff9e34c2');
    glow(c,319,453,74+24*hot,'#ff7d0a79');
    c.restore();
    for(let j=0;j<3;j++)flame(c,311+9*j,487,.42+.16*sin(j+7*t)+hot*.12,t+j*.55);
    const puff=(x,y,size,len)=>{
      for(let j=0;j<6;j++){
        c.beginPath();c.moveTo(x,y);
        for(let i=1;i<22;i++){
          const a=i/21,q=t*1.64-a*9+j*.29;
          const dx=a*(draft*70+sin(q)*13+8*cos(q*1.2+t)+3*(j-2));
          c.lineTo(x+size*dx,y-a*len);
        }
        c.strokeStyle=Cut.ramp(c.createLinearGradient(x,y,x,y-len),'#fffefa74','#fffdf849','#fffff100');
        c.lineWidth=(.8+j*.62)*size;c.stroke();
      }
    };
    puff(262,398,1+hot*.36,112+34*hot);
    puff(213,342,.41,42+19*near(213,353,71));
    if(u<2.4&&origin.y>267){
      c.save();c.globalAlpha=ease(u*4)*ease((2.4-u)*1.1);
      env.crane(c,258+u*82,346-86*u-34*sin(u),.11+u*.31,t*4.5);
      c.restore();
    }
  }
  function road(c,t,p,u){
    const breeze=ease(1-u/2.4);
    if(season===0){
      for(let i=0;i<35;i++){
        const v=(t*.67+rand(i))%1;
        const x=348+v*115+rand(3*i)*49,y=522+35*v+12*rand(4*i);
        line(c,x-7,y,x+4,y+.7,'#fffde7a6',.83);
      }
    }
    if(season===2){
      const wind=p?clamp((p.x-310)/300,-1,1):0;
      for(let i=0;i<132;i++){
        const v=(t*(.8+.48*rand(i))+rand(14*i))%1;
        const x=(rand(i+85)*810+672-103*v+wind*v*43)%760-65,y=v*663-22;
        if(y>67&&x>153&&x<487&&y<472)continue;
        line(c,x,y,x-3+wind,y+13,'#ffeac399',.49+rand(i+3)*.79);
      }
      for(let j=0;j<26;j++){
        const v=(t*1.3+rand(j+9))%1;
        c.save();c.globalAlpha=1-v;
        circle(c,rand(j*4)*371,452+rand(j+17)*124,(11+11*breeze)*v,null,'#fff9db',.95,4*v);c.restore();
      }
      return;
    }
    for(let i=0;i<(season===0?83:32);i++){
      const r=rand(i*5+8),v=(t*(.068+.047*r)+rand(i))%1;
      let x=rand(i*9)*730+sin(t*.8+i)*20-50+64*v*breeze,y=v*674-19;
      if(p){const k=ease(1-hypot(x-p.x,y-p.y)/111);x+=k*(x-p.x)*1.8;y+=k*(y-p.y)*1.5}
      c.save();c.translate(x,y);c.rotate(t*1.2+i);
      if(season===0)circle(c,0,0,1.3+r*1.9,'#fffef3cf');
      else if(season===3){
        c.scale(.52+r*.64,.69+sin(i+3*t)*.46);
        path(c,'M-1 11V5L-8 5L-6 2L-10 -2L-5 -2L-5 -8L-2 -5L0 -11L2 -4L7 -7L5 -1L10 0L5 3L6 6L0 5Z',i%3?'#af321e':'#d15d29','#78311c',.61);
      }
      else{
        c.scale(.35+r*.65,.43+.55*cos(4*t+i));
        path(c,'M0 10Q-11 0 -4 -8Q6 -10 0 10','#ef957a','#712310',.7);
      }
      c.restore();
    }
  }
  function effects(c,k,t,env,p){
    const bounce=sin(t*1.66),u=now-click;
    switch(k){
      case '会友':
        if(season===0)tea(c,t,p,u,env);
        else if(night){
          env.evening(c,t,.93);
          flame(c,418,364,.74,t);
          glow(c,407,71,129+12*sin(t*1.5),'#ffde7c5b');
          const sway=p?ease(1-hypot(p.x-244,p.y-407)/153):0;
          for(let i=0;i<5;i++){
            const a=sin(31*t+i*1.8)*(sway*3+ease(1-u/2.9)*7);
            c.beginPath();c.moveTo(121,428+i*4);c.quadraticCurveTo(234,412+i*4+a,406,391+i*3.3);
            c.strokeStyle='#ffd48790';c.lineWidth=.89;c.stroke();
          }
        }else{vapor(c,325,419,22,t,77);env.crane(c,680-(t*64)%900,191+24*sin(t),-.61,t*3)}
        break;
      case '出行':road(c,t,p,u);break;
      case '祈福':glow(c,390,165,94,'#ffb23d85');break;
      case '远行':
        for(let i=0;i<5;i++){
          c.save();c.translate((i*240-61*t+1200)%1100-200,216+i*65);c.scale(1,.28);
          glow(c,0,0,295,'#fff6dfce');c.restore();
        }
        break;
      case '读书':{
        const blown=ease(u*5)*ease((3.1-u)*1.6);
        const wind=p?clamp((p.x-181)/106,-1,1)*ease(1-hypot(p.x-181,p.y-325)/151):0;
        c.save();c.translate(181,352);c.rotate(wind*.68);
        flame(c,0,0,1.28*(1-blown),t);c.restore();
        env.evening(c,t,.95);
        if(blown>0){
          c.save();c.globalAlpha=blown;
          c.fillStyle='#081628a1';c.fillRect(0,0,620,620);
          glow(c,461,62,211,'#fbe1a338');vapor(c,181,348,16,t,91);c.restore();
        }
        break;
      }
      case '元旦':
        env.crane(c,(t*47)%900-100,266+sin(t)*24,1.68,t*2.83);
        dust(c,k,t);break;
      case '腊八':case '作灶':
        vapor(c,454,363,66,t,204);
        for(let i=-1;i<2;i++)flame(c,487+i*22,579,1.43+.54*sin(t*5+i),t+i);
        break;
      case '除夕':vapor(c,306,433,72,t,125);flame(c,281,457,1.1,t);break;
      case '元宵':glow(c,384,108,181+12*bounce,'#ffd8638b');env.evening(c,t,.82);break;
      case '春节':case '开市':case '嫁娶':case '纳采':case '入宅':
        if(k!=='开市')dust(c,k,t);
        else{
          glow(c,126,155,82+11*bounce,'#ff992788');glow(c,531,162,74+8*bounce,'#ff99278c');
          for(let i=0;i<15;i++){
            const v=(rand(i)+t*.17)%1;
            spark(c,164+rand(3*i)*387,430-83*v,(1-v)*(3+3*sin(t*3+i)),'#ffdf88');
          }
        }
        break;
      case '重阳':case '中秋':
        dust(c,k,t);
        if(k==='中秋')glow(c,186,133,144+16*bounce,'#ffe0804e');
        else env.crane(c,(t*51)%880-90,162+sin(t)*36,.83,t*3);
        break;
      case '七夕':
        for(let i=0;i<56;i++){
          const x=rand(i)*620;
          spark(c,x,rand(i*2)*268,abs(sin(t*2+i))*5+1,'#ffda82');
        }
        for(let i=0;i<3;i++){
          const x=760-(t*119+i*260)%900;
          line(c,x,195-x*.26,x+39,185-x*.26,rice,1);spark(c,x,195-x*.26,6);
        }
        break;
      case '端午':case '沐浴':
        if(k==='沐浴')vapor(c,244,389,87,t,325);
        for(let i=0;i<30;i++){
          const v=(rand(i+3)+t*(k==='端午'?.94:.21))%1;
          const x=rand(4*i)*635-v*84;
          const y=k==='端午'?560-101*sin(PI*v)+18*i%62:554-v*497;
          c.save();c.globalAlpha*=1-v;circle(c,x,y,1.6+i%6,k==='端午'?rice:null,rice,1.35);
          circle(c,x-1,y-1.8,1.45,'#fffbde');c.restore();
        }
        break;
      case '交易':case '纳财':
        for(let i=0;i<16;i++){
          const v=(rand(i+4)+t*(k==='纳财'?.44:.28))%1;
          const x=k==='交易'?mix(168,454,v):rand(i*3)*610;
          const y=k==='交易'?424-93*sin(v*PI):-35+715*v*v;
          if(k==='交易'&&i>2)continue;
          cash(c,x,y,13+rand(i)*11,t*5+i);spark(c,x-6,y-8,3+sin(t*4+i)*3);
        }
        break;
      case '栽种':shoot(c,t);break;
      case '动土':case '破屋':
        if(k==='动土')fissure(c,t);
        dust(c,k,t);vapor(c,k==='破屋'?315:470,560,k==='破屋'?193:92,t,192);
        break;
      case '伐木':
        for(let i=0;i<4;i++)env.crane(c,578-((t+i*.39)*167)%800,184+sin(t+i)*35-i*21,-.58,t*5+i);
        dust(c,k,t);break;
      case '修造':
        for(let i=0;i<14;i++){
          const v=(rand(i)+t*.69)%1;
          c.save();c.translate(381-v*193,527+73*v-86*sin(PI*v));c.rotate(t*6+i);
          path(c,'M13 0C8 18 -14 10 -9 -3Q-4 -13 5 -6Q10 -2 4 2L2 -1Q1 -8 -5 -4Q-11 1 -2 5Q7 9 13 0','#f3cf88',ink,.7);c.restore();
        }
        break;
      case '祭祀':
        vapor(c,375,361,37,t,312);flame(c,238,207,1.06,t);flame(c,509,189,1.1,t);break;
      case '词讼':
        for(let i=0;i<5;i++){
          const v=(t*.5+i/5)%1;
          c.save();c.translate(293+sin(i*7+v*4)*113,278-244*v);c.rotate(sin(i+v)*.35);
          c.globalAlpha*=sin(PI*v);
          type(c,'争辩理诉状'[i],0,0,'bold '+(26+48*v)+'px '+brush,i%2?red:ink);c.restore();
        }
        break;
      case '安床':
        c.fillStyle='rgba(9,25,54,'+(.26+.1*bounce)+')';c.fillRect(0,0,620,620);
        glow(c,514,125,111+13*bounce,'#ffbd5799');env.evening(c,t,.55);break;
      case '裁衣':{
        const v=clamp((u-.25)/1.12);
        if(!v||v===1)return;
        // 顺着铆钉和两道刃口走光，在剪尖收住。
        const x=285+126*ease(v);
        const light=Cut.ramp(c.createLinearGradient(x-16,475,x+16,469),'#fff3ca00','#fff4cee8','#fff3ca00');
        circle(c,308,469,4.5,light);
        path(c,'M318 464L393 510 316 479Q321 472 318 464',light);
        path(c,'M320 466L392 510 316 479',null,light,1.6);
        return;
      }
      case '理发':{
        const v=clamp((u-.24)/1.55);
        if(!v||v===1)return;
        // 梳齿下的暖光沿原画发束下行，握发的手指前留白。
        const y=171+300*(.55*ease(v)+.45*v);
        const light=Cut.ramp(c.createLinearGradient(315,y-44,329,y+44),'#efb57a00','#f8c98a9c','#efb57a00');
        c.save();c.globalAlpha*=ease(v*6)*ease((1-v)*6);
        path(c,'M340 191Q336 220 316 245 M293 297C278 348 308 377 292 410Q285 428 264 456',null,light,2);
        path(c,'M331 197Q327 220 306 246 M346 196Q337 228 315 251 M285 303C272 356 302 379 286 410Q278 426 256 447 M298 294C284 341 314 373 299 408Q294 425 273 448',null,light,1.1);
        path(c,'M337 192Q329 224 306 250 M351 200Q343 224 323 248 M289 302C276 350 305 377 289 411Q282 427 261 450 M305 300C291 337 318 377 303 411Q296 429 278 450',null,light,.7);
        c.restore();return;
      }
      case '求医':
        vapor(c,205,527,54,t,148);
        for(let i=0;i<11;i++){
          const v=(t*.72+rand(i))%1;
          circle(c,257+cos(i*3.5)*35,302+v*v*134,3+rand(i)*3,'#a96227',ink,.9,2.8);
        }
        break;
      case '移徙':
        vapor(c,521,549,92,t,147);env.crane(c,620-(t*87)%760,114+35*bounce,-.93,t*3.41);break;
    }
    if(u<2.4){
      if(['开市','嫁娶','入宅','春节','元旦','除夕','纳采'].includes(k)){
        for(let i=-1;i<=1;i++)burst(c,origin.x+136*i,origin.y-38+59*abs(i),u*.68-.29*abs(i),i);
      }else if(['交易','纳财'].includes(k)){
        for(let i=0;i<8;i++){
          const v=u-.057*i;
          if(v>0&&v<1.4)cash(c,origin.x+v*(i-4)*35,origin.y-365*v+362*v*v,17,6*v+i);
        }
      }else if(!['会友','祈福','读书','元宵','七夕','出行'].includes(k)){
        for(let i=0;i<22;i++){
          const v=u*.64-rand(i)*.2;if(v<0||v>1)continue;
          const a=i*2.4,r=(1-(1-v)**3)*(45+rand(i+6)*59);
          const x=origin.x+cos(a)*r,y=origin.y+sin(a)*r+44*v*v;
          if(['破屋','动土','修造','伐木'].includes(k))circle(c,x,y,4*(1-v),'#8a5427');
          else spark(c,x,y,6*sin(PI*v),i%2?rice:gold);
        }
      }
    }
    if(['祈福','元宵','七夕'].includes(k)){
      for(let i=0;i<8;i++){
        const v=(t*.093+i*.382)%1;
        const x=87+rand(i+17)*462+sin(t*.89+i)*21;
        c.save();c.globalAlpha*=ease(v*6)*ease((1-v)*7)*.86;
        lantern(c,x,398-v*428,16+i%3*12,true);c.restore();
      }
      if(u<4.7){
        c.save();c.globalAlpha=ease((4.7-u)*2);
        lantern(c,origin.x+14*sin(u*2),origin.y-u*96,60-6*u,true);c.restore();
      }
    }
  }
  function drawScene(c,t,env,p,mode,animate=true){
    const k=label(),age=t-begin;
    const shift=k==='会友'?(season===0?-14:night?32:47):k==='出行'?[87,62,111,78][season]:focus[k]||0;
    offset=mode===1?shift:mode===0?(k==='出行'&&season===1?58:Math.round(shift*.34)):0;
    const shake=animate&&['动土','破屋','词讼'].includes(k)?sin((t-click)*51)*4*ease(1-(t-click)*2):0;
    c.save();
    c.translate(0,offset);
    if(shake){c.translate(shake-5,-5);c.scale(1.017,1.017)}
    draw(c,...plate(k));
    if(animate)effects(c,k,age,env,p&&{x:p.x,y:p.y-offset});
    c.restore();
  }
  return {set,hour,tick,play,draw:drawScene,tap,stop,
    get settled(){return (label()==='裁衣'||label()==='理发')&&now-click>=1.8},
    get scene(){return label()==='会友'&&season!==0&&night?'听琴':label()},
    vista(value){stop();landscape=value},
    ready(){const key=label();return !key||!!load(plate(key)[0])},
    get key(){return label()},get name(){return name},get preview(){return hover===true},
    get base(){return base},get vistaOn(){return landscape}};
}
