// 选择了保存位置之后才绘制高清原稿，预览只保留一张小图。
let exportDraw=null;
function prepareExport(name,draw){
  if(fileTask)return;
  exportDraw=draw;fileRequest('export',{name});
}
function prepareRender(){
  if(!exportDraw)return;
  const limit=inkDesk.limit;
  try{
    inkDesk.limit=2560;
    globalThis._output=exportDraw().paper;
  }catch{delete globalThis._output}
  finally{inkDesk.limit=limit;exportDraw=null;effects.gc=true}
}
function printPet(data,month,theme=0){
  const copy=createPortrait({showPainting(){}});
  copy.load(data,month,theme);return copy;
}
function printLeaf(c){
  const f=pane.format,photo=hasPet(),index=photo?-3:art.index;
  const cacheKey=JSON.stringify([f,pane.marks,pane.verse,index,hour()]);
  function render(preview=false){
    return press.card(day,pane.marks?day.selected:[],hour(),index,photo?pet.title:art.title(),(p,wide)=>{
      if(photo){
        const original=preview?pet:printPet(Ledger.photo(book,day.m),day.m,previewTheme);
        p.save();if(wide)p.scale(400/550,400/550);
        original.staticPrint(p,wide);p.restore();
      }else art.draw(p,wide,false);
    },f,pane.verse,preview);
  }
  heading(c,'岁时日签');
  group(c,'shape',['方笺  3∶4','长笺  9∶16','对开横版'],f,94,i=>pane.format=i,26,388,'selected',17);
  if(pane.cacheKey!==cacheKey){
    pane.preview=render(true);pane.cacheKey=cacheKey;effects.gc=true;
  }
  const preview=pane.preview,k=Math.min(362/preview.width,274/preview.height);
  const w=preview.width*k,h=preview.height*k;
  box(c,223-w/2,265-h/2,w,h,0,'#724a232e');
  c.drawImage(preview,220-w/2,262-h/2,w,h);
  box(c,220-w/2,262-h/2,w,h,0,null,hairline,.8);
  words(c,['1200 × 1600','1080 × 1920','2240 × 1480'][f]+'　·　PNG',220,417,16,soft);
  label(c,'题字',32,455,54,18);
  field(c,'verse',pane.verse,f===2?press.poems[day.m-1].join('　'):day.scenePoem,90,436,319,36,20,s=>pane.verse=s.trim());
  action(c,'marks',pane.marks?'已印圈记':'印上圈记',90,509,126,day.selected.length?()=>pane.marks=!pane.marks:null,pane.marks?'circle':'line',17);
  label(c,'不会印出私人随记',393,509,202,16,soft,'right');
  foot(c,['换幅画',()=>{
    if(pet?.active)switchBack=!switchBack;
    else art.cycle();
    scene=true;
  }],['保存图片',()=>prepareExport('画中历·日签-'+day.ymd+'.png',()=>render()),'primary']);
}
