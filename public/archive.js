'use strict';
const Shelf = (() => {
  let groups = [], chosenGroup = 'triples', currentCard = null;
  const members = new Map(), references = new Map(), claimByName = new Map();
  const normalize = s => String(s || '').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const esc = text => h(text);
  let shelves = {};
  try { shelves = JSON.parse(localStorage.getItem('biasloop.binders.v1')) || {}; } catch {}
  function memberKey(group, member) { return group.slug + '/' + member.slug; }
  function locationMember() { return members.get(location.hash.replace(/^#member\//, '')); }
  function route() {
    const m = locationMember();
    if (m) {
      showTab('catalog'); chosenGroup = m.group.slug;
      $('directory').hidden = true; $('demodesk').hidden = true; $('memberProfile').hidden = false;
      $('cover').hidden = true;
      drawProfile(m); $('memberProfile').focus({preventScroll:true});
      $('workspace').scrollIntoView({block:'start'});
    } else {
      $('directory').hidden = false; $('demodesk').hidden = false; $('memberProfile').hidden = true;
      if (!$('catalog').hidden) $('cover').hidden = false;
      drawDirectory();
    }
  }
  function home() {
    if (location.hash.startsWith('#member/')) history.pushState(null,'','#catalog');
    route();
  }
  function referenceFor(id) { return claimByName.get(normalize(M.members[id - 1])); }
  function img(url, alt, eager=false) {
    return '<img loading="'+(eager?'eager':'lazy')+'" decoding="async" referrerpolicy="no-referrer" src="'+esc(url.local)+'" data-original="'+esc(url.remote)+'" alt="'+esc(alt)+'">';
  }
  function asset(m, c) {
    return c ? {local:'reference/'+c.id+'.webp',remote:c.image} :
      m.portrait ? {local:'reference/'+m.group.slug+'-'+m.slug+'.webp',remote:m.portrait} : asset(m,m.cards[0]);
  }
  function front(m,c,eager=false) { return img(asset(m,c),m.name+' · '+c.album+' · '+c.variant,eager); }
  function readableNumber(m) { return m.number?'S'+String(m.number).padStart(2,'0'):''; }
  function drawDirectory() {
    const query = normalize($('memberSearch').value), group = groups.find(g=>g.slug===chosenGroup);
    if (!group) return;
    $('groupPills').innerHTML=groups.map(g=>'<button type="button" data-group="'+g.slug+'" aria-pressed="'+(!query&&g===group)+'">'+esc(g.name)+' <small>'+g.members.length+'</small></button>').join('');
    const found=query?Array.from(members.values()).filter(m=>[m.name,m.korean,m.group.name,readableNumber(m),m.number?'S'+m.number:''].some(v=>normalize(v).includes(query))):group.members;
    $('directoryTitle').textContent=query?'Search results · '+found.length:group.name+' · '+found.length+' members';
    $('groupSource').hidden=!!query;$('groupSource').href=group.source;
    $('memberGrid').innerHTML=found.map(m=>'<a class="artist-tile" href="#member/'+memberKey(m.group,m)+'"><div class="artist-photo">'+img(asset(m),m.name+' · '+m.group.name)+(m.number?'<b class="idlabel">'+readableNumber(m)+'</b>':'')+'</div><div class="artist-label"><strong>'+esc(m.name)+'</strong><small>'+esc(m.group.name)+' · '+m.cards.length+' items</small></div></a>').join('')||'<p class="empty">No matching member. Try a group, stage name or S-number.</p>';
  }
  function drawProfile(m) {
    const albums=[...new Set(m.cards.map(c=>c.album))];
    $('memberProfile').innerHTML='<a class="backdir" href="#catalog">← '+esc(m.group.name)+' members</a><div class="artist-heading"><div class="artist-avatar">'+img(asset(m),m.name,true)+'</div><div><p class="eyebrow">'+esc(m.group.name)+(m.number?' / '+readableNumber(m):'')+'</p><h2>'+esc(m.name)+'</h2><p>'+esc(m.korean)+' · '+m.cards.length+' catalog items</p><a href="'+esc(m.profile)+'" target="_blank" rel="noreferrer">Member source ↗</a></div></div>'+
    albums.map(album=>'<section class="release-block"><h3>'+esc(album)+'</h3><div class="release-grid">'+m.cards.filter(c=>c.album===album).map(c=>'<button class="release-card" data-ref="'+c.id+'"><span class="release-front">'+front(m,c)+'</span><strong>'+esc(c.kind)+'</strong><small>'+esc(c.variant)+'</small></button>').join('')+'</div></section>').join('');
  }
  function binder() {
    const key=roles[role];
    if (!shelves[key]) shelves[key]={own:[],want:[]};
    return shelves[key];
  }
  function openRef(id){
    const ref=references.get(id);if(!ref)return;
    currentCard=id;
    const {m,c}=ref, collector=role>=0&&role<6;
    const issued=Array.from(claimByName.values()).find(x=>x.claim&&x.c.id===id);
    const bucket=collector?binder():{own:[],want:[]};
    $('albumContent').innerHTML='<div class="detail"><figure class="front album-front">'+front(m,c,true)+'</figure><div class="detailtext"><p class="eyebrow">'+esc(m.group.name)+' / '+esc(m.name)+'</p><h2 id="albumName">'+esc(c.album)+'</h2><p>'+esc(c.kind)+'</p><p>'+esc(c.variant)+'</p><a href="'+esc(c.source)+'" target="_blank" rel="noreferrer">View catalog record ↗</a>'+
      (collector?'<div class="actions"><button data-list="own" aria-pressed="'+bucket.own.includes(id)+'">'+(bucket.own.includes(id)?'Remove from owned list':'Save to owned list')+'</button><button data-list="want" aria-pressed="'+bucket.want.includes(id)+'">'+(bucket.want.includes(id)?'Remove from wanted list':'Save to wanted list')+'</button></div><p class="minor">Saved to '+esc(roles[role])+'’s binder on this device.</p>':'')+
      (issued?'<button class="primary" data-open-issued="'+issued.claim+'">Review exchange claim #'+String(issued.claim).padStart(3,'0')+'</button>':'<p class="minor">Catalog reference. No issued claim in this exchange batch.</p>')+'</div></div>';
    if(!$('albumDialog').open) $('albumDialog').showModal();
  }
  function toggleList(kind) {
    if(role<0||role>5||!currentCard||!['own','want'].includes(kind))return;
    const b=binder(), list=b[kind];
    b[kind]=list.includes(currentCard)?list.filter(id=>id!==currentCard):[...list,currentCard];
    try {localStorage.setItem('biasloop.binders.v1',JSON.stringify(shelves));} catch {}
    openRef(currentCard);drawExchange();
  }
  function compact(id,label){
    const r=referenceFor(id);
    if(!r)return '<div class="pair-item"><small>'+esc(label)+'</small><strong>'+esc(M.members[id-1]||'No card')+'</strong></div>';
    const {m,c}=r,claim=cards.find(x=>x.id===id);
    return '<button class="pair-item" '+(claim?'data-ex-claim="'+id+'"':'data-ref="'+c.id+'"')+'><span class="pair-img">'+front(m,c)+'</span><span><small>'+esc(label)+'</small><strong>'+esc(m.name)+'</strong><span>'+esc(c.album)+'</span><span class="serial">'+(claim?'Claim #'+String(id).padStart(3,'0'):'Outside this batch')+'</span></span></button>';
  }
  function swapLine(c,next,approved) {
    return '<div class="trade-line"><div class="trade-label"><strong>'+esc(M.aliases[c.owner])+'</strong><span class="'+(approved?'ok':'minor')+'">'+(approved?'Approved':'Pending')+'</span></div><div class="trade-pics">'+compact(c.id,'Gives')+'<span aria-hidden="true">→</span>'+compact(next.id,'Receives')+'</div></div>';
  }
  function drawExchange(){
    if(!groups.length)return;
    const own=cards.find(c=>c.owner===role), wanted=wishes[role];
    $('visualPair').innerHTML=own&&Number.isInteger(wanted)?'<div class="trade-pics">'+compact(own.id,'My holding · '+M.states[own.status])+'<span aria-hidden="true">→</span>'+compact(wanted+1,'My wanted card')+'</div>':'';
    const b=role>=0&&role<6?binder():{own:[],want:[]};
    $('binderRows').innerHTML=['own','want'].map(k=>'<div><h3>'+(k==='own'?'Owned list':'Wanted list')+'</h3><div class="binder-grid">'+b[k].filter(id=>references.has(id)).map(id=>{const {m,c}=references.get(id);return '<button data-ref="'+id+'">'+front(m,c)+'<strong>'+esc(m.name)+'</strong><small>'+esc(c.album)+'</small></button>';}).join('')+'</div>'+(!b[k].length?'<p class="minor">Save a card from a member’s album page.</p>':'')+'</div>').join('');
  }
  async function init(){
    document.addEventListener('error',e=>{const el=e.target;if(el.tagName==='IMG'&&el.dataset.original&&el.getAttribute('src')!==el.dataset.original)el.src=el.dataset.original;},true);
    $('memberSearch').oninput=drawDirectory;
    $('groupPills').onclick=e=>{const b=e.target.closest('[data-group]');if(b){chosenGroup=b.dataset.group;$('memberSearch').value='';drawDirectory();}};
    document.querySelector('main').addEventListener('click',e=>{
      const ref=e.target.closest('[data-ref]'), claim=e.target.closest('[data-ex-claim]'), issued=e.target.closest('[data-open-issued]'), list=e.target.closest('[data-list]');
      if(ref)openRef(ref.dataset.ref);else if(claim)openCard(+claim.dataset.exClaim);
      else if(issued){$('albumDialog').close();openCard(+issued.dataset.openIssued);}else if(list)toggleList(list.dataset.list);
    });
    $('closeAlbum').onclick=()=>$('albumDialog').close();
    $('albumDialog').onclick=e=>{if(e.target===$('albumDialog'))$('albumDialog').close();};
    window.addEventListener('hashchange',()=>{if(location.hash==='#catalog')showTab('catalog');route();});
    try{
      const response=await fetch('archive-data.json');if(!response.ok)throw Error('Archive not found');
      groups=await response.json();
      for(const g of groups)for(const m of g.members){m.group=g;members.set(memberKey(g,m),m);for(const c of m.cards)references.set(c.id,{m,c});
        if(g.slug==='triples'){const id=M.members.findIndex(n=>normalize(n)===normalize(m.name))+1;
          if(id){const c=m.cards.find(x=>x.demo)||m.cards[0];claimByName.set(normalize(m.name),{m,c,claim:id<=6?id:null});}}
      }
      $('credits').insertAdjacentHTML('beforeend','<p>Member portraits and album-item previews are linked to their Bias Room catalog records. Collection imagery belongs to its respective artists, labels and contributors. Open an item for its source and edition.</p>');
      route();render();
    }catch{ $('memberGrid').innerHTML='<p class="empty">The member index could not load. Refresh to retry.</p>'; }
  }
  return {init,home,referenceFor,front,swapLine,drawExchange,openRef};
})();
