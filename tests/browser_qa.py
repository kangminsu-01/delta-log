"""Real Chromium browser QA. Public checks run without credentials.
Authenticated checks are strictly limited to five server-whitelisted QA users.
No real account, private training data, raw exception, URL query, or screenshot is reported.
"""
import argparse, json, os, re, sys, time, urllib.request
from pathlib import Path
from urllib.parse import urlparse
from datetime import date, timedelta
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
VERSION=json.loads((ROOT/'version.json').read_text())['version']
CONFIG=(ROOT/'js/core/supabase-config.js').read_text()
API=re.search(r"url:'([^']+)'",CONFIG).group(1)
PUBLIC=re.search(r"publishableKey:'([^']+)'",CONFIG).group(1)
ROLES=['onboarding','speed','longtime','international','sync']
PASSWORD=os.environ.get('DELTA_QA_PASSWORD','')
def rpc(path,token=None,body=None):
    req=urllib.request.Request(API+path,data=json.dumps(body).encode() if body is not None else None,
        headers={'apikey':PUBLIC,'Authorization':'Bearer '+(token or PUBLIC),'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=15) as response:
        return json.load(response)
def qa_session(i,role):
    email=f'delta-qa-0{i+1}@example.com'
    auth=rpc('/auth/v1/token?grant_type=password',body={'email':email,'password':PASSWORD})
    token=auth['access_token']
    if rpc('/rest/v1/rpc/delta_qa_persona',token,{})!=role or rpc('/rest/v1/rpc/is_admin',token,{}) is not False:
        raise RuntimeError('QA whitelist verification failed')
    return email,token,auth['user']['id']
def swipe(ctx,page,direction,selector,vertical=False,short=False,preview=None):
    rect=page.locator(selector).first.bounding_box()
    assert rect, 'Swipe surface missing'
    y=int(max(100,min(page.viewport_size['height']-120,rect['y']+min(35,rect['height']/2))))
    width=page.viewport_size['width']
    a,b=(width-75,75) if direction=='left' else (75,width-75)
    if short:a,b=(width//2+24,width//2-24) if direction=='left' else (width//2-24,width//2+24)
    session=ctx.new_cdp_session(page)
    start={'x':a,'y':y,'id':1}
    session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[start]})
    for i in range(1,7):
        x=round(a+(b-a)*i/6)
        session.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x if not vertical else a,'y':y if not vertical else y+i*18,'id':1}]})
    if preview:
        el=page.locator('[data-hub-pane="'+preview+'"], .delta-flow-pane#'+preview)
        expect(el).to_be_visible(timeout=1500)
        expect(el).to_have_attribute('aria-hidden','true')
        assert el.evaluate("(e)=>e.hasAttribute('inert') && e.closest('.delta-flow-moving')!==null && e.parentElement.style.transform!==''"), 'Real neighboring panel must move with the same track before release'
    session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});session.detach()
def hub_active(page,view):
    expect(page.locator(f'header nav [data-page="{view}"]')).to_have_attribute('aria-current','page',timeout=12000)
def log_active(page,view):
    expect(page.locator(f'.page.active#{view}')).to_be_visible(timeout=12000)
def nav(page,name):
    page.locator(f'#nav [data-page="{name}"]').click()
    log_active(page,name)
