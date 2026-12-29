// 在项目根目录执行 node --test tests/calendar.cjs。
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInThisContext}=require('node:vm');
globalThis.window=globalThis;
for(const name of ['folio/customs.js','src/calendar-engine.js','folio/daybook.js','folio/library.js']){
  runInThisContext(readFileSync(join(__dirname,'..',name),'utf8'),{filename:name});
}
const day=s=>AlmanacEngine.getDayData(s);

test('历日连续，每年恰有二十四个交节日',()=>{
  let total=0;
  for(let year=1901;year<=2100;year++){
    const terms=new Set();
    for(let date=new Date(year,0,1,12);date.getFullYear()===year;date.setDate(date.getDate()+1)){
      const d=day(date);
      assert.equal(d.ymd,AlmanacEngine.formatYMD(date));
      assert.equal(d.dow,date.getDay());
      assert.ok(d.lunar.lunarDay>=1&&d.lunar.lunarDay<=d.lunar.monthDays,d.ymd);
      if(d.termInfo.exactTerm)terms.add(d.termInfo.exactTerm.name);
      total++;
    }
    assert.equal(terms.size,24,String(year));
  }
  assert.equal(total,73049);
});
test('节气、节日、农历年和调休按日期区分',()=>{
  assert.equal(day('2027-01-01').caption,'元旦');
  assert.equal(day('2027-02-05').lunarZodiac,'丙午马年');
  assert.equal(day('2027-02-06').lunarZodiac,'丁未羊年');
  assert.equal(day('2027-08-08').caption,'七夕·立秋');
  assert.equal(day('2027-10-08').caption,'重阳·寒露');
  assert.equal(day('2027-12-22').caption,'冬至');
  assert.equal(day('2027-01-31').holiday.work,true);
  assert.equal(day('2027-02-06').holiday.work,false);
  assert.equal(day('2028-01-01').holiday,undefined);
  for(const [year,rest,work] of [[2026,33,6],[2027,29,5]]){
    const rows=[...DayBook.holidays].filter(([s])=>s.startsWith(String(year)));
    assert.equal(rows.filter(([,r])=>!r.work).length,rest);
    assert.equal(rows.filter(([,r])=>r.work).length,work);
  }
});
test('新日期默认不选，圈记按日保存、重读和清除',()=>{
  const b=Ledger.blank(),date='2027-01-01',d=Ledger.day(b,date);
  assert.deepEqual(d.selected,[]);
  const selected=['宜'+d.yi[0].name,'忌'+d.ji[0].name];
  Ledger.record(b,d,selected);
  assert.deepEqual(Ledger.day(b,'2027-01-02').selected,[]);
  const copy=Ledger.check(JSON.parse(JSON.stringify(b)));
  assert.deepEqual(Ledger.day(copy,date).selected,selected);
  assert.ok(Ledger.month(copy,2027,1)[0].dot);
  Ledger.record(copy,d,[]);
  assert.equal(Ledger.day(copy,date).dot,false);
  Ledger.importMark(b,date,'宜祈福|忌动土',false);
  assert.deepEqual(Ledger.day(b,date).selected,['宜祈福','忌动土']);
  assert.ok(Ledger.day(b,date).legacy);
});
test('一次、公历与农历生日正确重复，闰日按月末落日',()=>{
  const yearly=(date,repeat)=>DayBook.note(date,'生日',1,repeat);
  assert.ok(DayBook.occurs(yearly('2026-02-17','lunar'),day('2027-02-06')));
  assert.ok(!DayBook.occurs(yearly('2026-02-17','lunar'),day('2027-02-17')));
  assert.ok(DayBook.occurs(yearly('2026-02-17','solar'),day('2027-02-17')));
  assert.ok(!DayBook.occurs(yearly('2026-02-17','once'),day('2027-02-17')));
  assert.ok(DayBook.occurs(yearly('2024-02-29','solar'),day('2027-02-28')));
  assert.ok(DayBook.occurs(yearly('2025-07-25','lunar'),day('2026-07-14')));
});
test('相册按月匹配，未指定时使用通用照，草稿不影响历页',()=>{
  const b=Ledger.blank();
  b.albums.main.slots={0:'通用',2:'二月'};
  b.albums.main.drafts[3]='未应用';
  for(let i=1;i<=12;i++)assert.equal(Ledger.photo(b,i),i===2?'二月':'通用');
  b.albums.p1=Ledger.album('第二册');
  b.active='p1';
  assert.equal(Ledger.photo(b,2),null);
});
test('无效日期、失效相册与损坏偏好不能进入历册',()=>{
  for(const s of ['2027-02-29','2026-04-31','1900-12-31','2101-01-01'])assert.equal(Ledger.validDate(s),false);
  for(const change of [b=>b.options.volume=101,b=>b.options.low=1,b=>b.active='missing',
    b=>b.notes.push({...DayBook.note('2027-01-01','生日'),album:'missing'}),b=>b.albums.main.slots[13]={}]){
    const b=Ledger.blank();
    change(b);assert.throws(()=>Ledger.check(b));
  }
});
