const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
try{for(const width of [1280,390]){
 const p=await browser.newPage({viewport:{width,height:900}});await p.route('https://**/*',r=>r.abort());
 await p.goto('file://'+path.resolve('NVS_ThongBao.html'),{waitUntil:'domcontentloaded'});
 await p.waitForSelector('#noticeLinkedOptions');
 assert.equal(await p.locator('#bdOptions').isVisible(),false);
 assert.equal(await p.locator('#bdPollFields').isVisible(),false);
 await p.locator('#bdEnable').check();assert.equal(await p.locator('#bdOptions').isVisible(),true);assert.equal(await p.locator('#bdPollFields').isVisible(),false);
 await p.locator('#bdMode').selectOption('link');assert.equal(await p.locator('#bdNewFields').isVisible(),false);
 await p.locator('#bdId').fill('BD01');await p.locator('#bdPollEnable').check();assert.equal(await p.locator('#bdPollFields').isVisible(),true);
 await p.locator('#bdQuestion').fill('Đã hoàn thành?');await p.locator('#bdPollOptions').fill('Có\nChưa');await p.locator('#bdPollDeadline').fill('2099-01-01T12:00');
 const opts=await p.evaluate(()=>bdNoticeOptions(fields()));assert.equal(opts.course.id,'BD01');assert.deepEqual(opts.poll.options,['Có','Chưa']);
 await p.locator('#bdEnable').uncheck();const solo=await p.evaluate(()=>bdNoticeOptions(fields()));assert.equal(solo.course,null);assert.ok(solo.poll);
 await p.locator('#bdPollEnable').uncheck();const normal=await p.evaluate(()=>bdNoticeOptions(fields()));assert.deepEqual(normal,{course:null,poll:null});
 const bounds=await p.locator('#noticeLinkedOptions').boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1,JSON.stringify(bounds));
 console.log('PASS browser viewport',width,'independent options, input, regular dispatch');await p.close();
}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
