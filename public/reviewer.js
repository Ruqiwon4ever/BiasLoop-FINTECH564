const ReviewTrial = (() => {
  const storeKey='biasloop.firstVisit.v1';
  let state={done:[],active:null};
  try {
    const saved=JSON.parse(sessionStorage.getItem(storeKey));
    if (Array.isArray(saved?.done)) state=saved;
  } catch {}
  const steps={choose:'Choose an exact copy', consent:'Approve a proposal', claim:'Lock a card for shipping'};
  function save(){try{sessionStorage.setItem(storeKey,JSON.stringify(state));}catch{}}
  function observe(step){
    if (!state.active || !(step in steps) || state.active.steps[step]!=null) return;
    state.active.steps[step]=Math.floor((Date.now()-state.active.start)/1000);
    save(); draw();
  }
  function draw(){
    const current=state.active;
    $('trialForm').hidden=!current;
    $('trialStart').disabled=Boolean(current);
    $('trialProgress').textContent=current?Object.entries(steps).map(([key,label])=>
      label+' · '+(current.steps[key]==null?'pending':current.steps[key]+'s')).join(' / '):
      'Completed observations in this tab: '+state.done.length;
    $('trialResults').innerHTML=state.done.map((r,i)=>'<li><strong>Participant '+(i+1)+'</strong><p>'+
      h(Object.entries(steps).map(([key,label])=>label+' · '+(r.steps[key]==null?'unfinished':r.steps[key]+'s')).join(' / '))+
      '</p><p>'+h(r.answers.join(' · '))+'</p>'+(r.note?'<p>'+h(r.note)+'</p>':'')+'</li>').join('');
  }
  function init(){
    $('trialStart').onclick=()=>{
      state.active={start:Date.now(),steps:{}};
      $('trialForm').reset(); save(); draw();
    };
    $('trialForm').onsubmit=e=>{
      e.preventDefault();
      if (!state.active) return;
      const answers=['trialSignature','trialPhoto','trialDispatch'].map(id=>$(id).value);
      if (answers.some(a=>!a)) return;
      state.done.push({...state.active,answers,note:$('trialNote').value.trim()});
      state.active=null; save(); draw();
    };
    draw();
  }
  return {init,observe};
})();
