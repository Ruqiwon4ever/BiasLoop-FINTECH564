'use strict';
const Gallery=(()=>{
  const PAGE=12;
  let lastSession='';
  function refresh(){
    if($('catalog').hidden||$('collectionDesk').hidden||!Shelf.all().length)return;
    const session=JSON.stringify([role,mode,chain?.loaded(),Batch.closed(),cards.map(c=>[c.id,c.owner,c.status,c.rev,c.refId])]);
    if(session!==lastSession){lastSession=session;draw();}
  }
  const tags=[
    ['Album photocard',/album photocard/i],['Pre-order benefit',/pre.?order|\bpob\b/i],
    ['Fansign',/fansign|fan sign/i],['Video call',/video call|fancall/i],['Lucky draw',/lucky draw/i],
    ['Polaroid',/polaroid/i],['Album inclusion',/album inclusion/i],['Merch',/merch/i],
    ['Brand collaboration',/brand collaboration/i],['Postcard',/postcard/i],['Concept card',/concept card/i]
  ];
  const base=()=>new URLSearchParams(location.hash.split('?')[1]||'');
  const link=p=>'#catalog'+(p.size?'?'+p.toString():'');
  const searchable=(m,c)=>[m.group.name,m.name,m.korean,m.number?'S'+String(m.number).padStart(2,'0'):'',c.album,c.variant,c.kind,c.id].join(' ').toLowerCase();
  function set(key,value){
    const p=base();if(value)p.set(key,value);else p.delete(key);
    if(key!=='page')p.delete('page');
    if(key==='group'){p.delete('member');p.delete('album');}
    if(key==='group'||key==='member'){p.delete('shop');p.delete('item');}
    if(key==='member'){p.delete('album');if(value){const [artist,person]=value.split('/');p.set('group',artist);p.set('member',person);}}
    const u=link(p);if(location.hash===u)draw();else location.hash=u;
  }
  function options(id,pairs,selected,label){$(id).innerHTML='<option value="">'+label+'</option>'+pairs.map(([k,v])=>'<option value="'+h(k)+'" '+(k===selected?'selected':'')+'>'+h(v)+'</option>').join('');}
  function memberURL(m){return '#member/'+m.group.slug+'/'+m.slug;}
  function albumURL(m,c){
    const p=new URLSearchParams({group:m.group.slug,member:m.slug,album:c.album});
    return link(p);
  }
  function draw(){
    if(!Shelf.all().length)return;
    const p=base(),group=p.get('group')||'',member=p.get('member')||'',album=p.get('album')||'',tag=p.get('tag')||'',status=p.get('list')||'',term=p.get('q')||'';
    const all=Shelf.all(),groupData=Shelf.groups(),subset=all.filter(({m})=>(!group||m.group.slug===group)&&(!member||m.slug===member)),b=role>=0&&role<6?Shelf.binder():{own:[],want:[]};
    options('fGroup',groupData.map(g=>[g.slug,g.name]),group,'All groups');
    options('fMember',groupData.filter(g=>!group||g.slug===group).flatMap(g=>g.members.map(m=>[g.slug+'/'+m.slug,group?m.name:g.name+' · '+m.name])),member?group+'/'+member:'','All members');
    options('fAlbum',[...new Set(subset.map(x=>x.c.album))].sort((a,b)=>a.localeCompare(b)).map(v=>[v,v]),album,'All releases');
    options('fTag',tags.map(t=>[t[0],t[0]]),tag,'All card types');
    $('fList').value=status;$('catalogQuery').value=term;
    const shop=p.get('shop')||'',item=p.get('item')||'';
    const fields=subset.map(({c})=>Batch.metadata(c));
    const choices=key=>[...new Set(fields.map(v=>v[key]))].sort().map(v=>[v,v]);
    options('fShop',choices('shop'),shop,'All channels');
    options('fItem',choices('item'),item,'All physical items');
    const tagged=tags.find(t=>t[0]===tag);
    let rows=subset.filter(({c})=>{const a=Batch.metadata(c);return (!shop||a.shop===shop)&&(!item||a.item===item);}).filter(({m,c})=>(!album||c.album===album)&&(!tagged||tagged[1].test(c.variant+' '+c.kind))&&(!status||(status==='live'?Batch.swappable(c.id):b[status]?.includes(c.id)))&&term.toLowerCase().trim().split(/\s+/).every(s=>searchable(m,c).includes(s)));
    // Alternate between artists on the unfiltered shelf.
    if(!group&&!member&&!album&&!term&&!tag&&!status&&!shop&&!item){
      const queues=groupData.map(g=>rows.filter(r=>r.m.group===g));rows=[];
      for(let i=0;queues.some(q=>i<q.length);i++)for(const q of queues)if(q[i])rows.push(q[i]);
    }
    const pages=Math.max(1,Math.ceil(rows.length/PAGE)),page=Math.max(1,Math.min(pages,parseInt(p.get('page')||'1',10)||1));
    $('browseCount').textContent=rows.length+' of '+all.length+' catalog items';$('browsePage').textContent='Page '+page+' of '+pages;
    $('browsePrev').disabled=page<=1;$('browseNext').disabled=page>=pages;
    $('browsePrev').onclick=()=>{set('page',String(page-1));$('collectionDesk').scrollIntoView({block:'start'});};$('browseNext').onclick=()=>{set('page',String(page+1));$('collectionDesk').scrollIntoView({block:'start'});};
    $('resultsGrid').innerHTML=rows.slice((page-1)*PAGE,page*PAGE).map(({m,c})=>{
      const collector=role>=0&&role<6;
      return '<article class="record"><button class="scan" data-ref="'+c.id+'" aria-label="View '+h(m.name)+' · '+h(c.album)+' · '+h(c.variant)+'">'+Shelf.front(m,c)+'</button><div class="record-copy"><a class="record-member" href="'+memberURL(m)+'">'+h(m.group.name)+' / '+h(m.name)+'</a><h3><a href="'+albumURL(m,c)+'">'+h(c.album)+'</a></h3><p>'+h(c.variant)+'</p>' + Batch.pills(c) + '</div>'+(collector?'<div class="mark-bar">'+['own','want'].map(k=>'<button data-mark="'+k+'" data-item="'+c.id+'" aria-pressed="'+b[k].includes(c.id)+'">'+(b[k].includes(c.id)?'✓ ':'+ ')+(k==='own'?'Owned':'Wanted')+'</button>').join('')+'</div>':'')+'</article>';
    }).join('')||'<p class="empty">No cards match these filters. <a href="#catalog">Clear filters</a></p>';
  }
  function init(){
    [['fGroup','group'],['fMember','member'],['fAlbum','album'],['fTag','tag'],['fShop','shop'],['fItem','item'],['fList','list']].forEach(([id,k])=>$(id).onchange=e=>set(k,e.target.value));
    $('catalogSearchForm').onsubmit=e=>{e.preventDefault();set('q',$('catalogQuery').value.trim());};
    $('catalogQuery').oninput=e=>{const p=base();const v=e.target.value.trim();if(v)p.set('q',v);else p.delete('q');p.delete('page');history.replaceState(null,'',link(p));draw();};
    $('collectionDesk').addEventListener('click',e=>{const b=e.target.closest('[data-mark]');if(b){Shelf.mark(b.dataset.mark,b.dataset.item);draw();Shelf.drawExchange();}});
  }
  return {init,draw,refresh,searchable,albumURL};
})();
