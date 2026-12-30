// 年历直接按印刷尺寸重绘，保留照片细节。
function portraitYear(year,name,drawPhoto,k=1){
  const {canvas,line,circle,path,type,kai,brush,tau}=Cut;
  const c=canvas(2400,name?3856:3776,k);
  const paper='#fff4e4',red='#ad1d20',ink='#25231f',serif='"Times New Roman",serif';
  c.fillStyle=paper;c.fillRect(0,0,2400,name?3856:3776);
  c.save();c.scale(2400/550,2400/550);
  c.beginPath();c.rect(0,0,550,532);c.clip();
  drawPhoto(c);c.restore();

  type(c,year,1200,2426,'italic bold 154px '+serif,red);
  for(const x of [970,1430]){
    c.save();c.translate(x,2420);
    for(let i=0;i<5;i++){
      c.rotate(tau/5);
      path(c,'M0 -4 C-11 -8 -34 -38 -12 -48 Q-7 -51 0 -47 Q7 -51 12 -48 C34 -38 11 -8 0 -4',red,paper,2);
    }
    for(let i=0;i<15;i++){
      c.rotate(tau/15);
      const r=i%3?19:26;
      line(c,0,-5,0,-r,paper,1.5);circle(c,0,-r,2.4,paper);
    }
    circle(c,0,0,5,red);c.restore();
  }

  // 日为首列。每月都留足六行，避免长月挤到下一排。
  for(let m=0;m<12;m++){
    const x=66+m%4*581,y=2552+Math.floor(m/4)*406;
    const start=new Date(Date.UTC(year,m,1)).getUTCDay();
    const days=new Date(Date.UTC(year,m+1,0)).getUTCDate();
    type(c,m+1,x+(m<9?30:46),y,'italic bold 64px '+serif,red);
    type(c,'月',x+(m<9?75:107),y+5,'bold 43px '+kai,red);
    line(c,x,y+33,x+525,y+33,red,4);
    for(let i=0;i<7;i++){
      const center=x+37.5+i*75,col=i===0||i===6?red:ink;
      type(c,'日一二三四五六'[i],center,y+62,'bold 34px '+kai,col);
      for(let d=1+(i-start+7)%7;d<=days;d+=7){
        const row=Math.floor((start+d-1)/7);
        type(c,d,center,y+106+row*46,'bold 46px Arial,sans-serif',col);
      }
    }
  }
  if(name){
    type(c,name,1200,3780,'54px '+brush,red);
    const gap=c.measureText(name).width/2+38;
    for(const side of [-1,1])line(c,1200+side*gap,3780,1200+side*(gap+135),3780,red,2);
  }
  return c.canvas;
}
