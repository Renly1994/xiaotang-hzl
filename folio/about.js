// 感谢墙只读取共用清单和两张公开画版。保留一份可离线翻阅的印本。
function createAbout({press,host,send,notice,icon,showPainting}){
  const $=id=>document.getElementById(id);
  const root=$('aboutSpread'),perPage=42;
  const base='https://renly1994.github.io/xiaotang-daozai/supporters/v1/';
  const shop='https://www.16688.com.cn/shop/S431810';
  const edition=document.querySelector('meta[name="application-version"]').content;
  const community=document.documentElement.hasAttribute('data-community');
  const bundled={version:'326e132488916d9b824dc930',count:287};
  const local=name=>window.embeddedArt?.[name]||'art/'+name+(host?'':'.webp');
  let book,page=0,pending,returnTo,checkedAt=0;
  const visible=()=>!root.hidden;
  async function decode(meta,recent,wall){
    const {version,count}=meta;
    if(!Number.isInteger(count)||count<6||count>440||!/^[\da-f]{24}$/.test(version)||
      recent.size>256000||wall.size>4194304)throw Error('画版有误');
    const size=new Uint8Array(8);
    new DataView(size.buffer).setUint32(0,count,true);
    const sum=await crypto.subtle.digest('SHA-256',await new Blob([size,recent,wall]).arrayBuffer());
    if([...new Uint8Array(sum,0,12)].map(n=>n.toString(16).padStart(2,'0')).join('')!==version)throw Error('画版不匹配');
    const [strip,poster]=await Promise.all([recent,wall].map(b=>createImageBitmap(b)));
    if(strip.width!==554||strip.height!==84||poster.width!==1400||poster.height!==478+Math.ceil(count/11)*128)throw Error('版式已变');
    return {version,count,strip,poster};
  }
  async function receive(url){
    const r=await fetch(url,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!r.ok)throw Error('画版暂不可用');
    return r;
  }
  async function sync(manual=false){
    if(pending)return pending;
    if(!manual&&book&&Date.now()-checkedAt<900000){draw();return}
    $('syncWall').disabled=true;
    pending=(async()=>{
      if(!book&&!community){
        const [a,b]=await Promise.all(['recent','wall'].map(async key=>(await fetch(local(key))).blob()));
        book=await decode(bundled,a,b);draw();
      }
      // 缓存跟随应用的内置版次。新印本不沿用上一版的旧缓存。
      const cache=await window.caches?.open('suishi.thanks.'+bundled.version).catch(()=>null);
      if(cache&&(!book||book.version===bundled.version)){
        try{
          const r=await cache.match(base);
          if(r){
            const blob=await r.blob(),meta=JSON.parse(r.headers.get('X-Wall'));
            book=await decode(meta,blob.slice(0,meta.split,'image/webp'),blob.slice(meta.split,blob.size,'image/webp'));
            draw();
          }
        }catch{await cache.delete(base)}
      }
      if(community&&!manual)return;
      const meta=await (await receive(base+'supporters.json')).json();
      const {version,count,recent,wall}=meta;
      if(!/^[\da-f]{24}$/.test(version)||recent!=='recent-'+version+'.webp'||wall!=='wall-'+version+'.webp')throw Error('清单有误');
      if(version!==book?.version){
        const [a,b]=await Promise.all([recent,wall].map(async key=>(await receive(base+key)).blob()));
        book=await decode(meta,a,b);
        draw();
        await cache?.put(base,new Response(new Blob([a,b]),{headers:{'X-Wall':JSON.stringify({version,count,split:a.size})}})).catch(()=>{});
      }
      checkedAt=Date.now();
      if(manual&&visible())notice('感谢墙已同步');
    })().catch(()=>{
      if(!book&&!community)$('wallGrid').textContent='暂时读不到画版，请稍后刷新';
      if(manual&&visible())notice(book?'暂时无法同步，保留本机画版':'暂时无法同步感谢墙');
    }).finally(()=>{pending=null;$('syncWall').disabled=false});
    return pending;
  }
  function portrait(parent,img,x,y,w,label){
    const button=document.createElement('button'),cv=document.createElement('canvas');
    button.setAttribute('aria-label','放大'+label);cv.width=cv.height=w;
    cv.getContext('2d').drawImage(img,x,y,w,w,0,0,w,w);
    button.append(cv);button.onclick=()=>zoom(cv,label);parent.append(button);
  }
  function draw(){
    if(!book||!root.firstChild)return;
    const {count,strip,poster}=book,pages=Math.ceil(count/perPage);
    $('supportWall').classList.remove('emptyWall');
    page=Cut.clamp(page,0,pages-1);
    $('wallCount').textContent=count;
    $('wallIndex').textContent=(page+1)+' / '+pages;
    $('wallPrev').disabled=page===0;$('wallNext').disabled=page===pages-1;
    $('recentFaces').replaceChildren();$('wallGrid').replaceChildren();
    for(let i=0;i<6;i++)portrait($('recentFaces'),strip,i*94,0,84,'近日相助的朋友 '+(i+1));
    for(let i=page*perPage;i<Math.min(count,(page+1)*perPage);i++){
      // 共用画版每行十一人，最后一行在原图内居中。
      const row=Math.floor(i/11),cols=Math.min(11,count-row*11);
      const x=Math.round(700+(i%11-(cols-1)/2)*108.73);
      portrait($('wallGrid'),poster,x-43,371+row*128,86,'第 '+(i+1)+' 位朋友');
    }
  }
  function zoom(src,label){
    returnTo=document.activeElement;
    const image=new Image();image.src=src.tagName==='IMG'?src.src:src.toDataURL();
    const pane=$('closeup');
    pane.className=src.tagName==='IMG'?'payZoom':'faceZoom';
    pane.replaceChildren(image,label,'　·　轻点收起');pane.hidden=false;pane.focus();
  }
  function unzoom(){
    if($('closeup').hidden)return false;
    $('closeup').hidden=true;returnTo?.focus();return true;
  }
  function update(m){
    $('about').classList.toggle('ready',m.status==='ready');
    if(!$('updateNote'))return;
    const auto=m.auto,ready=m.status==='ready';
    const msg={
      idle:m.online?'每次启动及每六小时检查新版本':'本机更新 · 从同目录的「更新包」读取',
      checking:'正在检查版本与签名…',loading:'正在准备新版，请稍候…',
      empty:'未找到更新包，请放在日历程序旁',
      current:'已是当前更新源中的最新版本',
      ready:'新版 '+m.version+(auto?' 已就绪，下次启动安装':' 已就绪，可重启安装'),
      invalid:'更新包校验失败，已保留当前版本',
      failed:'暂时无法检查更新，请稍后重试',
      denied:'无法安装，请检查程序目录的写入权限',
      installed:'已更新至新版本',reverted:'新版未能正常启动，已恢复原版'
    };
    $('autoUpdate').setAttribute('aria-pressed',String(auto));
    $('updateNote').textContent=msg[m.status]||msg.failed;
    $('checkUpdate').textContent=ready?'重启更新':'检查更新';
    $('checkUpdate').disabled=['checking','loading'].includes(m.status);
    $('checkUpdate').onclick=()=>{
      if(ready&&$('photoForm'))notice('请先回相馆应用或取消照片编辑');
      else send(ready?'installUpdate':'checkUpdate');
    };
  }
  function build(){
    root.innerHTML=`
      <article id="supportWall" class="${community?'emptyWall':''}">
        <canvas class="panelPaper" width="1160" height="1232"></canvas>
        <div id="wallTitle"><img src="${Cut.src('xique')}" alt="">
          <h2>感谢墙</h2><div><em id="wallCount">${bundled.count}</em> 位朋友</div>
        </div>
        <div class="recentLine"><b>近日相助</b><div id="recentFaces"></div></div>
        <div id="wallGrid" aria-label="支持者头像">${community?`
          <span><img src="${Cut.src('juan12')}" alt=""><img src="${Cut.src('mianmao')}" alt="卧猫"></span>
          <b>谢谢每一位相助的朋友</b>联网后点「刷新」，即可翻阅感谢墙`:''}</div>
        <div id="wallFoot">
          <span>小唐作品共用</span>
          <button id="wallPrev" aria-label="感谢墙上一页">${icon('previous')}</button>
          <output id="wallIndex"></output>
          <button id="wallNext" aria-label="感谢墙下一页">${icon('next')}</button>
          <button id="syncWall">刷新</button>
        </div>
      </article>
      <article id="imprint">
        <canvas class="panelPaper" width="880" height="1232"></canvas>
        <div class="panelHead"><h2>关于画中历</h2><button id="backAbout" class="exit">${icon('previous')}返回</button></div>
        <div id="edition"><b>小唐制作</b><span>v${edition}</span><button id="checkUpdate" class="native">检查更新</button></div>
        <div id="updateRow" class="native"><button id="autoUpdate" aria-pressed="true">自动更新</button><span id="updateNote" role="status"></span></div>
        <div class="browserEdition">离线网页版 · 自动更新请使用桌面版</div>
        <div class="imprintIntro">撕一页老黄历，看节气、圈宜忌、记生辰。</div>
        ${community?`<div class="coffee tips">
          <h3>翻历小笺</h3>
          <p>捏住右下纸角，向上撕</p>
          <p>轻点一项宜忌，再点可取消</p>
          <p>在照相馆里给宠物做年历</p>
          <small>画中历　·　MIT 开源许可</small>
        </div>`:`<div class="coffee">
          <h3>请小唐喝杯咖啡</h3>
          <p>打赏全凭心意，不影响任何功能</p>
        </div>
        <div class="payRow">
          <button id="pay_wechat" title="放大微信收款码"><img src="${local('pay_wechat')}" alt="微信收款码">微信支付</button>
          <button id="pay_alipay" title="放大支付宝收款码"><img src="${local('pay_alipay')}" alt="支付宝收款码">支付宝</button>
        </div>`}
        <button id="aiShop" title="在浏览器中打开充值小站">
          <b>友情<br>赞助</b><span>AI 会员订阅自助充值小站</span><em>进店 ↗</em>
        </button>
      </article>
      <button id="closeup" aria-label="收起大图" hidden></button>`;
    root.querySelectorAll('.panelPaper').forEach(press.panelPaper);
    $('backAbout').onclick=close;$('closeup').onclick=unzoom;
    $('wallPrev').onclick=()=>{page--;draw()};
    $('wallNext').onclick=()=>{page++;draw()};
    $('syncWall').onclick=()=>sync(true);
    let last=0;
    $('supportWall').onwheel=e=>{
      if(Math.abs(e.deltaY)<3||Date.now()-last<280||!$('closeup').hidden)return;
      last=Date.now();$(e.deltaY>0?'wallNext':'wallPrev').click();
    };
    for(const id of community?[]:['pay_wechat','pay_alipay']){
      const code=$(id).firstChild;
      $(id).onclick=()=>zoom(code,code.alt);
    }
    $('aiShop').onclick=()=>host?send('shop'):window.open(shop,'_blank','noopener,noreferrer');
    $('autoUpdate').onclick=()=>send('autoUpdate',{enabled:$('autoUpdate').getAttribute('aria-pressed')!=='true'});
  }
  function open(editing){
    if(!root.firstChild)build();
    root.hidden=false;
    $('about').setAttribute('aria-expanded','true');
    $('leaf').inert=$('painting').inert=true;
    // 关掉扉页可回到未保存的照相馆。
    $('backAbout').lastChild.textContent=editing?'回相馆':'返回';
    page=0;draw();sync();send('updateState');showPainting();
  }
  function close(){
    if(!visible())return;
    unzoom();root.hidden=true;
    $('about').setAttribute('aria-expanded','false');
    $('leaf').inert=$('painting').inert=false;
    showPainting();window.dispatchEvent(new Event('returnFromAbout'));
  }
  function key(k){
    if(k==='Escape'){if(!unzoom())close();return true}
    if(k==='ArrowLeft'||k==='ArrowRight'){
      if(!unzoom())$(k==='ArrowLeft'?'wallPrev':'wallNext').click();
      return true;
    }
    return k==='Home';
  }
  return {get visible(){return visible()},open,close,update,key};
}
