// 两色铅印挂历。历纸在桌面、展开和手撕时共用同一张印版。
function createPress(){
  const {ink,red,rice,kai,brush,tau,clamp,rand,canvas,box,line,circle,path,ramp,type,vertical,seal}=Cut;
  const {sin,cos,PI}=Math;
  const song='"SimSun",serif',hei='"SimHei",sans-serif',serif='"Times New Roman",serif';
  const green='#165838',carmine='#ad2023',paperWhite='#fff9e9';
  const numerals=['','一','二','三','四','五','六','七','八','九','十','十一','十二'];
  const months='JANUARY FEBRUARY MARCH APRIL MAY JUNE JULY AUGUST SEPTEMBER OCTOBER NOVEMBER DECEMBER'.split(' ');
  const weeks='SUNDAY MONDAY TUESDAY WEDNESDAY THURSDAY FRIDAY SATURDAY'.split(' ');
  const poems=[
    ['一夜春风吹柳绿','千门瑞气映桃红'],['门迎紫气春光好','燕剪东风柳色新'],
    ['桃花烂漫春江暖','燕子归来杏雨轻'],['竹影摇窗春有信','花香入户雨初晴'],
    ['榴花照眼红如火','荷叶临风翠满池'],['小扇轻摇消暑气','清茶一盏纳荷香'],
    ['庭前树密蝉声远','枕上风凉竹影斜'],['金桂临风传喜讯','明月入户照团圆'],
    ['菊绽东篱迎晓露','雁横南浦送秋风'],['喜见丰年家家乐','笑迎好景户户欢'],
    ['晚来围坐炉边暖','雪后闲看岭上梅'],['旧岁将辞梅报喜','新春欲到鹊登枝']
  ];
  const gifts=[['燕报春来','春风送暖入千家'],['连年有余','好日子一年胜一年'],['花好月圆','人间最美是团圆'],['喜上眉梢','喜鹊登梅报平安']];
  function plate(d){
    if(d.festival?.name==='中秋')return 2;
    if(['春节','元旦','除夕'].includes(d.festival?.name))return 1;
    return (Math.floor((d.date.valueOf()-Date.UTC(2026,11,28))/86400000)+3+400000)%4;
  }
  function tone(d){return d.holiday?(d.holiday.work?green:carmine):d.isRedPage||d.dow===0||d.dow===6?carmine:green}
  const inkScale=window.inkDesk?1:2;
  const texture=canvas(320,320,inkScale);
  if(texture.grain)texture.grain(true);
  else for(let i=0;i<53000;i++){
    const x=rand(i*4)*320,y=rand(i*4+1)*320,a=rand(i*4+2)*6,b=rand(i*4+3);
    const col=i%3===1?'#fffceb':'#61310d';
    texture.globalAlpha=.014+.083*b;
    texture.fillStyle=col;
    texture.fillRect(x,y,.27+1.15*b,.35+.72*b);
    if(i%10===0){
      texture.globalAlpha=.019+b*.069;
      line(texture,x,y,x+cos(a)*(2+b*5),y+sin(a)*(2+b*4),col,.3);
    }
  }
  const paperPattern=texture.createPattern(texture.canvas,'repeat');
  paperPattern.setTransform(new DOMMatrix().scale(1/inkScale));
  function paperGrain(c,x,y,w,h,a=1){
    c.save();c.globalAlpha*=a;c.fillStyle=paperPattern;c.fillRect(x,y,w,h);c.restore();
  }
  function masthead(c){
    const wash=ramp(c.createLinearGradient(0,0,0,56),'#dfc398','#fff7df','#f9f0d6','#e2cda8');
    box(c,0,0,440,56,2,wash,'#97734c',.85);
    paperGrain(c,0,0,440,56);
    for(const side of [-1,1]){
      c.save();c.translate(220,29);c.scale(side,1);
      // 双线、叶片和梅瓣同版印刷，顶端两枚旧书钉压住纸头。
      for(const y of [-18,18])line(c,0,y,208,y,green,1);
      path(c,'M77 2Q101 0 136 1 M81 2Q94 9 104 0 Q122 -10 133 -8 M83 2 Q91 -7 100 -6',null,green,1.1);
      for(const [x,y,a] of [[81,1,-.6],[88,4,.7],[114,-5,-.52],[117,1,.55],[123,-5,-.36],[107,3,1.35]]){
        c.save();c.translate(x,y);c.rotate(a);
        path(c,'M0 0Q5 -6 13 0Q6 5 0 0',green);
        line(c,0,0,10,-.6,'#fceccb',.58);c.restore();
      }
      for(const [x,y,r] of [[104,-1,8],[132,-7,4.6],[91,8,3.3]]){
        c.save();c.translate(x,y);
        for(let j=0;j<5;j++){
          c.rotate(tau/5);circle(c,0,-r*.6,r*.46,carmine,paperWhite,.45,r*.56);
          line(c,0,-r*.25,0,-r*.68,'#ffeebb',.5);
        }
        circle(c,0,0,1.65,paperWhite);c.restore();
      }
      for(const x of [102,130])circle(c,x,-22,1.7,'#604731');
      box(c,102,-24,28,3,1,ramp(c.createLinearGradient(0,-24,0,-21),'#544838','#fff7d7','#806b4d'),'#76583b',.5);
      c.restore();
    }
  }
  function text(c,s,x,y,size,font,col,w=400,maxWidth=1000){
    c.save();c.font=w+' '+size+'px '+font;
    c.fillStyle=col;c.textBaseline='middle';c.textAlign='center';
    c.fillText(s,x,y,maxWidth);c.restore();
  }
  function artFrame(c,x,y,w,h,col,k=12){
    c.save();c.translate(x,y);
    c.lineJoin='miter';c.lineWidth=1.85;c.strokeStyle=col;c.strokeRect(0,0,w,h);
    c.lineWidth=.8;c.strokeRect(3,3,w-6,h-6);
    for(const mx of [1,-1])for(const my of [1,-1]){
      c.save();c.translate(mx===1?0:w,my===1?0:h);c.scale(mx*k/18,my*k/18);
      path(c,'M0 22H8V12H17V18H13V16 M3 26H12V22H22V12H26V3 M22 0V8H12V3 M3 9H9V3',null,col,1.7);
      c.restore();
    }
    c.restore();
  }
  function bloom(c,x,y,r,col){
    c.save();c.translate(x,y);
    for(let j=0;j<5;j++){
      c.rotate(tau/5);
      circle(c,0,-r*.58,r*.42,col,null,0,r*.51);
    }
    c.globalCompositeOperation='destination-out';circle(c,0,0,r*.24,'#000');c.restore();
  }
  function cloud(c,x,y,side,col){
    c.save();c.translate(x,y);c.scale(side,1);
    path(c,'M-2 2H28C48 2 45-17 28-13C20-25 4-19 10-8C14 0 27-7 19-11M20 8H70M56 4H104M33 2C49 1 50-14 66-9C78-5 71 2 64-1M4 13H44',null,col,1.4);
    c.restore();
  }
  const speck=canvas(300,300,inkScale);
  if(speck.grain)speck.grain(false);
  else for(let i=0;i<10500;i++){
    const x=rand(i*3)*300,y=rand(i*3+1)*300,l=rand(i*3+2);
    speck.globalAlpha=.1+.65*l;speck.fillStyle='#fff';
    speck.fillRect(x,y,.2+l**4*1.04,.23+rand(i+33)*.92);
  }
  function numbers(c,d,col){
    const layer=canvas(330,236,window.inkDesk?1.65:2.5);
    const n=String(d.d);
    const W=n.length===1?160:285;
    layer.font='900 255px "Arial Black","Impact","SimHei",sans-serif';
    const m=layer.measureText(n),h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
    layer.save();layer.translate(165,117);
    layer.scale(W/(m.actualBoundingBoxLeft+m.actualBoundingBoxRight),205/h);
    layer.fillStyle=col;layer.fillText(n,(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
    layer.restore();
    layer.globalCompositeOperation='destination-out';
    layer.drawImage(speck.canvas,0,0,330,236);
    layer.globalAlpha=.19;layer.drawImage(texture.canvas,0,0,330,236);
    layer.globalAlpha=.86;
    const cx=n.length===1?178:251;
    // 木版数字里镂出细小的梅枝。
    layer.translate(cx,192);
    path(layer,'M-25 23Q-5 7 19-15M-12 12L-12-3M0 2L17 2M7-4L8-20',null,'#fff',1.9);
    for(const [x,y,r] of [[-12,-3,6],[17,1,6],[20,-16,7],[7,-21,4],[-19,17,4]])bloom(layer,x,y,r,'#fff');
    c.drawImage(layer.canvas,55,76,330,236);
  }
  function yin(c,x,y,s,col){
    c.save();c.translate(x,y);c.rotate(-.035);
    circle(c,0,0,19,col);circle(c,0,0,16,null,'#fff5d8',1);
    text(c,s,0,1.5,27,kai,'#fff9e8',700);c.restore();
  }
  function locations(d){
    const spots=[];
    for(const [row,items] of [d.yi,d.ji].entries()){
      const spacing=300/items.length;
      items.forEach((a,i)=>spots.push({x:255+(i-(items.length-1)/2)*spacing,y:416+row*49,w:spacing-3,h:45,name:a.name,key:(row?'忌':'宜')+a.name,row}));
    }
    return spots;
  }
  function ring(c,spot,u=1){
    const {x,y,key}=spot;
    const r=key.charCodeAt(1);
    c.save();c.translate(x,y);c.rotate(-.08+rand(r)*.09);
    c.scale(Math.min((spot.w-2)/70,Math.max(1,spot.name.length*.41)),1);
    c.lineCap='round';c.strokeStyle='#c02218';
    let px,py;
    for(let i=0;i<=Math.floor(114*u);i++){
      const a=i/100*tau-1.34+rand(r)*.95;
      const xx=(32+1.4*sin(3*a+r)+i*.019)*cos(a)-i*.017;
      const yy=(17.9+.85*sin(a*4+r)+i*.01)*sin(a)+i*.009;
      if(i>0)line(c,px,py,xx,yy,'#bd1f17',(.88+1.32*(1+sin(a+.7))*.65)*clamp((118-i)/10,.16,1));
      px=xx;py=yy;
    }
    c.restore();
  }
  function vignetteDate(c,d,col,tag){
    artFrame(c,16,14,408,232,col,11);
    // 日号两侧沿用通栏花框，给插画留下完整的横幅。
    c.save();c.translate(220,316);c.scale(.605,.61);c.translate(-220,-193);
    numbers(c,d,col);c.restore();
    for(const side of [-1,1]){
      c.save();c.translate(220,316);c.scale(side,1);
      path(c,'M95 -55H181Q181 -43 198 -43V43Q181 43 181 55H95 M99 -51H177Q178 -39 194 -39V39Q178 39 177 51H99',null,col,1.35);
      for(const y of [-55,55])circle(c,95,y,2.1,col);
      line(c,101,1,188,1,col,1);
      c.restore();
    }
    for(const [x,upper,lower,tagline,foot] of [
      [77,numerals[d.m]+'月',d.lunar.monthStr+d.lunar.dayStr,d.y+' 年',d.lunarZodiac],
      [363,d.weekday,tag,weeks[d.dow],d.gz.dayText+'日']]){
      text(c,tagline,x===77&&d.holiday?66:x,283,15,x===77?song:serif,col,700,78);
      text(c,upper,x,303,23,hei,col,700,88);
      text(c,lower,x,334,21,kai,col,700,87);
      text(c,foot,x,355,15,song,col,700,85);
    }
  }
  function face(d,marked,hour,mini=false,ratio=2.5,printed=false){
    const c=canvas(440,616,ratio);
    const col=tone(d),ti=d.termInfo;
    const bg=ramp(c.createLinearGradient(0,0,30,616),'#e2d1ad',[.044,'#fcf3dc'],[.41,'#fff9e9'],[.9,'#fcf5e3'],'#f3e5c8');
    box(c,0,0,440,616,0,mini&&printed?'#fbf2dc':bg);
    c.save();c.globalAlpha=.045;c.translate(432,0);c.scale(-1,1);
    text(c,String(new Date(d.y,d.m-1,d.d+1).getDate()),217,220,260,'"Arial Black",sans-serif',green,900,282);c.restore();
    for(let x=8;x<438;x+=8){
      line(c,x,10,x+4.8,10,'#83664a99',1.25);line(c,x,11,x+4.8,11,'#fffdf6',1);
    }
    const tag=d.caption||[ti.currentTerm.meta.name,['初候','二候','三候'][ti.pentadIdx]].join('');
    if(mini)vignetteDate(c,d,col,tag);
    else{
      // 年号外框高出月份栏，沿用老式日历铅版的套框。
      artFrame(c,21,31,398,39,col,10);
      box(c,154,21,132,58,0,'#fcf3dc');artFrame(c,158,22,124,56,col,12);
      text(c,months[d.m-1],91,53,21,serif,col,900,106);
      text(c,d.y,220,53,36,serif,col,900,90);
      text(c,numerals[d.m]+'月'+d.gregMonthSize.slice(-1),347,53,21,song,col,900,105);
      const [right,left]=poems[d.m-1];
      for(const [x,v] of [[37,left],[403,right]]){
        vertical(c,v,x,108,21,28.3,col,kai);
      }
      numbers(c,d,col);
      c.save();c.translate(220,348);c.scale(1,1.04);
      for(const side of [1,-1]){
        c.save();c.scale(side,1);
        path(c,'M38-30H172Q191-30 191-17C211-11 211 11 191 17Q191 30 172 30H38ZM59-26H172Q187-26 187-14C206-9 206 9 187 14Q187 26 172 26H59',null,col,1.6);
        path(c,'M171-27Q164-16 175-17Q182-17 177-21 M171 27Q164 16 175 17Q182 17 177 21',null,col,1.5);
        c.restore();
      }
      box(c,-68,-35,136,70,0,'#fff7e4');artFrame(c,-64,-35,128,70,col,12);c.restore();
      text(c,d.lunar.monthStr+d.lunar.dayStr,96,340,24,kai,col,700,118);
      text(c,d.lunarZodiac,96,362,15,song,col,700);
      text(c,tag,220,338,23,kai,col,700,100);
      text(c,d.gz.dayText+'日',220,361,16,kai,col,700);
      text(c,d.weekday,344,340,25,hei,col,700);
      text(c,weeks[d.dow],344,361,13,serif,col,700);
    }
    artFrame(c,21,390,398,183,col,10);
    for(const y of [440,490,536])line(c,24,y,416,y,col,1.1);
    line(c,91,393,91,490,col,1.36);
    yin(c,59,416,'宜',carmine);yin(c,59,465,'忌','#333a3b');
    for(const item of locations(d)){
      text(c,item.name,item.x,item.y+1,item.name.length>2?21:25,kai,item.row?'#333a3b':col,700,Math.min(item.w-12,item.name.length*25));
      if(marked.includes(item.key))ring(c,item);
    }
    text(c,'时',44,503,16,kai,col,700);
    text(c,'辰',44,524,16,kai,col,700);
    for(let i=0;i<12;i++){
      const a=d.shichen[i],x=60+i*29.55;
      if(i===hour)box(c,x+1,491,28,44,0,col);
      const tone=i===hour?paperWhite:col;
      line(c,x,490,x,536,col,.85);
      text(c,a.branch,x+14.8,503,18,kai,tone,700);
      text(c,a.auspicious?'吉':'凶',x+14.8,524,15,song,tone,700);
    }
    for(const x of [152,288])line(c,x,536,x,570,col,.9);
    for(const [i,v] of ['月相 '+d.moon.name,'财神 '+d.directions.caishen.dir,d.chongsha.chong+' '+d.chongsha.sha].entries())text(c,v,89+131*i,554,18,kai,col,700,106);
    if(d.holiday)seal(c,d.holiday.work?'班':'休',mini?106:363,mini?283:92,mini?16:25,d.holiday.work?green:carmine);
    if(printed)text(c,d.scenePoem,220,594,17,kai,col,700,384);
    else{
    path(c,'M40 597C41 584 58 584 58 593M36 591L40 597L45 592',null,col,1.6);
    text(c,'贴回前页',102,594,17,kai,col,700);
    text(c,'撕  一  页',339,594,18,kai,col,700);
    const tint=d.noteCount?carmine:col;
    text(c,d.noteCaption||'一日一记',220,594,16,kai,tint,700,84);
    for(const x of [171,269]){c.save();c.translate(x,594);c.rotate(PI/4);box(c,-2,-2,4,4,0,d.noteCount?tint:null,tint,.8);c.restore()}
    }
    c.save();c.globalAlpha=.13;c.drawImage(speck.canvas,0,0,440,616);c.restore();
    paperGrain(c,0,0,440,616,.88);
    return c.canvas;
  }

  function printGift(c,index,x,y,size){
    const sheet=Cut.load('nianhua');
    if(!sheet)return;
    const painting=Cut.printPlate(sheet),w=painting.width,h=painting.height;
    const a=index%2?.497:0,b=index>=2?.483:0;
    c.drawImage(painting,w*a,h*b,w*(index%2?.503:.49),h*(index>=2?.517:.48),x,y,size,size);
  }
  function poster(c,d,index,label){
    const col=tone(d);
    const [name,verse]=gifts[index]||[label,d.scenePoem];
    c.save();c.translate(33,70);
    box(c,0,0,580,616,0,'#fbf2db');
    artFrame(c,5,5,570,606,col,22);
    line(c,22,548,558,548,col,1.4);
    if(index>=0){
      c.save();c.beginPath();c.rect(15,15,550,532);c.clip();
      c.globalAlpha=.078;
      text(c,['春','福','圆','喜'][index],265,309,540,brush,col,500);
      c.globalAlpha=.55;
      cloud(c,57,86,1,col+'77');cloud(c,431,472,-1,col+'77');
      for(let i=0;i<11;i++){
        c.save();c.translate(28,527+i*4);c.beginPath();c.moveTo(-12,0);
        for(let j=0;j<19;j++)c.quadraticCurveTo(2+j*30,15,18+j*30,0);
        Cut.color(c,null,col,.95);c.restore();
      }
      c.globalAlpha=1;
      printGift(c,index,16,44,486);
      c.restore();
      vertical(c,name,515,81,48,54,col,brush);
      seal(c,'吉祥',517,303,35,carmine);
      const n=d.festival?.name||d.termInfo.exactTerm?.name;
      if(n){
        box(c,38,37,33,27*n.length+19,2,carmine);
        vertical(c,n,55,61,22,27,paperWhite);
      }
    }else{
      line(c,15,16,565,16,col,1.2);
      line(c,240,555,340,555,col,1);
    }
    for(const x of [105,475]){
      c.save();c.translate(x,577);c.rotate(PI/4);box(c,-5,-5,10,10,0,col);box(c,-9,-9,18,18,0,null,col,1);c.restore();
    }
    if(index>=0)text(c,verse.split('').join(' '),290,579,23,kai,col,700,323);
    else{
      seal(c,'画中历',55,578,31,carmine);
      text(c,name,290,580,30,brush,name.startsWith('忌')?'#333a3b':col,700,326);
    }
    paperGrain(c,8,8,564,600,.82);c.restore();
  }
  function foundation(c,mode,d,index,label){
    if(mode===2){
      box(c,0,0,1120,740,0,'#f4e8cc');
      paperGrain(c,0,0,1120,740);
      artFrame(c,7,7,1106,726,green,15);
      const gutter=ramp(c.createLinearGradient(612,0,647,0),'#84582f00','#55321037','#fffcde88','#8e653100');
      box(c,612,56,35,633,0,gutter);
      line(c,27,58,1093,58,green,1);
      poster(c,d,index,label);
    }
    const [x,y]=mode===2?[646,70]:[20,73];
    c.save();c.translate(x,y);
    for(let i=6;i>0;i--){
      const paint=i===6?'#ab8360':i%2?'#fbefcd':'#e2ceac';
      box(c,i*.5,2*i,440-i,616,1,paint,'#9c7d5b',.8);
    }
    if(!mode){
      c.translate(0,-54);
      masthead(c);
    }
    c.restore();
  }
  function panelPaper(el){
    const c=el.getContext('2d');
    c.scale(2,2);
    paper(c,el.width/2);
  }
  function paper(c,w=440){
    box(c,0,0,w,616,0,'#fcf5e1');
    paperGrain(c,0,0,w,616,.75);
    artFrame(c,4,4,w-8,608,green,12);
  }
  function card(d,marked,hour,index,label,draw,format=2,verse='',preview=false){
    const col=tone(d),motto=verse.trim()||d.scenePoem;
    const paint=(p,x,y,width,wide)=>{
      p.save();p.translate(x,y);
      const k=width/(wide?400:550);
      p.scale(k,k);p.beginPath();p.rect(0,0,wide?400:550,wide?224:532);p.clip();
      if(index>=0&&!wide){p.translate(-48,-85);poster(p,d,index,label)}
      else draw(p,wide);
      p.restore();
    };
    if(format===2){
      const p=canvas(1120,740,preview?.54:2);
      foundation(p,2,d,index,label);
      if(index<0)paint(p,48,85,550,false);
      p.drawImage(face(d,marked,hour,false,preview?.74:2,true),646,70,440,616);
      seal(p,'历',50,34,29,carmine);
      text(p,'画 中 历',153,36,31,brush,green,700);
      text(p,d.cnYear+'年　'+d.m+'月'+d.d+'日　　　'+d.gz.yearText+'年　'+d.gz.monthText+'月　'+d.gz.dayText+'日',802,37,20,kai,green,700,520);
      text(p,verse.trim()||poems[d.m-1].join('　'),560,712,20,kai,green,700,860);
      return p.canvas;
    }
    const wide=format===0,h=wide?800:1920/1.8;
    const p=canvas(600,h,preview?.52:wide?2:1.8);
    box(p,0,0,600,h,0,'#fbf2dc');paperGrain(p,0,0,600,h,.89);
    artFrame(p,11,11,578,h-22,col,17);
    const top=wide?65:86,w=536,ph=w*(wide?224/400:532/550);
    text(p,'画 中 历',300,top*.57,wide?28:34,brush,col,700,199);
    for(const x of [57,408]){
      line(p,x,top*.56,x+134,top*.56,col,1.2);
      const a=x===57?193:405;
      circle(p,a,top*.56,2.5,col);
    }
    artFrame(p,27,top-5,546,ph+10,col,9);
    paint(p,32,top,w,wide);
    const dates=face(d,marked,hour,true,preview?.85:2.5,true);
    const k=dates.width/440;
    const y=top+ph+7,dw=wide?502:532;
    p.drawImage(dates,0,248*k,dates.width,330*k,300-dw/2,y,dw,dw*.75);
    const ty=(y+dw*.75+h-12)/2;
    text(p,motto,300,ty,wide?18:22,kai,col,700,464);
    return p.canvas;
  }
  return {panelPaper,paper,printGift,poems,face,ring,locations,foundation,poster,plate,card,tone,gifts};
}