def hub_checks(browser,base,mobile):
    ctx=browser.new_context(**mobile);p=ctx.new_page()
    try:
        p.goto(base+'/hub/',wait_until='domcontentloaded')
        p.wait_for_function('typeof hubReady !== "undefined" && hubReady',timeout=30000)
        hub_active(p,'home')
        p.locator('[data-hub-pane="events"]').evaluate("(e)=>e.dataset.qaIdentity='persistent'")
        for target in ['events','rankings','teams','search']:
            swipe(ctx,p,'left','#main',short=True,preview=target);hub_active(p,target)
            expect(p.locator('.delta-flow-moving')).to_have_count(0)
        assert p.locator('[data-hub-pane="events"]').get_attribute('data-qa-identity')=='persistent'
        assert p.evaluate("(()=>{const ids=[...document.querySelectorAll('#main [id]')].map(e=>e.id);return new Set(ids).size===ids.length})()"), 'Duplicate live IDs'
        swipe(ctx,p,'left','#main');hub_active(p,'search')
        assert p.evaluate("document.activeElement.id !== 'hubSearchInput'"), 'Swipe opened search keyboard unexpectedly'
        p.locator('#hubSearchInput').fill('Napat DISYABUT')
        expect(p.locator('#hubSearchResults')).to_contain_text(re.compile('Napat',re.I),timeout=12000)
        p.locator('#hubSearchInput').fill('')
        for target in ['teams','rankings','events','home']:
            swipe(ctx,p,'right','#main');hub_active(p,target)
        swipe(ctx,p,'right','#main');hub_active(p,'home')
        swipe(ctx,p,'left','#main',vertical=True);hub_active(p,'home')
        swipe(ctx,p,'left','#main',short=True)
        p.locator('header nav [data-page="teams"]').tap()
        hub_active(p,'teams')
        expect(p.locator('.delta-flow-moving')).to_have_count(0)
        p.locator('header nav [data-page="events"]').click()
        hub_active(p,'events')
        expect(p.locator('.delta-flow-moving')).to_have_count(0)
        p.locator('header nav [data-page="home"]').click()
        hub_active(p,'home')
        p.locator('#menuToggle').click()
        p.locator('#langToggle').click()
        p.locator('#menuToggle').click()
        expect(p.locator('header nav [data-page="search"]')).to_have_text('Search',ignore_case=True)
    finally:ctx.close()
