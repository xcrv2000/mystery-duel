import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8').replace(/^\uFEFF/,'');
const json=p=>JSON.parse(read(p));
const filename=process.argv[2]||['visual/cards-v06.json', 'visual/cards-v05.json', 'visual/cards-v04.json','visual/cards-v03.json','visual/cards-v02.json','visual/cards-v01.json'].find(p=>fs.existsSync(path.join(root,p)));
const deck=json(filename), previous=json(deck.previous_manifest);
const suffix='v'+String(deck.version).padStart(2,'0');
const source=read('推理小说家的对决 设计03：诡计素材表.md').split('**素质出现频率**')[0].split(/\r?\n/).filter(l=>/^\| /.test(l)).slice(2).map(l=>l.split('|').slice(1,-1).map(s=>s.trim()));
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const errors=[],artHashes=[],changed=[],unchanged=[];
const check=(v,m)=>{if(!v)errors.push(m);};
check(deck.cards.length===38,'Card count');
for(let i=0;i<deck.cards.length;i++){
  const c=deck.cards[i],old=previous.cards.find(p=>p.id===c.id);
  check(c.status==='complete',c.id+' incomplete');
  check(c.name===source[i]?.[0]&&c.qualities.join('、')===source[i]?.[1],c.id+' source mismatch');
  for(const key of ['art_path','card_path','svg_path','prompt_path'])check(fs.existsSync(path.join(root,c[key])),c.id+' missing '+key);
  if(!['art_path','card_path','svg_path','prompt_path'].every(k=>fs.existsSync(path.join(root,c[k]))))continue;
  const art=fs.readFileSync(path.join(root,c.art_path));artHashes.push(digest(art));
  for(const key of ['art_path','card_path']){
    const b=fs.readFileSync(path.join(root,c[key]));
    check(b.readUInt32BE(16)===1024&&b.readUInt32BE(20)===1536,c.id+' dimensions '+key);
  }
  const embedded=read(c.svg_path).match(/data:image\/png;base64,([^\"]+)/)?.[1];
  check(embedded&&Buffer.from(embedded,'base64').equals(art),c.id+' SVG illustration mismatch');
  if(c.art_path!==old.art_path){
    changed.push(c.id);check(digest(art)!==digest(fs.readFileSync(path.join(root,old.art_path))),c.id+' identical edit');
  }else{
    unchanged.push(c.id);for(const key of ['art_path','card_path','svg_path','prompt_path'])check(c[key]===old[key],c.id+' unexpected replacement');
  }
}
check(new Set(artHashes).size===38,'Duplicate illustration');
const review=json('visual/revisions/card-comments-'+suffix+'.json');
check(JSON.stringify(changed)===JSON.stringify(review.jobs.map(j=>j.id)), 'Revision coverage');
const gallery=json('visual/card-gallery-check-'+suffix+'.json');
check(gallery.pass,'Gallery interaction');
const report={Version:deck.version,Pass:errors.length===0,CardCount:38,Completed:deck.cards.filter(c=>c.status==='complete').length,ChangedCards:changed,UnchangedCards:unchanged,UniqueIllustrations:new Set(artHashes).size,EmbeddedSvgArtMatches:!errors.some(e=>e.includes('SVG')),GalleryPassed:gallery.pass,Errors:errors};
for(const out of ['visual/card-assets-check-'+suffix+'.json','visual/card-assets-check.json'])fs.writeFileSync(path.join(root,out),JSON.stringify(report,null,2)+'\n','utf8');
console.log(JSON.stringify(report));
if(errors.length)process.exitCode=1;
