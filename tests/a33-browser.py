import subprocess,json,os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
proc=subprocess.Popen(['node','tests/a33-flow.cjs','--serve'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME_BIN'),args=['--no-sandbox'])
 def page(role,width):
  p=b.new_page(viewport=dict(width=width,height=850))
  p.set_default_timeout(3000)
  p.on('pageerror',lambda e:print('ERROR',e))
  p.add_init_script("sessionStorage.setItem('hvaSessionToken','"+role+"');sessionStorage.setItem('hvaSessionExpiresAt',Date.now()+1000000)")
  def route(r):
   u=urlparse(r.request.url)
   if u.hostname=='edos.test' and u.path in ['/NVS_A33.html','/NVS_A33.js']:return r.fulfill(path=Path(u.path[1:]))
   if r.request.method!='POST':return r.abort()
   proc.stdin.write(r.request.post_data+'\n');proc.stdin.flush()
   r.fulfill(json=json.loads(proc.stdout.readline()),headers={'Access-Control-Allow-Origin':'*'})
  p.route('**/*',route)
  p.on('dialog',lambda d:d.accept())
  p.goto('https://edos.test/NVS_A33.html');p.locator('#status.ok').wait_for()
  assert p.evaluate('document.documentElement.scrollWidth')<=width
  return p
 def submit(p,caption):
  p.get_by_role('button',name=caption,exact=True).click()
  p.wait_for_function("!document.querySelector('main').inert")
  assert not p.locator('form .warn').count(),p.locator('body').inner_text()[-500:]
 def fill(p,k,v):p.fill('[name="'+k+'"]',v)
 g=page('gv',360)
 fill(g,'total','35');fill(g,'absent','1');fill(g,'missing','S1');submit(g,'Gửi báo cáo')
 fill(g,'date','2026-12-23');g.select_option('[name=session]','Chiều');fill(g,'start','3');fill(g,'end','4');fill(g,'paper','D1');fill(g,'reason','Vắng')
 submit(g,'Gửi BGH duyệt lịch bù')
 a=page('bgh',1280);submit(a,'Duyệt đề nghị')
 g.click('#reload');g.check('input[type=checkbox]');fill(g,'evidence','https://drive.google.com/file/d/test');submit(g,'Nộp kết quả và đề kiểm tra bù')
 submit(g,'Chốt 1 ca của tôi');g.get_by_text('Đã chốt toàn bộ ca của thầy/cô.').wait_for()
 g.click('#centralTab');assert g.locator('#work form').count()==0
 t=page('tk',390);t.click('#centralTab');assert t.locator('.cards button').count()==6
 for k,v in [('date','2026-12-23'),('time','07:00'),('subject','Toán 10'),('total','200'),('absent','0'),('student','0'),('staff','0')]:fill(t,k,v)
 submit(t,'Gửi báo cáo Ca 01');t.get_by_text('Ban coi kiểm tra • 1/6 ca đã gửi').wait_for()
 assert t.evaluate('document.documentElement.scrollWidth')<=390
 print('PASS browser: KT01 → absent → approval → evidence → close, restricted central view, secretary submission')
proc.terminate()
