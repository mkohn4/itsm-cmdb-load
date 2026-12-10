// Usage: EXE=<chrome-headless-shell> node load-cmdb.js <org-alias> [csvDir] [onlyFile.csv]
// Drives the CMDB "Import CI" wizard once per CSV. Requires CMDB already on. Never prints the org URL.
const {chromium}=require('playwright-core'); const {execFileSync}=require('child_process'); const fs=require('fs'), path=require('path');
const alias=process.argv[2]; const dir=path.resolve(process.argv[3]||path.join(__dirname,'csv')); const only=process.argv[4];
if(!alias){console.error('alias required');process.exit(1)}
const sf=(a)=>execFileSync('sf',a,{encoding:'utf8',stdio:['ignore','pipe','ignore']});
const types=JSON.parse(sf(['api','request','rest','/services/data/v67.0/tooling/query?q='+encodeURIComponent("SELECT Id,DisplayName FROM CnfgItemTypeDef"),'-o',alias]));
const typeId={}; for(const r of (types.records||[])) typeId[r.DisplayName]=r.Id;
const url=JSON.parse(sf(['org','open','-o',alias,'--url-only','--json'])).result.url;
const files=fs.readdirSync(dir).filter(f=>f.endsWith('.csv')&&(!only||f===only)).sort();
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EXE,headless:true}); const ctx=await b.newContext({viewport:{width:1500,height:1100}}); const p=await ctx.newPage();
 await p.goto(url,{waitUntil:'domcontentloaded',timeout:90000}); await p.waitForTimeout(5000);
 const origin=new URL(p.url()).origin; const results=[]; const btn=n=>p.locator('button:visible').filter({hasText:new RegExp('^\\s*'+n+'\\s*$')}).last();
 async function openImports(){
  await p.goto(origin+'/lightning/app/standard__SalesforceCMDB',{waitUntil:'domcontentloaded',timeout:90000}); await p.waitForTimeout(9000);
  await p.keyboard.press('Escape'); const cl=p.locator('button:has-text("Cancel and close")').first(); if(await cl.count()) await cl.click({timeout:3000}).catch(()=>{});
  for(const t of await p.locator('[aria-expanded="false"]').all()) await t.click({timeout:1000}).catch(()=>{});
  await p.locator('a:has-text("CI Imports and Exports")').first().click({timeout:8000}); await p.waitForTimeout(6000);
 }
 for(const f of files){
  const csv=path.join(dir,f); const type=fs.readFileSync(csv,'utf8').split(/\r?\n/)[1].split(',')[0]; const id=typeId[type];
  if(!id){results.push([f,'FAIL no CI type "'+type+'" in org']);continue}
  try{
   await openImports();
   await btn('Import CI').click(); await p.waitForTimeout(3000);
   await p.locator('input[type=file]').first().setInputFiles(csv); await p.waitForTimeout(5000);
   await btn('Done').click(); await p.waitForTimeout(1500);
   await btn('Next').click(); await p.waitForTimeout(3500);
   const cb=p.getByPlaceholder('Select Configuration Item Type'); await cb.click(); await cb.fill(type); await p.waitForTimeout(2500);
   const opt=p.locator('[role=option]').filter({hasText:id}).first(); if(!(await opt.count())) throw new Error('type option not found');
   await opt.click(); await p.waitForTimeout(1200);
   await btn('Next').click(); await p.waitForTimeout(4500);
   await btn('Next').click(); await p.waitForTimeout(3500);
   let started=''; p.on('response',async r=>{ if(/aura\?/.test(r.url())){const t=await r.text().catch(()=>''); if(t.includes('SimpleImportStarted')) started='started'; }});
   await btn('Start Import').click(); await p.waitForTimeout(8000);
   results.push([f,started==='started'?'OK started':'WARN no start confirmation']);
  }catch(e){ results.push([f,'FAIL '+e.message.split('\n')[0]]); await p.screenshot({path:'/tmp/go/shots/load-fail-'+f+'.png'}).catch(()=>{}); }
  console.log(results[results.length-1].join(' : '));
 }
 await b.close();
 console.log('\nSUMMARY'); results.forEach(r=>console.log(r.join(' : ')));
 console.log('Imports are async (1-2 min each). Check CI Imports and Exports > Import History for Completed.');
 if(results.some(r=>r[1].startsWith('FAIL'))) process.exit(3);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
