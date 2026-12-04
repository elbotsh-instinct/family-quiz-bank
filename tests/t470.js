// Font floor: no visible text under 14px on phone, tablet, TV (warm + lantern, every screen of the kit)
const {execSync}=require('child_process');const fs=require('fs');
let bad=[];
for(const [w,h] of [[390,844],[820,1180],[1920,1080]]){
 execSync(`node fsz.js "${process.argv[2]}" /tmp/fsz470.json warm,lantern ${w} ${h}`,{cwd:__dirname,stdio:'ignore'});
 const D=JSON.parse(fs.readFileSync('/tmp/fsz470.json','utf8'));
 for(const th in D)for(const sc in D[th]){const rows=D[th][sc];if(!Array.isArray(rows)){bad.push(w+' '+sc+' ERR');continue}
  rows.forEach(r=>{if(r[1]<14)bad.push(w+' '+th+' '+sc+' '+r[0]+' '+r[1])})}
}
console.log(bad.length?'FAIL '+bad.slice(0,5).join(' | '):'ALL PASSED');process.exit(bad.length?1:0);
