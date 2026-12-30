// 原生历纸、照相馆与离线网页共用同一份日期、圈记和相册格式。
const Ledger=(()=>{
  const E=AlmanacEngine;
  const album=label=>({label,slots:{},drafts:{}});
  const blank=()=>({version:4,marks:{},notes:[],active:'main',albums:{main:album('第一册')},
    options:{volume:75,low:typeof window!=='undefined'&&!!(window.inkDesk||window.chrome?.webview),edge:'auto',guide:true}});
  function validDate(s){
    return typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&s>='1901-01-01'&&s<='2100-12-31'&&E.formatYMD(E.parseYMD(s))===s;
  }
  function available(d){return d.yi.map(a=>'宜'+a.name).concat(d.ji.map(a=>'忌'+a.name))}
  function importMark(b,date,raw,auto){
    if(!raw||!validDate(date))return;
    const all=available(DayBook.classic(date));
    const keys=[...new Set(raw.split('|'))].filter(k=>all.includes(k));
    if(keys.length&&(!auto||keys.length<all.length))b.marks[date]={legacy:true,keys};
  }
  function record(b,d,keys){
    if(keys.length)b.marks[d.ymd]={legacy:d.legacy,keys};
    else delete b.marks[d.ymd];
  }
  function day(b,date){
    const entry=b.marks[date],d=E.getDayData(date,!!entry?.legacy);
    const keys=available(d);
    d.selected=entry?.keys.filter(k=>keys.includes(k))||[];
    const notes=DayBook.notesFor(b.notes,d);
    d.noteCount=notes.length;
    d.noteCaption=notes.length?DayBook.label(notes[0])+(notes.length>1?' '+notes.length:''):'一日一记';
    d.dot=!!d.noteCount||!!d.selected.length;
    return d;
  }
  function month(b,y,m){
    const list=[];
    for(let j=1,n=new Date(y,m,0).getDate();j<=n;j++)list.push(day(b,E.formatYMD(new Date(y,m-1,j,12))));
    return list;
  }
  function photo(b,m){
    const a=b.albums[b.active].slots;
    return a[m]||a[0]||null;
  }
  function photos(b){
    return Object.keys(b.albums).filter(k=>Object.keys(b.albums[k].slots).length);
  }
  function upcoming(b,d,count=3){
    if(!b.notes.length)return [];
    const hits=[],seen=new Set(),date=E.parseYMD(d.ymd);
    const once=b.notes.filter(n=>n.repeat==='once'&&n.date>=d.ymd);
    const yearly=b.notes.filter(n=>n.repeat!=='once');
    for(const n of once)hits.push({n,date:n.date,days:(Date.parse(n.date)-Date.parse(d.ymd))/86400000});
    // 一整年最多跨过一个农历闰月，按实际落日查找下次生日。
    for(let i=0;i<390&&seen.size<yearly.length&&date.getFullYear()<=2100;i++){
      const today=E.formatYMD(date);
      let lunar;
      for(const n of yearly){
        if(seen.has(n)||today<n.date)continue;
        if(n.repeat==='solar'&&date.getMonth()+1!==Number(n.date.slice(5,7)))continue;
        lunar??=DayBook.classic(today);
        if(!DayBook.occurs(n,lunar))continue;
        hits.push({n,date:today,days:i});seen.add(n);
      }
      date.setDate(date.getDate()+1);
    }
    return hits.sort((a,b)=>a.days-b.days).slice(0,count);
  }
  function check(b){
    function need(ok){if(!ok)throw Error('历册内容不完整，请选择有效的画中历备份')}
    const map=a=>!!a&&typeof a==='object'&&!Array.isArray(a);
    const str=(s,max)=>typeof s==='string'&&s.length<=max;
    const range=(n,a,z)=>Number.isFinite(n)&&n>=a&&n<=z;
    const between=(n,a,z)=>Number.isInteger(n)&&range(n,a,z);
    const points=a=>Array.isArray(a)&&a.length<=8192&&a.every(p=>Array.isArray(p)&&p.length===2&&p.every(x=>range(x,-10,10)));
    function picture(p,layer=false){
      need(map(p)&&Array.isArray(p.bounds)&&p.bounds.length===4&&p.bounds.every(n=>range(n,0,1)));
      need(p.bounds[0]<p.bounds[2]&&p.bounds[1]<p.bounds[3]);
      if(p.blob||layer)need(typeof p.blob==='string'&&/^photo\/[0-9a-f]{64}\.webp$/.test(p.blob));
      if(layer)return;
      if(p.preset!=null)need(between(p.preset,0,10));
      need(range(p.zoom,.1,8)&&range(p.x,-20000,20000)&&range(p.y,-20000,20000));
      if(p.top)picture(p.top,true);
      if(p.eyes)need(points(p.eyes)&&p.eyes.length===2);
      if(p.neck){
        need(Array.isArray(p.neck)&&p.neck.length>=3&&p.neck.slice(0,3).every(v=>range(v,-4,4)));
        if(p.neck[3])need([-1,1].includes(p.neck[3].side)&&range(p.neck[3].depth,0,2));
      }
      if(p.head){
        const j=p.head;
        need(map(j)&&range(j.x,-4,4)&&range(j.y,-4,4)&&range(j.w,.001,6)&&range(j.h,.001,6));
        if(j.line)need(points(j.line));
      }
      if(p.sway!=null)need(between(p.sway,0,3));
    }
    need(b?.version===4&&map(b.albums)&&map(b.marks)&&map(b.options)&&Array.isArray(b.notes));
    need(typeof b.active==='string'&&Object.prototype.hasOwnProperty.call(b.albums,b.active));
    for(const [id,a] of Object.entries(b.albums)){
      need(/^(main|p[a-z0-9]{1,30})$/.test(id)&&map(a)&&str(a.label,40)&&map(a.slots)&&map(a.drafts));
      for(const slots of [a.slots,a.drafts])for(const [key,d] of Object.entries(slots)){
        need(/^(?:[0-9]|1[012])$/.test(key)&&map(d)&&str(d.name,60)&&str(d.verse,80));
        need(between(d.tone,0,2)&&between(d.theme,-1,12)&&between(d.effect,0,3));
        picture(d.main);if(d.alt)picture(d.alt);
      }
    }
    for(const [date,e] of Object.entries(b.marks)){
      need(validDate(date)&&map(e)&&typeof e.legacy==='boolean'&&Array.isArray(e.keys)&&e.keys.length<=7&&e.keys.every(k=>str(k,12)));
    }
    for(const n of b.notes){
      need(map(n)&&validDate(n.date)&&str(n.text,120)&&n.text.trim()&&between(n.kind,0,3)&&['once','solar','lunar'].includes(n.repeat));
      if(n.album!=null)need(typeof n.album==='string'&&Object.prototype.hasOwnProperty.call(b.albums,n.album));
      Object.assign(n,DayBook.note(n.date,n.text,n.kind,n.repeat));
    }
    need(between(b.options.volume,0,100)&&['auto','top','left','right','off'].includes(b.options.edge)
      &&typeof b.options.low==='boolean'&&typeof b.options.guide==='boolean');
    return b;
  }
  return {album,blank,day,month,check,validDate,importMark,record,photo,photos,upcoming};
})();
