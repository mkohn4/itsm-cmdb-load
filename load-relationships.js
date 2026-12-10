// Usage: EXE=<chrome-headless-shell> node load-relationships.js <org-alias> [relationships.csv]
// Relationships CSV uses CI NAMES; the wizard needs generated Asset IDs (AST...), so this scrapes the
// All Configuration Items table for name->Asset ID, rewrites the CSV, and uploads it (upload starts the import).
const {chromium}=require('playwright-core'); const {execFileSync}=require('child_process'); const fs=require('fs'), path=require('path'), os=require('os');
const alias=process.argv[2]; const src=path.resolve(process.argv[3]||path.join(__dirname,'relationships.csv'));
const url=JSON.parse(execFileSync('sf',['org','open','-o',alias,'--url-only','--json'],{encoding:'utf8',stdio:['ignore','pipe','ignore']})).result.url;
const parse=l=>l.split(',').map(s=>s.trim());
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EXE,headless:true}); const p=await (await b.newContext({viewport:{width:1500,height:900}})).newPage();
 await p.goto(url,{waitUntil:'domcontentloaded',timeout:90000}); await p.waitForTimeout(5000); const origin=new URL(p.url()).origin;
 async function nav(item){
  await p.goto(origin+'/lightning/app/standard__SalesforceCMDB',{waitUntil:'domcontentloaded',timeout:90000}); await p.waitForTimeout(9000);
  await p.keyboard.press('Escape'); const cl=p.locator('button:has-text("Cancel and close")').first(); if(await cl.count()) await cl.click({timeout:3000}).catch(()=>{});
  for(const t of await p.locator('[aria-expanded="false"]').all()) await t.click({timeout:1000}).catch(()=>{});
  await p.locator('a:has-text("'+item+'")').first().click({timeout:8000}); await p.waitForTimeout(7000);
 }
 await nav('All Configuration Items'); const map={};
 for(let k=0;k<14;k++){
  const rows=await p.locator('tr').evaluateAll(a=>a.map(r=>[...r.querySelectorAll('th,td')].map(c=>c.innerText.trim())));
  for(const r of rows){const i=r.findIndex(x=>/^AST\d+$/.test(x)); if(i>1) map[r[i-2]]=r[i];}
  await p.mouse.move(700,600); await p.mouse.wheel(0,900); await p.waitForTimeout(1500);
 }
 console.log('CIs found:',Object.keys(map).length);
 const lines=fs.readFileSync(src,'utf8').split(/\r?\n/).filter(Boolean); const out=[lines[0]]; const miss=[];
 for(const l of lines.slice(1)){const [s,t,g]=parse(l); if(!map[s]||!map[g]){miss.push(l);continue} out.push([map[s],t,map[g]].join(','));}
 if(miss.length) console.log('SKIPPED (CI not found):\n'+miss.join('\n'));
 const tmp=path.join(os.tmpdir(),'cmdb-rel-ids.csv'); fs.writeFileSync(tmp,out.join('\n')+'\n');
 await nav('CI Imports and Exports');
 await p.getByRole('button',{name:'Import CI Relationships'}).click(); await p.waitForTimeout(3000);
 await p.locator('input[type=file]').first().setInputFiles(tmp); await p.waitForTimeout(8000); await p.locator('button:visible').filter({hasText:/^\s*Done\s*$/}).last().click({timeout:15000}); await p.waitForTimeout(8000); await p.screenshot({path:path.join(os.tmpdir(),'cmdb-rel-upload.png')});
 console.log('Dialog text:',(await p.locator('[role=dialog]').allInnerTexts()).join(' ').replace(/\s+/g,' ').slice(0,300));
 console.log('Uploaded',out.length-1,'relationships. Check Import History (type "CI Relationships") for Completed.');
 await b.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
