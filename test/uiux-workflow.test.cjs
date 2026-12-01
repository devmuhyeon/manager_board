const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../source/js/core.js'),B=require('../source/js/task-board.js'),M=require('../source/html/work/uiux/model.js');
const members=C.MEMBERS;
const source=()=>C.normalize({id:'spec',프로젝트명:'인증키 상세화면 디자인 및 퍼블 요청',요청자:'김재민',요청팀:'고용24대민포털',요청일:'2026-11-16',완료요청일:'2026-11-20',진행상태:'진행중',담당자_디자인:'홍소영',담당자_퍼블:'김무현',작업내용_디자인:'작업시작일자: 2026-11-16\n디자인 전달',작업내용_퍼블:'퍼블 작업중'});
test('원본은 불변이며 담당자별 완료·수정과 실제 완료일을 저장한다',()=>{
 const original=source(),before=JSON.stringify(original.raw);
 assert.doesNotThrow(()=>M.toggle(original,'source-task:디자인',C,B,'김무현'));
 let p=M.toggle(original,'source-task:디자인',C,B,'홍소영');
 assert.equal(M.read(p,C,B).tasks.find(t=>t.role==='디자인').completedOn,C.today());
 assert.equal(M.read(p,C,B).tasks.find(t=>t.role==='퍼블').status,'진행중');
 p=M.toggle(p,'source-task:디자인',C,B,'홍소영');assert.equal(M.read(p,C,B).tasks[0].status,'완료 후 수정');
 assert.equal(JSON.stringify(p.raw),before);assert.equal(JSON.stringify(original.raw),before);
});
test('전체 담당업무 완료 후 주소를 기록하고 운영반영을 최우선 표시한다',()=>{
 let p=source();assert.throws(()=>M.release(p,'development','https://dev.example',C,B,'김무현'),/모두 완료/);
 p=M.toggle(p,'source-task:디자인',C,B,'홍소영');p=M.toggle(p,'source-task:퍼블',C,B,'김무현');
 assert.throws(()=>M.release(p,'production','https://example.com',C,B,'김무현'),/개발 반영/);
 assert.throws(()=>M.release(p,'development','javascript:alert(1)',C,B,'김무현'),/주소/);
 p=M.release(p,'development','https://dev.example',C,B,'김무현');p=M.release(p,'production','https://example.com',C,B,'김무현');
 assert.equal(M.read(p,C,B).status,'운영반영완료');assert.ok(M.read(p,C,B).tasks.every(t=>t.status==='완료'));
 const state={...C.emptyState(),projects:[p]};assert.equal(M.read(C.validateState(JSON.parse(JSON.stringify(state))).projects[0],C,B).release.production.url,'https://example.com');
});
const input=()=>({title:'자체 등록 과업',roles:['디자인','기타'],platforms:['PC','MO'],services:['WK'],requested:'2026-11-23',requestedDue:'2026-11-25',customer:'고용24',assignees:{디자인:['홍소영']},notes:{디자인:'작업 내용'}});
test('자체 등록과 역할 추가, 배정 시 시작일, 디자인 단독 완료를 지원한다',()=>{
 let p=M.save(null,input(),C,B,'홍소영',members);assert.equal(p.workflow.etc,true);assert.equal(p.tasks[0].started,C.today());
 const start=p.tasks[0].started;
 p=M.save(p,{...input(),title:'변경'},C,B,'홍소영',members);assert.equal(p.tasks[0].started,start);
 p=M.toggle(p,p.tasks[0].id,C,B,'홍소영');assert.equal(M.read(p,C,B).complete,true);assert.equal(M.read(p,C,B).status,'완료');
 p=M.release(p,'development','Z:\\산출물\\작업',C,B,'홍소영');assert.equal(M.read(p,C,B).status,'개발반영');
 assert.equal(p.source,'manual');C.validateState({...C.emptyState(),projects:[p]});
});
test('다른 작업자의 상태도 편집하며 댓글은 본인만 수정한다',()=>{
 const original=source();assert.doesNotThrow(()=>M.save(original,{...input(),roles:['디자인','퍼블'],statuses:{디자인:'완료'},assignees:{디자인:['홍소영'],퍼블:['김무현']}},C,B,'김무현',members));
 let p=M.comment(original,{content:'디자인 확인했습니다.'},C,B,'홍소영');const id=M.read(p,C,B).workflow.comments[0].id;
 assert.throws(()=>M.comment(p,{commentId:id,remove:true},C,B,'김무현'),/본인/);
 p=M.comment(p,{commentId:id,content:'수정 확인'},C,B,'홍소영');assert.equal(M.read(p,C,B).workflow.comments[0].content,'수정 확인');
 p=M.comment(p,{commentId:id,remove:true},C,B,'홍소영');assert.equal(M.read(p,C,B).workflow.comments.length,0);
});
test('필터·주소·날짜 검증과 연결 전 샘플 보호',()=>{
 assert.equal(M.match('운영반영완료','진행중'),false);assert.equal(M.match('완료','진행중'),true);assert.equal(M.match('보류','all'),true);
 assert.equal(M.date('2026-02-30'),'');assert.equal(M.date('2026.11.20'),'2026-11-20');assert.equal(M.safeUrl('data:text/html,hello'),'');
 assert.doesNotThrow(()=>M.toggle({...source(),readOnlySample:true},'source-task:퍼블',C,B,'정윤정'));assert.throws(()=>M.toggle(source(),'source-task:퍼블',C,B,''),/로그인/);
});
test('본인 완료 기록은 보존하면서 새 고객 JSON의 다른 작업자·내용·상태를 최신화한다',()=>{
 const original=source();let p=M.toggle(original,'source-task:디자인',C,B,'홍소영');
 p={...p,raw:{...p.raw,담당자_퍼블:'임정규',작업내용_퍼블:'고객이 갱신한 내용',상태_퍼블:'보류'}};
 const current=M.read(p,C,B);assert.equal(current.tasks.find(t=>t.role==='디자인').status,'완료');
 const pub=current.tasks.find(t=>t.role==='퍼블');assert.deepEqual(pub.assignees,['임정규']);assert.equal(pub.notes,'고객이 갱신한 내용');assert.equal(pub.status,'보류');
});
test('완료 후 수정의 공백을 보존해 다른 업무 완료 저장도 검증을 통과한다',()=>{
 const p=source();p.raw.상태_디자인='완료 후 수정';
 const updated=M.toggle(p,'source-task:퍼블',C,B,'김무현');
 assert.equal(M.read(updated,C,B).tasks.find(t=>t.role==='디자인').status,'완료 후 수정');
 C.validateState({...C.emptyState(),projects:[updated]});
 assert.deepEqual(M.period('week','2026-11-23'),{from:'2026-11-23',to:'2026-11-29'});
 assert.deepEqual(M.period('month','2026-11-23'),{from:'2026-11-01',to:'2026-11-30'});
});

