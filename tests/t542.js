// Sharing the question history between two devices (9.54): what one device packs is what the other can read,
// merging twice changes nothing, a device never loses its own record, and the two buttons are on the page.
const {launch}=require('./cdp.js');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
(async()=>{
 const b=await launch(1280,800,process.argv[2],false);const J=b.ev;await sl(1500);
 const pack=await J(`(()=>{try{
   SEEN2={'id:a':[1000,3,1],'id:b':[2000,1,0]};
   const t=seenPack(); const j=JSON.parse(t);
   return JSON.stringify({app:j.app,v:j.v,keys:Object.keys(j.ids).sort(),len:t.length});
 }catch(e){return 'ERR '+e.message}})()`);
 const P=JSON.parse(pack.startsWith('ERR')?'{"keys":[]}':pack);
 ok('the packed history reads back as itself ('+pack+')',P.app==='fq-seen'&&P.v===1&&P.keys.length===2&&P.keys[0]==='id:a');
 const merge=await J(`(()=>{try{
   const mine={'id:a':[5000,1,0],'id:c':[100,1,2]};
   const theirs={'id:a':[4000,9,0],'id:b':[300,1,0]};
   const one=seenMerge(mine,theirs), two=seenMerge(one,theirs);
   return JSON.stringify({one:one,two:two,same:JSON.stringify(one)===JSON.stringify(two)});
 }catch(e){return 'ERR '+e.message}})()`);
 const M=JSON.parse(merge.startsWith('ERR')?'{"same":false}':merge);
 ok('merge keeps the newer time and the higher count, and merging twice changes nothing ('+merge+')',
   M.same===true&&M.one['id:a'][0]===5000&&M.one['id:a'][1]===9&&M.one['id:c'][2]===2&&!!M.one['id:b']);
 const ui=await J(`(()=>{try{
   const h=sxPane('data');
   const hasShare=h.indexOf('شارك سجل الأسئلة')>=0, hasMerge=h.indexOf('ادمج سجل جهاز تاني')>=0;
   const wired=h.indexOf('data-action="seen.share"')>=0 && h.indexOf('data-action="seen.ask"')>=0;
   return JSON.stringify({hasShare:hasShare,hasMerge:hasMerge,wired:wired,len:h.length});
 }catch(e){return 'ERR '+e.message}})()`);
 const U=JSON.parse(ui.startsWith('ERR')?'{"hasShare":false}':ui);
 ok('both buttons are in the backup pane and wired ('+ui+')',U.hasShare===true&&U.hasMerge===true&&U.wired===true);
 const go=await J(`(()=>{try{
   SEEN2={'id:a':[1000,3,1]};
   seenImportAsk();
   const el=document.getElementById('seenin');
   el.value=JSON.stringify({app:'fq-seen',v:1,ids:{'id:a':[9000,2,0],'id:z':[50,1,0]}});
   seenImportGo();
   const saved=JSON.parse(localStorage.getItem('fqeseen2')||'{}');
   return JSON.stringify({mem:Object.keys(SEEN2).sort(),disk:Object.keys(saved).sort(),a:SEEN2['id:a']});
 }catch(e){return 'ERR '+e.message}})()`);
 const G=JSON.parse(go.startsWith('ERR')?'{"disk":[]}':go);
 ok('a pasted history lands in memory and on disk, keeping both sides ('+go+')',
   G.disk.indexOf('id:a')>=0&&G.disk.indexOf('id:z')>=0&&G.a[0]===9000&&G.a[1]===3);
 const bad=await J(`(()=>{try{seenImportAsk();document.getElementById('seenin').value='hello';seenImportGo();return JSON.stringify({kept:Object.keys(SEEN2).sort()})}catch(e){return 'ERR '+e.message}})()`);
 ok('text that is not a history is refused ('+bad+')',bad.indexOf('"id:a"')>=0);
 ok('no page errors',(await J("window.__e||''"))==='');
 console.log(fails?('SEEN SHARE 954 FAILED '+fails):'SEEN SHARE 954 ALL PASSED');
 b.close();process.exit(fails?1:0);
})();
