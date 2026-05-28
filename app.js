(function(){
"use strict";
const LS="amg_calc_v1";
const saved=JSON.parse(localStorage.getItem(LS)||"{}");
const state={
  qty: saved.qty||{},
  fx: saved.fx||FX_DEFAULT,
  cur: saved.cur||"TRY",
  collapsed: new Set(saved.collapsed||[])
};

const $=s=>document.querySelector(s);
const ascii=s=>s.toLowerCase()
  .replace(/ç/g,"c").replace(/ğ/g,"g").replace(/ı/g,"i").replace(/i̇/g,"i")
  .replace(/ö/g,"o").replace(/ş/g,"s").replace(/ü/g,"u").replace(/â/g,"a");

function fmt(a,cur,forceDec){
  const dec = forceDec!=null?forceDec : (Math.abs(a)<100 && a!==0 ? 2:0);
  return new Intl.NumberFormat(cur==="TRY"?"tr-TR":"en-US",
    {style:"currency",currency:cur,minimumFractionDigits:dec,maximumFractionDigits:dec}).format(a);
}
const conv=a=>state.cur==="USD"? a/state.fx : a;          // TRY -> display
const other=a=>state.cur==="USD"? a : a/state.fx;
const otherCur=()=>state.cur==="USD"?"TRY":"USD";

// group item indices by category
const byCat={};
ITEMS.forEach((it,i)=>{ (byCat[it.cat]=byCat[it.cat]||[]).push(i); });

// ---------- build catalog ----------
let html="";
CATS.forEach((cat,ci)=>{
  const idxs=byCat[cat]||[];
  const col=state.collapsed.has(String(ci))?" collapsed":"";
  html+=`<section class="cat${col}" data-ci="${ci}">
    <div class="cat-head" data-toggle="${ci}">
      <span class="cat-title">${cat}</span>
      <span class="cat-meta">
        <span class="cat-count">${idxs.length} kalem</span>
        <span class="cat-sub" data-catsub="${ci}">—</span>
        <svg class="chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 9l6 6 6-6"/></svg>
      </span>
    </div>
    <div class="cat-body">`;
  idxs.forEach(i=>{
    const it=ITEMS[i];
    const badge=it.src==="resmi"
      ? `<span class="badge resmi">2026 Resmî</span>${it.conf?`<span class="conf">${it.conf}</span>`:""}`
      : `<span class="badge tahmini">Tahminî</span>`;
    html+=`<div class="item" data-row="${i}" title="${(it.info||it.note||"").replace(/"/g,"'")}">
      <div class="item-main">
        <div class="item-name">${it.name}</div>
        <div class="item-sub"><span class="price-chip" data-chip="${i}"></span> /${it.unit} ${badge}</div>
      </div>
      <div class="item-qty">
        <input type="number" min="0" step="any" inputmode="decimal" data-i="${i}" value="${state.qty[i]||""}" placeholder="0">
        <span class="u">${it.unit}</span>
      </div>
      <div class="item-line zero" data-line="${i}">—</div>
    </div>`;
  });
  html+=`</div></section>`;
});
$("#catalog").innerHTML=html;

// cache refs
const lineEls=[], chipEls=[], rowEls=[];
ITEMS.forEach((_,i)=>{
  lineEls[i]=document.querySelector(`[data-line="${i}"]`);
  chipEls[i]=document.querySelector(`[data-chip="${i}"]`);
  rowEls[i]=document.querySelector(`[data-row="${i}"]`);
});
const catSubEls=CATS.map((_,ci)=>document.querySelector(`[data-catsub="${ci}"]`));

// meta
$("#cnt-resmi").textContent=META.resmi;
$("#cnt-tahmini").textContent=META.tahmini;

// ---------- totals ----------
function recompute(){
  let grand=0; const catSub={};
  for(let i=0;i<ITEMS.length;i++){
    const q=+state.qty[i]||0;
    const lt=q*ITEMS[i].price;
    chipEls[i].textContent=fmt(conv(ITEMS[i].price),state.cur,2);
    if(q>0){
      lineEls[i].textContent=fmt(conv(lt),state.cur);
      lineEls[i].classList.remove("zero");
      rowEls[i].classList.add("active");
    }else{
      lineEls[i].textContent="—";
      lineEls[i].classList.add("zero");
      rowEls[i].classList.remove("active");
    }
    grand+=lt;
    const ci=CATS.indexOf(ITEMS[i].cat);
    catSub[ci]=(catSub[ci]||0)+lt;
  }
  CATS.forEach((_,ci)=>{ catSubEls[ci].textContent = catSub[ci]>0?fmt(conv(catSub[ci]),state.cur):"—"; });

  $("#g-primary").textContent=fmt(conv(grand),state.cur);
  $("#g-secondary").textContent=fmt(other(grand),otherCur());
  const n=Object.values(state.qty).filter(v=>+v>0).length;
  $("#g-count").textContent=`${n} kalem seçildi`;

  // breakdown
  const bd=CATS.map((c,ci)=>({c,v:catSub[ci]||0})).filter(x=>x.v>0).sort((a,b)=>b.v-a.v).slice(0,6);
  $("#breakdown").innerHTML=bd.map(x=>`<div class="bd-row">
      <div class="bd-top"><span>${x.c}</span><b>${fmt(conv(x.v),state.cur)}</b></div>
      <div class="bd-bar"><div class="bd-fill" style="width:${grand?(x.v/grand*100):0}%"></div></div>
    </div>`).join("");

  // selected list
  const sel=[];
  for(let i=0;i<ITEMS.length;i++){ const q=+state.qty[i]||0; if(q>0) sel.push({i,q,lt:q*ITEMS[i].price}); }
  sel.sort((a,b)=>b.lt-a.lt);
  $("#sel-list").innerHTML = sel.length? sel.map(s=>`<div class="sel-item">
      <span class="sel-name">${ITEMS[s.i].name}</span>
      <span class="sel-qty">${(+s.q).toLocaleString("tr-TR")} ${ITEMS[s.i].unit}</span>
      <span class="sel-amt">${fmt(conv(s.lt),state.cur)}</span>
      <button class="sel-x" data-clear="${s.i}" title="kaldır">×</button>
    </div>`).join("") : `<p class="empty">Henüz kalem seçilmedi. Soldan miktar girin.</p>`;

  save();
}
function save(){
  localStorage.setItem(LS,JSON.stringify({qty:state.qty,fx:state.fx,cur:state.cur,collapsed:[...state.collapsed]}));
}

// ---------- events ----------
$("#catalog").addEventListener("input",e=>{
  const inp=e.target.closest("input[data-i]"); if(!inp) return;
  const i=inp.dataset.i, v=parseFloat(inp.value);
  if(v>0) state.qty[i]=v; else delete state.qty[i];
  recompute();
});
$("#catalog").addEventListener("click",e=>{
  const t=e.target.closest("[data-toggle]"); if(!t) return;
  const ci=t.dataset.toggle, sec=t.closest(".cat");
  sec.classList.toggle("collapsed");
  if(sec.classList.contains("collapsed")) state.collapsed.add(ci); else state.collapsed.delete(ci);
  save();
});
$("#sel-list").addEventListener("click",e=>{
  const b=e.target.closest("[data-clear]"); if(!b) return;
  const i=b.dataset.clear; delete state.qty[i];
  const inp=document.querySelector(`input[data-i="${i}"]`); if(inp) inp.value="";
  recompute();
});

$("#fx").value=state.fx;
$("#fx").addEventListener("input",e=>{ const v=parseFloat(e.target.value); if(v>0){ state.fx=v; recompute(); } });

$("#curtoggle").addEventListener("click",e=>{
  const b=e.target.closest("button[data-cur]"); if(!b) return;
  state.cur=b.dataset.cur;
  [...$("#curtoggle").children].forEach(x=>x.classList.toggle("active",x===b));
  recompute();
});
// set initial toggle
[...$("#curtoggle").children].forEach(x=>x.classList.toggle("active",x.dataset.cur===state.cur));

$("#search").addEventListener("input",e=>{
  const q=ascii(e.target.value.trim());
  document.querySelectorAll(".cat").forEach(sec=>{
    let vis=0;
    sec.querySelectorAll(".item").forEach(row=>{
      const it=ITEMS[row.dataset.row];
      const hit=!q || ascii(it.name+" "+(it.info||"")).includes(q);
      row.style.display=hit?"":"none";
      if(hit) vis++;
    });
    sec.style.display=vis?"":"none";
    if(q) sec.classList.remove("collapsed");
  });
});

$("#btn-reset").addEventListener("click",()=>{
  if(!confirm("Tüm girilen miktarlar sıfırlansın mı?")) return;
  state.qty={};
  document.querySelectorAll("input[data-i]").forEach(i=>i.value="");
  recompute();
});
$("#btn-print").addEventListener("click",()=>{
  $("#print-date").textContent=new Date().toLocaleDateString("tr-TR",{day:"numeric",month:"long",year:"numeric"})+
    "  ·  USD/TL: "+state.fx;
  window.print();
});
$("#notice-x").addEventListener("click",()=>$("#notice").remove());

recompute();
})();
