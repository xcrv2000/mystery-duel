import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const requestedManifest = process.argv.slice(2).find(value => value.startsWith('--manifest='))?.slice('--manifest='.length);
const currentManifest = ['visual/cards-v06.json', 'visual/cards-v05.json', 'visual/cards-v04.json', 'visual/cards-v03.json', 'visual/cards-v02.json', 'visual/cards-v01.json'].find(p => fs.existsSync(path.join(root, p)));
const manifestPath = path.join(root, requestedManifest || currentManifest);
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, ''));
const cast = JSON.parse(fs.readFileSync(path.join(root, 'visual/characters.json'), 'utf8').replace(/^\uFEFF/, '')).characters;
const work = path.join(root, 'visual/render-work');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const qualities = {
  '观察': { color: '#FFD43B', icon: '<path d="M-44 0Q0-44 44 0Q0 44-44 0Z" fill="none" stroke="currentColor" stroke-width="8"/><circle r="13"/>' },
  '重建': { color: '#25DCE3', icon: '<path d="M-33 27V-23H25V19H-8" fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="miter"/><circle cx="-33" cy="27" r="9"/><circle cx="25" cy="-23" r="9"/><path d="M-16 10L-2 19-16 29Z"/>' },
  '推理': { color: '#467DFF', icon: '<path d="M0-29L-33 27H33Z" fill="none" stroke="currentColor" stroke-width="8"/><circle cy="-29" r="12"/><circle cx="-33" cy="27" r="12"/><circle cx="33" cy="27" r="12"/>' },
  '科学': { color: '#64EE61', icon: '<path d="M-18-34H18M-11-34V-7L-35 30Q-39 37-29 37H29Q39 37 35 30L11-7V-34" fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="round"/><path d="M-20 16H20L31 33H-31Z"/><circle cx="4" cy="-9" r="4"/>' },
  '心理': { color: '#B06AFF', icon: '<path d="M-22 36V17L-35 10-22-9-22-20-7-35H17L30-21 25 3 11 19V36Z"/><circle cx="5" cy="-10" r="9" fill="var(--flag)"/>' },
  '语用': { color: '#FF983D', icon: '<path d="M-39-23H-8V6H-25Q-26 21-39 30V14Q-31 7-31 0H-39ZM9-23H40V6H23Q22 21 9 30V14Q17 7 17 0H9Z"/>' }
};

function svgCard(card) {
  const art = fs.readFileSync(path.join(root, card.art_path)).toString('base64');
  const chars = [...card.name];
  const font = chars.length <= 6 ? 111 : chars.length === 7 ? 104 : chars.length === 8 ? 94 : chars.length === 9 ? 85 : 78;
  const step = font + 5;
  const title = chars.map((char, i) => `<text x="110" y="${103 + i * step}" font-size="${font}" dominant-baseline="central" text-anchor="middle">${esc(char)}</text>`).join('');
  const flagHeight = 178, gap = 20, bottom = 1492;
  const top = bottom - card.qualities.length * flagHeight - (card.qualities.length - 1) * gap;
  const flags = card.qualities.map((name, i) => {
    const q = qualities[name], y = top + i * (flagHeight + gap);
    return `<g style="--flag:${q.color}" color="#111116" fill="#111116"><path d="M40 ${y}H180V${y + flagHeight}L110 ${y + flagHeight - 27}L40 ${y + flagHeight}Z" fill="${q.color}"/><g transform="translate(110 ${y + 52})">${q.icon}</g><text class="quality-label" x="110" y="${y + 126}" text-anchor="middle" dominant-baseline="central" font-size="43" fill="#111116">${name}</text></g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1536" viewBox="0 0 1024 1536" role="img" aria-label="${esc(card.name)}"><defs><clipPath id="card"><path d="M52 16H968L1008 56V1480L968 1520H52L16 1484V52Z"/></clipPath><clipPath id="art"><rect x="208" y="16" width="800" height="1504"/></clipPath></defs><style>text{font-family:'Noto Sans SC','Microsoft YaHei',sans-serif;font-weight:900;fill:#FFF8E8}.quality-label{fill:#111116}</style><rect width="1024" height="1536" fill="#111116"/><g clip-path="url(#card)"><image href="data:image/png;base64,${art}" x="208" y="16" width="800" height="1504" preserveAspectRatio="${card.art_alignment || 'xMidYMid'} slice" clip-path="url(#art)"/><path d="M16 16H208V1520H16Z" fill="#111116"/>${title}${flags}<path d="M208 16V1520" stroke="#111116" stroke-width="4"/></g><path d="M52 16H968L1008 56V1480L968 1520H52L16 1484V52Z" fill="none" stroke="#FFF8E8" stroke-width="8" stroke-linejoin="miter"/></svg>`;
}

class CDP {
  constructor(url) {
    this.next = 1; this.pending = new Map(); this.ws = new WebSocket(url);
    this.ready = new Promise((resolve, reject) => {this.ws.addEventListener('open', resolve, {once:true}); this.ws.addEventListener('error', reject, {once:true});});
    this.ws.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      if (!message.id) return;
      const request = this.pending.get(message.id); if (!request) return;
      this.pending.delete(message.id);
      if (message.error) request.reject(new Error(JSON.stringify(message.error))); else request.resolve(message.result);
    });
  }
  async send(method, params = {}) {
    await this.ready; const id = this.next++;
    return new Promise((resolve, reject) => {this.pending.set(id, {resolve, reject});this.ws.send(JSON.stringify({id,method,params}));});
  }
}

