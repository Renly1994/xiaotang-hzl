// 草稿和正式底片分别保存，预览不会改变桌面上正在使用的照片。
function createPhotoBook({send,notice,pack}){
  let active,dates,base,edits,pending,timer,work=Promise.resolve(),changed=false;
  const ids=new WeakMap();
  let serial=0;
  function sign(d){
    if(!d)return '';
    return JSON.stringify(pack(d),(k,v)=>{
      if(!(v instanceof Blob))return v;
      if(!ids.has(v))ids.set(v,++serial);
      return ids.get(v);
    });
  }
  function dirty(on){
    if(on===changed)return;
    changed=on;send('dirty',{on});
  }
  function start(pages,month,saved){
    active=Archive.album;dates=[0,month];edits=pages;base=pages.map(sign);
    pending=new Set();dirty(false);
    saved.forEach((item,i)=>{
      if(item){pages[i]=item;pending.add(i)}
    });
    dirty(!!pending.size);
  }
  function stop(){clearTimeout(timer);pending=edits=active=null;dirty(false)}
  async function write(slot,remove=false,discard=false){
    clearTimeout(timer);
    if(!active)return;
    const album=active,keys=dates;
    const dirtySlots=[...pending],items=edits.map(v=>v&&pack(v));
    if(slot!=null&&!dirtySlots.includes(slot))dirtySlots.push(slot);
    const save=async()=>{
      const oldDrafts=album.drafts,oldSlots=album.slots;
      const drafts={...oldDrafts},slots={...oldSlots};
      for(const i of dirtySlots){
        const key=keys[i];
        if(i===slot){
          if(remove)delete slots[key];else slots[key]=await Archive.store(items[i]);
          delete drafts[key];
        }else if(discard||!items[i])delete drafts[key];
        else drafts[key]=await Archive.store(items[i]);
      }
      album.drafts=drafts;album.slots=slots;
      try{await Archive.save()}catch(e){
        album.drafts=oldDrafts;album.slots=oldSlots;throw e;
      }
    };
    work=work.catch(()=>{}).then(save);
    await work;
  }
  function changedAt(i){
    if(!edits)return;
    if(base[i]===sign(edits[i])&&!pending.has(i))return;
    pending.add(i);dirty(true);
    clearTimeout(timer);
    timer=setTimeout(()=>write().catch(()=>notice('草稿没有保存，请检查本机空间')),400);
  }
  async function leave(){
    if(!changed)return true;
    const k=await paperQuestion('照片还没有用到日历','保留草稿后，原来的照片会继续显示，下次进入相馆可接着调整。',
      [['stay','继续编辑'],['discard','舍弃修改'],['keep','保留草稿']]);
    if(k==='stay')return false;
    try{await write(null,false,k==='discard');stop();return true}
    catch{notice('草稿保存失败，请重试');return false}
  }
  async function commit(i,remove){await write(i,remove);stop()}
  return {start,stop,changedAt,leave,commit,get changed(){return changed}};
}

function showAlbums({panel,open,notice}){
  const $=id=>document.getElementById(id),b=Archive.book;
  let which=b.active;
  panel('albums','我的相册','<div class="shelf"><div id="albumList" class="paperScroll"></div>'+
    '<div class="albumName"><label for="albumName">册名</label><input id="albumName" maxlength="12" placeholder="为相册起个名字"><button id="newAlbum">＋ 新建</button></div>'+
    '<div class="albumName"><label for="albumDate">生日</label><input type="date" id="albumDate" min="1901-01-01" max="2100-12-31"><select id="albumRepeat" aria-label="每年重复方式"><option value="solar">按公历</option><option value="lunar">按农历</option></select></div>'+
    '<p>每本可存一张通用照和十二张月照。填写生日后，日历每年会自动标记。</p></div>',
    '<button id="deleteAlbum">删除</button><button id="backStudio">取消</button><button id="useAlbum" class="inkButton">选用此册</button>');
  const list=$('albumList');
  function edit(id){
    which=id;
    const item=b.albums[id],birthday=b.notes.find(n=>n.album===id);
    $('albumName').value=item?.label||'';
    $('albumDate').value=birthday?.date||'';
    $('albumRepeat').value=birthday?.repeat||'solar';
    $('deleteAlbum').disabled=!item||Object.keys(b.albums).length<=1;
    $('useAlbum').textContent=!id?'新建并选用':id===b.active?'保存':'选用此册';
    for(const el of list.children)el.setAttribute('aria-pressed',String(el.dataset.id===id));
    $('newAlbum').setAttribute('aria-pressed',String(!id));
  }
  for(const [id,item] of Object.entries(b.albums)){
    const button=document.createElement('button'),info=document.createElement('small'),name=document.createElement('strong');
    name.textContent=item.label;button.dataset.id=id;button.className='memoRow';
    const count=Object.keys(item.slots).length;
    info.textContent=(count?count+' 张':'空册')+(Object.keys(item.drafts).length?' · 有草稿':'')+(b.active===id?'　使用中':'');
    button.append(name,info);button.onclick=()=>edit(id);list.append(button);
  }
  edit(which);
  $('newAlbum').onclick=()=>{edit(null);$('albumName').focus()};
  $('backStudio').onclick=open;
  async function update(remove){
    const label=$('albumName').value.trim(),date=$('albumDate').value;
    if(!remove&&!label){notice('请先填写册名');return}
    if(!remove&&(date&&!Ledger.validDate(date)||!$('albumDate').validity.valid)){notice('请选择有效日期');return}
    if(remove&&(!which||Object.keys(b.albums).length<2))return;
    if(remove&&await paperQuestion('删除相册？','“'+b.albums[which].label+'”中的照片、草稿及生日标记也会移除。',[['stay','取消'],['remove','确认删除']])!=='remove')return;
    const old={albums:b.albums,active:b.active,notes:b.notes},id=which||'p'+Date.now().toString(36);
    b.albums={...b.albums};b.notes=b.notes.filter(n=>n.album!==id);
    if(remove){
      delete b.albums[id];if(id===b.active)b.active=Object.keys(b.albums)[0];
    }else{
      b.albums[id]={...b.albums[id]||Ledger.album(label),label};
      b.active=id;
      if(date)b.notes.push({...DayBook.note(date,label+'的生日',1,$('albumRepeat').value),album:id});
    }
    try{await Archive.save()}catch{Object.assign(b,old);notice('相册没有保存');return}
    open();
  }
  $('deleteAlbum').onclick=()=>update(true);
  $('useAlbum').onclick=()=>update(false);
}
