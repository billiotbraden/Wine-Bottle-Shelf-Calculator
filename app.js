{
const DEF={W:"26 1/4",D:"11 1/16",T:"3/4",S:"2",FF:"1 1/2",BB:"1 1/2",FH:"1 3/4",FD:"1 3/4",BH:"2 3/4",BD:"3",G:"1/2",MG:"6",OH:"15",NS:"2",mode:"fixed",N:"auto"};
const ids=Object.keys(DEF);
const $=id=>document.getElementById(id);

function parse(s){
  s=String(s).trim().replace(/["”]|in(ches)?$/gi,'').trim();
  if(!s) return NaN;
  const m=s.match(/^(\d+(?:\.\d+)?)?(?:[\s-]+)?(?:(\d+)\/(\d+))?$/);
  if(!m||(!m[1]&&!m[2])) return NaN;
  let v=m[1]?parseFloat(m[1]):0;
  if(m[2]){const d=+m[3];if(!d)return NaN;v+=(+m[2])/d}
  return v;
}
function fr(x){
  if(!isFinite(x)) return '—';
  const neg=x<0;x=Math.abs(x);
  let s=Math.round(x*16);let w=Math.floor(s/16),r=s%16,d=16;
  while(r&&r%2===0){r/=2;d/=2}
  const approx=Math.abs(x*16-Math.round(x*16))>0.01?'≈':'';
  const t=r?(w?`${w}-${r}/${d}`:`${r}/${d}`):`${w}`;
  return (neg?'-':'')+approx+t+'"';
}

/* settings from a shared link win over remembered ones */
let fromUrl=false;
try{const q=new URLSearchParams(location.search);if([...q.keys()].length){for(const k of ids)if(q.has(k)&&$(k))$(k).value=q.get(k);fromUrl=true}}catch(e){}
/* remember inputs */
if(!fromUrl)try{const saved=JSON.parse(localStorage.getItem('shelfcalc')||'{}');for(const k of ids)if(saved[k]!=null&&$(k))$(k).value=saved[k]}catch(e){}

const presets=["24","26 1/4","30","36","42","48"];
$('presets').innerHTML=presets.map(p=>`<button type="button" class="chip" data-w="${p}">${p}"</button>`).join('');
$('presets').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;$('W').value=b.dataset.w;update()});

let calc=null;

function compute(){
  const v={};let ok=true;
  for(const k of ids){if(k==='mode'||k==='N'||k==='NS')continue;v[k]=parse($(k).value);const bad=!(v[k]>=0)||(['W','D','T','BD','FD','BH','FH','MG','OH'].includes(k)&&!(v[k]>0));$(k).classList.toggle('bad',bad);if(bad)ok=false}
  if(!ok) return null;
  /* keep boards no more than MG apart: extra depth goes equally to front and back edges */
  const natural=v.D-v.FF-v.BB-2*v.T;
  v.minFF=v.FF;v.minBB=v.BB;v.moved=false;
  if(natural>v.MG){const ex=(natural-v.MG)/2;v.FF+=ex;v.BB+=ex;v.moved=true}
  const L=v.W-2*v.S;
  if(L<=v.BD) return {err:`Shelf is too narrow: the boards would be ${fr(L)} long, not enough for even one ${fr(v.BD)} hole.`};
  const p=v.BD+v.G, endMin=v.G;
  const maxN=Math.max(1,Math.floor((L-v.BD-2*endMin)/p+1e-9)+1);
  // hole count options
  const cur=$('N').value;
  $('N').innerHTML=`<option value="auto">Most that fit (${maxN})</option>`+Array.from({length:maxN},(_,i)=>maxN-i).filter(n=>n<maxN).map(n=>`<option value="${n}">${n}</option>`).join('');
  $('N').value=[...$('N').options].some(o=>o.value===cur)?cur:'auto';
  const n=$('N').value==='auto'?maxN:+$('N').value;
  const mode=$('mode').value;
  let c=[];
  if(mode==='even'||n===1){
    const g=(L-n*v.BD)/(n+1);
    for(let i=0;i<n;i++)c.push(g+v.BD/2+i*(v.BD+g));
  }else{
    for(let i=0;i<n;i++)c.push(L/2+(i-(n-1)/2)*p);
  }
  const pitch=n>1?c[1]-c[0]:0;
  const warns=[];
  const between=v.D-v.FF-v.BB-2*v.T;
  if(between<0.5) warns.push(`The boards overlap or almost touch. Only ${fr(between)} between them on a ${fr(v.D)} deep shelf.`);
  if(v.FD/2>=v.FH) warns.push(`Front holes (${fr(v.FD)}) are too big for a ${fr(v.FH)} tall board — they'd cut through the bottom.`);
  if(v.BD/2>=v.BH) warns.push(`Back holes (${fr(v.BD)}) are too big for a ${fr(v.BH)} tall board — they'd cut through the bottom.`);
  if(n>1&&pitch<v.FD+0.25) warns.push(`Front holes are very close together at this spacing.`);
  /* cabinet: bottom shelf on the floor, shelves spaced so every tier gets the same room */
  const ns=+$('NS').value||1, sp=v.OH/ns;
  const tiers=Array.from({length:ns},(_,i)=>({under:i*sp,top:i*sp+v.T}));
  const cab={ns,sp,tiers,clear:sp-v.T,clearBoard:sp-v.T-Math.max(v.BH,v.FH)};
  if(cab.clearBoard<0) warns.push(`${ns} shelves won't fit in a ${fr(v.OH)} opening — each shelf with its back board is ${fr(v.T+v.BH)} tall but each tier only gets ${fr(sp)}.`);
  else if(cab.clearBoard<v.BD/2+0.5) warns.push(`Only ${fr(cab.clearBoard)} above the back board on each tier. Bottles sit about ${fr(v.BD/2)} above the board, so that's tight. Try fewer shelves.`);
  return {v,L,n,c,pitch,mode,between,warns,cab,
    backWeb:n>1?pitch-v.BD:null,backEnd:c[0]-v.BD/2,backBelow:v.BH-v.BD/2,
    frontWeb:n>1?pitch-v.FD:null,frontEnd:c[0]-v.FD/2,frontBelow:v.FH-v.FD/2};
}

function draw(){
  const svg=$('svg');
  if(!calc||calc.err){svg.setAttribute('viewBox','0 0 600 80');svg.innerHTML=`<text x="300" y="45" text-anchor="middle" fill="currentColor" font-size="14">${calc?'Shelf too narrow to lay out':'Check the highlighted boxes'}</text>`;return}
  const cw=$('fig').clientWidth||600;const b=build(Math.max(660,cw));svg.style.minWidth=b.w>cw?b.w+'px':'';$('fig').classList.toggle('scrolls',b.w>cw);
  svg.setAttribute('viewBox',`0 0 ${b.w} ${b.h}`);
  svg.style.fontFamily='Inter,sans-serif';
  svg.innerHTML=b.body;
}
function build(Wpx){
  const {v,L,n,c}=calc;
  const small=Wpx<560, fs=small?11:12;
  const ml=small?14:24, mr=small?62:84;
  const k=(Wpx-ml-mr)/v.W;
  const X=x=>ml+x*k, bx=v.S;
  const pk=calc.pitch*k, stag=n>1&&pk<(small?44:52);
  const out=[];
  const T=(x,y,s,o={})=>out.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${o.fs||fs}" text-anchor="${o.a||'middle'}" fill="${o.c||'var(--ink)'}" ${o.w?'font-weight="600"':''}>${s}</text>`);
  const Ln=(x1,y1,x2,y2,c='var(--dim)',dash='')=>out.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${c}" stroke-width="0.8" ${dash?`stroke-dasharray="${dash}"`:''}/>`);
  const hdim=(x1,x2,y,label,up=0)=>{Ln(x1,y,x2,y);Ln(x1,y-4,x1,y+4);Ln(x2,y-4,x2,y+4);T((x1+x2)/2,y-5-up,label,{c:'var(--dim)'})};
  const vdim=(x,y1,y2,label)=>{Ln(x,y1,x,y2);Ln(x-4,y1,x+4,y1);Ln(x-4,y2,x+4,y2);T(x+6,(y1+y2)/2+4,label,{a:'start',c:'var(--dim)'})};

  /* ---- top view ---- */
  let y=18;
  T(X(v.W/2),y,'Back of shelf',{c:'var(--mute)'});
  y+=20;
  T(ml,y-(stag?12:0)-4,small?'Hole centers from shelf edge':'Hole centers from left edge of shelf',{a:'start',c:'var(--mute)',fs:11});
  y+=(stag?28:16);
  c.forEach((cc,i)=>T(X(bx+cc),y-(stag&&i%2?13:0),fr(bx+cc),{c:'var(--dim)'}));
  y+=10;
  const y0=y, dpx=v.D*k, t=Math.max(3,v.T*k);
  out.push(`<rect x="${X(0)}" y="${y0}" width="${(v.W*k).toFixed(1)}" height="${dpx.toFixed(1)}" fill="var(--shelf)" stroke="var(--mute)" stroke-width="0.8"/>`);
  const by=y0+v.BB*k, fy=y0+(v.D-v.FF)*k-t;
  [by,fy].forEach(yy=>out.push(`<rect x="${X(bx)}" y="${yy.toFixed(1)}" width="${(L*k).toFixed(1)}" height="${t.toFixed(1)}" fill="var(--wood)" stroke="var(--woodedge)" stroke-width="0.8"/>`));
  c.forEach(cc=>Ln(X(bx+cc),by,X(bx+cc),fy+t,'var(--mute)','3 3'));
  const midX=n>1?X(bx+(c[0]+c[1])/2):X(bx+L/4);
  if(v.BB*k>14)vdim(midX,y0,by,fr(v.BB));
  if(v.FF*k>14)vdim(midX,fy+t,y0+dpx,fr(v.FF));
  if(fy-(by+t)>18)vdim(midX,by+t,fy,fr(calc.between)+(small?'':' between'));
  hdim(X(0),X(bx),by+t+16,fr(v.S),0);
  hdim(X(bx+L),X(v.W),by+t+16,fr(v.S),0);
  vdim(X(v.W)+12,y0,y0+dpx,fr(v.D));
  y=y0+dpx+22;
  hdim(X(bx),X(bx+L),y,`${fr(L)} boards`);
  y+=22;
  hdim(X(0),X(v.W),y,`${fr(v.W)} shelf`);
  y+=22;
  T(X(v.W/2),y,'Front of shelf',{c:'var(--mute)'});

  /* ---- elevations ---- */
  const elev=(title,H,Dh)=>{
    y+=38;
    T(X(bx),y,title,{a:'start',w:1,fs:13});
    y+=22+(stag?13:0);
    const pts=[0,...c,L];
    pts.slice(1).forEach((b,i)=>{const a=pts[i];hdim(X(bx+a),X(bx+b),y,fr(b-a),stag&&i%2?13:0)});
    y+=8;
    const top=y, hp=H*k, r=Dh/2*k;
    let d=`M${X(bx)} ${top+hp} L${X(bx)} ${top}`;
    c.forEach(cc=>{const cx=X(bx+cc);d+=` L${(cx-r).toFixed(1)} ${top} A${r.toFixed(1)} ${r.toFixed(1)} 0 0 0 ${(cx+r).toFixed(1)} ${top}`});
    d+=` L${X(bx+L)} ${top} L${X(bx+L)} ${top+hp} Z`;
    out.push(`<path d="${d}" fill="var(--wood)" stroke="var(--woodedge)" stroke-width="1"/>`);
    c.forEach(cc=>Ln(X(bx+cc),top-4,X(bx+cc),top+Math.min(r,hp)+4,'var(--mute)','2 2'));
    vdim(X(bx+L)+12,top,top+hp,fr(H));
    y=top+hp;
  };
  elev(`Back board — ${fr(L)} × ${fr(v.BH)}, ${n} × ${fr(v.BD)} half holes`,v.BH,v.BD);
  elev(`Front board — ${fr(L)} × ${fr(v.FH)}, ${n} × ${fr(v.FD)} half holes`,v.FH,v.FD);
  y+=18;
  return {w:Wpx,h:Math.ceil(y),body:out.join('')};
}

function render(){
  if(!calc){$('result').innerHTML='';$('tables').innerHTML='';$('warn').innerHTML='';draw();return}
  if(calc.err){$('result').innerHTML='';$('tables').innerHTML='';$('warn').innerHTML=`<p class="warn">${calc.err}</p>`;draw();return}
  const {v,L,n,c,pitch}=calc;
  const st=(b,l)=>`<div class="stat"><b>${b}</b><span>${l}</span></div>`;
  $('result').innerHTML=st(n,'holes per board')+st(n>1?fr(pitch):'—','center to center')+st(fr(L),'board length')+st(fr(calc.between),'between boards');
  $('warn').innerHTML=calc.warns.map(w=>`<p class="warn">${w}</p>`).join('');
  const rows=c.map((cc,i)=>`<tr><td>${i+1}</td><td class="n">${fr(cc)}</td><td class="n">${fr(v.S+cc)}</td></tr>`).join('');
  const tr=(a,b)=>`<tr><td>${a}</td><td class="n">${b}</td></tr>`;
  $('tables').innerHTML=`
  <div><h2>Hole centers</h2><table><thead><tr><th>#</th><th class="n">From board end</th><th class="n">From shelf edge</th></tr></thead><tbody>${rows}</tbody></table></div>
  <div><h2>Board placement</h2><table><tbody>
   ${tr('Board length (both)',fr(L))}
   ${tr('In from each side',fr(v.S))}
   ${tr('Front board, front edge to board',fr(v.FF))}
   ${tr('Back board, back edge to board',fr(v.BB))}
   ${tr('Space between boards',fr(calc.between))}
   ${tr('Board center to board center',fr(calc.between+v.T))}
   ${tr('Max. space allowed',fr(v.MG))}
  </tbody></table>${v.moved?`<p class="note" style="margin-top:8px">This shelf is deep enough that the boards moved in from ${fr(v.minFF)} to ${fr(v.FF)} at the front and ${fr(v.minBB)} to ${fr(v.BB)} at the back to keep ${fr(v.MG)} between them.</p>`:''}</div>
  <div><h2>Cabinet: ${fr(v.OH)} opening, ${calc.cab.ns} ${calc.cab.ns>1?'shelves':'shelf'}</h2><table><thead><tr><th>Shelf</th><th class="n">Underside from floor</th><th class="n">Top of shelf</th></tr></thead><tbody>${calc.cab.tiers.map((t,i)=>`<tr><td>${i+1}${i===0?' (bottom)':''}</td><td class="n">${fr(t.under)}</td><td class="n">${fr(t.top)}</td></tr>`).join('')}</tbody></table><p class="note" style="margin-top:8px">Every tier gets ${fr(calc.cab.clear)} clear above the shelf and ${fr(calc.cab.clearBoard)} above the back board.</p>${cabSvg()}</div>
  <div><h2>Wood left after drilling</h2><table><thead><tr><th></th><th class="n">Back</th><th class="n">Front</th></tr></thead><tbody>
   <tr><td>Between holes</td><td class="n">${n>1?fr(calc.backWeb):'—'}</td><td class="n">${n>1?fr(calc.frontWeb):'—'}</td></tr>
   <tr><td>At each end</td><td class="n">${fr(calc.backEnd)}</td><td class="n">${fr(calc.frontEnd)}</td></tr>
   <tr><td>Below holes</td><td class="n">${fr(calc.backBelow)}</td><td class="n">${fr(calc.frontBelow)}</td></tr>
  </tbody></table></div>`;
  draw();
}

function cabSvg(){
  const {v,cab}=calc;if(cab.clearBoard<0)return '';
  const H=260,k=H/v.OH,W=160,kd=W/v.D,x0=64,y0=12,f=n=>n.toFixed(1);
  let s=`<rect x="${x0}" y="${y0}" width="${W}" height="${H}" fill="none" stroke="var(--mute)"/>`;
  cab.tiers.forEach((t,i)=>{const yb=y0+H-t.under*k;
    s+=`<rect x="${x0}" y="${f(yb-v.T*k)}" width="${W}" height="${f(v.T*k)}" fill="var(--shelf)" stroke="var(--mute)" stroke-width="0.8"/>`;
    s+=`<rect x="${f(x0+v.FF*kd)}" y="${f(yb-(v.T+v.FH)*k)}" width="${f(v.T*kd)}" height="${f(v.FH*k)}" fill="var(--wood)" stroke="var(--woodedge)" stroke-width="0.8"/>`;
    s+=`<rect x="${f(x0+W-(v.BB+v.T)*kd)}" y="${f(yb-(v.T+v.BH)*k)}" width="${f(v.T*kd)}" height="${f(v.BH*k)}" fill="var(--wood)" stroke="var(--woodedge)" stroke-width="0.8"/>`;
    s+=`<line x1="${x0-6}" y1="${f(yb)}" x2="${x0}" y2="${f(yb)}" stroke="var(--dim)"/><text x="${x0-9}" y="${f(yb+4)}" font-size="12" text-anchor="end" fill="var(--dim)">${fr(t.under)}</text>`;});
  s+=`<text x="${x0-9}" y="${y0+4}" font-size="12" text-anchor="end" fill="var(--ink)">${fr(v.OH)}</text>`;
  s+=`<text x="${x0}" y="${y0+H+18}" font-size="12" fill="var(--mute)">Front</text><text x="${x0+W}" y="${y0+H+18}" font-size="12" text-anchor="end" fill="var(--mute)">Back</text>`;
  return `<svg viewBox="0 0 ${x0+W+8} ${H+y0+26}" style="display:block;width:100%;max-width:280px;margin-top:12px" font-family="Inter,sans-serif" role="img" aria-label="Side view of the cabinet with shelf positions">${s}</svg>`;
}

function update(){
  calc=compute();
  document.querySelectorAll('.chip').forEach(b=>b.classList.toggle('on',parse(b.dataset.w)===parse($('W').value)));
  try{const o={};for(const k of ids)o[k]=$(k).value;localStorage.setItem('shelfcalc',JSON.stringify(o))}catch(e){}
  render();
}

$('f').addEventListener('input',update);
$('f').addEventListener('change',update);
$('f').addEventListener('submit',e=>e.preventDefault());
$('reset').addEventListener('click',()=>{for(const k of ids)$(k).value=DEF[k];history.replaceState(null,'',location.pathname);update()});
$('copy').addEventListener('click',async()=>{
  if(!calc||calc.err)return;
  const {v,L,n,c,pitch}=calc;
  const txt=[`Shelf ${fr(v.W)} x ${fr(v.D)}`,`Boards: ${fr(L)} long, ${fr(v.S)} in from each side`,`Front board ${fr(v.FF)} from front, back board ${fr(v.BB)} from back, ${fr(calc.between)} between`,`${n} holes${n>1?` on ${fr(pitch)} centers`:''}`,`Hole centers from board end: ${c.map(fr).join(', ')}`,`Hole centers from shelf edge: ${c.map(x=>fr(x+v.S)).join(', ')}`,`Cabinet ${fr(v.OH)} opening, ${calc.cab.ns} shelves: undersides at ${calc.cab.tiers.map(t=>fr(t.under)).join(', ')} from the floor, ${fr(calc.cab.clear)} clear per tier`].join('\n');
  try{await navigator.clipboard.writeText(txt);$('copied').textContent='Copied'}catch(e){$('copied').textContent='Copy not allowed here'}
  setTimeout(()=>$('copied').textContent='',2500);
});

const PAL={'var(--ink)':'#10131a','var(--mute)':'#5d6168','var(--dim)':'#c1121f','var(--wood)':'#efc27e','var(--woodedge)':'#8a5a17','var(--shelf)':'#ecebe6'};
function loadJsPDF(){
  if(window.jspdf) return Promise.resolve(window.jspdf.jsPDF);
  return new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';s.onload=()=>res(window.jspdf.jsPDF);s.onerror=()=>rej(new Error('load'));document.head.appendChild(s)});
}
function svgPng(){
  const b=build(1000);
  let body=b.body;for(const k in PAL)body=body.split(k).join(PAL[k]);
  const xml=`<svg xmlns="http://www.w3.org/2000/svg" width="${b.w}" height="${b.h}" viewBox="0 0 ${b.w} ${b.h}" font-family="Helvetica,Arial,sans-serif"><rect width="100%" height="100%" fill="#fff"/>${body}</svg>`;
  return new Promise((res,rej)=>{
    const img=new Image();const url=URL.createObjectURL(new Blob([xml],{type:'image/svg+xml'}));
    img.onload=()=>{const sc=2.5,cv=document.createElement('canvas');cv.width=b.w*sc;cv.height=b.h*sc;const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);g.drawImage(img,0,0,cv.width,cv.height);URL.revokeObjectURL(url);res({data:cv.toDataURL('image/png'),w:b.w,h:b.h})};
    img.onerror=()=>rej(new Error('img'));img.src=url;
  });
}
const plain=s=>s.replace(/≈/g,'~').replace(/×/g,'x').replace(/—/g,'-');
async function makePdf(){
  const jsPDF=await loadJsPDF();
  const {v,L,n,c,pitch}=calc;
  const doc=new jsPDF({orientation:'landscape',unit:'pt',format:'letter'});
  const PW=792,PH=612,M=36;
  doc.setFont('helvetica','bold');doc.setFontSize(16);
  doc.text(plain(`Shelf rack plan - ${fr(v.W)} wide shelf`),M,M+8);
  doc.setFont('helvetica','normal');doc.setFontSize(10);doc.setTextColor(93,97,104);
  doc.text(plain(`${n} holes${n>1?` on ${fr(pitch)} centers`:''}  |  Boards ${fr(L)} long, ${fr(v.S)} from each side, ${fr(v.FF)} from front, ${fr(v.BB)} from back`),M,M+26);
  const im=await svgPng();
  const maxW=PW-2*M,maxH=PH-M-60-24;let w=maxW,h=w*im.h/im.w;if(h>maxH){h=maxH;w=h*im.w/im.h}
  doc.addImage(im.data,'PNG',M+(maxW-w)/2,M+40,w,h);
  doc.setFontSize(8);doc.text('All dimensions in inches. Hole centers sit on the top edge of each board. Rounded to nearest 1/16".',M,PH-20);
  doc.addPage('letter','landscape');
  doc.setTextColor(16,19,26);doc.setFont('helvetica','bold');doc.setFontSize(16);doc.text('Cut and drill measurements',M,M+8);
  let y=M+40;
  const head=(t,x)=>{doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text(t,x,y)};
  const row=(x,cols,yy,bold)=>{doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(10);cols.forEach(([t,dx,al])=>doc.text(plain(t),x+dx,yy,{align:al||'left'}))};
  head('Hole centers',M);
  row(M,[['#',0],['From board end',150,'right'],['From shelf edge',250,'right']],y+20,1);
  c.forEach((cc,i)=>row(M,[[String(i+1),0],[fr(cc),150,'right'],[fr(v.S+cc),250,'right']],y+38+i*16));
  const x2=M+300;
  head('Board placement',x2);
  [['Board length (both)',fr(L)],['In from each side',fr(v.S)],['Front edge to front board',fr(v.FF)],['Back edge to back board',fr(v.BB)],['Space between boards',fr(calc.between)],['Board center to center',fr(calc.between+v.T)],['Shelf depth',fr(v.D)],['Board thickness',fr(v.T)]].forEach(([a,b],i)=>row(x2,[[a,0],[b,200,'right']],y+20+i*16));
  const x3=M+540;
  head('Wood left after drilling',x3);
  row(x3,[['',0],['Back',130,'right'],['Front',190,'right']],y+20,1);
  [['Between holes',n>1?fr(calc.backWeb):'-',n>1?fr(calc.frontWeb):'-'],['At each end',fr(calc.backEnd),fr(calc.frontEnd)],['Below holes',fr(calc.backBelow),fr(calc.frontBelow)]].forEach((r,i)=>row(x3,[[r[0],0],[r[1],130,'right'],[r[2],190,'right']],y+38+i*16));
  y+=38+Math.max(n,8)*16+30;
  head('Boards',M);
  row(M,[[`Back board: ${fr(L)} long x ${fr(v.BH)} tall, ${n} half holes ${fr(v.BD)} across`,0]],y+20);
  row(M,[[`Front board: ${fr(L)} long x ${fr(v.FH)} tall, ${n} half holes ${fr(v.FD)} across`,0]],y+36);
  y+=66;head('Cabinet',M);
  row(M,[[`${fr(v.OH)} opening, ${calc.cab.ns} shelves. Shelf undersides from cabinet floor: ${calc.cab.tiers.map(t=>fr(t.under)).join(', ')}. ${fr(calc.cab.clear)} clear above each shelf.`,0]],y+20);
  return doc.output('blob');
}
$('print').addEventListener('click',()=>{if(calc&&!calc.err){$('printhead').textContent=plain(`Shelf rack plan - ${fr(calc.v.W)} wide x ${fr(calc.v.D)} deep shelf`);window.print()}});
$('pdf').addEventListener('click',async()=>{
  if(!calc||calc.err)return;
  const btn=$('pdf');btn.disabled=true;$('copied').textContent='Making PDF…';
  try{
    const blob=await makePdf();
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`shelf-rack-${String(calc.v.W).replace('.','_')}in.pdf`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    $('copied').textContent='PDF downloaded';
  }catch(e){
    $('copied').textContent='Could not make the PDF — check your internet connection';
  }finally{btn.disabled=false;setTimeout(()=>$('copied').textContent='',4000)}
});
$('share').addEventListener('click',async()=>{
  const q=new URLSearchParams();for(const k of ids)if($(k).value!==DEF[k])q.set(k,$(k).value);
  const url=location.origin+location.pathname+(q.toString()?'?'+q:'');
  try{await navigator.clipboard.writeText(url);$('copied').textContent='Link to this setup copied'}catch(e){$('copied').textContent=url}
  setTimeout(()=>$('copied').textContent='',4000);
});
const ro=new ResizeObserver(()=>draw());ro.observe($('fig'));
update();
}