async function openBrowser() {
  fs.mkdirSync(work, {recursive:true});
  return {client:null,browser:null};
}

async function screenshot(client, htmlPath, outPath, width=1024, height=1536) {
  const profile=path.join(work,`offline-profile-${process.pid}`);
  const exe='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
  const browser=spawn(exe,['--headless','--no-sandbox','--disable-gpu','--disable-crash-reporter','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-extensions','--allow-file-access-from-files','--hide-scrollbars','--force-device-scale-factor=1','--run-all-compositor-stages-before-draw','--virtual-time-budget=1800',`--user-data-dir=${profile}`,`--window-size=${width},${height}`,`--screenshot=${outPath}`,pathToFileURL(htmlPath).href],{windowsHide:true,stdio:'ignore'});
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{browser.kill();reject(new Error('Local browser screenshot timed out'));},45000);browser.once('error',error=>{clearTimeout(timer);reject(error)});browser.once('close',code=>{clearTimeout(timer);if(code===0||fs.existsSync(outPath))resolve();else reject(new Error('Local browser exited '+code));});});
  if(!fs.existsSync(outPath))throw new Error('Screenshot was not created: '+outPath);
}

function saveManifest() {
  const temp = manifestPath+'.tmp';fs.writeFileSync(temp,JSON.stringify(manifest,null,2),'utf8');fs.renameSync(temp,manifestPath);
}