def log_local_ui_checks(browser,base,mobile):
    # Local-only, disposable UI fixture, never a real login or server-side write.
    if urlparse(base).hostname not in ('127.0.0.1','localhost'):
        return
    ctx=browser.new_context(**mobile);ctx.route(API+'/**',lambda route:route.abort());p=ctx.new_page()
    try:
        p.goto(base+'/',wait_until='domcontentloaded')
        p.wait_for_function("typeof window.deltaLogPager!=='undefined' && document.readyState==='complete'",timeout=30000)
        assert p.evaluate("!approved && deltaLogPager.current===null"), 'Guests must not access the authenticated pager'
        p.evaluate("""() => {
           approved=true;activeUser=null;document.body.classList.remove('delta-auth-view','delta-guest','auth-checking');document.body.classList.add('authorized');openPage('feed');
        }""")
        log_active(p,'feed')
        p.wait_for_function("deltaLogPager.current==='feed'")
        assert p.locator('.delta-flow-track .page').count()==4
        for target in ['home','statistics','search']:
            swipe(ctx,p,'left','.page.active',short=True,preview=target)
            log_active(p,target)
            expect(p.locator('.delta-flow-moving')).to_have_count(0)
        p.locator('#nav [data-page="home"]').tap()
        log_active(p,'home')
        swipe(ctx,p,'left','#calendarGrid');log_active(p,'home')
        p.locator('#nav [data-page="entryPage"]').tap()
        log_active(p,'entryPage')
        assert p.evaluate('deltaLogPager.current===null'), 'Workout entry must stay outside the pager'
        p.locator('#nav [data-page="feed"]').tap()
        log_active(p,'feed')
        p.wait_for_function("deltaLogPager.current==='feed'")
        # Disposable linked-event and CSV import fixture; no Supabase access or real account.
        p.on('dialog',lambda dialog:dialog.accept())
        p.evaluate("""() => {
          applying=true;activeUser={id:'qa-local-csv',user_metadata:{name:'QA Athlete'}};profile={name:'QA Athlete',speedMeets:[]};workouts=[];sleepRecords={};
          document.getElementById('addCompetitionDate').click();
        }""")
        form=p.locator('#compIndependentForm')
        expect(form).to_be_visible()
        expect(form.locator('[data-date-display=qualificationDate]')).to_have_value('')
        expect(form.locator('[data-date-display=finalsDate]')).to_have_value('')
        p.evaluate("""() => {const f=document.getElementById('compIndependentForm');const date=f.querySelector('[name=date]');date.value='2026-10-31';date.dispatchEvent(new Event('change',{bubbles:true}));}""")
        expect(form.locator('[data-date-display=date]')).to_have_value('2026/10/31')
        form.locator('[data-date-display=qualificationDate]').fill('2026/10/30')
        form.locator('[data-date-display=qualificationDate]').press('Tab')
        expect(form.locator('[name=qualificationDate]')).to_have_value('2026-10-30')
        expect(form.locator('[name=start]')).to_have_value('2026-10-30')
        form.locator('[data-date-display=finalsDate]').fill('2026/10/31')
        form.locator('[data-date-display=finalsDate]').press('Tab')
        expect(form.locator('[name=finalsDate]')).to_have_value('2026-10-31')
        assert form.evaluate('(f)=>f.checkValidity()')
        # First real round is R16, even when a blank R32 placeholder was added.
        form.locator('[data-add=finals]').click()
        bracket=form.locator('#compTournamentImport')
        bracket.locator('summary').first.click()
        tournament='라운드,경기 ID,선수,루트,승패 순위,기록\n16강,M1,QA Athlete,A,1,5.25\n16강,M1,Opponent One,B,2,5.50\n8강,M2,QA Athlete,B,2,5.42\n8강,M2,Opponent Two,A,1,5.20'
        bracket.locator('input[type=file]').set_input_files({'name':'hub-tournament.csv','mimeType':'text/csv','buffer':tournament.encode()})
        expect(bracket.locator('[data-tournament-self] option')).to_have_count(4)
        bracket.locator('[data-tournament-self]').select_option(label='QA Athlete')
        bracket.locator('button').filter(has_text=re.compile('토너먼트 결과 적용|Apply tournament results')).click()
        rows=form.locator('[data-phase=finals] .compAttempt')
        expect(rows).to_have_count(2)
        expect(rows.nth(0).locator('[data-k=round]')).to_have_value('r16')
        expect(rows.nth(0).locator('[data-k=oppName0]')).to_have_value('Opponent One')
        expect(rows.nth(0).locator('[data-k=oppTime0]')).to_have_value('5.50')
        expect(rows.nth(1).locator('[data-k=round]')).to_have_value('qf')
        expect(rows.nth(1).locator('[data-k=oppTime0]')).to_have_value('5.20')
        # Verify linked deletion only touches the chosen local competition and keeps a re-import tombstone.
        p.evaluate("""() => {
          profile={name:'QA Athlete',speedMeets:[{id:'qa-link',hubEventId:'qa-event',hubAthleteId:'qa-athlete',name:'QA Competition',start:'2026-10-31',end:'2026-10-31',type:'Domestic',participated:true},{id:'qa-other',name:'Other',start:'2026-10-31',end:'2026-10-31',type:'Domestic',participated:false}]};
          workouts=[{id:'qa-run',meetId:'qa-link',date:'2026-10-31',category:'Speed',exercise:'FULL ROUTE',speedType:'full',round:'r16',time:5.25},{id:'qa-ordinary',date:'2026-10-31',category:'Speed',exercise:'FULL ROUTE',speedType:'full',time:5.5}];
          window.dlEditCompetition('qa-link');
        }""")
        expect(p.locator('#compDelete')).to_be_visible()
        p.locator('#compDelete').click()
        p.wait_for_function("profile.speedMeets.length===1 && profile.speedMeets[0].id==='qa-other' && workouts.length===1 && workouts[0].id==='qa-ordinary' && profile.hubImportedEventIds.includes('qa-event')")
        print('Competition CSV/date/linked deletion checks passed',flush=True)
    finally:ctx.close()
