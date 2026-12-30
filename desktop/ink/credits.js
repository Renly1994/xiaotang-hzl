// 鸣谢簿与版权页。不联网也能翻阅随程序附带的印本。
const wallEdition={version:'326e132488916d9b824dc930',count:287};
function creditsReply(op,v){
  if(pane?.name!=='about')return;
  if(op==='update'){pane.update=v;return}
  pane.syncing=v.state==='pending';
  if(v.cache&&v.cache.version!==pane.wall.version){
    pane.wall=v.cache;pane.page=0;pane.faces=null;pane.zoom=null;pane.landscape=null;
  }
  if(v.state==='ok')notice('感谢墙已同步');
  if(v.state==='failed')notice(pane.wall.count?'同步未完成，保留本机印本':'暂时无法同步感谢墙');
}
function wallSheet(){
  const entries=[],h=Cut.canvas(526,474,1.2),key=pane.wall.version;
  const load=(name,limit)=>{
    inkDesk.limit=limit;
    const pic=new Image();
    pic.src=pane.wall===wallEdition?name:'wall/'+key+'/'+name;
    return pic;
  };
  function piece(pic,sx,sy,w,x,y,d){
    entries.push({pic,sx,sy,w,x:x-613,y,d});
    h.drawImage(pic,sx,sy,w,w,x-27-d/2,y-70-d/2,d,d);
  }
  inkDesk.layers=new Map();
  try{
    const recent=load('recent',554),wall=load('wall',2600);
    for(let i=0;i<6;i++)piece(recent,i*94,0,84,167+i*70,104,50);
    for(let n=0;n<42;n++){
      const i=n+pane.page*42;if(i>=pane.wall.count)break;
      const r=Math.floor(i/11),cols=Math.min(11,pane.wall.count-r*11);
      const sx=Math.round(700+(i%11-(cols-1)/2)*108.73)-43;
      piece(wall,sx,371+r*128,86,65+n%7*75,180+Math.floor(n/7)*65,54);
    }
    return {entries,image:h.canvas};
  }finally{inkDesk.limit=inkDesk.layers=null;effects.gc=true}
}
function thanks(c){
  const pages=Math.ceil(pane.wall.count/42);
  c.save();c.translate(-613,0);press.paper(c,580);c.restore();
  c.drawImage(pane.magpie,-432,17,155,51);
  words(c,'感 谢 墙',-515,39,28,red,140,brush);
  action(c,'sync',pane.syncing?'同步中':'刷新',-119,582,89,pane.syncing?null:()=>{
    pane.syncing=true;hostTask('wall',{version:pane.wall.version});
  },'line',17);
  if(!pages){
    if(!pane.landscape){
      const card=Cut.canvas(480,270,1.5),img=new Image();
      img.src='juan12';card.drawImage(img,0,132,1536,864,0,0,480,270);
      img.src='mianmao';card.drawImage(img,130,88,220,147);
      pane.landscape=card.canvas;
    }
    for(const y of [65,68,550,553])line(c,-584,y,-62,y,green,.8);
    c.drawImage(pane.landscape,-563,109,480,270);
    words(c,'谢谢每一位相助的朋友',-323,435,25,red,450,brush);
    words(c,'联网后点「刷新」，即可翻阅感谢墙',-323,483,18,brown);
    label(c,'小唐作品共用',-574,582,163,17,brown);
    return;
  }
  if(!pane.faces)pane.faces=wallSheet();
  label(c,pane.wall.count+' 位朋友',-66,40,168,18,green,'right',true);
  for(const y of [65,68,139,550,553])line(c,-584,y,-62,y,y===139?hairline:green,.8);
  words(c,'近日相助',-534,105,19,brown);
  c.drawImage(pane.faces.image,-586,70,526,474);
  for(const [i,f] of pane.faces.entries.entries()){
    const {x,y,d}=f;
    if(hot==='@person'+i)box(c,x-d/2-2,y-d/2-2,d+4,d+4,1,null,red,1.5);
    hit('person'+i,x,y,d+7,d+7,()=>magnify(i<6?'近日相助的朋友':'第 '+(pane.page*42+i-5)+' 位朋友',f));
  }
  function change(delta){pane.page+=delta;pane.faces=null}
  label(c,'小唐作品共用',-574,582,163,17,brown);
  action(c,'prev','〈',-397,581,62,pane.page?()=>change(-1):null);
  words(c,(pane.page+1)+' / '+pages,-323,582,19);
  action(c,'next','〉',-245,581,62,pane.page+1<pages?()=>change(1):null);
}
function magnify(title,{pic,sx=0,sy=0,w=480}){
  const payment=w===480,d=payment?334:178;
  const c=Cut.canvas(d,d,payment?480/d:1.2);
  c.drawImage(pic,sx,sy,w,w,0,0,d,d);
  pane.zoom={title,d,photo:c.canvas,payment};effects.gc=true;
}
function creditsLeaf(c){
  const m=pane.update||{status:'idle',auto:true};
  if(!pane.magpie){
    pane.magpie=new Image();inkDesk.limit=350;pane.magpie.src='xique';inkDesk.limit=null;
    pane.pay=['pay_wechat','pay_alipay'].map(id=>{const img=new Image();img.src=id;return img});
    if(pane.wall===wallEdition&&(!_dimensions('wall')[0]||!_dimensions('recent')[0]))pane.wall={version:'',count:0};
  }
  thanks(c);
  heading(c,'关于画中历');
  const ready=m.status==='ready';
  const state={
    idle:'从程序旁的「更新包」检查新版',checking:'正在检查版本与签名…',
    empty:'未找到更新包，请放在程序旁',current:'已是本机更新包中的最新版本',
    ready:'新版 '+m.version+(m.auto?' 已就绪，下次启动安装':' 已就绪，可重启安装'),
    invalid:'校验未通过，已保留当前版本',failed:'检查失败，请稍后重试',
    denied:'请检查程序目录的写入权限',installed:'已更新至新版本',reverted:'新版启动异常，已恢复原版'
  };
  label(c,'小唐制作',32,104,103,21,green,'left',true);
  label(c,'v'+(m.edition||'4.1.0'),146,104,117,17,brown);
  action(c,'checkUpdate',ready?'重启更新':'检查更新',347,104,126,m.status==='checking'?null:()=>{
    if(ready)confirmPaper('重启更新','保存当前状态，退出并安装本机更新包。',[['稍后'],['重启更新',()=>hostTask('installUpdate'),'primary']]);
    else hostTask('checkUpdate');
  },ready?'primary':'line',17);
  action(c,'auto',m.auto?'自动更新':'手动更新',86,158,117,()=>hostTask('autoUpdate'),m.auto?'circle':'line',17);
  paragraph(c,state[m.status]||state.idle,156,{x:158,w:254,size:16,spacing:21,lines:2});
  words(c,'撕一页老黄历，看节气、圈宜忌、记生辰。',220,199,16,green,380);
  rule(c,221);
  if(pane.pay.every(pic=>pic.width)){
    words(c,'请小唐喝杯咖啡',220,247,23,red,307,brush);
    words(c,'打赏全凭心意，不影响任何功能',220,276,16,brown);
    for(const i of [0,1]){
      const name=i?'支付宝':'微信支付',x=117+i*204;
      const pic=pane.pay[i];
      box(c,x-81,294,162,162,0,'#fff',hot==='@pay'+i?red:hairline);
      c.drawImage(pic,x-76,299,152,152);
      words(c,name,x,477,18,hot==='@pay'+i?red:green);
      hit('pay'+i,x,390,168,202,()=>magnify(name,{pic}));
    }
    words(c,'点击收款码或头像可放大',220,513,15,soft);
  }else{
    words(c,'翻 历 小 笺',220,268,26,red,307,brush);
    const tips=[['撕页','捏住右下纸角，向上撕'],['圈记','轻点一项宜忌，再点可取消'],['留影','在照相馆里给宠物做年历']];
    tips.forEach(([tag,note],i)=>{
      words(c,tag,79,329+55*i,20,red,75,brush);
      label(c,note,135,329+55*i,258,18);
    });
    words(c,'画中历  ·  MIT 开源许可',220,505,16,soft);
  }
  line(c,26,539,414,539,green);line(c,26,542,414,542,green,.7);
  label(c,'友情赞助',32,576,78,15,brown);
  action(c,'shop','AI 会员订阅自助充值小站  〉',260,576,307,()=>hostTask('shop'),'accent',18);
  if(pane.zoom){
    const {title,d,photo}=pane.zoom;
    box(c,-612,0,1053,616,1,'#251a1096');
    const x=-86;
    box(c,x-d/2-22,309-d/2-57,d+44,d+114,1,ivory,green,2);
    box(c,x-d/2-17,314-d/2-57,d+34,d+104,1,null,green,.7);
    c.drawImage(photo,x-d/2,309-d/2,d,d);
    words(c,title,x,281-d/2,19,red);
    words(c,'轻点收起',x,336+d/2,16,soft);
    fields.clear();hit('back',x,308,1053,616,()=>{pane.zoom=null;effects.gc=true});
  }
}