function gallery() {
  const data=manifest.cards.map(c=>({id:c.id,name:c.name,qualities:c.qualities,event:c.event,cast:c.cast.map(id=>cast.find(x=>x.id===id).name),explanation:c.explanation,card:c.card_path.replace(/^visual\//,''),art:c.art_path.replace(/^visual\//,''),svg:c.svg_path.replace(/^visual\//,'')}));
  const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>未定稿公馆 · 38张诡计卡</title><style>
  *{box-sizing:border-box}body{margin:0;background:#111116;color:#fff8e8;font-family:'Noto Sans SC','Microsoft YaHei',sans-serif}button,input,select{font:inherit}button,a{touch-action:manipulation}header{padding:38px clamp(16px,4vw,64px) 24px;background:#ff334b;color:#111116;border-bottom:8px solid #fff8e8}header p{margin:0 0 10px;font-size:13px;font-weight:800;letter-spacing:.2em}h1{margin:0;font-size:clamp(30px,5vw,64px);font-weight:950;line-height:1.15}header small{display:block;margin-top:14px;font-size:14px}main{padding:24px clamp(16px,4vw,64px) 48px}.filters{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:22px}.filters input,.filters select{min-height:44px;padding:10px 12px;border:2px solid #fff8e8;border-radius:0;background:#111116;color:#fff8e8}.filters input{flex:1;min-width:180px}.filters button{min-height:44px;padding:8px 13px;border:2px solid #fff8e8;background:transparent;color:#fff8e8;font-weight:800;cursor:pointer}.filters button.active{background:var(--q,#fff8e8);color:#111116;border-color:var(--q,#fff8e8)}.count{font-size:13px;margin:0 0 18px;opacity:.75}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:24px 16px}.tile{display:block;padding:0;text-align:left;background:none;color:inherit;border:0;cursor:pointer;transition:transform .16s}.tile:hover{transform:translateY(-5px)}.tile:focus-visible{outline:3px solid #25dce3;outline-offset:5px}.tile img{display:block;width:100%;aspect-ratio:2/3;object-fit:contain}.tile h2{font-size:17px;margin:10px 0 6px}.tile p{font-size:12px;margin:0;color:#c8c4bb;line-height:1.6}.tile .num{color:#ff334b;margin-right:8px;font-size:12px}dialog{padding:0;border:2px solid #fff8e8;background:#111116;color:#fff8e8;max-width:1000px;width:calc(100vw - 24px);max-height:calc(100dvh - 24px)}dialog::backdrop{background:#000d}.detail{display:grid;grid-template-columns:minmax(0,1fr) 300px}.image-wrap{background:#08080c;display:grid;place-items:center}.image-wrap img{max-width:100%;max-height:calc(100dvh - 32px);display:block}.info{padding:24px;overflow:auto}.info h2{font-size:26px;line-height:1.35}.info p{font-size:14px;line-height:1.8}.actions{display:flex;gap:8px;flex-wrap:wrap;margin:20px 0}.actions button,.actions a,.close{background:#fff8e8;color:#111116;border:0;border-radius:0;padding:10px 12px;font-weight:800;cursor:pointer;text-decoration:none;min-height:44px}.close{float:right;background:#ff334b}.actions .nav{background:#25dce3}@media(max-width:650px){.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 12px}.detail{display:block}.image-wrap img{max-height:70dvh}.info{padding:18px}.info h2{margin-top:8px}header{padding-top:26px}.filters select{max-width:100%}}@media(prefers-reduced-motion:reduce){.tile{transition:none}}
  </style></head><body><header><p>未定稿公馆</p><h1>38张诡计卡</h1><small>六位作家，同一场聚会。点击卡面查看大图。</small></header><main><div class="filters"><input id="search" type="search" aria-label="搜索卡名" placeholder="搜索卡名"><select id="person" aria-label="筛选角色"><option value="">全部角色</option>${cast.map(c=>`<option>${esc(c.name)}</option>`).join('')}</select><select id="event" aria-label="筛选事件"><option value="">全部事件</option>${[...new Set(data.map(c=>c.event))].map(e=>`<option>${esc(e)}</option>`).join('')}</select></div><div class="filters" id="qualities"><button data-quality="" class="active">全部素质</button>${Object.entries(qualities).map(([name,q])=>`<button data-quality="${name}" style="--q:${q.color}">${name}</button>`).join('')}</div><p class="count" id="count"></p><div class="grid" id="grid"></div></main><dialog id="dialog"><div class="detail"><div class="image-wrap"><img id="large" alt=""></div><div class="info"><button class="close" id="close" aria-label="关闭大图">关闭</button><h2 id="title"></h2><p id="detailText"></p><div class="actions"><button id="toggle">查看插画</button><a id="download" download>保存卡面</a></div><div class="actions"><button class="nav" id="prev">上一张</button><button class="nav" id="next">下一张</button></div></div></div></dialog><script>
  const cards=${JSON.stringify(data).replace(/</g,'\\u003c')};let selectedQuality='',visible=cards,index=0,artMode=false;const grid=document.querySelector('#grid'),dialog=document.querySelector('#dialog');const html=s=>String(s).replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));function draw(){const text=document.querySelector('#search').value.trim(),person=document.querySelector('#person').value,event=document.querySelector('#event').value;visible=cards.filter(c=>(!text||c.name.includes(text))&&(!person||c.cast.includes(person))&&(!event||c.event===event)&&(!selectedQuality||c.qualities.includes(selectedQuality)));document.querySelector('#count').textContent=visible.length+' / 38 张';grid.innerHTML=visible.map((c,i)=>'<button class="tile" data-index="'+i+'"><img loading="lazy" src="'+encodeURI(c.card)+'" alt="'+html(c.name)+'"><h2><span class="num">'+c.id+'</span>'+html(c.name)+'</h2><p>'+c.qualities.join(' · ')+'</p><p>'+c.cast.join(' / ')+'</p></button>').join('');}function show(i){index=(i+visible.length)%visible.length;artMode=false;const c=visible[index];document.querySelector('#title').textContent=c.name;document.querySelector('#large').src=encodeURI(c.card);document.querySelector('#large').alt=c.name;document.querySelector('#detailText').innerHTML='素质：'+c.qualities.join('、')+'<br>角色：'+c.cast.join('、')+'<br>事件：'+html(c.event)+'<br><br>'+html(c.explanation);document.querySelector('#download').href=encodeURI(c.card);document.querySelector('#toggle').textContent='查看插画';if(!dialog.open)dialog.showModal();}grid.addEventListener('click',e=>{const tile=e.target.closest('[data-index]');if(tile)show(Number(tile.dataset.index));});document.querySelectorAll('#search,#person,#event').forEach(e=>e.addEventListener(e.tagName==='INPUT'?'input':'change',draw));document.querySelector('#qualities').addEventListener('click',e=>{const b=e.target.closest('[data-quality]');if(!b)return;selectedQuality=b.dataset.quality;document.querySelectorAll('[data-quality]').forEach(n=>n.classList.toggle('active',n===b));draw();});document.querySelector('#close').onclick=()=>dialog.close();document.querySelector('#prev').onclick=()=>show(index-1);document.querySelector('#next').onclick=()=>show(index+1);document.querySelector('#toggle').onclick=()=>{artMode=!artMode;document.querySelector('#large').src=encodeURI(artMode?visible[index].art:visible[index].card);document.querySelector('#toggle').textContent=artMode?'查看卡面':'查看插画';};dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});document.addEventListener('keydown',e=>{if(dialog.open&&e.key==='ArrowLeft')show(index-1);if(dialog.open&&e.key==='ArrowRight')show(index+1);});draw();
  </script></body></html>`;
  fs.writeFileSync(path.join(root,'visual/卡牌总览.html'),html,'utf8');
  const contact=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;padding:26px 32px;background:#111116;color:#fff8e8;font-family:'Noto Sans SC','Microsoft YaHei',sans-serif}header{display:flex;align-items:baseline;gap:24px;height:76px}h1{font-size:38px;margin:0;color:#ff334b}header span{font-size:18px}main{display:grid;grid-template-columns:repeat(8,1fr);gap:12px 10px}.card img{width:100%;aspect-ratio:2/3;display:block}.label{font-size:13px;font-weight:800;white-space:nowrap;height:27px;padding-top:5px}.label b{color:#ff334b;margin-right:6px}</style><header><h1>未定稿公馆</h1><span>38张诡计卡 · 第一辑</span></header><main>${data.map(c=>`<div class="card"><img src="${esc(pathToFileURL(path.join(root,'visual',c.card)).href)}"><div class="label"><b>${c.id}</b>${esc(c.name)}</div></div>`).join('')}</main></html>`;
  fs.writeFileSync(path.join(work,'contact.html'),contact,'utf8');
  const csv='编号,卡名,素质,角色,事件,卡面文件\n'+data.map(c=>[c.id,c.name,c.qualities.join('、'),c.cast.join('、'),c.event,c.card].map(s=>'"'+String(s).replace(/"/g,'""')+'"').join(',')).join('\n');
  fs.writeFileSync(path.join(root,'visual/卡牌清单.csv'),'\uFEFF'+csv,'utf8');
  const review=[];
  fs.mkdirSync(path.join(root,'visual/review'),{recursive:true});
  for(let offset=0;offset<data.length;offset+=10){
    const group=data.slice(offset,offset+10),label=group[0].id+'-'+group.at(-1).id;
    const page=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;padding:24px;background:#111116;color:#fff8e8;font-family:'Noto Sans SC','Microsoft YaHei',sans-serif}header{font-size:28px;font-weight:900;height:70px;color:#ff334b}main{display:grid;grid-template-columns:repeat(5,1fr);gap:14px 12px}.card img{display:block;width:100%;aspect-ratio:2/3}.card p{font-size:15px;margin:5px 0 0;font-weight:800;height:25px}</style><header>未定稿公馆 · ${label}</header><main>${group.map(c=>`<div class="card"><img src="${esc(pathToFileURL(path.join(root,'visual',c.card)).href)}"><p>${c.id} ${esc(c.name)}</p></div>`).join('')}</main></html>`;
    const htmlPath=path.join(work,'review-'+label+'.html');
    fs.writeFileSync(htmlPath,page,'utf8');review.push({htmlPath,outPath:path.join(root,'visual/review/'+label+'.png')});
  }
  return review;
}

let activeBrowser;
try {
  const {client,browser}=await openBrowser();activeBrowser=browser;
  let idle=0;
  while(manifest.cards.some(c=>c.status!=='complete')) {
    let rendered=0;
    for(const card of manifest.cards) {
      if(card.status==='complete')continue;
      if(!fs.existsSync(path.join(root,card.art_path)))continue;
      const svg=svgCard(card);
      fs.writeFileSync(path.join(root,card.svg_path),svg,'utf8');
      const page=path.join(work,'card.html');
      fs.writeFileSync(page,`<!doctype html><meta charset="utf-8"><style>html,body{margin:0;padding:0;width:1024px;height:1536px;overflow:hidden;background:#111116}svg{display:block}</style>${svg}`,'utf8');
      await screenshot(client,page,path.join(root,card.card_path));
      card.status='complete';saveManifest();rendered++;
      console.log(`Rendered ${card.id} ${card.name} (${manifest.cards.filter(c=>c.status==='complete').length}/38)`);
    }
    if(rendered)idle=0;else idle++;
    if(idle>3600)throw new Error('Waited too long for generated art');
    if(manifest.cards.some(c=>c.status!=='complete'))await wait(1500);
  }
  const review=gallery();
  await screenshot(client,path.join(work,'contact.html'),path.join(root,'visual/38张卡牌总览.png'),1440,1536);
  for(const page of review)await screenshot(client,page.htmlPath,page.outPath,1440,1080);
  console.log('Completed 38 card PNGs, 38 SVGs, gallery, contact sheet and CSV.');
  if(client)await client.send('Browser.close').catch(()=>{});
  process.exitCode=0;
} catch(error) {
  console.error(error.stack||error);if(activeBrowser)activeBrowser.kill();process.exitCode=1;
}
