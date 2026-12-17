import {spawn} from 'node:child_process';
const checks=['ui','rooms-ui','tutorial-ui','review-ui','review-changes-ui','streamer-ui',
  'baseline-ui','onboarding-hand-masks-ui','mask-editor-ui','music-ui','music-files-ui',
  'card-backs-ui','deck-scroll-ui','online-shared-ui','image-cache-ui','preferences-actions-ui','revised-effects-ui'];
const selected=process.argv.length>2?process.argv.slice(2):checks;
for(const check of selected){
  if(!checks.includes(check))throw Error('Unknown browser check: '+check);
  console.log('\nChecking '+check);
  const code=await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,['test/'+check+'.mjs'],{stdio:'inherit',windowsHide:true});
    child.on('error',reject);child.on('exit',resolve);
  });
  if(code!==0)process.exit(code || 1);
}
console.log('\nAll '+selected.length+' browser checks passed.');
