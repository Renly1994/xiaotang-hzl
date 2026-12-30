// 绢本卧兽的原稿为 1536 × 1024。活动部位在毛色相近的内侧搭接，前爪始终着地。
const Silk=(()=>{
  const {canvas,clamp,glow}=Cut;
  const months=['寒梅初绽','山茶映石','桃花疏影','藤花垂紫','芍药含芳','蒲竹清风',
    '荷香消夏','葡萄垂露','金桂清芬','霜枝丹柿','银杏流金','竹石秋英'];
  const pets={
    6:{name:'花狸',bounds:[.024,.085,.995,.946],chin:[418,594],
      head:'M0 0H674L634 249Q775 510 619 616Q310 740 0 589Z',
      neck:'M0 0H663L629 242Q680 463 519 539Q275 625 0 525Z',
      ear:'M0 0H300L259 216Q237 340 83 345Z',root:'M0 0H255L232 207L70 296Z',pivot:[156,287],
      tail:'M559 1024L579 865Q640 722 977 747L1176 767V1024Z',
      under:'M580 1024L585 893Q748 850 1124 843V1024Z',hinge:[1090,868]},
    7:{name:'阿黄',bounds:[.059,.151,.969,.874],chin:[435,581],
      head:'M0 0H775L720 303Q720 553 550 624Q280 695 0 548Z',
      neck:'M0 0H746L712 297Q632 541 492 538Q224 580 0 478Z',
      ear:'M0 0H290L310 253Q274 439 161 464L0 382Z',root:'M0 0H290L264 213L140 406L0 358Z',pivot:[226,259],
      tail:'M596 1024L611 812Q770 651 1140 720V1024Z',
      under:'M615 1024L634 827Q851 774 1116 799V1024Z',hinge:[1080,804]},
    8:{name:'斑斑',bounds:[.036,.02,.97,.983],chin:[469,493],
      head:'M0 0H785L749 350L694 410L610 398Q594 539 451 517Q349 485 279 410Q300 554 154 561H0Z',
      neck:'M0 0H778L745 274L666 293Q456 386 262 312Q262 493 215 552H0Z',
      chest:'M190 533Q213 395 268 330Q440 428 581 432L557 511Q452 549 337 475L211 568Z',
      ear:'M0 0H244Q218 236 283 382Q300 529 208 578H0Z',
      root:'M0 0H220L206 170L210 371L254 554H0Z',pivot:[202,181],flutter:.066,
      tail:'M763 1024L784 928Q874 820 1013 841Q1159 857 1260 838V1024Z',
      under:'M754 1024L784 928Q932 895 1220 895V1024Z',hinge:[1204,895],sweep:.45},
    9:{name:'米粒',bounds:[.07,.026,.974,.95],chin:[470,615],
      head:'M0 0H838L793 270L702 319Q693 552 556 608Q311 678 0 555Z',
      neck:'M0 0H813L781 247L676 307Q649 501 486 533Q280 555 0 471Z',
      ear:'M0 0H399L399 128Q310 207 173 269L156 122Z',
      root:'M0 0H397L374 106L185 203L162 110Z',pivot:[296,185],flutter:.121,
      tail:'M539 1024L566 929Q594 815 894 796L1198 784V1024Z',
      under:'M535 1024L561 925Q671 867 1166 882V1024Z',hinge:[1115,887],sweep:.44},
    10:{name:'团团',bounds:[.029,.057,.966,.951],chin:[523,575],
      head:'M0 0H719L699 214Q920 309 979 670Q963 761 814 574Q607 654 358 541L254 414L95 669H0Z',
      neck:'M0 0H689L668 148Q727 384 743 471L370 400L240 273Q163 520 88 663H0Z',
      ear:'M0 0H356Q337 153 294 313L91 688H0Z',
      root:'M0 0H297L202 300L108 654H0Z',pivot:[282,195],flutter:.046}
  };
  function seals(c,small){
    // 两枚淡朱文小印压在空绢处。
    c.save();c.translate(511,small?23:37);
    const k=small ? .83 : 1.05;
    c.scale(k,k);c.rotate(.012);c.globalAlpha=.56;
    const red='#8c2719';
    Cut.box(c,-10,0,20,35,1.4,null,red,1.4);
    Cut.path(c,'M-7 3V8H7V3 M0 2V7 M3 5H6 M-7 16V11H7 M-4 14H-1V17 M1 9Q1 15 7 17 M7 13L2 17 M-7 20H-2V32H-7Z M-7 26H-2 M1 22H7 M4 19V25 M0 25H8 M0 28H8 M6 25V32H3 M1 30V32',null,red,1.2);
    c.translate(.5,44);c.rotate(-.032);
    Cut.box(c,-10,0,20,20,1.7,null,red,1.3);
    Cut.path(c,'M0 2V5 M-7 9V5H7V9 M-8 11H8 M-1 7Q-2 10-5 13L6 17 M4 10Q3 17-7 17',null,red,1.45);
    c.restore();
  }
  function paper(c,img,small,verse){
    // 保留原稿左侧花木，横幅减去上下余绢，方幅仅裁去右边一段空绢。
    if(small)c.drawImage(img,0,-48,550,550*img.height/img.width);
    else c.drawImage(img,0,0,img.width*.81,img.height,0,0,550,532);
    if(small||!verse)seals(c,small);
  }
  function ground(c,r,studio){
    for(const [x,y,w,h] of [[0,.041,.58,.075],[-.26,.009,.24,.024],[.2,.028,.32,.037]]){
      c.save();c.translate(r.cx+x*r.span,r.base-y*r.span);
      c.scale(r.span*w,r.span*h);glow(c,0,0,1,studio?'#201e188b':'#54280871');c.restore();
    }
  }
  function split(pic,r,filter){
    const spec=pets[pic.preset],k=window.inkDesk?clamp(r.w*window.inkDesk.petRatio/1360,.23,.68):clamp(r.w/860,.5,1);
    const body=canvas(1536,1024,k);
    body.filter=filter;body.drawImage(pic.img,0,0,1536,1024);body.filter='none';
    function separate(source,path,hole){
      const part=canvas(1536,1024,k);
      part.save();
      if(pic.preset>=8){
        part.filter=path===spec.head?'blur(6px)':'blur(2px)';part.fill(new Path2D(path));
        part.globalCompositeOperation='source-in';part.filter='none';
      }else part.clip(new Path2D(path));
      part.drawImage(source.canvas,0,0,1536,1024);part.restore();
      source.save();source.globalCompositeOperation='destination-out';
      source.filter='blur(1px)';source.fill(new Path2D(hole));source.restore();
      return part;
    }
    const head=separate(body,spec.head,spec.neck);
    if(spec.chest){
      // 抬头露出的下颌处由胸前绒毛衔接，原来的耳尖随头层一起移走。
      const fur=canvas(1536,1024,k);
      fur.filter='blur(13px)';fur.fill(new Path2D(spec.chest));
      fur.filter=filter;fur.globalCompositeOperation='source-in';fur.drawImage(pic.img,-57,-130,1536,1024);
      body.save();body.globalCompositeOperation='source-atop';body.drawImage(fur.canvas,0,0,1536,1024);body.restore();
    }
    const ear=separate(head,spec.ear,spec.root);
    const tail=spec.tail&&separate(body,spec.tail,spec.under);
    const back=separate(body,'M590 0H1536V577Q1000 440 670 615Z','M606 0H1536V491Q966 391 681 501Z');
    return {body,head,ear,tail,back,spec,r};
  }
  function draw(c,layers,t,elapsed,side,mode,quiet){
    const {body,head,ear,tail,back,spec,r}=layers;
    const pulse=(v,w)=>Math.exp(-((v/w)**2));
    const hit=pulse(elapsed-.46,mode===2 ? .42 : .26)*clamp(elapsed*6);
    const breath=quiet?0:Math.sin(t*1.83+.23*Math.sin(t*.79));
    const listen=hit*(mode===2 ? 1.4 : mode===3 ? .38 : .88);
    const twitch=pulse(elapsed-.17,.076)+.54*pulse(elapsed-.42,.091)+(quiet?0:.45*pulse(t%8.8-4,.075));
    const flick=pulse(elapsed-.72,.32)+.35*pulse(elapsed-1.31,.25)+(mode===3 ? .73*pulse(elapsed-1.64,.18) : 0);
    const sweep=flick*(mode===3 ? .17 : .107)+(quiet?0:.036*pulse(t%10.9-7,.65));
    function rotate([x,y],angle){
      c.translate(x,y);c.rotate(angle);c.translate(-x,-y);
    }
    function paint(layer){c.drawImage(layer.canvas,0,0,1536,1024)}
    c.save();c.translate(r.x,r.y);c.scale(r.w/1536,r.h/1024);
    paint(body);
    c.save();rotate([1390,620],.012*breath+.016*listen);paint(back);c.restore();
    c.save();c.translate(0,-18*listen-2*breath);
    rotate(spec.chin,side*.068*listen+.004*breath);
    paint(head);rotate(spec.pivot,-(spec.flutter??.165)*twitch+(!tail&&mode===3?sweep*.38:0));paint(ear);c.restore();
    if(tail){rotate(spec.hinge,sweep*(spec.sweep??1));paint(tail)}
    c.restore();
  }
  return {pets,months,paper,ground,split,draw};
})();
