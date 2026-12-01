(function(root){
 'use strict';
 const Icons=typeof module!=='undefined'?require('./arrow-icons.js'):root.BoardArrowIcons;
 function schedule(state,user,C,P){
  const range=P.weekRanges(),end=range[1].end,items=[];
  for(const memo of state.personal?.[user.name]||[])if(memo.date&&memo.date<=end&&(memo.endDate||memo.date)>=range[0].start)items.push({id:'memo:'+memo.id,title:memo.title,date:memo.date,end:memo.endDate,time:memo.time,kind:'개인 일정',done:memo.done});
  for(const raw of state.projects){if(state.hiddenProjects?.includes(raw.id))continue;const p=C.effective(raw);if(p.assignees.includes(user.name)&&p.due&&!C.isComplete(p.status))items.push({id:'project:'+p.id,projectId:p.id,title:p.title,date:p.due,kind:'프로젝트 마감',done:false});}
  return items.sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||''));
 }
 function progressTable(rows,{state,C,P,esc}){
  const body=rows.map(p=>'<tr><td><strong class="home-progress-title" title="'+esc(p.title)+'">'+esc(p.title)+'</strong></td><td>'+esc(p.requester||'미지정')+'<small>'+esc(p.customer||'')+'</small></td><td>'+esc(P.orderNames(state,p.assignees||[]).join(', ')||'미배정')+'</td><td><span class="home-progress-status">'+esc(p.status)+'</span></td><td><time class="'+(p.due&&p.due<C.today()?'is-overdue':'')+'">'+esc(p.due||'미정')+'</time></td></tr>').join('');
  return '<div class="home-progress-scroll" tabindex="0" role="region" aria-label="진행 중인 과업 목록"><table class="home-progress-table"><caption class="sr-only">진행 중인 과업 요약</caption><thead><tr>'+['과업','고객','담당자','진행상태','마감일'].map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+(body||'<tr><td colspan="5" class="empty">진행 중인 과업이 없습니다.</td></tr>')+'</tbody></table></div>';
 }
 function render({state,user,C,P,B,N,esc,button,hint,weekBlocks,leaveItems,calendar=''}){
  const rows=state.projects.filter(p=>!state.hiddenProjects?.includes(p.id)).map(C.effective).filter(p=>!C.isComplete(p.status)),posts=B.list(state,user.name,user.team),items=schedule(state,user,C,P);
  const compare=P.nameComparator(state);
  const leaves=state.leaves.filter(l=>l.end>=C.today()).sort((a,b)=>a.start.localeCompare(b.start)||compare(a.owner,b.owner));
  const head=(title,action,page)=>'<div class="sectionhead"><h2>'+title+'</h2>'+button('page',action,'home-detail-button','data-page="'+page+'"')+'</div>';
  return '<div class="home-panels briefing-panels">'+calendar+'<div class="briefing-schedules">'
   +'<section class="card" data-home-section="schedule">'+head('나의 일정','전체 일정 '+Icons.arrow('right'),'schedule')+'<div class="briefing-agenda-slot"><div class="agenda-list briefing-agenda" tabindex="0" role="region" aria-label="나의 일정 목록">'+(items.map(i=>'<article class="agenda-item"><div><small>'+esc(i.kind)+' · '+esc(i.date)+(i.end&&i.end!==i.date?' ~ '+esc(i.end):'')+' '+esc(i.time||'')+'</small>'+(i.projectId?button('boardDetail',esc(i.title),'project-button','data-id="'+esc(i.projectId)+'"'):'<strong>'+esc(i.title)+'</strong>')+'</div>'+weekBlocks(i.date,i.done)+'</article>').join('')||hint(user.avatar,'등록된 나의 일정이 없어요','개인 메모에 기간을 지정하면 달력과 함께 표시됩니다.'))+'</div></div></section>'
   +'<section class="card" data-home-section="leaves">'+head('휴가일정','전체 휴가 '+Icons.arrow('right'),'leaves')+'<div class="briefing-agenda-slot"><div class="agenda-list briefing-agenda" tabindex="0" role="region" aria-label="휴가일정 목록">'+leaveItems(leaves)+'</div></div></section></div>'
   +'<section class="card style-work-panel" data-home-section="progress">'+head('진행 중인 과업','전체 업무 '+Icons.arrow('right'),'work')+'<div class="briefing-progress-scroll">'+progressTable(rows,{state,C,P,esc})+'</div>'+'</section>'
   +'<section class="card briefing-news" data-home-section="team">'+head('게시판','전체 게시판 '+Icons.arrow('right'),'board')+'<div class="briefing-posts">'+(posts.map(p=>'<article class="home-board-row"><span class="origin-label">'+esc(B.typeOf(p))+'</span><h3 title="'+esc(p.title)+'">'+esc(p.title)+'</h3><small class="home-board-author">'+esc(p.author)+'</small><time class="home-board-date" datetime="'+esc(p.updatedAt.slice(0,10))+'">'+esc(p.updatedAt.slice(0,10))+'</time></article>').join('')||hint(user.avatar,'첫 소식을 남겨보세요','게시판에서 소식을 공유할 수 있어요.'))+'</div></section>'+'</div>';
 }
 const api={schedule,render};if(typeof module!=='undefined')module.exports=api;else root.BoardBriefingDashboard=api;
})(typeof window!=='undefined'?window:globalThis);
