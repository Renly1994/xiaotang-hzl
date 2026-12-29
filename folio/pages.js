// 所有输入、确认与说明沿用历纸的字号、印色和按钮位置。
function paperQuestion(title,detail,options){
  const el=document.getElementById('guard');
  if(!el.hidden)return Promise.resolve('stay');
  const focus=document.activeElement,room=el.parentElement;
  const others=[...room.children].filter(s=>s!==el&&!s.inert);
  others.forEach(s=>s.inert=true);
  el.innerHTML='<div class="questionPaper"><h2 id="question"></h2><p></p><div></div></div>';
  el.querySelector('h2').textContent=title;el.querySelector('p').textContent=detail;
  el.hidden=false;
  return new Promise(resolve=>{
    function finish(k){
      el.hidden=true;others.forEach(s=>s.inert=false);el.replaceChildren();
      el.onkeydown=null;focus?.focus();resolve(k);
    }
    const bar=el.querySelector('.questionPaper div');
    for(const [id,label] of options){
      const b=document.createElement('button');
      b.textContent=label;b.dataset.answer=id;b.onclick=()=>finish(id);bar.append(b);
    }
    bar.firstChild.focus();
    el.onkeydown=e=>{
      if(e.key==='Escape'){e.preventDefault();finish('stay')}
      if(e.key==='Tab'){
        e.preventDefault();const a=[...bar.children];a[(a.indexOf(document.activeElement)+(e.shiftKey?-1:1)+a.length)%a.length].focus();
      }
      e.stopPropagation();
    };
  });
}
function createPages({panel,home,notice,render,send,host,day,optionsChanged,choose,write}){
  const $=id=>document.getElementById(id);
  const repeatLabels={once:'仅当日',solar:'每年公历',lunar:'每年农历'};
  const dirty=on=>send('dirty',{on});
  let changed=false;
  const clear=()=>{changed=false;dirty(false)};
  async function leave(){
    if(!changed)return true;
    const k=await paperQuestion('还有一条随记没有保存','继续编辑，或保存后离开。',[['stay','继续写'],['discard','舍弃'],['save','保存']]);
    if(k==='stay')return false;
    if(k==='save'&&!await saveNote())return false;
    clear();return true;
  }
  let selected=null,kind=0,repeat='once';
  async function saveNote(){
    const text=$('noteText').value.trim(),date=$('noteDate').value;
    if(!text){notice('先写下想记住的事');$('noteText').focus();return false}
    if(!Ledger.validDate(date)){notice('请选择 1901 至 2100 年间的日期');return false}
    const b=Archive.book,notes=b.notes;
    const next={...selected,...DayBook.note(date,text,kind,repeat)};
    b.notes=selected?notes.map(n=>n===selected?next:n):notes.concat(next);
    try{await Archive.save()}catch{b.notes=notes;notice('没有保存，请检查本机存储空间');return false}
    write();clear();return true;
  }
  function journal(n=null){
    const d=day(),book=Archive.book;
    selected=n;kind=n?.kind||0;repeat=n?.repeat||'once';
    panel('notes','一日一记',`<div class="writing">
      <div class="noteLine"><input type="date" id="noteDate" min="1901-01-01" max="2100-12-31" value="${n?.date||d.ymd}" aria-label="记事日期"><span id="noteLunar"></span></div>
      <textarea id="noteText" maxlength="80" placeholder="记件小事，也可以为生日留个日子" aria-label="记事内容"></textarea>
      <div class="noteLine penGroup" id="noteKind">${DayBook.types.map((t,i)=>'<button data-key="'+i+'">'+t+'</button>').join('')}</div>
      <div class="noteLine penGroup" id="noteRepeat">${Object.entries(repeatLabels).map(([v,label])=>'<button data-key="'+v+'">'+label+'</button>').join('')}</div>
      <div id="repeatHint"></div>
      <div class="memoTitle"><strong>这一天</strong><button id="allNotes">全部记事　〉</button></div>
      <div id="memoRows" class="paperScroll"></div>
    </div>`,'<button id="noteOther"></button><button id="saveNote" class="inkButton">保存随记</button>');
    $('noteText').value=n?.text||'';
    const setChanged=()=>{changed=true;dirty(true)};
    function update(){
      for(const b of $('noteKind').children)b.setAttribute('aria-pressed',+b.dataset.key===kind);
      for(const b of $('noteRepeat').children)b.setAttribute('aria-pressed',b.dataset.key===repeat);
      const date=$('noteDate').value;
      if(!Ledger.validDate(date)){$('noteLunar').textContent='日期无效';return}
      const q=AlmanacEngine.getDayData(date);
      $('noteLunar').textContent=q.lunar.monthStr+q.lunar.dayStr+'　'+q.weekday;
      $('repeatHint').textContent=repeat==='lunar'?'按这天的农历月日重复，缺闰月用平月，缺日取月末':
        repeat==='solar'?'每年同月同日显示，遇到 2 月 29 日按当年月末':'仅保存在本机，月历上会点一颗朱点';
    }
    $('noteText').oninput=setChanged;$('noteDate').oninput=()=>{setChanged();update()};
    $('noteKind').onclick=e=>{
      const k=e.target.dataset.key;if(k==null)return;
      kind=+k;if((kind===1||kind===2)&&!selected&&repeat==='once')repeat='solar';
      setChanged();update();
    };
    $('noteRepeat').onclick=e=>{
      if(!e.target.dataset.key)return;
      repeat=e.target.dataset.key;setChanged();update();
    };
    update();
    const active=DayBook.notesFor(book.notes,d);
    const region=$('memoRows');
    if(d.selected?.length){
      const a=document.createElement('small');a.textContent='圈记　'+d.selected.join('　');region.append(a);
    }
    for(const memo of active)memoRow(region,memo,memo.repeat==='once'?DayBook.label(memo):repeatLabels[memo.repeat]);
    if(!active.length&&!d.selected?.length){
      const v=document.createElement('small');v.textContent='这一页还没有随记。';region.append(v);
    }
    if(!active.length)for(const item of Ledger.upcoming(book,d,2))memoRow(region,item.n,item.days+' 天后');
    $('saveNote').textContent=n?'保存修改':'保存随记';
    $('saveNote').onclick=async()=>{
      const date=$('noteDate').value;
      if(await saveNote()){await render(date);notice('已记在 '+date)}
    };
    $('allNotes').onclick=async()=>{if(await leave())allNotes()};
    $('noteOther').textContent=n?'删除这条':'回历页';
    $('noteOther').onclick=async()=>{
      if(!n){if(await leave())home();return}
      if(await paperQuestion('删除这条记事？',n.repeat==='once'?n.text:'这条记事每年都会显示，删除后所有年份会一起移除。',[['stay','返回'],['remove','删除']])!=='remove')return;
      const old=book.notes;book.notes=old.filter(a=>a!==n);
      try{await Archive.save()}catch{book.notes=old;notice('删除失败');return}
      clear();await render(d.ymd);notice('已删除记事');
    };
  }
  function memoRow(parent,memo,label){
    const button=document.createElement('button');button.className='memoRow';
    const text=document.createElement('span'),aside=document.createElement('b');
    aside.textContent=label;text.textContent=memo.text;button.title=memo.text;
    button.append(aside,text,document.createTextNode(' 〉'));
    button.onclick=async()=>{if(await leave())journal(memo)};parent.append(button);
  }
  function allNotes(){
    panel('notes','我的记事','<input id="findMemo" placeholder="按内容查找" aria-label="查找记事"><div id="notesList" class="paperScroll"></div>',
      '<button id="newMemo" class="inkButton">写一条</button>');
    function list(){
      const q=$('findMemo').value.trim(),list=$('notesList');list.replaceChildren();
      const notes=Archive.book.notes.filter(n=>n.text.includes(q)).sort((a,b)=>b.date.localeCompare(a.date));
      for(const n of notes)memoRow(list,n,n.date);
      if(!notes.length)list.textContent=q?'没有相符的记事':'还没有记事';
    }
    $('findMemo').oninput=list;$('newMemo').onclick=()=>journal();list();
  }
  function lore(){
    const d=day(),{directions:v,pengzu:p,chongsha:q}=d;
    const rows=[['建除',d.jianchu.name+'日'],['纳音',d.nayin.name],['星宿',d.mansion.name],['冲煞',q.text],...[v.caishen,v.xishen,v.fushen].map(a=>[a.label,a.dir])];
    panel('lore','通书 · '+d.gz.dayText+'日',`<div class="paperScroll recordText">
      <p class="bookStamp">${d.ymd}　${d.lunarZodiac}　${d.lunar.monthStr+d.lunar.dayStr}</p>
      <p class="rulesFull"><b>宜</b><span>${d.allYi.join('　')||'无'}</span></p>
      <p class="rulesFull"><b>忌</b><span>${d.allJi.join('　')||'无'}</span></p>
      <dl>${rows.map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')}</dl>
      <h3>彭祖百忌</h3>${p.stemText}<br>${p.branchText}
      <p><small>${d.legacy?'本页保留旧版圈记与旧版宜忌。':'正面选录常用条目。'}宜忌与方位仅供民俗参考。</small></p></div>`,
      '<button id="methods">历法说明</button><button id="writeHere">记一笔</button>');
    $('writeHere').onclick=()=>journal();$('methods').onclick=methods;
  }
  function methods(){
    panel('methods','历法说明',`<div class="paperScroll recordText">
    <h3>日期和节令</h3>历日范围为 1901 至 2100 年。按北京时间换日，农历与节气按寿星天文历排算，交节日标明节气名。月相以农历日估算。
    <h3>干支与生肖</h3>历面按正月初一换农历年。干支排月按节令，年柱以立春为界。两种年界在春节前后可能不同。
    <h3>宜忌与圈记</h3>宜忌取自 6tail 的 lunar-javascript 1.8.3。各地通书版本有别，民俗条目不作办事依据。旧版圈过的日子沿用当时的历面，清空后再次进入即按新版排印。
    <h3>休息与补班</h3>2026、2027 年按国务院办公厅放假通知标注。休为假期，班为调休上班。其他年份不推测放假与补班。
    </div>`,'<button id="backLore">返回通书</button>');
    $('backLore').onclick=lore;
  }
  function settings(){
    const o=Archive.book.options;
    panel('settings','设置与备份',`<div class="settingsPage">
      <div class="setLine native"><b>开机启动</b><button id="startAtLogin"></button></div>
      <div class="setLine"><b>省电模式</b><button id="lowPower"></button></div>
      <p>静置时暂停画中动作，点击或移动鼠标即可唤醒。</p>
      <div class="setLine"><b>声音</b><button id="soundOption"></button><input type="range" id="volume" aria-label="音量" min="0" max="100" value="${o.volume}"><span id="volumeValue"></span></div>
      <div class="setLine"><b>画面动效</b><button id="motionOption"></button></div>
      <div class="setLine native"><b>贴边方向</b><select id="edgeDirection" aria-label="贴边方向"><option value="auto">自动 · 优先上收</option><option value="top">上方</option><option value="left">左侧</option><option value="right">右侧</option><option value="off">不收起</option></select></div>
      <div class="setLine native"><b>窗口</b><button id="resetPosition">恢复默认大小和位置</button></div>
      <div class="setLine"><b>本机历册</b><button id="backup">导出备份</button><button id="recover">恢复备份</button>
        <input id="backupFile" type="file" accept=".ssbook" hidden></div>
      <p>备份含全部相册、草稿、圈记、记事和显示偏好，请妥善保管。开机启动和窗口位置仅在本机生效。</p>
    </div>`,'<button id="calendarHelp">历法说明</button><button id="versionPage">关于与更新</button>');
    function flag(id,on){const b=$(id);b.textContent=on?'已开启':'已关闭';b.setAttribute('aria-pressed',String(on))}
    function sync(){
      if(!$('lowPower'))return;
      flag('lowPower',o.low);flag('motionOption',$('motion').getAttribute('aria-pressed')==='true');
      flag('soundOption',!AlmanacAudio.isMuted());flag('startAtLogin',Archive.boot.autoStart);
      $('volumeValue').textContent=o.volume+'%';$('edgeDirection').value=o.edge;
    }
    async function store(){
      optionsChanged();sync();
      try{await Archive.save()}catch(e){notice(e.message)}
    }
    $('startAtLogin').onclick=async()=>{
      const on=!Archive.boot.autoStart;
      Archive.boot.autoStart=await Archive.request('autoStart',on?'1':'0')==='1';sync();
      if(on!==Archive.boot.autoStart)notice('开机启动未能更改');
    };
    $('lowPower').onclick=()=>{o.low=!o.low;store()};
    $('motionOption').onclick=()=>{$('motion').click();sync()};
    $('soundOption').onclick=()=>{$('sound').click();sync()};
    $('volume').oninput=e=>{o.volume=Number(e.target.value);sync();AlmanacAudio.setVolume(o.volume/100)};
    $('volume').onchange=()=>{store();write()};
    $('edgeDirection').onchange=async e=>{
      o.edge=e.target.value;await store();if(host)await Archive.request('edge',o.edge);
    };
    $('resetPosition').onclick=async()=>{await Archive.request('position');notice('已恢复默认大小和位置')};
    $('calendarHelp').onclick=methods;$('versionPage').onclick=()=>choose('about');
    $('backup').onclick=async e=>{
      const b=e.currentTarget;b.disabled=true;
      try{
        const data=await Archive.backup(),name='画中历-'+day().ymd+'.ssbook';
        if(host)send('backup',{data,name});
        else{
          const url=URL.createObjectURL(data);
          const a=document.createElement('a');a.download=name;a.href=url;a.click();
          setTimeout(()=>URL.revokeObjectURL(url),2000);
        }
      }catch(e){notice(e.message)}finally{b.disabled=false}
    };
    $('recover').onclick=()=>{$('backupFile').value='';$('backupFile').click()};
    $('backupFile').onchange=async e=>{
      const file=e.target.files[0];if(!file)return;
      try{
        const next=await Archive.inspect(file),b=next.book;
        const text='备份有 '+Object.keys(b.marks).length+' 天圈记、'+b.notes.length+' 条记事、'+next.count+' 张自选底片。恢复后会替换本机历册。';
        if(await paperQuestion('恢复这份历册？',text,[['stay','取消'],['replace','确认替换']])!=='replace')return;
        await Archive.restore(next);optionsChanged();
        if(host){send('front',{date:day().ymd,notice:'历册已恢复'})}
        else location.reload();
      }catch(e){notice(e.message||'备份无法读取')}
    };
    sync();return sync;
  }
  return {journal,settings,lore,methods,leave,clear,get changed(){return changed}};
}
