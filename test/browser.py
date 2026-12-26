# เล่นจริงในเบราว์เซอร์: DM 1 จอ ผู้เล่น 2 จอ ต่อกันผ่าน WebRTC
import subprocess,time,sys,os,tempfile
if hasattr(sys.stdout,'reconfigure'): sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));O=os.path.join(tempfile.gettempdir(),'poedto-shots');os.makedirs(O,exist_ok=True)
ps=[subprocess.Popen([sys.executable,'-m','http.server','8080','-d',R],stdout=-3,stderr=-3),subprocess.Popen(['node',R+'/test/signal.mjs'],stdout=-3,stderr=-3)];time.sleep(2)
U='http://localhost:8080/index.html?signal='+'http://127.0.0.1:9000/pj';errs=[]
def step(s):print('-',s,flush=True)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns','--disable-background-networking'])
    def page(w,h,**k):
      c=b.new_context(viewport={'width':w,'height':h},**k);g=c.new_page();g.set_default_timeout(8000);g.on('pageerror',lambda e:errs.append(str(e)));g.on('console',lambda m:errs.append(m.text) if m.type=='error' and '127.0.0.1' not in m.text and 'favicon' not in m.text and 'Failed to load' not in m.text else None);return g
    dm=page(1440,860);dm.goto(U);dm.wait_for_timeout(500);dm.screenshot(path=O+'/1home.png')
    dm.click('text=ลองรันตัวอย่าง');dm.wait_for_selector('text=ชวนเพื่อน (0');step('ห้องเปิด')
    room=dm.evaluate('__app().room')
    def join(g,name,hero):
      g.goto(U+'#join='+room);g.fill('.dlg input',name);g.click('.dlg button.main');g.click('text=เล่นเป็น '+hero,timeout=20000);g.wait_for_selector('.scene');
    a=page(390,844,has_touch=True,is_mobile=True,device_scale_factor=2);join(a,'เอ','ดิน');step('ผู้เล่น 1 เข้าด้วย WebRTC');a.screenshot(path=O+'/2scene.png');a.click('.scene button')
    c=page(1280,760);join(c,'บี','พลอย');c.click('.scene button');step('ผู้เล่น 2')
    def cell(g,x,y):
      q=g.evaluate('([x,y])=>{const a=__app(),r=document.querySelector(".board>canvas").getBoundingClientRect();return [r.left+a.cam.x+(x+.5)*48*a.cam.z,r.top+a.cam.y+(y+.5)*48*a.cam.z]}',[x,y]);g.mouse.click(*q)
    dm.wait_for_selector('text=ชวนเพื่อน (2');cell(c,6,8);c.wait_for_selector('.talk');c.wait_for_timeout(900);c.screenshot(path=O+'/3talk.png')
    c.fill('.talk input','ขอเชือกหน่อยครับยาย');c.click('.talk >> text=ถาม >> nth=-1');c.wait_for_function('__app().view.hero.items.includes("เชือกของยายแก้ว")');step('NPC ให้เชือกจากคำถามที่พิมพ์เอง')
    c.click('.talk .x');cell(c,11,10);c.wait_for_selector('.scene');c.click('.scene button');a.wait_for_selector('.scene');a.click('.scene button');step('ลงบ่อทั้งกลุ่ม');dm.select_option('.top select','tunnel')
    c.wait_for_timeout(500);cell(c,4,6);c.wait_for_selector('.ask');c.click('.ask .d20');c.wait_for_selector('.ask',state='detached');c.wait_for_timeout(800);cell(c,7,6);c.wait_for_selector('.ask');c.wait_for_timeout(700);c.screenshot(path=O+'/4trap.png');dm.screenshot(path=O+'/5dm.png');c.click('.ask .d20');c.wait_for_timeout(1000);c.screenshot(path=O+'/6roll.png');step('กับดักทำงานและทอย save')
    dm.check('text=ถามฉันก่อนทุกกับดัก');cell(c,8,6);dm.wait_for_selector('text=ก๊อบลินรู้ตัว');dm.click('.pendbox >> text=ให้เกิดขึ้น');c.wait_for_selector('.fight');step('DM อนุมัติเอง แล้วเริ่มต่อสู้')
    for i in range(12):
      if c.evaluate('(v=>v.combat&&v.combat.order[v.combat.i].tid===v.you.tid)(__app().view)'):break
      dm.click('text=ตาถัดไป');c.wait_for_timeout(200)
    c.wait_for_timeout(1900);n=c.evaluate('__app().view.log.length');e=c.evaluate('__app().view.map.tokens.filter(t=>t.kind=="enemy")[0]');cell(c,e['x'],e['y']);c.click('text=โจมตีด้วยธนูสั้น');c.wait_for_timeout(1000);c.screenshot(path=O+'/7fight.png');a.screenshot(path=O+'/8phone.png');assert c.evaluate('__app().view.log.length')>n;step('ผู้เล่นโจมตี')
    # ด้นสด
    dm.select_option('.compose select','scene');dm.fill('.compose textarea','น้ำใต้ดินเริ่มสูงขึ้น');dm.click('.compose >> text=ส่ง');c.wait_for_selector('.scene >> text=น้ำใต้ดินเริ่มสูงขึ้น');c.click('.scene button');step('DM บรรยายสด')
    dm.reload();dm.wait_for_selector('text=ชวนเพื่อน (2',timeout=30000);assert dm.evaluate('__app().room')==room;c.wait_for_timeout(300);dm.select_option('.top select','tunnel');step('DM รีเฟรช ห้องเดิมกลับมา ผู้เล่นต่อเอง')
    c.reload();c.wait_for_function('window.__app&&__app().view&&__app().view.hero&&__app().view.hero.name=="พลอย"',timeout=20000);step('ผู้เล่นรีเฟรช ได้ตัวเดิม')
    leak=c.evaluate('JSON.stringify(__app().view)');assert 'คันโยก' not in leak and 'ไม้ตีระฆัง' not in leak
    # สร้างแคมเปญ
    ed=page(1440,860);ed.goto(U);ed.click('text=สร้างแคมเปญใหม่');ed.click('.tools >> text=เทพื้นที่')
    def dragc(g,x,y,X,Y):
      f='([x,y])=>{const a=__app(),r=document.querySelector(".board>canvas").getBoundingClientRect();return [r.left+a.cam.x+(x+.5)*48*a.cam.z,r.top+a.cam.y+(y+.5)*48*a.cam.z]}';p0=g.evaluate(f,[x,y]);p1=g.evaluate(f,[X,Y]);g.mouse.move(*p0);g.mouse.down();g.mouse.move(*p1,steps=8);g.mouse.up()
    ed.wait_for_timeout(300);dragc(ed,8,2,20,11);ed.click('.pal button[title="กำแพง"]');dragc(ed,8,2,20,2);dragc(ed,8,2,8,11);dragc(ed,20,2,20,11);dragc(ed,8,11,20,11)
    ed.click('.tools >> text=วาด');ed.click('.pal button[title="ประตูปิด"]');cell(ed,14,11);ed.click('.tools >> text=วางตัว');ed.click('.pal >> text=หมาป่า');cell(ed,15,5);ed.click('.tools >> text=กับดัก');dragc(ed,12,7,16,8);ed.click('.panel button:text-is("กับดัก")');ed.wait_for_timeout(300);ed.screenshot(path=O+'/9edit.png')
    z=ed.evaluate('__app().camp.maps[0].zones[0]');assert z['do'][1]['fail'][0]['t']=='damage';step('สร้างห้อง ประตู หมาป่า และกับดักด้วยเมาส์')
    ed.keyboard.press('Control+z');assert not ed.evaluate('__app().camp.maps[0].zones[0].do.length');step('ย้อนได้')
    ed.click('.top >> text=AI');ed.fill('.dlg textarea >> nth=1','ได้เลยครับ ```json\n{"title":"จาก AI","maps":[{"name":"ถ้ำ","rows":["#####","#...#","#####"],"zones":[{"x":2,"y":1,"do":[{"t":"say","text":"<img src=x onerror=window.bad=1>"}]}]}]}\n```');ed.click('.dlg >> text=นำเข้า');ed.wait_for_selector('.top >> text=จาก AI');assert not ed.evaluate('window.bad');step('นำเข้าคำตอบ AI')
    # แท็บในเครื่องเดียวกัน โดยไม่มีระบบจับคู่เลย
    k=b.new_context(viewport={'width':1200,'height':760});d2=k.new_page();N='http://localhost:8080/index.html?signal=http://127.0.0.1:1/x';d2.goto(N);d2.click('text=ลองรันตัวอย่าง');d2.wait_for_function('__app().room');r2=d2.evaluate('__app().room');t2=k.new_page();t2.goto(N+'#join='+r2);t2.fill('.dlg input','ลอง');t2.click('.dlg button.main');t2.click('text=เล่นเป็น เมฆ');t2.wait_for_selector('.scene');step('ลองเล่นสองแท็บแบบออฟไลน์')
    # หน้าพรีวิวแบบ sandbox
    s=b.new_context(viewport={'width':1200,'height':760}).new_page();bad=[];s.on('pageerror',lambda e:bad.append(str(e)));s.goto('http://localhost:8080/README.md');s.set_content('<iframe id=f sandbox="allow-scripts" style="width:1150px;height:700px"></iframe>');s.evaluate("fetch('/index.html').then(r=>r.text()).then(t=>document.getElementById('f').srcdoc=t)");f=s.frame_locator('#f');f.locator('text=ลองรันตัวอย่าง').click();f.locator('text=ยายแก้ว').or_(f.locator('.tools')).first.wait_for();f.locator('.top >> text=ออก').click();f.locator('text=แคมเปญของฉัน').wait_for();assert not bad,bad;step('พรีวิว sandbox')
    errs[:]=[e for e in errs if '127.0.0.1' not in e]
    assert not errs
    print('ผ่านทั้งหมด')
except Exception as e:
  print('FAIL',e)
  for n,g in (('dm','dm'),('c','c'),('a','a'),('ed','ed')):
    try: locals()[g].screenshot(path=O+'/fail_'+n+'.png')
    except Exception: pass
finally:
  print('errs',errs[:6]);[x.kill() for x in ps]
