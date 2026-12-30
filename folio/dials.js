// 书中的月轮与方位盘共用一副铜边。刻度按当月天数或二十四方入版。
const Dials=(()=>{
  const {cos,sin,sqrt,PI}=Math;
  const {ink,gold,rice,red,kai,brush,tau,rand,circle,line,path,draw,ramp,glow,spark,type}=Cut;
  const blue='#102f3a',brass='#ce9958',silk='#f5d392';
  function bezel(node,moon){
    const c=node.getContext('2d');
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,640,640);c.translate(320,320);
    c.lineJoin=c.lineCap='round';
    c.save();c.shadowColor='#51250978';c.shadowBlur=12;c.shadowOffsetY=5;
    circle(c,0,0,305,ink);c.restore();
    const g=ramp(c.createLinearGradient(-210,-234,190,268),'#a95d31','#ffde9c','#905021','#f9ce86','#894025');
    circle(c,0,0,300,g,ink,2);
    circle(c,0,0,292,null,ink,1.8);
    circle(c,0,0,288,moon?blue:'#47271d',ink,2);
    circle(c,0,0,282,null,brass,1.4);
    circle(c,0,0,233,null,brass,1.5);
    return c;
  }
  function moon(cvs,i,m){
    const c=bezel(cvs,true),a=tau*(i-1)/m;
    const blueSky=ramp(c.createLinearGradient(0,-205,0,211),'#102637','#153e51','#485460');
    circle(c,0,0,206,blueSky,silk,1.6);
    const x=sin(a)*257,y=-cos(a)*257;
    c.save();c.rotate(a);
    path(c,'M-10 -236L0 -215L10 -236Z',red,silk,1.7);
    c.restore();
    circle(c,x,y,21,red,silk,1.3);
    for(let j=1;j<=m;j++){
      const angle=(j-1)*tau/m;
      const sx=sin(angle),sy=-cos(angle);
      const mark=j===1||j%5===0;
      line(c,sx*208,sy*208,sx*(mark?229:221),sy*(mark?229:221),j===i?'#ff9b57':gold,mark?2:1.15);
      type(c,j,257*sx,257*sy+2,'bold 25px "Times New Roman"',j===i||mark?rice:gold);
    }
    const r=147,k=cos(a),dir=a>PI?-1:1;
    c.save();circle(c,0,0,204);c.clip();
    for(let j=1;j<162;j++){
      const u=207*sqrt(rand(j)),v=rand(j+434)*tau;
      if(u>156)spark(c,u*cos(v),u*sin(v),j%9===0?7:1+rand(j+1)*3,'#ffe19ecd');
    }
    c.globalAlpha=(1-k)*.43;
    glow(c,0,0,217,'#ffc359c2');
    c.globalAlpha=1;
    circle(c,0,0,r,'#122836',gold,1.6);c.save();c.clip();
    c.beginPath();
    for(let j=-r;j<=r;j++)c.lineTo(dir*sqrt(r*r-j*j),j);
    for(let j=r;j>=-r;j--)c.lineTo(k*dir*sqrt(r*r-j*j),j);
    c.closePath();c.fillStyle=ramp(c.createRadialGradient(-49,-51,5,0,9,166),'#fffae0','#ffedbc','#edb361');c.fill();
    for(let j=0;j<82;j++){
      const yy=3.65*j-149;
      line(c,-r,yy,r,yy,'#74400f48',.78);
    }
    for(let j=0;j<421;j++){
      const sx=rand(4*j)*298-r,sy=rand(4*j+2)*298-r;
      line(c,sx,sy,rand(j+88)*9+sx,sy-1.3,'#8b551d4f',rand(j+14)*1.4);
    }
    c.restore();
    for(const [dx,dy,s] of [[-228,-19,1.08],[225,-95,-.76],[-232,127,1.35],[249,137,-1.26]]){
      c.save();c.translate(dx,dy);c.scale(s,Math.abs(s));
      path(c,'M0 0H81C124 0 123 -16 93 -14Q112 -43 87 -44Q73 -44 73 -31C60 -61 28 -56 33 -27Q9 -33 0 -14Z','#153c4b',silk,2.8);
      path(c,'M0 -6H88Q105 -6 98 -10H68Q47 -10 49 -27Q52 -47 64 -30M13 -13H42',null,brass,1.6);
      c.restore();
    }
    draw(c,'critters',3,-79,66,164,164);
    c.restore();
  }
  function compass(node){
    const c=bezel(node,false);
    circle(c,0,0,231,'#f5dfb6',ink,3.2);
    circle(c,0,0,182,'#943020',ink,2.4);
    circle(c,0,0,144,'#242725',silk,1);
    circle(c,0,0,139,null,brass,2);
    const branches=[...'子癸丑艮寅甲卯乙辰巽巳丙午丁未坤申庚酉辛戌乾亥壬'];
    for(let j=0;j<24;j++){
      c.save();c.rotate(tau*j/24);
      type(c,branches[j],0,-256,'bold 28px '+kai,rice);
      c.rotate(PI/24);line(c,0,-232,0,-282,brass,1.1);
      c.restore();
    }
    const names=['北','东北','东','东南','南','西南','西','西北'];
    for(let j=0;j<8;j++){
      const a=tau*j/8;
      type(c,names[j],207*sin(a),-207*cos(a)+2,'bold 30px '+brush,j%2?ink:red);
      c.save();c.rotate(a+PI/8);line(c,0,-181,0,-230,ink,1.3);c.restore();
      c.save();c.rotate(a);
      path(c,'M0 -132L11 -42L0 -19L-11 -42Z',j%2?'#996533':gold,silk,1.8);
      path(c,'M0 -132L11 -42L0 -19Z','#6d4b31');
      c.restore();
    }
    for(let j=0;j<120;j++){
      c.save();c.rotate(tau*j/120);
      line(c,0,-177,0,j%5?-166:-151,silk,j%5?1.1:2.8);c.restore();
    }
    circle(c,0,0,91,null,brass,1);
    circle(c,0,0,51,ink,silk,1.5);
  }
  return {moon,compass};
})();

function nineFlowers(c,completed,t=3){
  const {clamp,path,line,circle,tau,rice,red,ink,gold}=Cut;
  for(let j=0;j<9;j++){
    const px=j%3*81-81,py=Math.floor(j/3)*77-96;
    for(let k=0;k<9;k++){
      c.save();c.translate(px,py);c.rotate(tau*k/9+j*.23);
      const onto=j*9+k;
      const d=clamp(t*5-1-j*.17-(k*.04));
      c.scale(d,d);
      const fill=onto<=completed&&t>.42+onto*.013;
      path(c,'M0 -6C-20 -23 -3 -38 0 -31C8 -35 18 -21 0 -6Z',fill?red:'#fff3d9',ink,.87);
      line(c,0,-5,0,-20,fill?rice:gold,.77);
      circle(c,0,-16,1.21,fill?rice:red);c.restore();
    }
    circle(c,px,py,4.3,ink,gold,.98);
  }
}
