(function (root) {
  'use strict';
  const members = ['YooYeon','NaKyoung','Xinyu','JiWoo','Kaede','SeoYeon','Kotone'];
  const aliases = ['Ari','Bo','Cam','Dee','Em','Fran'];
  const defaults = [1,2,0,4,3,6];
  const states = ['Unissued','In storage','Claim locked','Dispatched'];
  const now = () => Math.floor(Date.now()/1000);
  function fresh(time=now()) {
    return {cutoff:time+48*3600,cards:aliases.map((_,i)=>({id:i+1,owner:i,rev:1,status:1})), approvals:{}, log:[]};
  }
  // A ring is ordered by who wants the next card. Search every disjoint combination.
  function matches(cards, wishes, maxSize=3, offers={}) {
    const candidates = [];
    const usable = cards.filter(c=>c.status===1 && (offers[c.owner]==null || offers[c.owner]===c.id));
    const wants=(owner,id)=>Array.isArray(wishes[owner])?wishes[owner].includes(id-1):wishes[owner]===id-1;
    function walk(ring) {
      const first=ring[0], last=ring.at(-1);
      if(ring.length>1 && wants(last.owner,first.id)) candidates.push(ring.map(c=>c.id));
      if(ring.length===maxSize) return;
      for(const next of usable) {
        if(next.id<=first.id || ring.some(c=>c.owner===next.owner) || !wants(last.owner,next.id)) continue;
        walk([...ring,next]);
      }
    }
    usable.forEach(c=>walk([c]));
    let best=[], coverage=0;
    function choose(index, rings, used) {
      if(used.size>coverage) { best=rings; coverage=used.size; }
      for(let i=index;i<candidates.length;i++){
        const r=candidates[i];
        const owners=r.map(id=>cards.find(c=>c.id===id).owner);
        if(owners.some(o=>used.has(o))) continue;
        choose(i+1,[...rings,r],new Set([...used,...owners]));
      }
    }
    choose(0,[],new Set());
    return {rings:best,count:coverage};
  }
  const key=p=>JSON.stringify([p.ids,p.versions,p.deadline]);
  function proposal(cards,ids,time=now(),cutoff=Infinity) {
    return {ids:[...ids],versions:ids.map(id=>cards.find(c=>c.id===id).rev),deadline:Math.min(time+86400-10,cutoff)};
  }
  function current(cards,p,time=now()) {
    if(!p || !Array.isArray(p.ids) || ![2,3].includes(p.ids.length) || !Array.isArray(p.versions) ||
       p.ids.length!==p.versions.length || !Number.isSafeInteger(p.deadline) || time>=p.deadline || p.deadline>time+86400) throw Error('Proposal expired or invalid. Find a fresh loop.');
    const list=p.ids.map((id,i)=>{
      const c=cards.find(row=>row.id===id);
      if(!c || c.status!==1 || c.rev!==p.versions[i]) throw Error('A claim changed. Create a fresh proposal.');
      return c;
    });
    if(new Set(list.map(c=>c.owner)).size!==list.length) throw Error('Each participant must be distinct.');
    return list;
  }
  function change(state,action,actor,arg,time=now()) {
    const out=JSON.parse(JSON.stringify(state));
    if(action==='consent'||action==='settle') {
      if(out.cutoff && (time>=out.cutoff||arg.deadline>out.cutoff))throw Error('Swap window closed.');
      const items=current(out.cards,arg,time), k=key(arg);
      const votes=out.approvals[k]||[];
      if(action==='consent'){
        if(!items.some(c=>c.owner===actor)) throw Error('Only a holder in this loop can consent.');
        out.approvals[k]=[...new Set([...votes,actor])];
      }else{
        if(!items.every(c=>votes.includes(c.owner))) throw Error('Every holder must consent first.');
        const owners=items.map(c=>c.owner);
        items.forEach((c,i)=>{c.owner=owners[(i+items.length-1)%items.length]; c.rev++;});
      }
    }else{
      const c=out.cards.find(x=>x.id===arg);
      if(!c) throw Error('Unknown card.');
      if(action==='dispatch'){
        if(actor!==6||c.status!==2) throw Error('Warehouse can dispatch a locked claim once.');
        c.status=3;
      }else{
        if(c.owner!==actor||c.status!==1) throw Error('Only the current holder of a stored card can do that.');
        if(action==='claim') c.status=2;
        else if(action!=='withdraw') throw Error('Unknown action.');
        c.rev++;
      }
    }
    return out;
  }
  const api={members,aliases,defaults,states,fresh,matches,key,proposal,current,change,now};
  if(typeof module!=='undefined') module.exports=api;
  root.BiasModel=api;
})(globalThis);
