'use strict';
const icons={
  cards:'<rect x="7" y="4" width="13" height="17" rx="2"/><path d="m4 17-1-13a2 2 0 0 1 2-2h10"/>',
  swap:'<path d="M3 7h16l-4-4m6 14H5l4 4"/>',
  box:'<path d="m3 7 9-4 9 4v10l-9 4-9-4Zm0 0 9 4 9-4m-9 4v10"/>',
  heart:'<path d="M12 20 4.4 12.7C-.5 7.4 6.5 1.5 12 7c5.5-5.5 12.5.4 7.6 5.7Z"/>',
  nodes:'<circle cx="5" cy="12" r="2.5"/><circle cx="18" cy="5" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m7 11 9-5m-9 7 9 5"/>',
  search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>'
};
function picture(a,cls='',alt=a.name+' · tripleS member reference portrait'){
  const archived=typeof Shelf!=='undefined'&&Shelf.referenceFor(a.id);
  if(archived)return '<span class="claim-face '+h(cls)+'">'+Shelf.front(archived.m,archived.c)+'</span>';
  return '<img class="'+cls+'" src="photos/'+a.slug+'.jpg" data-photo="'+a.slug+'" alt="'+h(alt)+'" decoding="async">';
}
function hydratePhotos(){
  document.querySelectorAll('[data-icon]').forEach(el=>{
    el.insertAdjacentHTML('afterbegin','<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">'+icons[el.dataset.icon]+'</svg>');
  });
  const rescue=img=>{
    const obj=[BiasArt.hero,...BiasArt.cards].find(a=>a.slug===img.dataset.photo);
    if(!obj)return;
    if(img.src!==obj.url){img.src=obj.url;return;}
    img.alt=(obj.name||'Wonyoung')+' — reference image unavailable';
  };
  const hero=document.getElementById('coverImg');hero.dataset.photo=BiasArt.hero.slug;
  document.addEventListener('error',e=>{if(e.target.tagName==='IMG')rescue(e.target);},true);
  if(hero.complete&&!hero.naturalWidth)rescue(hero);
}
function credit(a){
  return '<a href="'+a.source+'" target="_blank" rel="noreferrer">'+h(a.name||'Wonyoung')+'</a>';
}
function setupGallery(){
  hydratePhotos();
  $('credits').innerHTML='<p>Cover: '+credit(BiasArt.hero)+' by Robbie Klinkenberg, <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. The cover crop is under the same license.</p><p>tripleS photographs by K-POPIT 케이팝잇, <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>. Thumbnails are display crops. Original files: '+BiasArt.cards.map(credit).join(', ')+'. Reference photography illustrates fictional claims.</p>';
  $('cardSearch').oninput=renderGallery;
  $('cardFilter').onchange=renderGallery;
  $('gallery').onclick=e=>{const b=e.target.closest('[data-card]');if(b)openCard(Number(b.dataset.card));};
  $('closeDialog').onclick=()=>$('cardDialog').close();
  $('cardDialog').onclick=e=>{if(e.target===$('cardDialog'))$('cardDialog').close();};
  $('browse').onclick=()=>{Shelf.home();goTo('catalog');};
  $('iveCase').onclick=()=>{goTo('economics');$('ivePanel').scrollIntoView({block:'center'});};
  $('detailBody').onclick=e=>{
    const btn=e.target.closest('[data-want]');if(!btn||busy)return;
    const id=Number(btn.dataset.want),card=cards.find(c=>c.id===id);
    if(!card||role<0||role>=6||card.status!==1||card.owner===role){showDetail(id);return;}
    wishes[role]=id-1;
    const best=M.matches(cards,wishes,Number($('rule').value));
    const ring=best.rings.find(ids=>ids.some((n,i)=>cards.find(c=>c.id===n).owner===role&&ids[(i+1)%ids.length]===id));
    const prev=active;
    let reusable=false;
    if(active&&ring&&ring.length===active.ids.length&&ring.every((id,i)=>id===active.ids[i])){
      try{M.current(cards,active);reusable=true;}catch{}
    }
    if(ring&&!reusable)active=M.proposal(cards,ring);
    if(!ring)active=null;
    if(active!==prev)votes=[];
    $('cardDialog').close();goTo('exchange');render();save();
    if(ring&&mode!=='local')task(async()=>{await sync();});
    say(ring?'Your wanted card is saved. Review the matching loop before approving.':'Wanted card saved. No matching loop for this card under the current rule.');
  };
}
function goTo(tab){if(tab!=='catalog'&&location.hash.startsWith('#member/'))Shelf.home();showTab(tab);$('workspace').scrollIntoView({block:'start'});}
function renderGallery(){
  const search=$('cardSearch').value.trim().toLowerCase();
  const filter=$('cardFilter').value;
  const rows=cards.filter(c=>{
    const a=BiasArt.cards[c.id-1],serial=String(c.id).padStart(3,'0');
    const terms=[a.name,a.korean,a.s,'S'+Number(a.s.slice(1)),'#'+serial,'Claim '+serial,'tripleS'];
    return terms.join(' ').toLowerCase().includes(search)&&(filter==='all'||filter==='available'&&c.status===1||filter==='mine'&&c.owner===role||filter==='wanted'&&wishes[role]===c.id-1);
  });
  $('cardCount').textContent=rows.length+' of '+cards.length+' claims · Each demo claim is illustrated by its catalog item.';
  $('gallery').innerHTML=rows.map(c=>{
    const a=BiasArt.cards[c.id-1];
    return '<button class="tile" data-card="'+c.id+'" aria-label="View '+a.name+' card details"><span class="tile-image" style="--tint:'+a.color+'">'+picture(a)+'<span class="idlabel">'+a.s+'</span>'+(wishes[role]===c.id-1?'<span class="wantedmark">♥ Wanted</span>':'')+'</span><span class="tile-meta"><strong>'+a.name+'</strong><small>Claim #'+String(c.id).padStart(3,'0')+' · '+M.states[c.status]+'</small></span></button>';
  }).join('')||'<p class="empty">'+(!cards.length?'Load an issued batch in Network & receipts.':'No cards fit this search and filter. Try another member or choose All cards.')+'</p>';
  if($('cardDialog').open)showDetail(Number($('cardDialog').dataset.item));
}
function showDetail(id){
  const a=BiasArt.cards[id-1],c=cards.find(card=>card.id===id);
  if(!c||!a){$('cardDialog').close();return;}
  const permitted=role>=0&&role<6&&c.status===1&&c.owner!==role;
  const reason=c.status!==1?'This claim is closed to swaps.':c.owner===role?'You already hold this card.':role<0||role>=6?'Choose a collector role to set a wanted card.':'';
  $('detailBody').innerHTML='<div class="detail"><figure class="front" style="--tint:'+a.color+'">'+picture(a)+'</figure><div class="detailtext"><p class="eyebrow">tripleS / '+a.s+'</p><h2 id="detailName">'+a.name+'</h2><p>'+a.korean+' · Stage portrait</p><dl><dt>Claim</dt><dd>#'+String(id).padStart(3,'0')+'</dd><dt>Edition</dt><dd>Demo stage collection</dd><dt>Holder</dt><dd>'+M.aliases[c.owner]+'</dd><dt>Status</dt><dd>'+M.states[c.status]+'</dd></dl><div class="actions"><button class="primary" data-want="'+id+'" '+(permitted?'':'disabled')+'>Want this card · Find a swap</button></div>'+(reason?'<p class="minor">'+reason+'</p>':'')+'<p class="minor">Member reference photo for a fictional card. <a target="_blank" rel="noreferrer" href="'+a.source+'">K-POPIT / Wikimedia Commons</a> · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>.</p></div></div>';
  const ref=Shelf.referenceFor(id);
  if(ref){
    const info=$('detailBody').querySelector('.detailtext');
    info.querySelector('h2 + p').textContent=a.korean+' · '+ref.c.album;
    info.querySelectorAll('dd')[1].textContent=ref.c.variant;
    info.lastElementChild.innerHTML='Fictional inventory, illustrated with the album item. <a target="_blank" rel="noreferrer" href="'+h(ref.c.source)+'">View the image record ↗</a>';
  }
}
function openCard(id){$('cardDialog').dataset.item=String(id);showDetail(id);$('cardDialog').showModal();}