test('완료된 카드에서 누구나 공통 반영을 등록하고 다른 담당 업무의 상태를 보존한다',()=>{
 let p=source(),raw=JSON.stringify(p.raw);p=M.toggle(p,'source-task:디자인',C,B,'정윤정');
 assert.throws(()=>M.release(p,'development','https://example.com/design',C,B,'임정규','source-task:디자인'),/모두 완료/);p=M.toggle(p,'source-task:퍼블',C,B,'정윤정');p=M.release(p,'development','https://example.com/design',C,B,'임정규','source-task:디자인');
 p=M.release(p,'production','https://example.com/design-live',C,B,'김무현','source-task:디자인');let view=M.read(p,C,B);assert.equal(view.status,'운영반영완료');assert.equal(view.tasks.find(t=>t.role==='퍼블').status,'완료');assert.equal(view.tasks.find(t=>t.role==='퍼블').release.production.url,'https://example.com/design-live');assert.equal(view.tasks.find(t=>t.role==='디자인').release.production.by,'김무현');
 const loaded=C.validateState(JSON.parse(JSON.stringify({...C.emptyState(),projects:[p]}))).projects[0];p=M.toggle(loaded,'source-task:디자인',C,B,'임정규');view=M.read(p,C,B);assert.equal(view.tasks.find(t=>t.role==='디자인').release.production,undefined);assert.equal(JSON.stringify(p.raw),raw);
});

