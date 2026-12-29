// 外部文件只接受本应用导出的历册。底片与圈记均保存在此设备。
const Archive=(()=>{
  const host=window.chrome?.webview,requests=new Map(),keys=new WeakMap();
  let seq=0,db,queue=Promise.resolve(),boot={},book=Ledger.blank(),readOnly=false;
  const id='suishi.ledger.4';
  host?.addEventListener('message',e=>{
    const m=e.data;if(m.action!=='reply')return;
    requests.get(m.id)?.(m.value);requests.delete(m.id);
  });
  function request(op,value=''){
    return new Promise((resolve,reject)=>{
      const id=++seq;
      const timer=setTimeout(()=>{requests.delete(id);reject(Error('存储未响应，请重试'))},12000);
      requests.set(id,v=>{clearTimeout(timer);resolve(v)});
      host.postMessage({action:'request',op,value,id});
    });
  }
  function database(){
    return db??=new Promise((resolve,reject)=>{
      const o=indexedDB.open('suishi.portraits',1);
      o.onupgradeneeded=()=>o.result.createObjectStore('photos');
      o.onsuccess=()=>resolve(o.result);
      o.onerror=()=>reject(o.error);
    });
  }
  async function record(key,value){
    const base=await database();
    return new Promise((resolve,reject)=>{
      const tx=base.transaction('photos',value===undefined?'readonly':'readwrite'),s=tx.objectStore('photos');
      const r=value===undefined?s.get(key):s.put(value,key);
      tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error);
    });
  }
  function asData(blob){
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result);
      reader.onerror=()=>reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }
  async function keep(blob){
    if(typeof blob==='string')return blob;
    if(keys.has(blob))return keys.get(blob);
    let name;
    if(host)name=await request('photo',await asData(blob));
    else{
      const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
      name='photo/'+[...new Uint8Array(digest)].map(v=>v.toString(16).padStart(2,'0')).join('')+'.webp';
      await record(name,blob);
    }
    if(!name||!/^photo\/[0-9a-f]{64}\.webp$/.test(name))throw Error('底片保存失败，请检查磁盘空间');
    keys.set(blob,name);return name;
  }
  async function retrieve(key){
    if(!/^photo\/[0-9a-f]{64}\.webp$/.test(key))throw Error('底片编号无效');
    const blob=host?await fetch(key).then(r=>r.ok?r.blob():null):await record(key);
    if(!blob)throw Error('底片缺失，请重新选择照片');
    keys.set(blob,key);return blob;
  }
  async function transform(data,fn){
    if(!data)return null;
    const result={...data};
    for(const part of ['main','alt']){
      if(!result[part])continue;
      const image=result[part]={...result[part]};
      if(image.top)image.top={...image.top};
      if(image.blob)image.blob=await fn(image.blob);
      if(image.top?.blob)image.top.blob=await fn(image.top.blob);
    }
    return result;
  }
  async function migrate(){
    const names=Object.keys(localStorage).filter(k=>/^(sui\.|suishi\.marks\.)\d{4}-\d\d-\d\d$/.test(k));
    for(const k of names){
      const date=k.slice(-10),latest=localStorage.getItem('suishi.marks.'+date);
      Ledger.importMark(book,date,latest??localStorage.getItem('sui.'+date),latest===null);
    }
    for(let i=0;i<=12;i++){
      const d=await record(i);
      if(!d)continue;
      if(!d.main.blob)d.main.preset??=d.outfit||0;
      d.tone??=0;d.effect??=0;d.name??='';d.verse??='';
      d.theme??=!d.main.blob&&(!d.tone||PetLayers.prints[d.main.preset])?0:-1;
      if(d.main.blob&&d.main.sway==null&&d.main.head)d.main.sway=1;
      delete d.outfit;
      book.albums.main.slots[i]=await transform(d,keep);
    }
    book.options.guide=false;
    await save();
  }
  async function load(){
    try{
      if(host)boot=await request('boot').then(JSON.parse);
      const text=host?await request('read'):localStorage.getItem(id);
      if(text)book=Ledger.check(JSON.parse(text));
      else await migrate();
    }catch(e){
      readOnly=true;
      throw Error('旧历册读取失败，已保留原文件。'+(e.message||''));
    }
    return boot;
  }
  function save(){
    if(readOnly)return Promise.reject(Error('旧历册尚未恢复，暂时无法写入'));
    const text=JSON.stringify(Ledger.check(book));
    const work=async()=>{
      if(host){
        if(await request('write',text)!=='ok')throw Error('保存失败，请检查本机剩余空间');
      }else localStorage.setItem(id,text);
    };
    queue=queue.catch(()=>{}).then(work);return queue;
  }
  function required(data){
    const refs=new Set();
    for(const a of Object.values(data.albums))for(const entries of [a.slots,a.drafts]){
      for(const d of Object.values(entries))for(const p of [d.main,d.alt]){
        if(p?.blob)refs.add(p.blob);
        if(p?.top?.blob)refs.add(p.top.blob);
      }
    }
    return refs;
  }
  // 与旧版共用备份格式，保留文件头以便双向导入。
  const prefix='岁时活历·本机备份\n';
  const hash=async bytes=>new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  const hex=bytes=>[...bytes].map(n=>n.toString(16).padStart(2,'0')).join('');
  function size(n){
    const view=new DataView(new ArrayBuffer(4));view.setUint32(0,n,true);return view;
  }
  async function backup(){
    await save();
    if(host)return 'native';
    const copy=JSON.parse(JSON.stringify(book)),text=new TextEncoder().encode(JSON.stringify(copy));
    const parts=[prefix,size(text.length),await hash(text),text];
    for(const key of [...required(copy)].sort()){
      const b=await retrieve(key);
      if('photo/'+hex(await hash(await b.arrayBuffer()))+'.webp'!==key)throw Error('相册底片有误，备份未保存');
      parts.push(size(b.size),b);
    }
    return new Blob(parts,{type:'application/octet-stream'});
  }
  async function inspect(file){
    let offset=0;
    const invalid=()=>{throw Error('备份不完整或格式不符，原历册已保留')};
    function take(n,type){
      if(!file||n<1||offset+n>file.size)invalid();
      const part=file.slice(offset,offset+n,type);offset+=n;return part;
    }
    async function length(limit){
      const n=new DataView(await take(4).arrayBuffer()).getUint32(0,true);
      if(!n||n>limit*1024*1024)invalid();
      return n;
    }
    if(await take(new TextEncoder().encode(prefix).length).text()!==prefix)invalid();
    const n=await length(8),check=new Uint8Array(await take(32).arrayBuffer()),data=await take(n).arrayBuffer();
    if(hex(await hash(data))!==hex(check))invalid();
    let next;
    try{next=Ledger.check(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data)))}catch{invalid()}
    const files=new Map();
    for(const key of [...required(next)].sort()){
      const b=take(await length(16),'image/webp'),bytes=await b.arrayBuffer();
      const header=String.fromCharCode(...new Uint8Array(bytes,0,Math.min(12,b.size)));
      if(!header.startsWith('RIFF')||header.slice(8)!=='WEBP'||'photo/'+hex(await hash(bytes))+'.webp'!==key)invalid();
      files.set(key,b);
    }
    if(offset!==file.size)invalid();
    return {book:next,files,count:files.size};
  }
  async function restore(pack){
    for(const [key,blob] of pack.files){
      const img=await createImageBitmap(blob);img.close();
      if(await keep(blob)!==key)throw Error('底片校验失败，原历册已保留');
    }
    const previous=book;
    book=Ledger.check(pack.book);
    try{await save()}catch(e){book=previous;throw e}
  }
  return {get book(){return book},get boot(){return boot},get album(){return book.albums[book.active]},
    load,save,request,backup,inspect,restore,read:data=>transform(data,retrieve),store:data=>transform(data,keep),flush:()=>queue};
})();
