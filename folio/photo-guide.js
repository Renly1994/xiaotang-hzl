// 提示词与样图都在本机准备，选照片时不向外部服务传图。
function photoGuide(root,notice){
  const $=id=>root.querySelector('#'+id);
  $('uploadGuide').innerHTML=`
    <div class="fileSpec"><b>JPG · PNG · WebP</b> 每张不超过 32 MB</div>
    <div class="guidePrints">
      <button data-output="0"><span><img alt=""></span>透明主体</button>
      <button data-output="1"><span><img alt=""></span>完整画面</button>
    </div>
    <div class="guideNotes">
      <p>透明 PNG 或 WebP 可换绢本、年画、影棚。白底和方格底会保留。</p>
      <p>照片、插画都能用。保留原画风和背景，默认显示全图，也可铺满。</p>
    </div>
    <div class="guideTitle">画一张宠物像</div>
    <div class="pRow"><b>画风</b><button data-style="0">绢本工笔</button><button data-style="1">彩印年画</button></div>
    <p>将提示词和一张清晰宠物照交给生图工具，花纹复杂可补侧面照。选「透明主体」时请开启透明背景，下载 PNG 原图。</p>
    <p class="guideHint">想让它摇头？导入后在「分层动作」框选头部，或加一张同尺寸的透明头层。</p>
    <p class="localNote">图片仅存本机 · 应用前可预览小窗</p>
    <textarea id="promptText" aria-label="生图提示词" readonly hidden></textarea>`;
  let style,output;
  function choose(i,j){
    style=i;output=j;
    for(const b of root.querySelectorAll('[data-output]'))b.setAttribute('aria-pressed',+b.dataset.output===j);
    for(const b of root.querySelectorAll('[data-style]'))b.setAttribute('aria-pressed',+b.dataset.style===i);
    const pair=root.querySelectorAll('.guidePrints span');
    for(const s of pair)s.firstChild.src=Cut.src(i?'huamao':'mianmao');
    pair[1].style.backgroundImage='url("'+Cut.src(i?'huachuang':'juan12')+'")';
    $('uploadGuide').classList.toggle('colorPrint',!!i);
    $('promptText').hidden=true;
    $('copyPrompt').textContent='复制提示词';
  }
  for(const b of root.querySelectorAll('[data-style]'))b.onclick=()=>choose(+b.dataset.style,output);
  for(const b of root.querySelectorAll('[data-output]'))b.onclick=()=>choose(style,+b.dataset.output);
  $('copyPrompt').onclick=async()=>{
    const field=$('promptText');
    field.value=petPrompt(style,output);
    try{
      await navigator.clipboard.writeText(field.value);
    }catch{
      field.hidden=false;field.focus();field.select();
      if(!document.execCommand('copy')){notice('提示词已选中，请按 Ctrl+C 复制');return}
      field.hidden=true;
    }
    if(!root.isConnected||!$('copyPrompt'))return;
    $('copyPrompt').textContent='已复制';
    notice((style?'彩印年画':'绢本工笔')+' · '+(output?'完整画面':'透明主体')+'提示词已复制');
  };
  return {choose,get silk(){return !style}};
}

function petPrompt(style,output){
    const art=style?'八九十年代中国彩印年画，朱红、松绿、赭金套色，细墨勾线，毛发层次清楚，带温润的纸墨颗粒。':
      '中国绢本工笔花鸟画，浅赭、茶褐、黛青薄染，细笔丝毛，神态自然，毛色温润，笔触克制。';
    const scene=output?'请画一幅带背景的完整横画，比例 16:9。主体放在正中央，头、耳、爪和尾巴都在中间六成画宽内，上下留白。'+
      (style?'用红梅、木窗、远山点缀两侧，画面明亮有年味。':'用暖褐旧绢作底，左侧配疏竹、湖石和淡菊，右侧留空。')+'输出高清 PNG。':
      '只画一只宠物，正面或微侧，全身居中，头颈轮廓清楚，耳尖、爪和尾巴完整，四边留出透明空隙。无地面、投影、花木或道具。输出带真实 Alpha 透明通道的 PNG，不要白底或棋盘格。';
    return !style&&!output?'请用我上传的一张或多张宠物照片作身份参考，重新画成一幅宋人院体绢本设色的走兽小品。只画同一只宠物。保留它的品种、脸型、耳形、眼色、左右斑纹与神态。照片只取形貌，所有细节重新用笔画。横构图 3:2，身体朝右自然蜷卧，脸朝观者微微偏头，神态安静亲人，头在左，前爪相拢着地。严格符合原物种的体态、耳形和尾巴长度。长尾猫犬可把尾巴沿体侧弯向身前，短尾动物不要补长尾巴，兔子只能有一小团绒尾在后臀或被身体遮住。耳尖和脚爪完整，主体占八成画宽，四周留空。以淡茶墨极细游丝勾出五官，顺毛向丝毛分染，墨褐代黑，暖米白代亮白，用赭石、藤黄与极淡花青层层罩染，保留原本色斑的相对深浅。绢丝细纹只落在毛色以内。柔和散光，旧画般的温润低反差，眼中只点一粒微光。不要照片质感、硬黑描边、卡通、立体渲染、轮廓光或贴纸白边。成品是一张独立的透明底 PNG，真正的 Alpha 通道，主体以外所有像素全透明，边缘细毛自然半透明。不要画纸底、白底、棋盘格、地面、投影、光晕、花木、配饰、文字、印章、日历或其他动物。':
      '请根据我上传的同一只宠物的一张或多张照片，画一张桌面日历插画。保持它的品种、脸型、左右花纹、毛色、眼睛颜色与体态，以正面照为准。'+art+scene+'长边约 2000 像素。只出一幅图，不画日历、文字、边框、印章或水印。';
}
