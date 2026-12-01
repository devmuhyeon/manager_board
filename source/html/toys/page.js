(function(root){
 'use strict';
 const Model=typeof module!=='undefined'?require('./model.js'):root.BoardToys;
 const Meals=typeof module!=='undefined'?require('./meal.js'):root.BoardMeals;
 const items={toyVote:{title:'투표'},toyWheel:{title:'돌림판'},toyMeal:{title:'오늘의 식사추천'}};
 const colors=['#cbd5fa','#facdde','#c3e8d7','#fbe0ac','#dcd0f2','#bde4ef'];
 function render({page,esc,state,user,button,Icons,admin=false,ui={},D,displayProfile=p=>p,onlinePeople=[],memberOrder=state.members||[]}){
  const data=state.toys||Model.initial(),item=items[page];if(!item)throw Error('제거되었거나 지원하지 않는 메뉴입니다.');
  const submit=(title)=>'<button class="primary" type="submit">'+title+'</button>';
  const form=(kind,content)=>'<form class="toy-form" data-toy-form="'+kind+'">'+content+'</form>';
  const area=(label,name,value,help)=>'<label class="toy-field"><span>'+label+'</span><textarea name="'+name+'" rows="5" maxlength="500" required>'+esc(value)+'</textarea><small>'+help+'</small></label>';
  const header=(name,note)=>'<div class="toy-panel-head"><strong>'+name+'</strong><small>'+note+'</small></div>';
  const btn=(action,title,extra='')=>button('toy',title,'','data-toy-action="'+action+'" '+extra);
  let body='';
  if(page==='toyVote'){
   body='<div class="toy-layout"><section class="toy-panel">'+header('새 투표','선택지 2~12개')+form('pollCreate','<label class="toy-field"><span>무엇을 정할까요?</span><input name="title" maxlength="120" placeholder="오늘 점심 메뉴는?" required></label>'+area('선택지','options','한식\n중식\n일식','한 줄에 하나씩 입력하세요.')+submit('투표 만들기'))+'</section><section class="toy-panel">'+header('진행 중인 투표와 결과',data.polls.length+'개')+'<div class="toy-polls">'+(data.polls.map(p=>{
    const total=Object.keys(p.ballots).length,mine=Object.hasOwn(p.ballots,user.name)?p.ballots[user.name]:-1,can=p.author===user.name||admin;
    return '<article class="toy-poll"><div class="toy-poll-head"><strong>'+esc(p.title)+'</strong><span class="toy-badge">'+(p.closed?'마감':'진행 중')+'</span></div><small>'+esc(p.author)+' · '+total+'명 참여 · 한 사람 한 표</small><div class="toy-options">'+p.options.map((label,i)=>{const count=Object.values(p.ballots).filter(v=>v===i).length,pct=total?Math.round(count/total*100):0;return '<button type="button" data-action="toy" data-toy-action="pollVote" data-id="'+esc(p.id)+'" data-index="'+i+'" class="toy-option'+(mine===i?' is-selected':'')+'" aria-pressed="'+(mine===i)+'" '+(p.closed?'disabled':'')+'><span class="toy-option-fill" style="width:'+pct+'%"></span><span>'+esc(label)+(mine===i?' · 내 선택':'')+'</span><small>'+count+'표 · '+pct+'%</small></button>';}).join('')+'</div><div class="toy-poll-foot"><small>'+(p.closed?'투표가 종료되었습니다.':'다른 항목을 누르면 내 투표가 변경됩니다.')+'</small>'+(can?'<div>'+btn('pollClose',p.closed?'다시 열기':'마감','data-id="'+esc(p.id)+'"')+btn('pollDelete',Icons.arrow('trash'),'data-id="'+esc(p.id)+'" aria-label="투표 삭제"')+'</div>':'')+'</div></article>';
   }).join('')||'<p class="toy-empty">아직 투표가 없습니다. 첫 투표를 만들어보세요.</p>')+'</div></section></div>';
  }else if(page==='toyMeal'){
   body=Meals.render({esc,query:ui.mealQuery||'',selectedId:ui.mealId||'',button});
  }else{
   const w=data.wheel,options=w?.options||['한식','중식','일식','분식'],n=options.length,segment=360/n,angle=w?360-(w.index+.5)*segment:0;
   body='<div class="toy-layout"><section class="toy-panel">'+header('돌림판 설정','선택지마다 같은 확률')+form('wheelSpin',area('선택지','options',options.join('\n'),'2~12개, 한 줄에 하나씩. 같은 항목을 추가하면 확률이 높아집니다.')+submit('돌림판 돌리기'))+'<div class="toy-rules"><strong>최근 추첨</strong><ol class="toy-wheel-history">'+(w?.history||[]).map((v,i)=>'<li><small>'+(i===0?'최근':i+1+'회 전')+'</small>'+esc(v)+'</li>').join('')+'</ol></div></section><section class="toy-panel">'+header('돌림판','포인터가 가리키는 항목이 당첨')+'<div class="toy-wheel-stage"><span class="toy-wheel-pointer" aria-hidden="true"></span><div class="toy-wheel'+(ui.spin?' is-spinning':'')+'" style="--toy-angle:'+angle+'deg;background:conic-gradient('+options.map((_,i)=>colors[i%colors.length]+' '+i*segment+'deg '+(i+1)*segment+'deg').join(',')+')">'+options.map((v,i)=>'<span style="transform:rotate('+(i+.5)*segment+'deg) translateY(-108px) rotate('+(-(i+.5)*segment-angle)+'deg)">'+esc(v)+'</span>').join('')+'<span class="toy-wheel-hub" aria-hidden="true"></span></div></div><div class="toy-result" role="status">'+(w?'당첨 <strong>'+esc(options[w.index])+'</strong>':'선택지를 입력하고 돌려보세요')+'</div></section></div>';
  }
  return '<section class="toy-page" data-toy-page="'+page+'" aria-label="'+item.title+'"><div class="toy-page-bar"><strong>'+item.title+'</strong><small>'+ (page==='toyMeal'?'공식 공개 자료를 로컬에 보관 · 인터넷 연결 없이 추천':'참여 내역·게임 결과는 내용 저장 시 공용 저장 폴더에 보관됩니다.')+'</small></div><p id="toyError" class="error" role="alert"></p>'+body+'</section>';
 }
 function rememberDrafts(container){return [...(container?.querySelectorAll?.('[data-toy-form]')||[])].map(form=>({kind:form.dataset.toyForm,fields:[...form.querySelectorAll('input:not([type="hidden"]),textarea')].map(el=>({name:el.name,value:el.value}))}));}
 function restoreDrafts(container,drafts){for(const draft of drafts)for(const el of container?.querySelectorAll?.('[data-toy-form="'+draft.kind+'"] input:not([type="hidden"]),[data-toy-form="'+draft.kind+'"] textarea')||[]){const field=draft.fields.find(f=>f.name===el.name);if(field)el.value=field.value;}}
 const api={Model,Meals,items,render,rememberDrafts,restoreDrafts};if(typeof module!=='undefined')module.exports=api;else(root.BoardFeaturePages??={}).toys=api;
})(typeof window!=='undefined'?window:globalThis);