def flow_pager_checks(browser,base,mobile):
    ctx=browser.new_context(**mobile);p=ctx.new_page()
    try:
        p.goto(base+'/version.json',wait_until='domcontentloaded')
        p.set_content("""<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}.page{display:none}.page.active{display:block}.page{min-height:1500px}nav{position:fixed;bottom:0;background:white;z-index:5;padding:10px}button{min-width:100px;height:40px}</style><main id="fixture"><section id="a" class="page active"><h1>A</h1><div style="height:1500px">Scrollable</div></section><section id="b" class="page"><h1>B</h1><input id="fixtureInput"><div style="height:1500px">Scrollable</div></section><section id="c" class="page"><h1>C</h1></section></main><nav><button id="toA">Home</button><button id="toB">Calendar</button><button id="toC">Stats</button></nav>""")
        p.add_style_tag(url=base+'/css/design/pager-v2.css')
        p.add_script_tag(url=base+'/js/design/pager-v2.js')
        p.add_script_tag(url=base+'/js/design/flow-pager.js')
        p.evaluate("""() => {
          const ids=['a','b','c'];window.fixtureCurrent='a';
          function open(k){fixtureCurrent=k;document.querySelectorAll('.page').forEach(e=>e.classList.toggle('active',e.id===k));window.fixturePager.sync(k);window.scrollTo({top:0,behavior:'instant'});}
          window.fixturePager=DeltaFlowPager.create({parent:document.querySelector('#fixture'),panels:ids.map(k=>document.getElementById(k)),keys:ids,initial:'a',enabled:()=>true,commit:open});
          for(const k of ids)document.querySelector('#to'+k.toUpperCase()).onclick=()=>{fixturePager.cancel();open(k);};
        }""")
        p.evaluate("window.scrollTo(0,420)")
        p.wait_for_function('window.scrollY>300')
        swipe(ctx,p,'left','#fixture',short=True,preview='b')
        p.wait_for_function("fixtureCurrent==='b' && !fixturePager.interacting")
        assert p.evaluate('window.scrollY===0'), 'Document scroll must reset normally after switching'
        p.locator('#fixtureInput').fill('persistent state')
        p.locator('#toA').tap()
        p.wait_for_function("fixtureCurrent==='a'")
        p.locator('#toB').tap()
        expect(p.locator('#fixtureInput')).to_have_value('persistent state')
        assert p.evaluate("document.querySelector('.delta-flow-track').style.transform===''"), 'Idle page cannot retain an animated transform'
    finally:ctx.close()
def pager_preview_checks(browser,base,mobile):
    ctx=browser.new_context(**mobile);p=ctx.new_page()
    try:
        p.goto(base+'/pager-preview/',wait_until='domcontentloaded')
        expect(p.locator('[data-mode="new"]')).to_have_attribute('aria-pressed','true')
        stage=p.locator('[data-stage="hub-new"]');expect(stage).to_be_visible()
        # A real horizontal gesture moves an already mounted neighboring panel.
        p.locator('[data-stage="hub-new"] [data-panel="1"]').evaluate("(e)=>e.dataset.qaIdentity='persistent'")
        swipe(ctx,p,'left','[data-stage="hub-new"]',short=True)
        expect(p.locator('#tabs [data-tab="1"]')).to_have_attribute('aria-current','page')
        expect(p.locator('[data-stage="hub-new"] [data-panel="1"]')).to_have_attribute('data-qa-identity','persistent')
        p.wait_for_function("Math.abs(document.querySelector('[data-stage=hub-new] .track').getBoundingClientRect().left+document.querySelector('[data-stage=hub-new]').clientWidth)<2")
        swipe(ctx,p,'left','[data-stage="hub-new"]',short=True)
        expect(p.locator('#tabs [data-tab="2"]')).to_have_attribute('aria-current','page')
        p.locator('#tabs [data-tab="0"]').tap()
        expect(p.locator('#tabs [data-tab="0"]')).to_have_attribute('aria-current','page')
        assert p.locator('[data-stage="hub-new"] .track').evaluate("(e)=>Math.abs(new DOMMatrix(getComputedStyle(e).transform).m41)<.1"), 'Icon tap must not interpolate'
        swipe(ctx,p,'left','[data-stage="hub-new"]',vertical=True)
        expect(p.locator('#tabs [data-tab="0"]')).to_have_attribute('aria-current','page')
        p.locator('[data-mode="old"]').tap()
        swipe(ctx,p,'left','[data-stage="hub-old"]',short=True)
        expect(p.locator('#tabs [data-tab="1"]')).to_have_attribute('aria-current','page')
        p.locator('[data-mode="new"]').tap()
        expect(p.locator('#tabs [data-tab="1"]')).to_have_attribute('aria-current','page')
        p.locator('[data-app="log"]').tap()
        for i in [1,2,3]:
            swipe(ctx,p,'left','[data-stage="log-new"]',short=True)
            expect(p.locator(f'#tabs [data-tab="{i}"]')).to_have_attribute('aria-current','page')
        swipe(ctx,p,'left','[data-stage="log-new"]',short=True)
        expect(p.locator('#tabs [data-tab="3"]')).to_have_attribute('aria-current','page')
        p.locator('#tabs [data-add]').tap()
        expect(p.locator('#add-dialog')).to_be_visible()
        p.locator('#close-dialog').tap()
        expect(p.locator('#add-dialog')).not_to_be_visible()
        swipe(ctx,p,'right','[data-stage="log-new"]',short=True)
        expect(p.locator('#tabs [data-tab="2"]')).to_have_attribute('aria-current','page')
    finally:ctx.close()
