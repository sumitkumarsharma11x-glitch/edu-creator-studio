"""Drawing-layer checks (mouse + emulated touch). Run: python tests/drawing.py"""
import functools,threading
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
class Q(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
S=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=str(Path(__file__).resolve().parent.parent)))
threading.Thread(target=S.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{S.server_port}/index.html';bad=[]
def check(ok,label):
    print('PASS' if ok else 'FAIL',label); ok or bad.append(label)
with sync_playwright() as p:
    b=p.chromium.launch()
    for name,w,h,touch in [('desktop',1280,720,False),('portrait-touch',390,844,True),('landscape-touch',844,390,True)]:
        c=b.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch);g=c.new_page();errs=[];dialogs=[]
        g.on('pageerror',lambda e:errs.append(str(e)));g.on('dialog',lambda d:(dialogs.append(1),d.accept()))
        g.goto(URL);g.wait_for_timeout(1500);cdp=c.new_cdp_session(g)
        g.evaluate("document.getElementById('add').click();document.getElementById('add').click();go(0)")
        g.evaluate("document.getElementById('present').click()");g.wait_for_timeout(800)
        n=lambda:g.evaluate("(S.pages[S.cur].ann||[]).length")
        press=lambda s:g.tap(s) if touch else g.click(s)
        def drag(x,y,x2,y2):
            if touch:
                for t,q in [('touchStart',(x,y)),('touchMove',((x+x2)/2,(y+y2)/2)),('touchMove',(x2,y2)),('touchEnd',None)]:
                    g.wait_for_timeout(25);cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':q[0],'y':q[1]}] if q else []})
            else:
                g.mouse.move(x,y);g.mouse.down();g.mouse.move(x2,y2,steps=3);g.mouse.up()
        press('#recordDrawToggle')
        r=g.evaluate("(()=>{const r=cv.getBoundingClientRect();return[r.x,r.y,r.width,r.height]})()")
        total=0
        for tool,k in [('pen',20),('line',10),('rect',10),('ellipse',10)]:
            press(f'[data-ann-tool={tool}]');press('#recordDrawToggle')
            for i in range(k): drag(r[0]+r[2]*.2+i*3,r[1]+r[3]*.3,r[0]+r[2]*.6+i*3,r[1]+r[3]*.5)
            total+=k;press('#recordDrawToggle')
        check(n()==total,f'{name}: 50 shapes drawn ({n()})')
        for i in range(20):press('#annUndo')
        check(n()==30,f'{name}: undo x20')
        for i in range(20):press('#annRedo')
        check(n()==50,f'{name}: redo x20')
        for i in range(3):press('#annUndo')
        press('#recordDrawToggle');drag(r[0]+30,r[1]+r[3]*.4,r[0]+90,r[1]+r[3]*.6);press('#recordDrawToggle');press('#annRedo')
        check(n()==48,f'{name}: new drawing clears redo')
        g.evaluate("go(1)");check(n()==0,f'{name}: question 2 starts blank')
        press('#recordDrawToggle');drag(r[0]+30,r[1]+r[3]*.4,r[0]+90,r[1]+r[3]*.6);g.evaluate("go(0)");check(n()==48,f'{name}: question 1 restored')
        objs=g.evaluate("JSON.stringify(S.pages[0].objects||[])");press('#recordDrawToggle');press('#annClear');press('#annClearConfirm')
        check(n()==0 and not dialogs and g.evaluate("document.body.classList.contains('recording')"),f'{name}: clear all stays in Present mode')
        check(objs==g.evaluate("JSON.stringify(S.pages[0].objects||[])") and g.evaluate("S.pages[1].ann.length")==1,f'{name}: clear only current annotations')
        press('#recordDrawToggle');op=lambda:g.evaluate("document.body.classList.contains('ann-open')");start=op()
        for i in range(20):press('#recordDrawToggle')
        check(op()==start,f'{name}: 20 toggles')
        box=lambda i:g.locator(i).bounding_box()
        for i in range(20):
            f=box('#recordDrawToggle');nx=box('#recordNext');tx,ty=(nx['x']+20,nx['y']+20) if i%2 else (w*.4,h*.4)
            drag(f['x']+24,f['y']+24,tx,ty)
        f=box('#recordDrawToggle');nx=box('#recordNext')
        check(op()==start and (f['x']+48<=nx['x'] or f['y']+48<=nx['y'] or f['x']>=nx['x']+nx['width']),f'{name}: 20 drags, no accidental click, clear of Next')
        g.wait_for_timeout(400);press('#recordDrawToggle');check(op()!=start,f'{name}: tap works after drags')
        g.evaluate("document.getElementById('recordDrawToggle').blur()");g.evaluate("go(1)");g.evaluate("S.pages.forEach((p,i)=>p.question='Q'+i);refresh()");g.wait_for_timeout(1500);g.reload();g.wait_for_function("S.pages.length===2",timeout=15000)
        check(g.evaluate("S.pages[1]?.ann?.length")==1,f'{name}: drawings survive reload')
        g.evaluate("(async()=>{const p=blank();p.ann=[{type:'line',color:'#ff2020',width:5,points:[[.1,.1],[.8,.8]]}];S.pages.push(p);S.cur=S.pages.length-1;save();await flush})()")
        g.reload();g.wait_for_function("S.pages.length===3",timeout=15000)
        check(g.evaluate("S.pages[2]?.ann?.length")==1,f'{name}: annotation-only blank question survives reload')
        px=g.evaluate("(()=>{const c=document.createElement('canvas');draw(c,1,0);const a=c.toDataURL();annComposite(c,1);return a!==c.toDataURL()})()");check(px,f'{name}: PNG composite includes drawings')
        check(not errs,f'{name}: no JS errors {errs}');c.close()
    b.close()
raise SystemExit(len(bad))