test('기획·디자인·퍼블은 과업 하나의 반영 주소를 공유한다',()=>{
 let p=source();p=M.toggle(p,'source-task:디자인',C,B,'임정규');p=M.toggle(p,'source-task:퍼블',C,B,'정윤정');p=M.release(p,'development','https://example.com/shared-dev',C,B,'정윤정','source-task:디자인');
 let view=M.read(p,C,B);assert.equal(view.tasks[0].release.development.url,view.tasks[1].release.development.url);
 p=M.release(p,'production','https://example.com/shared-live',C,B,'홍소영','source-task:퍼블');view=M.read(p,C,B);assert.equal(view.tasks[0].release.production.url,view.tasks[1].release.production.url);assert.equal(view.release.production.by,'홍소영');assert.deepEqual(view.workflow.taskReleases,{});C.validateState({...C.emptyState(),projects:[p]});
});

for(const phase of ['진행중','완료','개발반영','운영반영완료'])test(phase+' 단계에서 공통 보류·해제와 저장 복원을 지원한다',()=>{
 let p=source();if(phase!=='진행중'){p=M.toggle(p,'source-task:디자인',C,B,'정윤정');p=M.toggle(p,'source-task:퍼블',C,B,'홍소영');}if(['개발반영','운영반영완료'].includes(phase))p=M.release(p,'development','https://example.com/hold-dev',C,B,'정윤정');if(phase==='운영반영완료')p=M.release(p,'production','https://example.com/hold-live',C,B,'홍소영');
 const raw=JSON.stringify(p.raw),edit=(p,workflowState)=>{const v=M.read(p,C,B);return {...input(),title:v.title,roles:v.requestedRoles,assignees:Object.fromEntries(v.tasks.map(t=>[t.role,t.assignees])),statuses:Object.fromEntries(v.tasks.map(t=>[t.role,t.status])),workflowState};};
 p=M.save(p,edit(p,'보류'),C,B,'임정규',members);let v=M.read(p,C,B);assert.equal(v.status,'보류');assert.equal(v.readyToRelease,false);assert.throws(()=>M.release(p,'development','https://example.com/skip',C,B,'김무현'),/보류/);assert.throws(()=>M.toggle(p,'source-task:퍼블',C,B,'김무현'),/보류/);
 p=C.validateState(JSON.parse(JSON.stringify({...C.emptyState(),projects:[p]}))).projects[0];p=M.save(p,edit(p,'active'),C,B,'김무현',members);v=M.read(p,C,B);assert.equal(v.status,phase);assert.equal(JSON.stringify(p.raw),raw);
});

test('보류 수정은 변경하지 않은 고객 원본의 누락 날짜를 강제로 바꾸지 않는다',()=>{
 const p=source();delete p.raw.요청일;p.requested='';const v=M.read(p,C,B);const saved=M.save(p,{...input(),title:v.title,requested:v.requested,requestedDue:v.requestedDue,roles:v.requestedRoles,assignees:Object.fromEntries(v.tasks.map(t=>[t.role,t.assignees])),workflowState:'보류'},C,B,'김무현',members);assert.equal(M.read(saved,C,B).status,'보류');assert.deepEqual(saved.raw,p.raw);assert.equal(saved.overrides.requested,'');
});
