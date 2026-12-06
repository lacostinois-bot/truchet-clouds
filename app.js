{
const $=id=>document.getElementById(id), cv=$('cv');
const S={m:6,n:8,N:6,w:21,ink:'#111111',bg:'#ffffff',edges:true,tool:'rotate',brush:-1,p:70,cells:[]};
const f=x=>+x.toFixed(5);
const rnd4=()=>Math.random()*4|0;
const rndCell=()=>({t:Math.random()*100<S.p?0:1,r:rnd4()});

// ---- tile geometry (unit square, y down), traced from the uploaded SVG ----
function cloudD(N){
  let d='';
  for(let k=1;k<=N;k++){const r=k/N;d+=`M1 ${f(1-r)}A${f(r)} ${f(r)} 0 0 0 ${f(1-r)} 1`;}
  for(let k=1;k<=N-2;k++){
    const r=k/N,s=(r*r+1)/2,disc=2*r*r-s*s;
    if(disc<=1e-9){d+=`M0 ${f(r)}A${f(r)} ${f(r)} 0 0 0 ${f(r)} 0`;continue;}
    const q=Math.sqrt(disc),a=(s-q)/2,b=(s+q)/2; // where this arc meets the big corner-to-corner arc
    d+=`M0 ${f(r)}A${f(r)} ${f(r)} 0 0 0 ${f(a)} ${f(b)}M${f(b)} ${f(a)}A${f(r)} ${f(r)} 0 0 0 ${f(r)} 0`;
  }
  return d;
}
function stripesD(N){let d='';for(let k=0;k<=N;k++)d+=`M0 ${f(k/N)}H1`;return d;}
// variants: 0-3 cloud rotations, 4-5 stripes (horizontal, vertical)
const vOf=c=>c.t===0?c.r:4+(c.r%2);
const cellOf=v=>v<4?{t:0,r:v}:{t:1,r:v-4};
function defs(){
  const c=cloudD(S.N),s=stripesD(S.N);
  return [0,1,2,3,4,5].map(v=>`<g id="tv${v}" transform="rotate(${90*(v<4?v:v-4)} .5 .5)"><path d="${v<4?c:s}"/></g>`).join('');
}
const sw=()=>S.w/1000;

function svgString(full){
  const {m,n}=S,pad=.12,W=n+2*pad,H=m+2*pad;
  let uses='';
  S.cells.forEach((c,i)=>{uses+=`<use href="#tv${vOf(c)}" xlink:href="#tv${vOf(c)}" x="${i%n}" y="${i/n|0}"/>`;});
  let e='';
  if(S.edges){for(let r=0;r<=m;r++)e+=`M0 ${r}H${n}`;for(let c=0;c<=n;c++)e+=`M${c} 0V${m}`;}
  const size=full?` width="${Math.round(W*100)}" height="${Math.round(H*100)}"`:'';
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${-pad} ${-pad} ${W} ${H}"${size}>`+
   `<defs>${defs()}</defs><rect x="${-pad}" y="${-pad}" width="${W}" height="${H}" fill="${S.bg}"/>`+
   `<g fill="none" stroke="${S.ink}" stroke-width="${sw()}" stroke-linecap="round">${uses}</g>`+
   (e?`<path d="${e}" fill="none" stroke="#cfcfcf" stroke-width="${f(sw()*.38)}" stroke-linecap="round"/>`:'')+
   (full?'':`<g id="sel"></g><rect id="src" width="1" height="1" fill="#e0261b" fill-opacity=".18" stroke="#e0261b" stroke-width="${f(sw()*.8)}" visibility="hidden"/><rect id="hov" width="1" height="1" fill="#e0261b" fill-opacity=".08" stroke="#e0261b" stroke-width="${f(sw()*.6)}" visibility="hidden"/>`)+
   `</svg>`;
}
function draw(){
  const tmp=svgString(false);
  cv.setAttribute('viewBox',tmp.match(/viewBox="([^"]+)"/)[1]);
  cv.innerHTML=tmp.replace(/^<svg[^>]*>|<\/svg>$/g,'');drawSel();
  save();
}
function palette(){
  const c=cloudD(S.N),s=stripesD(S.N);
  $('pal').innerHTML=[0,1,2,3,4,5].map(v=>`<button data-v="${v}" class="${S.brush===v&&S.tool==='pick'?'on':''}" aria-label="${v<4?'Cloud, '+v*90+'°':'Stripes, '+(v===4?'horizontal':'vertical')}"><svg viewBox="-.08 -.08 1.16 1.16"><rect x="-.08" y="-.08" width="1.16" height="1.16" fill="${S.bg}"/><g transform="rotate(${90*(v<4?v:v-4)} .5 .5)"><path d="${v<4?c:s}" fill="none" stroke="${S.ink}" stroke-width="${Math.max(.03,sw())}" stroke-linecap="round"/></g></svg></button>`).join('');
}

// ---- history & storage ----
let hist=[],fut=[];
const snap=()=>JSON.stringify({m:S.m,n:S.n,cells:S.cells});
function push(){hist.push(snap());if(hist.length>200)hist.shift();fut=[];}
function restore(s){const o=JSON.parse(s);if(o.m!==S.m||o.n!==S.n)sel=new Set();S.m=o.m;S.n=o.n;S.cells=o.cells;syncInputs();draw();}
function save(){try{localStorage.setItem('truchet-clouds',JSON.stringify(S));}catch(e){}}
try{const o=JSON.parse(localStorage.getItem('truchet-clouds'));if(o&&o.cells&&o.cells.length===o.m*o.n)Object.assign(S,o);}catch(e){}
if(S.tool==='paint')S.tool='pick';
if(S.cells.length!==S.m*S.n)S.cells=Array.from({length:S.m*S.n},rndCell);

function resize(m,n){
  m=Math.max(1,Math.min(40,m|0||1));n=Math.max(1,Math.min(40,n|0||1));
  if(m===S.m&&n===S.n){syncInputs();return;}
  push();
  const c=[];for(let r=0;r<m;r++)for(let k=0;k<n;k++)c.push(r<S.m&&k<S.n?S.cells[r*S.n+k]:rndCell());
  S.m=m;S.n=n;S.cells=c;sel=new Set();syncInputs();draw();
}

// ---- patterns ----
const PAT={
  'Rings':(r,c)=>({t:0,r:[[0,1],[3,2]][r%2][c%2]}),
  'Petals':(r,c)=>({t:0,r:[[2,3],[1,0]][r%2][c%2]}),
  'Bloom':(r,c)=>{const top=r+.5<S.m/2,left=c+.5<S.n/2;return{t:0,r:top?(left?0:1):(left?3:2)}},
  'Burst':(r,c)=>{const top=r+.5<S.m/2,left=c+.5<S.n/2;return{t:0,r:top?(left?2:3):(left?1:0)}},
  'Drift':()=>({t:0,r:0}),
  'Scales':(r,c)=>({t:0,r:c%2?1:0}),
  'Checker':(r,c)=>({t:0,r:(r+c)%2?2:0}),
  'Weave':(r,c)=>(r+c)%2?{t:1,r:r%2}:{t:0,r:[[0,1],[3,2]][(r>>1)%2][(c>>1)%2]},
  'Sky & sea':(r)=>r<Math.ceil(S.m*.6)?{t:0,r:rnd4()}:{t:1,r:0},
  'Spin only':(r,c,o)=>({t:o.t,r:rnd4()}),
  'Rows':(r)=>r%2?{t:1,r:0}:{t:0,r:rnd4()},
  'Columns':(r,c)=>c%2?{t:1,r:1}:{t:0,r:rnd4()},
};
$('pats').innerHTML=Object.keys(PAT).map(k=>`<button class="btn" data-p="${k}">${k}</button>`).join('');
function apply(fn){push();S.cells=S.cells.map((o,i)=>fn(i/S.n|0,i%S.n,o));draw();}

// ---- pointer interaction on the grid ----
let down=null,selecting=false,selBase=new Set(),sel=new Set();
function rectSel(a,b){const s=new Set(selBase),r0=Math.min(a/S.n|0,b/S.n|0),r1=Math.max(a/S.n|0,b/S.n|0),c0=Math.min(a%S.n,b%S.n),c1=Math.max(a%S.n,b%S.n);for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++)s.add(r*S.n+c);return s;}
function drawSel(){const g=$('sel');if(g)g.innerHTML=S.tool==='pick'?[...sel].map(i=>`<rect x="${i%S.n}" y="${i/S.n|0}" width="1" height="1" fill="#e0261b" fill-opacity=".16" stroke="#e0261b" stroke-width="${f(sw()*.7)}"/>`).join(''):'';$('selc').textContent=sel.size?sel.size+' selected':'';}
function cellAt(e){
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(cv.getScreenCTM().inverse());
  const c=Math.floor(p.x),r=Math.floor(p.y);
  return c>=0&&c<S.n&&r>=0&&r<S.m?r*S.n+c:null;
}
function mark(id,i){const el=$(id);if(!el)return;if(i==null){el.setAttribute('visibility','hidden');return;}el.setAttribute('x',i%S.n);el.setAttribute('y',i/S.n|0);el.setAttribute('visibility','visible');}
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerdown',e=>{
  const i=cellAt(e);if(i==null)return;
  cv.setPointerCapture(e.pointerId);
  const c=S.cells[i];
  if(e.button===2||(S.tool==='flip')){push();S.cells[i]={t:1-c.t,r:c.r};draw();return;}
  if(S.tool==='rotate'){push();S.cells[i]={t:c.t,r:(c.r+(e.shiftKey||e.altKey?3:1))%4};draw();mark('hov',i);return;}
  if(S.tool==='cycle'){push();const v=(vOf(c)+(e.shiftKey||e.altKey?5:1))%6;S.cells[i]=cellOf(v);draw();mark('hov',i);return;}
  if(S.tool==='pick'){selecting=true;down=i;const add=e.shiftKey||e.ctrlKey||e.metaKey;if(add&&sel.has(i)&&sel.size){sel.delete(i);selecting=false;drawSel();return;}selBase=add?new Set(sel):new Set();sel=rectSel(i,i);drawSel();return;}
  if(S.tool==='swap'){down=i;mark('src',i);}
});
cv.addEventListener('pointermove',e=>{
  const i=cellAt(e);mark('hov',i);
  if(selecting&&i!=null){sel=rectSel(down,i);drawSel();}
});
cv.addEventListener('pointerup',e=>{
  const i=cellAt(e);
  if(S.tool==='swap'&&down!=null){
    if(i!=null&&i!==down){push();const t=S.cells[i];S.cells[i]=S.cells[down];S.cells[down]=t;draw();}
    else mark('src',null);
  }
  down=null;selecting=false;
});
cv.addEventListener('pointerleave',()=>mark('hov',null));

