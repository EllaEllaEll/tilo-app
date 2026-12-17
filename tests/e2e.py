# Потрібні Python і Playwright: python3 tests/e2e.py (з папки застосунку)
# Лише синтетичні дані: кожен запуск створює новий порожній контекст браузера.
# Кожен сценарій має явну перевірку (assert); код завершення ≠ 0, якщо будь-яка перевірка не виконана.
import subprocess,time,json,socket,tempfile,os
from playwright.sync_api import sync_playwright
with socket.socket() as s: s.bind(('127.0.0.1',0)); PORT=s.getsockname()[1]  # вільний порт: без конфліктів з іншими процесами
BASE=f'http://localhost:{PORT}/'
srv=subprocess.Popen(['python3','-m','http.server',str(PORT),'--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
checks=[]
def check(name,cond,detail=''):
  checks.append((name,bool(cond)));print(('OK  ' if cond else 'FAIL'),name,detail)
try:
  with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport={'width':375,'height':740});pg=c.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append(m.text));pg.on('dialog',lambda d:d.accept())
    w=lambda:pg.wait_for_timeout(300)
    def click(s): pg.click(s);w()
    ring=lambda:pg.text_content('.ring text')
    pg.goto(BASE);w();check('greet',pg.inner_text('#view h2')=='Привіт!',pg.inner_text('#view h2'))
    click('[data-tab="2"]');click('[data-sub="3"]');click('[data-food=new]')
    pg.fill('#name','тест');pg.fill('#kcal','100');pg.fill('#portion','50');click('[data-food=product]')
    click('[data-sub="0"]');click('[data-meal="0"]');click('[data-food=pick]');click('[data-food=add]')
    check('added',ring()=='50',ring())
    click('[data-food=item]');pg.fill('#grams','200');click('[data-food=edit]');check('edited',ring()=='200',ring())
    pg.reload();w();click('[data-tab="2"]');check('persisted',ring()=='200',ring())
    r=pg.evaluate("async()=>{const k=await import('./js/backup.js');const s=await k.snapshot();await k.restore(s,true);const n=await k.snapshot();return [n.data.diary.length,n.data.products.length,n.schemaVersion]}")
    check('roundtrip',r==[1,1,2],r)
    click('[data-food=ai]');pg.fill('#json',json.dumps({'items':[{'name':'тест2','grams':100,'per100':{'kcal':50}}]}));click('[data-food=check]');click('[data-food=commit]');check('ai',ring()=='250',ring())
    click('[data-food=item]');click('[data-food=delete]');check('deleted',ring()=='50',ring())
    click('[data-food=ai]');pg.fill('#text','мій опис');pg.fill('#json','{"items":[],"questions":["Яка вага?"]}');click('[data-food=check]')
    q='Яка вага?' in pg.inner_text('#view');click('[data-food=back]')
    check('questions shown',q);check('questions keep text',pg.input_value('#text')=='мій опис' and 'Яка' in pg.input_value('#json'));click('[data-food=cancel]')
    check('partial total',ring()=='50',ring())
    bars=pg.evaluate("['p','f','c','fib','veg'].map(k=>{const e=document.querySelector('.bar-'+k);return e?k+':'+getComputedStyle(e).getPropertyValue('--bar').trim():k+':немає норми'})")
    check('bars without targets',bars==['p:немає норми','f:немає норми','c:немає норми','fib:немає норми','veg:немає норми'],bars)
    click('#gear')
    for k,v in [('p','85'),('f','65'),('c','256'),('fib','27'),('veg','400')]: pg.fill(f'[data-target={k}]',v);pg.press(f'[data-target={k}]','Tab');w()
    pg.evaluate('document.activeElement.blur()');click('[data-tab="2"]')
    bars=pg.evaluate("['p','f','c','fib','veg'].map(k=>k+':'+getComputedStyle(document.querySelector('.bar-'+k)).getPropertyValue('--bar').trim())")
    check('bar colours with targets',bars==['p:#ff5fa2','f:#e8d64a','c:#5ab0ff','fib:#2f8a57','veg:#2f8a57'],bars)
    pg.screenshot(path=os.path.join(tempfile.gettempdir(),'tilo-e2e-food.png'))
    click('[data-tab="0"]');check('today has entry, no empty message','Записів ще немає' not in pg.inner_text('#view'));click('[data-tab="2"]')
    check('no horizontal overflow',pg.evaluate('document.documentElement.scrollWidth>innerWidth')is False)
    fs=pg.evaluate("(()=>{const i=document.querySelector('input');return getComputedStyle(i).fontSize})()");check('input font 16px',fs=='16px',fs)
    pg.evaluate('navigator.serviceWorker.ready.then(()=>1)');pg.reload();c.set_offline(True);pg.reload();w();check('offline start',pg.inner_text('#title')=='Сьогодні',pg.inner_text('#title'))
    check('no page errors',errs==[],errs);b.close()
finally: srv.kill()
bad=[n for n,ok in checks if not ok]
print(f'перевірок: {len(checks)}, не пройдено: {len(bad)}',bad)
raise SystemExit(1 if bad else 0)