def login(ctx,base,email,user_id):
    p=ctx.new_page();p.goto(base+'/login/',wait_until='domcontentloaded')
    assert urlparse(p.url).scheme=='https' and urlparse(p.url).netloc=='delta-log.org', 'Unexpected login origin'
    p.locator('#authEmail').wait_for(state='visible',timeout=20000)
    assert urlparse(p.url).netloc=='delta-log.org', 'Unexpected login origin'
    p.locator('#authEmail').fill(email)
    p.locator('#authPassword').fill(PASSWORD)
    p.locator('#authSubmit').click()
    p.wait_for_function('document.body.classList.contains("authorized")',timeout=35000)
    assert p.evaluate('activeUser.id')==user_id, 'Unexpected signed-in user'
    return p
def log_checks(browser,base,mobile,email,role,user_id):
    ctx=browser.new_context(**mobile);p=login(ctx,base,email,user_id)
    try:
        nav(p,'feed')
        for target in ['home','statistics','search']:
            swipe(ctx,p,'left','.page.active',short=True,preview=target);log_active(p,target)
            expect(p.locator('.delta-flow-moving')).to_have_count(0)
        swipe(ctx,p,'left','.page.active');log_active(p,'search')
        for target in ['statistics','home','feed']:
            swipe(ctx,p,'right','.page.active');log_active(p,target)
        nav(p,'home')
        # Calendar grid owns its period swipe, never a tab swipe.
        swipe(ctx,p,'left','#calendarGrid');log_active(p,'home')
        nav(p,'entryPage')
        swipe(ctx,p,'left','.page.active');log_active(p,'entryPage')
        if role in ('speed','sync'):
            marker='DELTA_QA_'+role.upper()+'_FIXTURE'
            if not p.evaluate('(m)=>workouts.some(w=>w.memo===m)',marker):
                p.locator('#category').select_option('Speed')
                p.locator('#speedType').select_option('full')
                p.locator('#time').fill('5.820')
                p.locator('#reaction').fill('18')
                p.locator('#memo').fill(marker)
                p.locator('#saveButton').click()
                p.wait_for_function('(m)=>workouts.some(w=>w.memo===m)',arg=marker,timeout=12000)
            p.evaluate('sync()')
            p.wait_for_function('!dirty && !syncBusy && !conflict',timeout=35000)
            if role=='speed':
                # Edit only the QA fixture through the existing edit workflow.
                row_id=p.evaluate('(m)=>String(workouts.find(w=>w.memo===m).id)',marker)
                p.evaluate('(id)=>editWorkout(id)',row_id)
                p.locator('#time').fill('5.810')
                p.locator('#saveButton').click()
                p.wait_for_function('(m)=>workouts.some(w=>w.memo===m&&Number(w.time)===5.81)',arg=marker,timeout=12000)
                p.evaluate('sync()')
                p.wait_for_function('!dirty && !syncBusy && !conflict',timeout=35000)
            if role=='sync':
                # Independent second browser storage, same QA account.
                other=browser.new_context(viewport={'width':1280,'height':900})
                try:
                    second=login(other,base,email,user_id)
                    second.wait_for_function('(m)=>workouts.some(w=>w.memo===m)',arg=marker,timeout=35000)
                finally:other.close()
        elif role=='longtime':
            for j in range(3):
                marker=f'DELTA_QA_HISTORY_FIXTURE_{j}'
                if not p.evaluate('(m)=>workouts.some(w=>w.memo===m)',marker):
                    nav(p,'entryPage')
                    p.locator('#date').fill((date.today()-timedelta(days=30*(j+1))).isoformat())
                    p.locator('#category').select_option('Speed')
                    p.locator('#speedType').select_option('full')
                    p.locator('#time').fill('5.840')
                    p.locator('#reaction').fill('18')
                    p.locator('#memo').fill(marker)
                    p.locator('#saveButton').click()
                    p.wait_for_function('(m)=>workouts.some(w=>w.memo===m)',arg=marker,timeout=12000)
            nav(p,'home');nav(p,'statistics');nav(p,'search')
            p.locator('#searchInput').fill('SPEED')
            expect(p.locator('#searchResults')).to_be_visible()
        elif role=='international':
            p.goto(base+'/hub/',wait_until='domcontentloaded')
            p.wait_for_function('typeof hubReady !== "undefined" && hubReady',timeout=30000)
            p.locator('#menuToggle').click()
            p.locator('#langToggle').click()
            p.locator('#menuToggle').click()
            p.locator('header nav [data-page="search"]').click()
            p.locator('#hubSearchInput').fill('Chi-Fung AU')
            expect(p.locator('#hubSearchResults')).to_contain_text(re.compile('Chi',re.I))
        else:
            nav(p,'feed');expect(p.locator('#feedContent340')).to_be_visible()
    finally:ctx.close()
