const test=require('node:test'),assert=require('node:assert/strict'),C=require('./core-fixture.cjs'),P=require('./people-fixture.cjs'),Calendar=require('../source/js/briefing-calendar.js');
test('달력은 본인 참여 프로젝트 전체 기간과 본인 메모 기간만 표시한다',()=>{
 const state={projects:[{id:'p',title:'공동',tasks:[{id:'a',assignees:['본인'],started:'2026-10-30',due:'2026-11-03',status:'진행중'},{id:'b',assignees:['동료'],started:'2026-11-01',due:'2026-11-10',status:'진행중'}]},{id:'other',title:'다른 프로젝트',assignees:['동료'],started:'2026-11-01',due:'2026-11-02'}],personal:{본인:[{id:'m',title:'내 메모',date:'2026-11-02',endDate:'2026-11-05'},{id:'none',title:'무날짜'}],동료:[{id:'secret',title:'타인',date:'2026-11-02'}]}};
 const events=Calendar.events(state,'본인',C);assert.deepEqual(events.map(e=>e.id),['p','m']);assert.equal(events[0].start,'2026-10-30');assert.equal(events[0].end,'2026-11-10');assert.equal(events[1].end,'2026-11-05');
 assert.equal(Calendar.shift('2026-12',1),'2027-01');assert.equal(Calendar.shift('2026-01',-1),'2025-12');
});
test('메모 기간 저장과 역전 기간 검증 및 주간 일정 겹침을 처리한다',()=>{
 const state=P.upgrade({...C.sampleState(),projects:[]});
 const saved=P.savePersonal(state,'김무현',{title:'검토',date:'2026-11-01',endDate:'2026-11-12'});
 assert.equal(saved.personal['김무현'][0].endDate,'2026-11-12');assert.equal(P.schedule(saved,'김무현',{start:'2026-11-09',end:'2026-11-15'}).length,1);
 assert.throws(()=>P.savePersonal(state,'김무현',{title:'역전',date:'2026-11-05',endDate:'2026-11-01'}));
 assert.throws(()=>P.savePersonal(state,'김무현',{title:'종료만',endDate:'2026-11-01'}));
});
test('기간 막대는 하루씩 반복하지 않고 주 경계에서만 나눈다',()=>{
 const days=Calendar.weeks('2026-11')[1],e={id:'a',start:'2026-11-01',end:'2026-11-15'};
 const packed=Calendar.segments([e],days);assert.equal(packed.visible.length,1);assert.equal(packed.visible[0].span,7);assert.equal(packed.visible[0].continuesBefore,true);assert.equal(packed.visible[0].continuesAfter,true);
 const crowded=Calendar.segments([e,{...e,id:'b'},{...e,id:'c'}],days);assert.equal(crowded.visible.length,2);assert.equal(crowded.overflow.length,1);
 assert.equal(Calendar.weeks('2026-02').flat().length,28);
});

test('월간·주간 달력은 일요일부터 토요일까지 날짜가 연속된다',()=>{
 const Leave=require('../source/js/leave-calendar.js');
 for(let year=2024;year<=2030;year++)for(let month=1;month<=12;month++){
  const value=year+'-'+String(month).padStart(2,'0'),weeks=Calendar.weeks(value);
  for(const days of weeks){
   assert.equal(new Date(days[0]+'T00:00:00Z').getUTCDay(),0);
   assert.equal(new Date(days[6]+'T00:00:00Z').getUTCDay(),6);
   assert.equal((Date.parse(days[6])-Date.parse(days[0]))/86400000,6);
   for(const date of days)assert.deepEqual(Leave.week(date),days);
  }
  const dates=weeks.flat().filter(date=>date.startsWith(value));
  assert.equal(dates.length,new Date(Date.UTC(year,month,0)).getUTCDate());
 }
 assert.deepEqual(Leave.week('2026-11-29'),['2026-11-29','2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05']);
});
