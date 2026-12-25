import json,subprocess,os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
docs=json.loads(subprocess.check_output(['node','tests/verify-edos-exam.cjs','--fixtures']))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME_BIN'),args=['--no-sandbox'])
 for i,d in enumerate(docs,1):
  for width in [360,390,1280]:
   p=b.new_page(viewport={'width':width,'height':850})
   p.set_default_timeout(3000)
   errors=[];sent=[]
   p.on('pageerror',lambda err:errors.append(err))
   p.add_init_script("sessionStorage.setItem('hvaSessionToken','test');sessionStorage.setItem('hvaSessionExpiresAt',Date.now()+100000)")
   def route(r):
    url=urlparse(r.request.url)
    if url.hostname=='edos.test':
     f=Path(url.path[1:])
     if f.name in ['NVS_A3_KiemTra.html','NVS_A3_KiemTra.js','NVS_A22_Definitions.js']:return r.fulfill(path=f)
     return r.abort()
    if r.request.method!='POST':return r.abort()
    data=json.loads(r.request.post_data)
    ack=dict(success=True,version='EDOS-EXAM-1',ccCount=1,bghCount=2,actor=dict(name='GV',team='Tổ',username='gv'),history=[])
    if data['action']=='nvsExamSubmit':
     sent.append(data['document'])
     if len(sent)>1:ack.update(recordId='A22-test',status='Chưa phê duyệt')
    r.fulfill(json=ack,headers={'Access-Control-Allow-Origin':'*'})
   p.route('**/*',route)
   p.goto('https://edos.test/NVS_A3_KiemTra.html?code=A.3.'+str(i)+'&general=1')
   p.locator('#state.ready').wait_for()
   assert p.evaluate('document.documentElement.scrollWidth')<=width
   if i==1:
    p.select_option('#exam_nguonDe','Sở GD&ĐT');assert p.is_disabled('#preview')
    p.select_option('#exam_nguonDe',d['extras']['nguonDe'])
   if i<=2:p.select_option('#method',d['method'])
   for k,v in d['extras'].items():
    field=p.locator('#exam_'+k)
    if field.evaluate('el=>el.tagName')=='SELECT':field.select_option(v)
    else:field.fill(v)
   p.fill('#evidence',d['evidence']);p.click('#draft');p.fill('#title','xx');p.click('#restore')
   assert p.input_value('#title')!='xx'
   p.click('#preview');p.locator('#review[open]').wait_for()
   p.click('#send');p.wait_for_function("document.querySelector('#status').textContent.startsWith('Chưa xác nhận tiếp nhận')")
   p.click('#send');p.locator('#receipt').wait_for()
   assert len(sent)==2 and sent[0]==sent[1] and sent[0]['code']==d['code'] and sent[0]['extras']==d['extras']
   assert p.is_disabled('#preview') and not errors,errors
   p.close()
  print('PASS A.3.'+str(i),'360, 390, 1280 • draft, preview, missing receipt, retry')
