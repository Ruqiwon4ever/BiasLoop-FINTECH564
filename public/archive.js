'use strict';
const Shelf = (() => {
  let groups = [], chosenGroup = 'triples', currentCard = null;
  const members = new Map(), references = new Map();
  const normalize = s => String(s || '').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const esc = text => h(text);
  let shelves = {};
  try { shelves = JSON.parse(localStorage.getItem('biasloop.binders.v1')) || {}; } catch {}
  function memberKey(group, member) { return group.slug + '/' + member.slug; }
  function locationMember() { return members.get(location.hash.split('?')[0].replace(/^#member\//, '')); }
  function route() {
    const hash=location.hash.split('?')[0], m=locationMember();
    const tabs={'my-box':'inventory',exchange:'exchange',claims:'inventory',inventory:'inventory',network:'network',economics:'economics',project:'project'};
    const tab=tabs[hash.slice(1)];
    if(tab){if($('albumDialog').open)$('albumDialog').close();showTab(tab);return;}
    if(!hash && q.has('contract')){showTab('network');return;}
    showTab('catalog');
    const directory=hash==='#members';
    $('directory').hidden=!directory;$('memberProfile').hidden=!m;$('collectionDesk').hidden=directory||!!m;$('demodesk').hidden=true;
    $('browseLink').classList.toggle('active',!directory&&!m);$('membersLink').classList.toggle('active',directory||!!m);
    $('cover').hidden=directory||!!m||location.hash.includes('?');
    if(m){chosenGroup=m.group.slug;drawProfile(m);}else if(directory)drawDirectory();else Gallery.draw();
    const item=new URLSearchParams(location.hash.split('?')[1]||'').get('card');
    if(item&&references.has(item))openRef(item);
    else if($('albumDialog').open)$('albumDialog').close();
  }
  function home(){if(location.hash!=='#catalog')location.hash='catalog';route();}
  function referenceFor(id) {
    const copy=cards.find(c=>c.id===id);return references.get(copy?.refId || Intake.classic[id-1]);
  }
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
    const live=new URLSearchParams(location.hash.split('?')[1]||'').get('only')==='live';
    const rows=m.cards.filter(c=>!live||Batch.swappable(c.id));
    const albums=[...new Set(rows.map(c=>c.album))];
    $('memberProfile').innerHTML='<a class="backdir" href="#members">← '+esc(m.group.name)+' members</a><div class="artist-heading"><div class="artist-avatar">'+img(asset(m),m.name,true)+'</div><div><p class="eyebrow">'+esc(m.group.name)+(m.number?' / '+readableNumber(m):'')+'</p><h2>'+esc(m.name)+'</h2><p>'+esc(m.korean)+' · '+m.cards.length+' catalog items</p><a href="'+esc(m.profile)+'" target="_blank" rel="noreferrer">Member source ↗</a></div></div>'+
    Batch.memberIntro(m)+'<div class="member-controls"><a class="availability-filter" title="Stored claims eligible for a swap on the selected contract. Matching also requires compatible wishes." aria-pressed="'+live+'" href="#member/'+memberKey(m.group,m)+(live?'':'?only=live')+'">'+(live?'✓ ':'')+'Swappable now · on-chain</a></div>'+
    '<a class="profile-browse" href="#catalog?group='+encodeURIComponent(m.group.slug)+'&member='+encodeURIComponent(m.slug)+'">Filter and save '+esc(m.name)+' cards →</a>'+
    (!rows.length?'<p class="empty">No open on-chain claims for this member in the current session. Start the browser demo above or show all editions.</p>':'')+albums.map(album=>'<section class="release-block"><h3>'+esc(album)+'</h3><div class="release-grid">'+rows.filter(c=>c.album===album).map(c=>'<button class="release-card" data-ref="'+c.id+'"><span class="release-front">'+front(m,c)+'</span><strong>'+esc(c.album)+'</strong><small>'+esc(c.variant)+'</small>'+Batch.pills(c)+'</button>').join('')+'</div></section>').join('');
  }
  function binder() {
    const key=roles[role];
    if (!shelves[key]) shelves[key]={own:[],want:[]};
    return shelves[key];
  }
  function openRef(id){
    const ref=references.get(id);if(!ref)return;
    currentCard=id;
    if(!$('catalog').hidden){
      const [path,query]=location.hash.split('?'),params=new URLSearchParams(query||'');
      if(params.get('card')!==id){params.set('card',id);history.pushState(null,'',(path||'#catalog')+'?'+params.toString());}
    }
    const {m,c}=ref, collector=role>=0&&role<6;
    const issuedClaim=cards.find(x=>x.owner!==role && x.status===1 && referenceFor(x.id)?.c.id===id)||cards.find(x=>referenceFor(x.id)?.c.id===id);
    const issued=issuedClaim?{claim:issuedClaim.id}:null;
    const bucket=collector?binder():{own:[],want:[]};
    $('albumContent').innerHTML='<div class="detail"><figure class="front album-front">'+front(m,c,true)+'</figure><div class="detailtext"><p class="eyebrow">'+esc(m.group.name)+' / '+esc(m.name)+'</p><h2 id="albumName">'+esc(c.album)+'</h2><p>'+esc(c.variant)+'</p>'+Batch.pills(c)+Batch.releaseFields(c)+'<a href="'+esc(c.source)+'" target="_blank" rel="noreferrer">'+(c.source.includes('/photocards/')?'Exact edition source ↗':'Member source index ↗')+'</a><p><a href="'+Gallery.albumURL(m,c)+'">Browse this release on BiasLoop →</a></p>'+
      Batch.detailActions(c)+(issued?Batch.timeline():'')+(collector?'<div class="actions"><button data-list="own" aria-pressed="'+bucket.own.includes(id)+'">'+(bucket.own.includes(id)?'Remove from owned list':'Save to owned list')+'</button><button data-list="want" aria-pressed="'+bucket.want.includes(id)+'">'+(bucket.want.includes(id)?'Remove from wanted list':'Save to wanted list')+'</button></div><p class="minor">Saved to '+esc(roles[role])+'’s binder on this device.</p>':'')+
      (issued?'<button class="primary" data-open-issued="'+issued.claim+'">Review exchange claim #'+String(issued.claim).padStart(3,'0')+'</button>':'<p class="minor">Catalog reference. No issued claim in this exchange batch.</p>')+'</div></div>';
    if(!$('albumDialog').open) $('albumDialog').showModal();
  }
  function toggleList(kind) {
    if(role<0||role>5||!currentCard||!['own','want'].includes(kind))return;
    const b=binder(), list=b[kind];
    b[kind]=list.includes(currentCard)?list.filter(id=>id!==currentCard):[...list,currentCard];
    try {localStorage.setItem('biasloop.binders.v1',JSON.stringify(shelves));} catch {}
    openRef(currentCard);drawExchange();Gallery.draw();
  }
  function compact(id,label){
    return Collection.pairCard(referenceFor(id),label,'data-ex-claim="'+id+'"','<span class="serial">Claim #'+String(id).padStart(3,'0')+'</span>');
  }
  function swapLine(c,next,approved) {
    return '<div class="trade-line"><div class="trade-label"><strong>'+esc(M.aliases[c.owner])+'</strong><span class="'+(approved?'ok':'minor')+'">'+(approved?'Approved':'Pending')+'</span></div><div class="trade-pics">'+compact(c.id,'Gives')+'<span aria-hidden="true">→</span>'+compact(next.id,'Receives')+'</div>'+Batch.comparison(referenceFor(c.id),referenceFor(next.id))+'</div>';
  }
  function drawExchange(){
    if(!groups.length)return;
    Collection.renderPair();
    const b=role>=0&&role<6?binder():{own:[],want:[]};
    $('binderRows').innerHTML=['own','want'].map(k=>'<div><h3>'+(k==='own'?'Owned list':'Wanted list')+'</h3><div class="binder-grid">'+b[k].filter(id=>references.has(id)).map(id=>{const {m,c}=references.get(id);return '<button data-ref="'+id+'">'+front(m,c)+'<strong>'+esc(m.name)+'</strong><small>'+esc(c.album)+'</small></button>';}).join('')+'</div>'+(!b[k].length?'<p class="minor">Save a card from a member’s album page.</p>':'')+'</div>').join('');
  }
  async function init(){
    document.addEventListener('error',e=>{
      const el=e.target;
      if(el.tagName!=='IMG'||!el.dataset.original)return;
      if(el.getAttribute('src')!==el.dataset.original){el.src=el.dataset.original;return;}
      const unavailable=document.createElement('span');
      unavailable.className='missing-preview';unavailable.setAttribute('role','img');
      unavailable.setAttribute('aria-label',(el.alt||'Catalog image')+' · preview unavailable');
      unavailable.textContent='Preview unavailable';el.replaceWith(unavailable);
    },true);
    $('memberSearch').oninput=drawDirectory;
    $('groupPills').onclick=e=>{const b=e.target.closest('[data-group]');if(b){chosenGroup=b.dataset.group;$('memberSearch').value='';drawDirectory();}};
    document.querySelector('main').addEventListener('click',e=>{
      const ref=e.target.closest('[data-ref]'), claim=e.target.closest('[data-ex-claim]'), issued=e.target.closest('[data-open-issued]'), list=e.target.closest('[data-list]');
      if(ref)openRef(ref.dataset.ref);else if(claim)openCard(+claim.dataset.exClaim);
      else if(issued){$('albumDialog').close();openCard(+issued.dataset.openIssued);}else if(list)toggleList(list.dataset.list);
    });
    $('albumDialog').addEventListener('close',()=>{
      const [path,query]=location.hash.split('?'),params=new URLSearchParams(query||'');
      if(params.has('card')){params.delete('card');history.replaceState(null,'',path+(params.size?'?'+params.toString():''));}
    });
    $('closeAlbum').onclick=()=>$('albumDialog').close();
    $('albumDialog').onclick=e=>{if(e.target===$('albumDialog'))$('albumDialog').close();};
    window.addEventListener('hashchange',route); Gallery.init(); Collection.init();
    if(['#project','#network','#economics','#exchange','#my-box'].includes(location.hash.split('?')[0]))route();
    try{
      const response=await fetch('archive-data.json');if(!response.ok)throw Error('Archive not found');
      groups=await response.json();
      for(const g of groups)for(const m of g.members){m.group=g;members.set(memberKey(g,m),m);for(const c of m.cards)references.set(c.id,{m,c});
      }
      $('credits').insertAdjacentHTML('beforeend','<p>Member portraits and album-item previews are linked to their Bias Room catalog records. Collection imagery belongs to its respective artists, labels and contributors. Open an item for its source and edition.</p>');
      const featuredGroup=groups.find(g=>g.slug==='triples');
      const exampleMembers=['YooYeon','NaKyoung','Xinyu'].map(name=>featuredGroup?.members.find(m=>m.name===name));
      $('classicEditions').innerHTML=exampleMembers.filter(Boolean).map(m=>{
        const card=m.cards.find(c=>c.demo)||m.cards[0];
        return '<a class="sample-edition" href="#member/'+memberKey(m.group,m)+'?card='+encodeURIComponent(card.id)+'"><span>'+front(m,card)+'</span><strong>'+esc(m.name)+'</strong><small>'+esc(card.album)+'</small></a>';
      }).join('');
      route();render();
    }catch{ const warning='<p class="empty">The catalog could not load. Refresh this page to try again, or <a href="#network">view the public receipts</a>.</p>'; $('memberGrid').innerHTML=warning; $('resultsGrid').innerHTML=warning; $('classicEditions').innerHTML=warning; }
  }
  function mark(kind,id,value){
    if(role<0||role>5||!references.has(id)||!['own','want'].includes(kind))return;
    const b=binder(),has=b[kind].includes(id),on=value??!has;
    if(on!==has){b[kind]=on?[...b[kind],id]:b[kind].filter(x=>x!==id);try{localStorage.setItem('biasloop.binders.v1',JSON.stringify(shelves));}catch{}}
  }
  function refreshMember(){
    const m=locationMember();if(m&&!$('catalog').hidden)drawProfile(m);
    if($('albumDialog').open && currentCard)openRef(currentCard);
  }
  return {init,refreshMember,home,referenceFor,front,swapLine,drawExchange,openRef,mark,binder,byId:id=>references.get(id),all:()=>Array.from(references.values()),groups:()=>groups};
})();