// ---- controls ----
const HINT={rotate:'Click a tile to turn it 90° clockwise (Shift-click turns it back). Right-click flips a tile between cloud and stripes.',
  pick:'Click a tile, or drag across a block, to select it (Shift-click adds or removes). Then pick a tile below to fill the selection.',
  cycle:'Click a tile to step it through all six tiles: four cloud turns, then stripes across and down. Shift-click steps back.',
  swap:'Drag one tile onto another to swap them.',
  flip:'Click a tile to switch it between cloud and stripes, keeping its rotation.'};
function setTool(t){S.tool=t;document.querySelectorAll('#tools .btn').forEach(b=>b.classList.toggle('on',b.dataset.t===t));$('hint').textContent=HINT[t];palette();drawSel();save();}
function syncInputs(){
  $('m').value=S.m;$('n').value=S.n;$('p').value=S.p;$('pv').textContent=S.p+'%';
  $('N').value=S.N;$('Nv').textContent=S.N;$('w').value=S.w;$('wv').textContent=S.w;
  $('ink').value=S.ink;$('bgc').value=S.bg;$('edges').checked=S.edges;
}
document.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const [k,d]=b.dataset.d.split(',');resize(k==='m'?S.m+ +d:S.m,k==='n'?S.n+ +d:S.n);});
$('m').onchange=()=>resize(+$('m').value,S.n);
$('n').onchange=()=>resize(S.m,+$('n').value);
$('tools').onclick=e=>{const b=e.target.closest('[data-t]');if(b)setTool(b.dataset.t);};
$('pal').onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;S.brush=+b.dataset.v;if(S.tool!=='pick')setTool('pick');if(sel.size){push();sel.forEach(i=>S.cells[i]=cellOf(S.brush));draw();}else $('hint').textContent='Select some of the grid first, then pick a tile to fill it.';palette();};
$('selall').onclick=()=>{if(S.tool!=='pick')setTool('pick');sel=new Set(S.cells.map((_,i)=>i));drawSel();};
$('selnone').onclick=()=>{sel=new Set();drawSel();};
$('pats').onclick=e=>{const b=e.target.closest('[data-p]');if(b)apply(PAT[b.dataset.p]);};
$('rand').onclick=()=>apply(()=>rndCell());
$('p').oninput=()=>{S.p=+$('p').value;$('pv').textContent=S.p+'%';save();};
$('N').oninput=()=>{S.N=+$('N').value;$('Nv').textContent=S.N;draw();palette();};
$('w').oninput=()=>{S.w=+$('w').value;$('wv').textContent=S.w;draw();palette();};
$('ink').oninput=()=>{S.ink=$('ink').value;draw();palette();};
$('bgc').oninput=()=>{S.bg=$('bgc').value;draw();palette();};
$('edges').onchange=()=>{S.edges=$('edges').checked;draw();};
function undo(){if(!hist.length)return;fut.push(snap());restore(hist.pop());}
function redo(){if(!fut.length)return;hist.push(snap());restore(fut.pop());}
$('undo').onclick=undo;$('redo').onclick=redo;
document.addEventListener('keydown',e=>{
  if(e.target.matches('input,textarea'))return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo();}
  else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo();}
  else if(e.key==='Escape'){sel=new Set();drawSel();}
  else if(e.key==='r'&&!e.ctrlKey&&!e.metaKey)$('rand').click();
});
$('copy').onclick=async()=>{
  const s=svgString(true),out=$('out');out.value=s;
  try{await navigator.clipboard.writeText(s);$('toast').textContent='SVG copied to the clipboard.';out.style.display='none';}
  catch(err){out.style.display='block';out.select();$('toast').textContent='Copy was blocked here; the SVG is selected below, copy it manually.';}
  setTimeout(()=>$('toast').textContent='',4000);
};
function dl(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}
const fname=ext=>`truchet-clouds-${S.m}x${S.n}.${ext}`;
$('dsvg').onclick=()=>dl(fname('svg'),new Blob([svgString(true)],{type:'image/svg+xml'}));
$('dpng').onclick=()=>{
  const s=svgString(true),W=+s.match(/width="(\d+)"/)[1],H=+s.match(/height="(\d+)"/)[1];
  const img=new Image(),url=URL.createObjectURL(new Blob([s],{type:'image/svg+xml'}));
  img.onload=()=>{const k=2,c=document.createElement('canvas');c.width=W*k;c.height=H*k;const g=c.getContext('2d');g.drawImage(img,0,0,W*k,H*k);URL.revokeObjectURL(url);c.toBlob(b=>dl(fname('png'),b),'image/png');};
  img.src=url;
};
syncInputs();setTool(S.tool);draw();
}
