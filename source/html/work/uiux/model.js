(function(root){
 'use strict';
 const roles=['기획','디자인','퍼블'];
 function date(value){const m=String(value||'').match(/^(\d{4})[-./]?(\d{2})[-./]?(\d{2})$/);if(!m)return '';const iso=m[1]+'-'+m[2]+'-'+m[3],d=new Date(iso+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===iso?iso:'';}
 const done=t=>['완료','운영반영완료'].includes(t.status);
 const safeUrl=value=>{const v=String(value||'').trim();if(/^https?:\/\/[^\s]+$/i.test(v)||/^file:\/\/[^\r\n]+$/i.test(v))return v;if(/^[a-z]:[\\/]/i.test(v))return 'file:///'+v.replace(/\\/g,'/');if(/^\\\\/.test(v))return 'file:'+v.replace(/\\/g,'/');return '';};
 function read(original,C,Board){
  const p=C.effective(original),w=p.workflow||{},raw=p.raw?{...p.raw,...(p.raw.처리결과||p.raw.처리정보||{})}:{},detail=Board.sourceDetails(p);
  const current=p.raw&&w.taskStates&&!w.localTasks?C.normalize(p.raw).tasks:p.tasks;
  const tasks=roles.flatMap(role=>{
   const list=(current||[]).filter(t=>t.role===role||t.id==='source-task:'+role);
   return list.map(t=>{const d=Board.sourceDetails(p,role),local=w.taskStates?w.taskStates[t.id]:original.overrides?.tasks?.find(x=>x.id===t.id);return {...t,...local,role,status:local?.status||C.STATUSES.find(s=>s.replace(/\s/g,'')===String(raw['상태_'+role]||raw['진행상태_'+role]||t.status||'진행중').replace(/\s/g,''))||t.status||'진행중',started:w.starts?.[t.id]||t.started||d.start||(p.sourceAssignments?.[role]||[]).map(x=>x.started).filter(Boolean).sort()[0]||'',notes:local?.notes??t.notes??d.notes??''};});
  });
  const requestedRoles=[...new Set([...(w.roles||String(raw.요청구분||'').split(/[,/·\s]+/).filter(r=>roles.includes(r))),...tasks.map(t=>t.role)])];
  const sourceUrl=(...keys)=>keys.map(key=>safeUrl(typeof raw[key]==='object'?raw[key]?.url:raw[key])).find(Boolean);
  const dev=sourceUrl('개발반영URL','개발배포URL','개발반영','개발배포'),prod=sourceUrl('운영반영URL','운영배포URL','운영반영','운영배포');
  const legacyRelease={};for(const item of Object.values(w.taskReleases||{}))for(const stage of ['development','production'])if(item[stage]&&(!legacyRelease[stage]||String(item[stage].at)>String(legacyRelease[stage].at)))legacyRelease[stage]=item[stage];
  const release={...legacyRelease,...(!w.suppressSourceRelease?{...(dev?{development:{url:dev}}:{}),...(prod?{production:{url:prod}}:{})}:{}),...w.release};
  const complete=requestedRoles.length?requestedRoles.every(role=>tasks.some(t=>t.role===role)&&tasks.filter(t=>t.role===role).every(done)):done(p);
  const stageStatus=release.production||!w.suppressSourceRelease&&p.status==='운영반영완료'?'운영반영완료':release.development?'개발반영':complete?'완료':'진행중';
  const onHold=w.onHold===true||tasks.some(t=>t.status==='보류')||!tasks.length&&p.status==='보류';
  const status=onHold?'보류':tasks.some(t=>t.status==='반려')?'반려':stageStatus;
  const readyToRelease=complete&&tasks.length>0&&!onHold;
  return {...p,workflow:w,tasks:tasks.map(t=>({...t,release})),requestedRoles,release,complete,readyToRelease,status,onHold,stageStatus,title:p.title||detail.title,requester:p.requester||raw.요청자||detail.customer,customer:p.customer||raw.요청팀||detail.customer,requested:p.requested||raw.요청일자||raw.요청일||'',requestedDue:p.requestedDue||detail.requestedDue||'',background:w.background??raw.요청배경??'',requirements:w.requirements??raw.요청사항??raw.요청내용??p.description??'',folder:w.folder??raw.산출물결과폴더??raw.산출물폴더??'',handoff:w.handoff??raw.작성기연동링크??'',links:w.links||[p.link,raw.퍼블링크,raw.작업링크].filter(Boolean).map(url=>({name:'작업 링크',url})),readOnlySample:original.readOnlySample};
 }
 function write(original,values,event,C,actor){
  if(original.readOnlySample)throw Error('연결 전 샘플은 보기 전용입니다. 샘플 검토 모드에서 확인해 주세요.');
  const log={id:C.uid(),date:C.today(),at:new Date().toISOString(),author:actor,kind:event,content:event};
  return original.raw?{...original,overrides:{...original.overrides,...values},logs:[...(original.logs||[]),log]}:{...original,...values,logs:[...(original.logs||[]),log]};
 }
 function toggle(original,taskId,C,Board,actor){
  const p=read(original,C,Board),target=p.tasks.find(t=>t.id===taskId);if(!actor)throw Error('로그인이 필요합니다.');if(!target)throw Error('담당 업무를 찾을 수 없습니다.');
  if(p.onHold)throw Error('수정 화면에서 보류를 해제해 주세요.');
  const reopening=done(target)||Boolean(p.release.production);
  const tasks=p.tasks.map(t=>t.id!==taskId?t:{...t,status:reopening?'완료 후 수정':'완료',progress:100,completedOn:reopening?t.completedOn:C.today()});
  const taskReleases=reopening?{}:{...p.workflow.taskReleases};
  const updated=tasks.find(t=>t.id===taskId),taskStates={...(p.workflow.taskStates||Object.fromEntries((original.overrides?.tasks||[]).map(t=>[t.id,{status:t.status,progress:t.progress,completedOn:t.completedOn}]))),[taskId]:{status:updated.status,progress:updated.progress,completedOn:updated.completedOn}};
  return write(original,{tasks,workflow:{...p.workflow,taskStates,taskReleases,...(reopening?{release:{},suppressSourceRelease:true}:{})}},target.role+' '+(reopening?'수정 처리':'완료 처리'),C,actor);
 }
 function release(original,stage,url,C,Board,actor,taskId){
  const p=read(original,C,Board);if(!actor)throw Error('로그인이 필요합니다.');const task=taskId?p.tasks.find(t=>t.id===taskId):null;
  if(taskId&&!task)throw Error('담당 업무를 찾을 수 없습니다.');
  if(p.onHold)throw Error('보류를 해제한 후 반영해 주세요.');
  if(!p.readyToRelease||task&&!done(task))throw Error('담당 업무가 모두 완료된 후 반영할 수 있습니다.');
  if(p.release.production)throw Error('운영반영 완료 후에는 수정 화면에서 상태를 변경해 주세요.');
  if(!['development','production'].includes(stage)||!safeUrl(url))throw Error('올바른 반영 주소를 입력해 주세요.');
  const current=p.release;if(stage==='production'&&!current.development)throw Error('개발 반영 후 운영 반영해 주세요.');
  const entry={url:safeUrl(url),by:actor,at:new Date().toISOString()},workflow={...p.workflow,taskReleases:{},release:{...Object.fromEntries(Object.entries(current).filter(([,r])=>typeof r.by==='string'&&Number.isFinite(Date.parse(r.at)))),[stage]:entry}};
  return write(original,{workflow},(task?task.role+' ':'')+(stage==='development'?'개발 반영':'운영 반영 완료')+' · '+safeUrl(url),C,actor);
 }
 function save(original,input,C,Board,actor,members){
  const title=String(input.title||'').trim();if(!title)throw Error('요청명을 입력해 주세요.');
  const selected=[...new Set(input.roles||[])];if(!selected.length||selected.some(r=>![...roles,'기타'].includes(r)))throw Error('요청구분을 선택해 주세요.');
  if(!(input.platforms||[]).length||input.platforms.some(x=>!['PC','MO'].includes(x)))throw Error('사용대상을 선택해 주세요.');
  const p=original?read(original,C,Board):{workflow:{},tasks:[]};
  const datesChanged=!original||input.requested!==p.requested||input.requestedDue!==p.requestedDue;
  if(datesChanged&&(!date(input.requested)||!date(input.requestedDue)||input.requested>input.requestedDue))throw Error('요청일과 완료요청일을 확인해 주세요.');
  const requested=selected.filter(r=>roles.includes(r)),starts={...(p.workflow.starts||{})};
  const tasks=requested.map(role=>{
   const previous=p.tasks.find(t=>t.role===role),names=[...new Set(input.assignees?.[role]||[])];
   if(names.some(n=>!members.some(m=>m.name===n)&&!previous?.assignees.includes(n)))throw Error('등록된 작업자를 선택해 주세요.');
   const id=previous?.id||(original?.raw?'source-task:'+role:C.uid());
   if(names.some(n=>!previous?.assignees.includes(n)))starts[id]=C.today();
   const status=input.statuses?.[role]||previous?.status||'진행중';
   if(!C.STATUSES.includes(status))throw Error('진행상태를 확인해 주세요.');
   if(status==='운영반영완료'&&previous?.status!==status)throw Error('운영반영은 개발반영 이후 운영반영 버튼으로 처리해 주세요.');
   if(!actor)throw Error('로그인이 필요합니다.');

   return {...previous,id,role,assignees:names,status,progress:done({status})?100:previous?.progress||0,completedOn:done({status})?(previous?.completedOn||C.today()):previous?.completedOn,due:input.requestedDue,notes:String(input.notes?.[role]||''),started:starts[id]||previous?.started||''};
  });
  // UI·UX task status can be changed by any logged-in teammate.
  const workflow={...p.workflow,localTasks:true,roles:requested,etc:selected.includes('기타'),platforms:input.platforms,services:input.services||[],background:String(input.background||''),requirements:String(input.requirements||''),folder:String(input.folder||''),handoff:String(input.handoff||''),starts,links:input.links||[],attachments:input.attachments||p.workflow.attachments||[]};
  if(input.workflowState!==undefined){if(!['active','보류'].includes(input.workflowState))throw Error('처리 상태를 확인해 주세요.');workflow.onHold=input.workflowState==='보류';}
  const reopened=p.tasks.some(old=>done(old)&&tasks.some(t=>t.id===old.id&&!done(t)&&t.status!=='보류'));if(reopened){workflow.release={};workflow.taskReleases={};workflow.suppressSourceRelease=true;}
  // Explicit assignment edits are local; progress-only actions continue reading fresh customer assignments.
  delete workflow.taskStates;
  const values={title,requester:String(input.requester||actor),customer:String(input.customer||''),requested:input.requested,requestedDue:input.requestedDue,tasks,workflow,description:workflow.requirements,taskCategory:'UI',platform:input.platforms.length===2?'PC&MO':input.platforms[0],assignees:tasks.flatMap(t=>t.assignees),status:'진행중'};
  if(!original)return {...values,id:C.uid(),source:'manual',logs:[{id:C.uid(),date:C.today(),at:new Date().toISOString(),author:actor,kind:'자체 등록',content:'자체 등록'}]};
  return write(original,values,workflow.onHold&&!p.workflow.onHold?'보류 처리':!workflow.onHold&&p.workflow.onHold?'보류 해제':'과업 정보 수정',C,actor);
 }
 function comment(original,input,C,Board,actor){
  const p=read(original,C,Board),comments=[...(p.workflow.comments||[])],index=comments.findIndex(c=>c.id===input.commentId);
  if(input.commentId){if(index<0||comments[index].author!==actor)throw Error('본인 댓글만 수정·삭제할 수 있습니다.');if(input.remove)comments.splice(index,1);else comments[index]={...comments[index],content:String(input.content||'').trim(),editedAt:new Date().toISOString()};}
  else comments.push({id:C.uid(),author:actor,at:new Date().toISOString(),content:String(input.content||'').trim()});
  if(comments.some(c=>!c.content||c.content.length>5000))throw Error('댓글은 1~5000자로 입력해 주세요.');
  return write(original,{workflow:{...p.workflow,comments}},input.remove?'댓글 삭제':input.commentId?'댓글 수정':'댓글 등록',C,actor);
 }
 function match(status,filter){return filter==='all'||filter==='진행중'&&!['운영반영완료','보류','반려'].includes(status)||status===filter;}
 function period(mode,today){const start=new Date(today+'T00:00:00Z'),end=new Date(start);if(mode==='month'){start.setUTCDate(1);end.setUTCMonth(end.getUTCMonth()+1,0);}else{start.setUTCDate(start.getUTCDate()-((start.getUTCDay()+6)%7));end.setTime(start.getTime());end.setUTCDate(end.getUTCDate()+6);}return {from:start.toISOString().slice(0,10),to:end.toISOString().slice(0,10)};}
 function validate(w){
  if(w===undefined)return;
  if(!w||typeof w!=='object'||Array.isArray(w))throw Error('UI·UX 저장 자료를 확인해 주세요.');
  if(w.onHold!==undefined&&typeof w.onHold!=='boolean')throw Error('보류 상태 형식이 올바르지 않습니다.');
  for(const key of ['roles','platforms','services','links','comments','attachments'])if(w[key]!==undefined&&!Array.isArray(w[key]))throw Error('UI·UX 목록 형식이 올바르지 않습니다.');
  for(const key of ['starts','release','taskStates','taskReleases'])if(w[key]!==undefined&&(!w[key]||typeof w[key]!=='object'||Array.isArray(w[key])))throw Error('UI·UX 상태 형식이 올바르지 않습니다.');
  if(Object.values(w.starts||{}).some(v=>!date(v))||Object.values(w.taskStates||{}).some(t=>!t||!['접수','진행중','완료','완료 후 수정','운영반영완료','보류','예정','대기','검토중','반려'].includes(t.status)))throw Error('작업 시작일 또는 상태가 올바르지 않습니다.');
  if(w.roles?.some(r=>!roles.includes(r))||w.links?.some(l=>typeof l.name!=='string'||!safeUrl(l.url))||w.comments?.some(c=>typeof c.id!=='string'||typeof c.author!=='string'||typeof c.content!=='string'||!c.content.trim()||!Number.isFinite(Date.parse(c.at))))throw Error('UI·UX 과업 자료가 올바르지 않습니다.');
  const releases=[w.release||{},...Object.values(w.taskReleases||{})];if(releases.some(r=>!r||typeof r!=='object'||Array.isArray(r)))throw Error('반영 이력이 올바르지 않습니다.');
  for(const release of releases)for(const stage of ['development','production'])if(release?.[stage]&&(!safeUrl(release[stage].url)||typeof release[stage].by!=='string'||!Number.isFinite(Date.parse(release[stage].at))))throw Error('반영 이력이 올바르지 않습니다.');
 }
 const api={roles,date,done,safeUrl,read,write,toggle,release,save,comment,match,period,validate};
 if(typeof module!=='undefined')module.exports=api;else root.BoardUIUXModel=api;
})(typeof window!=='undefined'?window:globalThis);