def record_failure(role,token,app,step,err):
    # Fixed labels only; raw exception might contain private credentials or training data.
    description=f'QA {role}: {step} failed ({type(err).__name__}). Re-run the named scenario.'
    print(description,flush=True)
    if token:
        try: rpc('/rest/v1/rpc/delta_submit_error',token,{'p_app':app,'p_page':'qa_'+role,'p_version':VERSION,'p_category':'automated','p_message':description})
        except Exception:print('Automatic report submission failed; check the SQL migration.',flush=True)
def main():
    parser=argparse.ArgumentParser();parser.add_argument('--base',required=True);parser.add_argument('--authenticated',action='store_true');parser.add_argument('--chromium-path');args=parser.parse_args()
    base=args.base.rstrip('/')
    # Do not enter credentials against another site, development server or redirect.
    if args.authenticated and base!='https://delta-log.org':raise RuntimeError('Authenticated checks require the DELTA production origin.')
    failed=0;public_error=None
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,**({'executable_path':args.chromium_path} if args.chromium_path else {}))
        mobile=pw.devices['iPhone 13']
        try:
            hub_checks(browser,base,mobile);print('Public HUB mobile navigation/search passed',flush=True)
        except Exception as e:
            record_failure('public',None,'HUB','navigation/search',e);failed+=1;public_error=e
            if not args.authenticated:raise
        if not args.authenticated:
            pager_preview_checks(browser,base,mobile);print('Persistent pager preview old/new, gestures and taps passed',flush=True)
            flow_pager_checks(browser,base,mobile);print('Production flow pager scroll and state checks passed',flush=True)
            log_local_ui_checks(browser,base,mobile);print('Local LOG UI navigation checks passed',flush=True)
        if args.authenticated:
            if not PASSWORD:
                print('Authenticated QA NOT CONFIGURED: DELTA_QA_PASSWORD secret missing.',flush=True)
                return 1
            for i,role in enumerate(ROLES):
                token=None
                try:
                    email,token,user=qa_session(i,role)
                    if role=='international' and public_error:record_failure(role,token,'HUB','public navigation/search',public_error)
                    log_checks(browser,base,mobile,email,role,user)
                    print('PASS: '+role,flush=True)
                except Exception as e:
                    record_failure(role,token,'LOG','browser scenario',e);failed+=1
        browser.close()
    return int(failed>0)
if __name__=='__main__':sys.exit(main())
