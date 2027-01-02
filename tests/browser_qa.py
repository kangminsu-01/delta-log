"""Real Chromium browser QA. Public checks run without credentials.
Authenticated checks are strictly limited to four server-whitelisted QA users.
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
ROLES=['onboarding','speed','longtime','sync']
PASSWORD=os.environ.get('DELTA_QA_PASSWORD','').rstrip('\r\n')
def rpc(path,token=None,body=None):
    req=urllib.request.Request(API+path,data=json.dumps(body).encode() if body is not None else None,
        headers={'apikey':PUBLIC,'Authorization':'Bearer '+(token or PUBLIC),'Content-Type':'application/json'})
    try:
        with urllib.request.urlopen(req,timeout=15) as response:
            return json.load(response)
    except urllib.error.HTTPError as e:
        code=''
        try:
            err=json.load(e)
            code=err.get('error_code') or err.get('code')
        except Exception:pass
        allowed={'invalid_credentials','email_not_confirmed','over_request_rate_limit','over_email_send_rate_limit','PGRST202','PGRST301','42501','42883','bad_jwt','user_banned','captcha_failed'}
        print('QA endpoint',path.split('?')[0],e.code,code if code in allowed else 'other',flush=True)
        raise
def qa_session(i,role):
    email=f'test{i+1}@example.com'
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
def assert_choice_row(page,selector):
    row=page.locator(selector).first
    expect(row).to_be_visible()
    values=row.evaluate("""row => {
        const buttons=[...row.querySelectorAll(':scope > button')].filter(b=>b.getClientRects().length);
        return buttons.map(b=>{
          const s=getComputedStyle(b),box=b.getBoundingClientRect();
          return [b.matches('.active,[aria-pressed=true],[aria-selected=true]'),s.backgroundColor,s.color,
            s.fontWeight,s.fontSize,box.height,box.height-parseFloat(s.borderTopWidth)-parseFloat(s.borderBottomWidth),
            getComputedStyle(row).columnGap,s.backgroundClip,b.scrollWidth<=b.clientWidth+1];
        });
    }""")
    assert len(values)>=2 and sum(v[0] for v in values)==1,(selector,values)
    for on,bg,fg,weight,size,height,fill,gap,clip,fits in values:
        assert (height,fill,gap,clip,fits)==(44,36,'6px','padding-box',True),(selector,values)
        assert weight==('700' if on else '400'),(selector,values)
        if on:
            assert bg=='rgb(40, 101, 210)' and fg=='rgb(255, 255, 255)',(selector,values)
        else:
            assert bg in ['rgb(222, 222, 227)','rgb(53, 53, 57)'],(selector,values)
    return values[0][4]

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
        assert_choice_row(p,'.search-types')
        tabs=p.locator('.search-types button')
        expect(tabs).to_have_text(['국내선수','국외 선수','대회','즐겨찾기'])
        expect(tabs.first).to_have_attribute('aria-pressed','true')
        gender_tabs=p.locator('.search-genders button')
        expect(gender_tabs).to_have_text(['전체','남자','여자'])
        expect(gender_tabs.first).to_have_attribute('aria-pressed','true')
        p.locator('#hubSearchInput').fill('강민수')
        gender_tabs.nth(2).click()
        expect(p.locator('#hubSearchResults')).not_to_contain_text('강민수')
        gender_tabs.nth(1).click()
        expect(p.locator('#hubSearchResults')).to_contain_text('강민수')
        tabs.nth(2).click()
        expect(gender_tabs).to_have_count(0)
        tabs.nth(1).click()
        expect(gender_tabs.nth(1)).to_have_attribute('aria-pressed','true')
        gender_tabs.first.click()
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
def identity_review_checks(browser,base,mobile):
    if urlparse(base).hostname not in ('127.0.0.1','localhost'):
        return
    ctx=browser.new_context(**mobile,service_workers='block')
    try:
        ctx.route('**/rest/v1/rpc/read_hub_teams',lambda route:route.fulfill(json={'version':2,'revision':0,'aliases':[]}))
        ctx.route('**/js/competition/team-access.js*',lambda route:route.fulfill(
            content_type='application/javascript',body='window.verifyTeamAdmin=async()=>true;'))
        p=ctx.new_page()
        p.goto(base+'/hub/?view=teams',wait_until='domcontentloaded')
        p.wait_for_function('typeof hubReady !== "undefined" && hubReady && teamAccess',timeout=30000)
        p.locator('[data-region="서울"]').click()
        team_list=p.locator('.team-list')
        expect(p.locator('[data-team-category="all"]')).to_have_attribute('aria-pressed','true')
        expect(team_list).to_contain_text('서울시청')
        expect(team_list).to_contain_text('한국체육대학교')
        p.locator('[data-team-category="regular"]').click()
        expect(team_list).to_contain_text('노원클라이밍')
        expect(team_list).to_contain_text('서울시청')
        expect(team_list).not_to_contain_text('한국체육대학교')
        p.locator('[data-team-category="school"]').click()
        expect(team_list).to_contain_text('한국체육대학교')
        expect(team_list).not_to_contain_text('서울시청')
        p.locator('[data-region=""]').click()
        expect(p.locator('[data-team-category="school"]')).to_have_attribute('aria-pressed','true')
        expect(team_list).not_to_contain_text('서울시청')
        p.locator('[data-team="clear"]').click()
        expect(p.locator('[data-team-category="all"]')).to_have_attribute('aria-pressed','true')
        panel=p.locator('.identity-review:not([data-split-panel])')
        expect(panel).to_have_count(0)
        expect(p.locator('.similar-teams')).to_have_count(0)
        p.locator('[data-team="edit"]').click()
        candidates=p.locator('.similar-teams')
        candidates.locator('summary').click()
        pair=candidates.locator('fieldset').filter(has_text='이천 굿클라이밍')
        merge=pair.locator('button')
        expect(merge).to_be_disabled()
        pair.locator('input').nth(0).check()
        pair.locator('input').nth(1).check()
        expect(merge).to_be_disabled()
        pair.locator('select').select_option(label='이천굿클라이밍')
        merge.click()
        expect(pair).to_have_count(0)
        assert p.evaluate('teamEdit && teamHistory.length===1 && teamMap.size===1')
        p.locator('[data-team="undo"]').click()
        expect(pair).to_have_count(1)
        assert p.evaluate('teamMap.size===0')
        p.locator('[data-team="edit"]').click()
        # Local fixture with two new IDs to exercise the review controls.
        p.evaluate('''() => {
          const source=athletes.find(a=>a.name==='김혜성');
          for(const id of ['fixture-a','fixture-b']){
            athletes.push({...source,id,name:'테스트동명',englishName:''});
            byPerson.set(id,personRows(source.id).map(r=>({...r,athlete:id,name:'테스트동명'})));
          }
        }''')
        p.locator('[data-team="edit"]').click()
        expect(p.locator('[data-team="edit"]')).to_have_text("변경하기")
        expect(p.locator("#team-rename button")).to_have_text("변경")
        panel.locator('summary').first.click()
        panel.locator('input[type=search]').fill('김혜성')
        card=panel.locator('details[data-kind]:not([hidden])')
        expect(card).to_have_count(0)
        panel.locator('input[type=search]').fill('테스트동명')
        expect(card).to_have_count(1)
        expect(card).to_have_attribute('data-kind','동일 대회')
        card.locator('summary').click()
        expect(card.locator('article')).to_have_count(2)
        card.locator('[data-review-id]').click()
        expect(card).to_have_count(0)
        panel.locator('input[type=checkbox]').check()
        expect(card).to_have_count(1)
        card.locator('[data-review-id]').click()
        expect(card).to_have_attribute('data-done','false')
        split=p.locator('[data-split-panel]')
        split.locator('summary').first.click()
        split.locator('input').fill('wc-athlete-2105')
        split.locator('[data-split=find]').click()
        preview=split.locator('details')
        expect(preview).to_have_count(1,timeout=15000)
        preview.locator('summary').click()
        expect(preview).to_contain_text('분리할 기록 4건')
        expect(preview).to_contain_text('남을 기록 9건')
        preview.locator('button').click()
        expect(split.locator('[data-split=export]')).to_be_enabled()
        preview.locator('button').click()
        expect(split.locator('[data-split=export]')).to_be_disabled()
        p.goto(base+'/hub/?athlete=clivo-53-134',wait_until='domcontentloaded')
        toggle=p.locator('.profile-sb-more')
        seasons=p.locator('.profile-sb-row:visible')
        expect(seasons).to_have_count(3)
        toggle.click()
        expect(toggle.locator('span:visible')).to_have_text('접기')
        expect(toggle).to_have_attribute('aria-expanded','true')
        expect(seasons).to_have_count(7)
        assert toggle.bounding_box()['y']>=seasons.last.bounding_box()['y']+seasons.last.bounding_box()['height']-1
        toggle.click()
        expect(seasons).to_have_count(3)
    finally:ctx.close()

def restore_checks(browser,base,mobile):
    if urlparse(base).hostname not in ('127.0.0.1','localhost'):
        return
    ctx=browser.new_context(**mobile,service_workers='block')
    ctx.route(API+'/**',lambda route:route.abort())
    ctx.add_init_script("localStorage.setItem('deltaOfflineUser','qa-restore')")
    stub="""let calls316=0;
    window.supabase={createClient:()=>({
      auth:{onAuthStateChange(){},getSession(){
        if(++calls316===1)return new Promise(resolve=>window.late316=resolve);
        return Promise.resolve({data:{session:{user:{id:'qa-restore',user_metadata:{}}}}});
      }},
      rpc:async k=>({data:k!=='is_admin'}),
      from:()=>({select:()=>({eq:()=>({
        single:async()=>({data:{name:'QA',email:'qa@example.invalid',team:'QA',status:'approved'}}),
        maybeSingle:async()=>({data:null})
      })})}),
      channel:()=>({on:()=>({subscribe(){}})})
    })};"""
    ctx.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',lambda r:r.fulfill(content_type='application/javascript',body=stub))
    try:
        p=ctx.new_page()
        p.goto(base+'/',wait_until='domcontentloaded')
        p.wait_for_function("typeof window.late316==='function'")
        assert p.evaluate("!approved && document.body.classList.contains('restoring315')")
        expect(p.locator('#feedFallback340')).to_be_hidden()
        assert p.locator('#feedProfile340').evaluate("b=>getComputedStyle(b).pointerEvents!=='none' && !getComputedStyle(b,'::after').content.includes('…')")
        expect(p.locator('#retryAuth')).to_be_visible(timeout=18000)
        assert p.evaluate("!approved && !document.body.classList.contains('restoring315')")
        p.locator('#retryAuth').click()
        p.wait_for_function("document.body.classList.contains('authorized')",timeout=10000)
        p.evaluate("window.late316({data:{session:null}})")
        expect(p.locator('.feed-add-today')).to_be_visible()
        assert p.evaluate("approved && activeUser.id==='qa-restore' && !document.body.classList.contains('auth-checking')")
        p.evaluate("openPage('profile')")
        expect(p.locator('#profileBack340')).to_have_count(0)
        expect(p.locator('#profileBack')).to_be_hidden()
        expect(p.locator('#accountBox .avatar-wrap img')).to_have_count(1)
        assert p.evaluate("""()=>{
          const info=deltaIdentity.birthInfo;
          if(info('2001.02.29')||info('')||info('2012.12.28','2026-12-27'))return false;
          const data=info('2000.12.28','2026-12-27');
          if(data.age!==25||info('2000.12.28','2026-12-28').age!==26)return false;
          const view=deltaAthleteLinkView.card({name:'QA'},data,(a,b)=>b);
          return view.card.textContent.includes('2000')&&view.card.textContent.includes('25')&&!view.card.textContent.includes('12.28');
        }"""
        )
        p.evaluate("window.deltaOpenIdentityEdit()")
        birth=p.locator('#profileEdit313 [name=birthDate]')
        expect(birth).to_be_visible()
        birth.fill('20000229')
        expect(birth).to_have_value('2000.02.29')
        assert birth.evaluate('x=>x.required')
    finally:
        ctx.close()

def log_local_ui_checks(browser,base,mobile):
    # Local-only, disposable UI fixture, never a real login or server-side write.
    if urlparse(base).hostname not in ('127.0.0.1','localhost'):
        return
    ctx=browser.new_context(**mobile);ctx.route(API+'/**',lambda route:route.abort());p=ctx.new_page()
    p.on('pageerror',lambda error:print("Local UI page error",error.stack,flush=True))
    try:
        p.goto(base+'/',wait_until='domcontentloaded')
        p.wait_for_function("typeof window.deltaLogPager!=='undefined' && document.readyState==='complete'",timeout=30000)
        expect(p.locator('#feedSettings315')).to_be_hidden()
        assert p.evaluate("!approved && deltaLogPager.current===null"), 'Guests must not access the authenticated pager'
        p.evaluate("""() => {
           approved=true;activeUser=null;document.body.classList.remove('delta-auth-view','delta-guest','auth-checking');document.body.classList.add('authorized');openPage('feed');
        }""")
        log_active(p,'feed')
        p.wait_for_function("deltaLogPager.current==='feed'")
        assert p.locator('.delta-flow-track .page').count()==4
        expect(p.locator('.feed-training315 + .feed-add-today')).to_be_visible()
        expect(p.locator('.feed-add-today + .feed-hub343')).to_be_visible()
        expect(p.locator('#feedDrafts315')).to_be_hidden()
        assert p.locator('#settingsCategoryList314 .feedback43 button').count()==2
        # The entire history remains accessible, but only one summary renders per minor.
        assert p.evaluate("""() => {
           const cards=[...document.querySelectorAll('#deltaChangelog [data-minor]')];
           const groups=cards.map(c=>c.dataset.minor);
           return groups.slice(0,3).join(',')==='3.15,3.14,3.13' &&
             groups.length===new Set(groups).size &&
             cards[0].querySelector('dt').textContent==='V'+window.deltaLogVersion &&
             cards[0].textContent.includes('3.15.8') &&
             cards[1].textContent.includes('3.14.42') &&
             cards[2].textContent.includes('3.13.32') &&
             !document.querySelector('#accountBox .linked-athlete-cover');
        }""")
        about=p.locator('#deltaAboutCard').text_content()
        assert VERSION in about and 'GENERATION · 01' in about and 'REBRAND' not in about
        notes=p.locator('#deltaChangelog').text_content()
        assert 'GEN 01 · DELTA LOG' in notes and 'GEN 02' not in notes and 'GEN 03' not in notes
        assert p.evaluate("""() => [...document.querySelectorAll('#deltaChangelog [data-minor]')]
          .every(card=>card.dataset.minor.startsWith('3.'))""")
        # Test both shortcuts, their separate history paths, and the actual mobile layout.
        shortcut=p.locator('#feedProfile340 + #feedSettings315')
        expect(shortcut).to_be_visible()
        for width in (320,390,430):
            p.set_viewport_size({'width':width,'height':844})
            assert shortcut.evaluate("""button=>{
              const a=button.previousElementSibling.getBoundingClientRect(),b=button.getBoundingClientRect();
              return a.right<=b.left && b.width>=44 && b.height>=44 && b.right<=innerWidth &&
                 document.querySelector('.feed-title340 h1').getBoundingClientRect().right<=a.left+1;
            }"""), f'Header overlap at {width}px'
        p.set_viewport_size({'width':390,'height':844})
        shortcut.tap()
        expect(p.locator('#deltaSettings')).to_be_visible()
        p.locator('button[aria-controls="settingsPanelAppearance"]').tap()
        expect(p.locator('#settingsPanelAppearance')).to_be_visible()
        for width in (320,390):
            p.set_viewport_size({'width':width,'height':844})
            sizes={assert_choice_row(p,s) for s in ('#deltaAppearance','.week-pair315','#weightDefaultChoices317')}
            assert len(sizes)==1,sizes
        for selector in ('.week-pair315','#weightDefaultChoices317'):
            off=p.locator(selector+' button[aria-pressed=false]').first
            off.tap()
            assert_choice_row(p,selector)
            off.tap()
        for idx in (1,0,2):
            p.locator('#deltaAppearance button').nth(idx).tap()
            assert_choice_row(p,'#deltaAppearance')
        print('Appearance choices passed in light, dark and system modes',flush=True)
        p.go_back()
        expect(p.locator('#settingsPanelAppearance')).to_be_hidden()
        p.go_back()
        log_active(p,'feed')
        p.locator('#feedProfile340').tap()
        log_active(p,'profile')
        expect(p.locator('#accountBox .account-hero')).to_be_visible()
        layout=p.evaluate("""()=>{
          const rect=s=>document.querySelector(s).getBoundingClientRect();
          const hub=document.querySelector('#athleteLinkCard'),hidden=hub.hidden;
          hub.hidden=false;
          const h=rect('.account-hero'),r=rect('.account-hero-records'),m=rect('#profileHamburger313'),c=rect('#athleteLinkCard');
          const size=s=>getComputedStyle(document.querySelector('.profile-summary394 '+s)).fontSize;
          const metrics=[h.left-c.left,h.right-c.right,r.left-c.left,r.right-c.right,r.top-h.bottom,c.top-r.bottom,
            m.top>=h.top && m.right<=h.right,size('strong'),size('span > span')];
          hub.hidden=hidden;
          return metrics;
        }""")
        assert layout[:6]==[0,0,0,0,12,12] and layout[6:]==[True,'18px','12px'],layout
        p.locator('#profileHamburger313').tap()
        expect(p.locator("#profileHamburger313")).to_have_attribute("aria-controls","deltaSettings")
        expect(p.locator('#deltaSettings')).to_be_visible()
        p.go_back()
        expect(p.locator('#accountBox')).to_be_visible()
        p.go_back()
        log_active(p,'feed')
        print('Mobile profile spacing, Home shortcut, history and About passed',flush=True)
        assert p.locator('#deltaUserGuide .guide-topics.card').count()==1
        assert p.locator('#addWeightRow.speed-add-button').count()==1
        for target in ['home','statistics','search']:
            swipe(ctx,p,'left','.page.active',short=True,preview=target)
            log_active(p,target)
            expect(p.locator('.delta-flow-moving')).to_have_count(0)
        p.locator('#nav [data-page="home"]').tap()
        log_active(p,'home')
        swipe(ctx,p,'left','#calendarGrid');log_active(p,'home')
        p.locator('#nav [data-page="entryPage"]').tap()
        if not p.locator('#entryPage.active').count():
            print('Tab state after +',p.evaluate("()=>[approved,document.querySelector('.page.active')?.id,deltaLogPager.current,document.body.className]"),flush=True)
        log_active(p,'entryPage')
        assert p.evaluate('deltaLogPager.current===null'), 'Workout entry must stay outside the pager'
        expect(p.locator('#bedtime')).to_be_visible()
        p.locator('#bedtime').press_sequentially('2345')
        expect(p.locator('#wakeTime')).to_be_focused()
        p.locator('#wakeTime').press_sequentially('0715')
        expect(p.locator('#sleepDuration')).to_have_value('07:30')
        expect(p.locator('#sleepGate .sleep-total315 strong')).to_have_text('07:30')
        p.locator('#sleepDuration').fill('06:55')
        expect(p.locator('#sleepGate .sleep-total315 strong')).to_have_text('06:55')
        expect(p.locator('#nav')).to_be_hidden()
        expect(p.locator('#entryHeading')).to_be_visible()
        assert p.locator('#entryBar').evaluate("x=>getComputedStyle(x).position==='fixed' && Math.abs(x.getBoundingClientRect().top)<2")
        with p.expect_event('dialog'):
            p.once('dialog',lambda d:d.dismiss())
            p.locator('#entryBack').tap()
        log_active(p,'entryPage')
        expect(p.locator('#sleepDuration')).to_have_value('06:55')
        p.once('dialog',lambda d:d.accept())
        p.locator('#entryBack').tap()
        log_active(p,'home')
        expect(p.locator('#nav')).to_be_visible()
        p.locator('#nav [data-page="feed"]').tap()
        log_active(p,'feed')
        p.wait_for_function("deltaLogPager.current==='feed'")
        # Disposable linked-event and CSV import fixture; no Supabase access or real account.
        p.on('dialog',lambda dialog:dialog.accept())
        p.evaluate("""() => {
          applying=true;activeUser={id:'qa-local-csv',user_metadata:{name:'QA Athlete'}};profile={name:'QA Athlete',speedMeets:[]};workouts=[];sleepRecords={};
        }""")
        # Use the live calendar tab. Inactive panels are inert and should not receive taps.
        p.locator('#nav [data-page="home"]').tap()
        log_active(p,'home')
        assert p.evaluate('approved && !!activeUser'), 'Lost local UI fixture'
        p.locator('#addCompetitionDate').tap()
        assert p.evaluate("!!document.getElementById('compIndependentForm')"), p.evaluate("()=>[approved,!!activeUser,document.querySelector('.page.active')?.id]")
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
        # Check entry and saving locally without fetching or uploading a user's data.
        assert p.evaluate("""() => {
          const click=id=>document.getElementById(id).click();
          const change=(el,val)=>{el.value=val;el.dispatchEvent(new Event('change',{bubbles:true}));};
          const start=(c,type='full')=>{openPage('entryPage');resetForm(today(),c,type);syncSleep(false,true)};
          const card=()=>document.querySelector('#speedExtraExercises .speed-extra-card');
          profile={};workouts=[];sleepRecords={};
          function checkActions(first,second){
            const a=document.getElementById(first),b=document.getElementById(second);
            const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();
            if(!x.width || Math.abs(x.width-y.width)>1 || Math.abs(y.left-x.right-6)>1 ||
               x.top!==y.top || x.height!==y.height || x.height<44 || y.right>innerWidth+1)
              throw Error('Exercise actions '+first+' '+JSON.stringify([x,y]));
            return [a.textContent,b.textContent];
          }
          start('Weights');
          const labels=checkActions('addNextWeight','toggleSuperset');
          click('addNextWeight');
          if(!document.querySelector('#dlExercises .dl-exercise'))throw Error('Weight add exercise');
          checkActions('addNextWeight','toggleSuperset');
          click('toggleSuperset');
          const pair=document.getElementById('supersetFields'),toggle=document.getElementById('toggleSuperset');
          if(pair.hidden||toggle.getAttribute('aria-expanded')!=='true')throw Error('Open weight superset');
          click('addWeightRow');
          if(document.getElementById('supersetRows').children.length!==2)throw Error('Pair weight sets');
          click('toggleSuperset');
          if(!pair.hidden||toggle.textContent!==labels[1]||!document.querySelector('#dlExercises .dl-exercise'))
            throw Error('Close weight superset without removing additional exercise');
          const checkGreen=(...buttons)=>{
            const root=document.documentElement,theme=root.dataset.theme;
            try {
              for(const [mode,bg,fg] of [['light','rgb(7, 132, 95)','rgb(255, 255, 255)'],['dark','rgb(20, 57, 51)','rgb(101, 221, 199)']]){
                root.dataset.theme=mode;
                for(const b of buttons){
                  if(!b)throw Error('Missing REP or attempt action');
                  const style=getComputedStyle(b);
                  if(style.backgroundColor!==bg||style.color!==fg)throw Error(b.textContent+' colors '+mode+' '+style.backgroundColor+' '+style.color);
                }
              }
            } finally {root.dataset.theme=theme}
          };
          start('Speed','partial');click('addNextSpeed');
          const speedLabels=checkActions('addNextSpeed','speedSupersetToggle');
          if(labels.join('|')!==speedLabels.join('|'))throw Error('Exercise action labels '+[labels,speedLabels]);
          checkGreen(document.querySelector('#partRows [data-add]'),card().querySelector('.rep-add'));
          change(card().querySelector('[data-rep-count]'),'3');
          card().lastElementChild.click();
          const extra=deltaSpeedExtra.snapshot();
          if(extra[0].rounds.map(r=>r[0].attempts.length).join(',')!=='3,3')throw Error('Part rep carry-over');
          start('Speed');click('addNextSpeed');change(card().querySelector('[data-rep-count]'),'2');
          if(card().querySelectorAll('.ss-attempt').length!==2)throw Error('Additional full-route attempt count');
          checkGreen(document.getElementById('addSpeedAttempt'),card().querySelector('.rep-add'));
          card().querySelector('.rep-add').click();
          if(card().querySelectorAll('.ss-attempt').length!==3)throw Error('Add full-route attempt');
          start('Speed');click('speedSupersetToggle');
          const members=document.querySelectorAll('#speedSupersetPanel .ss-member>.rep-add');
          if(members.length<2)throw Error('Missing superset actions');
          checkGreen(...members);
          start('Bouldering');
          const note=document.querySelector('[data-boulder=memo]');note.value='45 min';
          let saved=null;const old=persist;
          try {persist=rows=>{saved=rows;return false;};document.getElementById('workoutForm').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));}
          finally {persist=old;}
          if(!saved?.some(x=>x.category==='Bouldering'&&x.memo==='45 min'&&!x.grade&&!x.routeName))throw Error('Boulder memo submission');
          start('Bouldering');
          const mode=document.getElementById('boulderType330');
          change(mode,'lead');
          const climb=document.getElementById('boulderFields330');
          if(mode.options.length!==3||climb.querySelector('[data-add-rep]').hidden)throw Error('Missing lead controls');
          for(const [key,value] of Object.entries({route:'RED',grade:'7B',holds:'21'}))climb.querySelector('[data-boulder='+key+']').value=value;
          climb.querySelector('[data-add-rep]').click();
          try{saved=null;persist=rows=>{saved=rows;return false;};document.getElementById('workoutForm').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));}finally{persist=old;}
          if(saved?.filter(w=>w.boulderType==='lead'&&w.holdCount===21).length!==2)throw Error('Lead save');
          deltaBoulder330.load(saved.filter(w=>w.boulderType==='lead'));
          if(mode.value!=='lead'||deltaBoulder330.snapshot().sets[0].length!==2)throw Error('Lead load');
          profile.speedMarks=[{date:today(),kind:'training',metric:'time',value:5.53},{date:'2020-01-01',kind:'training',metric:'time',value:5.21}];
          workouts=[];document.getElementById('speedFilter').value='full';document.getElementById('summarySport').value='Speed';
          const best=()=>document.querySelector('#pbStats [data-record-kind=trainingPB] strong')?.textContent;
          document.querySelector('#periods [data-period="90"]').click();
          if(!best()?.startsWith('5.53'))throw Error('Period best');
          document.querySelector('#periods [data-period="0"]').click();
          return best()?.startsWith('5.21');
        }""")
        # The third exercise must keep its original input and preceding exercise.
        p.emulate_media(reduced_motion='reduce')
        p.evaluate("""()=>{
          openPage('entryPage');resetForm(today(),'Speed','full');syncSleep(false,true);
          document.getElementById('addNextSpeed').click();
          document.getElementById('addNextSpeed').click();
          const [second,third]=document.querySelectorAll('.speed-extra-card');
          second.querySelector('[data-field=time]').value='5.72';
          second.querySelector('[data-field=memo]').value='stay';
          third.querySelector('[data-field=time]').value='5.61';
          third.querySelector('[data-field=reaction]').value='17';
        }""")
        cards=p.locator('#speedExtraExercises .speed-extra-card')
        third=cards.nth(1)
        def check_count(control,number):
            control.evaluate("""b=>{
                b.scrollIntoView({block:'center',behavior:'instant'});
                b.focus({preventScroll:true});
                window.qaCount={field:b,first:document.querySelector('.speed-extra-card'),top:b.getBoundingClientRect().top};
            }""")
            if control.evaluate('b=>b.tagName')=='SELECT':
                control.select_option(str(number))
            else:
                control.fill(str(number))
                control.dispatch_event('change')
            p.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))")
            assert control.evaluate("""b=>b===qaCount.field && b===document.activeElement &&
                qaCount.first===document.querySelector('.speed-extra-card') &&
                Math.abs(b.getBoundingClientRect().top-qaCount.top)<3"""), 'Count edit moved to an earlier exercise'
        def tap_add(button,new_row):
            button.evaluate("b=>b.scrollIntoView({block:'center',behavior:'instant'})")
            button.tap()
            expect(new_row).to_be_visible()
            new_row.evaluate("""row=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))""")
            assert new_row.evaluate("""row=>{
                const top=row.getBoundingClientRect().top;
                return top>=-2 && top<innerHeight-155;
            }"""), 'New attempt not in view'
        count=third.locator('[data-rep-count]').first
        for n in [5,2,5]:
            check_count(count,n)
            expect(third.locator('.ss-attempt')).to_have_count(n)
        tap_add(third.locator('.rep-add'),third.locator('.ss-attempt').nth(5))
        expect(count).to_have_value('6')
        third.locator('.ss-attempt').nth(5).locator('.ss-remove').click()
        expect(count).to_have_value('5')
        assert count.evaluate('b=>b===qaCount.field')
        assert p.evaluate("""()=>{
          const [a,b]=deltaSpeedExtra.snapshot().map(x=>x.rounds[0][0].attempts);
          return a.length===1&&a[0].time==='5.72'&&a[0].memo==='stay'&&
            b.length===5&&b[0].time==='5.61'&&b[0].reaction==='17';
        }""")
        third.locator('[data-ss-field=type]').evaluate("""x=>{x.value='partial';x.dispatchEvent(new Event('change',{bubbles:true}))}""")
        assert count.evaluate("b=>b.tagName==='SELECT' && b.options.length===100")
        expect(count).to_have_value('5')
        check_count(count,3)
        tap_add(third.locator('.rep-add'),third.locator('.ss-attempt').nth(3))
        expect(count).to_have_value('4')
        third.locator(':scope > .speed-add-button').click()
        expect(third.locator('[data-rep-count]').nth(1)).to_have_value('4')
        check_count(third.locator('[data-rep-count]').nth(1),2)
        expect(count).to_have_value('4')
        expect(cards.first.locator('[data-field=memo]')).to_have_value('stay')
        p.evaluate("""()=>{resetForm(today(),'Speed','full');syncSleep(false,true)}""")
        p.locator('#fullCount').select_option('5')
        tap_add(p.locator('#addSpeedAttempt'),p.locator('#queuedSpeed > div').nth(4))
        expect(p.locator('#fullCount')).to_have_value('6')
        p.evaluate("""()=>{resetForm(today(),'Speed','partial');syncSleep(false,true)}""")
        tap_add(p.locator('#partRows [data-add]').first,p.locator('#partRows [data-reps] > div').nth(1))
        p.evaluate("""()=>{resetForm(today(),'Speed','full');syncSleep(false,true);document.getElementById('speedSupersetToggle').click()}""")
        ss=p.locator('#speedSupersetPanel')
        ss.locator('.ss-config [data-ss-field=type]').nth(1).evaluate("""x=>{x.value='full';x.dispatchEvent(new Event('change',{bubbles:true}))}""")
        assert p.evaluate("deltaSpeedSuperset.snapshot().configs[1].type==='full'")
        member=ss.locator('.ss-member').nth(1)
        tap_add(member.locator('.rep-add'),member.locator('.ss-attempt').nth(1))
        expect(ss.locator('.ss-member').first.locator('.ss-attempt')).to_have_count(1)
        print('Full route and Part counts, exercise 3, set isolation and scrolling to new attempts passed',flush=True)
        # One note per Part set, always inside the last REP. Keep the session note after every exercise.
        p.evaluate("""()=>{
          resetForm(today(),'Speed','partial');syncSleep(false,true);
          const find=s=>document.querySelector(s);
          const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
          const fill=(x,v)=>{x.value=v;x.dispatchEvent(new Event('input',{bubbles:true}))};
          const check=(root,selector,n,value)=>{
            const rows=root.querySelectorAll(selector),notes=root.querySelectorAll('textarea');
            assert(rows.length===n&&notes.length===1&&rows[n-1].lastElementChild.contains(notes[0]),'Note outside final REP '+n);
            assert(notes[0].value===value,'Unexpected note '+notes[0].value);
            return notes[0];
          };
          const first=()=>find('#partRows [data-reps]'),primary=':scope > .weight-extra';
          fill(check(first(),primary,1,''),'첫 세트');
          const pick=find('#partRows select[data-rep-count]');
          pick.value='3';pick.dispatchEvent(new Event('change',{bubbles:true}));
          check(first(),primary,3,'첫 세트');
          find('#addPart').click();
          check(document.querySelectorAll('#partRows [data-reps]')[1],primary,3,'');
          first().querySelector('[data-remove]').click();
          check(first(),primary,2,'첫 세트');
          find('#partRows [data-add]').click();
          fill(find('#entryTrainingNote'),'훈련 메모');
          find('#addNextSpeed').click();find('#addNextSpeed').click();
          const third=()=>find('.speed-extra-card:last-child .ss-round');
          fill(check(third(),'.ss-attempt',1,''),'세 번째');
          third().querySelector('.rep-add').click();third().querySelector('.rep-add').click();
          check(third(),'.ss-attempt',3,'세 번째');
          const control=third().querySelector('[data-rep-count]');
          control.value='1';control.dispatchEvent(new Event('change',{bubbles:true}));
          check(third(),'.ss-attempt',1,'세 번째');
          const s=deltaDraftFormState.snapshot();
          assert(s.training.partRows[0].reps.map(q=>q.data.memo).join('|')==='첫 세트||','Duplicate REP memo');
          assert(s.speedExtras[1].rounds[0][0].attempts[0].memo==='세 번째','Extra memo missing');
          s.training.partRows[0].reps[2].data.memo='legacy';
          deltaDraftFormState.hydrate(s);
          check(first(),primary,3,'REP 1. 첫 세트'+String.fromCharCode(10)+'REP 3. legacy');
          assert(deltaDraftFormState.snapshot().training.partRows[0].reps[2].data.memo==='legacy','Lost original notes');
          check(third(),'.ss-attempt',1,'세 번째');
          const note=find('#entryTrainingNote');
          assert(note.value==='훈련 메모','Restored training memo missing');
          assert(note.offsetHeight&&third().offsetHeight&&note.getBoundingClientRect().top>third().getBoundingClientRect().bottom,'Training note has wrong position '+[note.getBoundingClientRect().top,third().getBoundingClientRect().bottom,find('#sessionFields').hidden]);
          assert(
            find('#entrySessionNoteControls').nextElementSibling.matches('.dl-action-bar'),'Session note misplaced');
          resetForm(today(),'Speed','full');syncSleep(false,true);find('#speedSupersetToggle').click();
          const member=document.querySelectorAll('#speedSupersetPanel .ss-member')[1];
          fill(check(member,'.ss-attempt',1,''),'슈퍼세트');
          member.querySelector('.rep-add').click();
          check(member,'.ss-attempt',2,'슈퍼세트');
          assert(deltaSpeedSuperset.snapshot().rounds[0][1].attempts.map(a=>a.memo).join('|')==='슈퍼세트|','Superset memo');
        }""")
        print('Part set, extra exercise, legacy draft, superset and session note placement checks passed',flush=True)
        p.evaluate("""()=>{
          openPage('feed');
          activeUser={id:'local-bar-check',user_metadata:{name:'QA'}};
          workouts=[{id:'bar-001',date:today(),category:'Speed',exercise:'FULL RUN',speedType:'full',time:5.81,sessionNumber:'1',sessionPeriod:'Morning',location:'',memo:'original'}];
          window.qaWarnings=[];window.confirm=msg=>{qaWarnings.push(msg);return false;};
          deltaOpenSessionEditor(today(),'1');
        }""")
        expect(p.locator('#entryHeading')).to_have_text(p.evaluate("document.documentElement.lang==='ko'?'세션 수정':'Edit session'"))
        expect(p.locator('#nav')).to_be_hidden()
        p.locator('#entryBack').tap()
        assert p.evaluate("qaWarnings.length===0 && !deltaSessionWorkspaceActive()"), 'Unchanged session should close silently'
        p.evaluate("()=>deltaOpenSessionEditor(today(),'1')")
        p.locator('#entryTrainingNote').fill('수정 중')
        p.locator('#entryBottom').tap()
        p.wait_for_function("Math.abs(document.scrollingElement.scrollHeight-innerHeight-scrollY)<3")
        assert p.evaluate("""()=>{
          const r=document.querySelector('#entryJump').getBoundingClientRect();
          return r.right<=innerWidth && r.bottom<=innerHeight && r.top>=document.querySelector('#saveButton').getBoundingClientRect().bottom;
        }"""), 'Jump control overlaps final save button'
        p.locator('#entryTop').tap()
        p.wait_for_function("scrollY<2")
        assert p.locator('#entryBar').evaluate("x=>Math.abs(x.getBoundingClientRect().top)<2")
        p.locator('#entryBack').tap()
        assert p.evaluate("qaWarnings.length===1 && deltaSessionWorkspaceActive()")
        expect(p.locator('#entryTrainingNote')).to_have_value('수정 중')
        p.evaluate("()=>{window.confirm=()=>true}")
        p.locator('#entryBack').tap()
        log_active(p,'feed')
        expect(p.locator('#nav')).to_be_visible()
        assert p.evaluate("workouts[0].memo==='original' && !!deltaEditResume315()")
        p.evaluate("()=>deltaEditResume315().run()")
        expect(p.locator('#entryTrainingNote')).to_have_value('수정 중')
        print('Fixed top controls, exit confirmation, original record and draft restore passed',flush=True)
        p.evaluate("""async()=>{
          const assert=(v,msg)=>{if(!v)throw Error(msg)};
          const m={id:'fixture-meet',name:'LOCAL TEST',start:'2026-10-16',end:'2026-10-18',rank:1,qualificationRank:3,hubEventId:'sample',hubAthleteId:'qa',hubLocallyEdited:true};
          assert(competitionCalendarResult(m,m.start,[],null).label==='#1'&&!competitionCalendarResult(m,m.end,[],null).label,'Hub fallback day');
          m.qualificationDate=m.start;m.finalsDate='2026-10-17';
          const sample=[{id:'fixture-q',meetId:m.id,category:'Speed',speedType:'full',round:'q1',lane:'B',time:5.42,date:m.start,opponents:[{name:'OPPONENT',time:5.65}]}];
          assert(competitionCalendarResult(m,m.start,sample,null).label==='Q#3'&&competitionCalendarResult(m,m.finalsDate,sample,null).label==='#1','Round date');
          document.getElementById('cancelButton').click();
          workouts=sample;profile={name:'TEST',speedMeets:[m]};selectedDate=m.start;openPage('home');race44.calendar();
          const meet=document.querySelector('#raceDay details.meet315');
          meet.open=true;await new Promise(done=>setTimeout(done,80));
          const phase=meet.querySelector('.meet-phase315');phase.open=true;
          assert(phase.textContent.includes('OPPONENT')&&phase.textContent.includes('5.65'),'Paired details');
          const other=document.createElement('div');
          window.race44.meetDetail(m,other,true);
          assert(other.querySelector('.meet-days315 .race-day315').textContent.includes('10.17')&&other.textContent.includes('OPPONENT'),'Search result details');
          const official={...m,hubLocallyEdited:false,rank:9};
          assert(official.rank!==m.rank && deltaAthleteLinkImport.resultFor(m).rank===1,'Personal rank precedence');
          const routes=deltaCompetitionRoute;
          const render=routes.bracket([{title:'SF',cards:[{entries:[{name:'A',id:1,time:5.1,place:1},{name:'B',id:2,time:6}]}]},{title:'Bronze',bronze:true,cards:[{entries:[{name:'B',id:2,time:6}]}]},{title:'Final',final:true,cards:[{entries:[{name:'A',id:1,time:5.2}]}]}],[],(a,b)=>b);
          other.innerHTML=render;document.body.append(other);routes.connect(other);
          await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))));
          assert(other.querySelectorAll('.race315-col').length===2&&other.querySelectorAll('.race315-grid path').length===1&&other.querySelectorAll('.race315-win').length===1,'Bracket progression');
          other.remove();
          const form=document.getElementById('workoutForm');
          resetForm(today(),'Speed','full');openPage('entryPage');syncSleep(true);
          document.getElementById('dailyFatigue').value='6';
          const before=JSON.stringify(workouts);
          document.getElementById('saveConditionOnly').click();
          assert(sleepRecords[today()]?.fatigue===6&&JSON.stringify(workouts)===before,'Daily condition only');
        }""")
        print('Competition CSV/date/linked deletion, opponent, condition and lead checks passed',flush=True)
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
    p.wait_for_function('document.body.classList.contains("authorized")',timeout=60000)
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
        if role=='longtime':
            p.goto(base+'/hub/',wait_until='domcontentloaded')
            p.wait_for_function('typeof hubReady !== "undefined" && hubReady',timeout=30000)
            p.locator('#menuToggle').click()
            p.locator('#langToggle').click()
            p.locator('#menuToggle').click()
            p.locator('header nav [data-page="search"]').click()
            p.locator('.search-types button').nth(1).click()
            p.locator('#hubSearchInput').fill('Chi-Fung AU')
            expect(p.locator('#hubSearchResults')).to_contain_text(re.compile('Chi',re.I))
        else:
            nav(p,'feed');expect(p.locator('#feedContent340')).to_be_visible()
    finally:ctx.close()
from datetime import datetime, timezone
from random import Random
# Fictional simulations only. No athlete's results are used as training prescriptions.
def athlete_day(k,day):
    d=day.isoformat()
    rng=Random(f"delta-{k}-{d}")
    week=((day-date(2026,11,30)).days//7)%4
    dow=day.weekday()
    kind=['PWS-FW-','WP-W-F-','PSW-F--','WPS-WF-'][k-1][dow]
    sleep=rng.randrange(460,565) if k in (1,3) else rng.randrange(385,530)
    phase=['기초','전환','경기','경기','경기','회복','기초','전환','경기','경기','회복','기초'][day.month-1]
    if phase=='회복' and dow in (2,5):kind='-'
    if phase=='경기' and kind=='S':kind='P'
    light=week==3 or sleep<410 or phase=='회복' or (phase=='경기' and kind=='W')
    recovery=dict(minutes=sleep,score=min(97,round(sleep/5)+rng.randint(-6,1)))
    recovery.update(fatigue=3 if light else 4+week,stress=2+(day.toordinal()+k)%5)
    rows=[]
    def add(category,exercise,note,**kw):
        rows.append(dict(id=f'sim-{k}-{d}-{len(rows)}',date=d,sessionNumber='1',sessionPeriod='Afternoon',
            category=category,exercise=exercise,memo='[SIM] '+note,rpe=6 if light else [7,8,9,6][week],
            errors=[],failed=False,**kw))
    part,focus,split,base,squat,pull,clean=[
        ('START-5,6','첫 두 발 타이밍',1.55,7.66,70,15,40),
        ('10-16','10번 진입 시 골반 위치',1.82,6.76,110,35,65),
        ('16-TOP','마지막 발과 패드 터치',1.02,6.14,95,30,60),
        ('10-TOP','후반 발 순서 재현',2.32,5.14,180,70,105)][k-1]
    cue=phase+' · '+['기준 영상 확보','동작 한 가지 수정','실전 속도 전이','볼륨 감량 후 재확인'][week]
    if k in (1,3) and kind=='W':light=True
    if k in (1,3) and week==2:light=True
    if kind=='P':
        for i in range(4 if light else [6,8,6,4][week]):
            a,b=part.split('-')
            add('Speed',part,f'{focus} · {cue} · 2회씩, 시도 간 2분 / 세트 간 4분',speedType='partial',
                partGroup=f'p-{k}-{d}',partSet=i//2+1,partRep=i%2+1,partStart=a,partEnd=b,
                time=round(split+rng.uniform(-.03,.09)-.01*week,3))
    elif kind=='F':
        for i in range(3 if light else [4,5,6,3][week]):
            rt=round(rng.uniform(.13,.21),3)
            tm=round(base+rt-.15+rng.uniform(.04,.23)+(.09 if i==0 else 0)-week*.015,3)
            fail=i==2 and not light and rng.random()<.24
            add('Speed','FULL ROUTE',f'{focus} · {cue} · 5분 회복 · '+('발 이탈' if fail else '완등'),speedType='full',
                time=0 if fail else tm,reaction=rt,netTime=None if fail else round(tm-rt,3),fullAttempt=i+1,
                attemptCode='F' if fail else None,failurePosition=part if fail else '')
            rows[-1]['failed']=fail
    elif kind=='S':
        for i in range(3 if light else 5):
            add('Running','30M','가속 · 첫 6보 리듬 · 3분 회복',distance=30,time=round(([4.98,4.58,4.42,4.10][k-1])+rng.uniform(0,.21),2))
    elif kind=='W':
        power=dow>=3
        for name,mx,n in [('POWER CLEAN',clean,2),('BOX SQUAT',squat,3),('PULL UP',pull,3)]:
            pct=(.60 if light else [.70,.75,.80,.60][week])-(.1 if power else 0)
            if name=='PULL UP':pct-=.1
            add('Weights',name,('속도 유지' if power else '기초 근력')+' · '+cue+' · 3분 회복',weightRole='main',
                weight=round(mx*pct/2.5)*2.5,reps=n,sets=2 if light else 3+int(week==1),restSeconds=180)
    return rows,recovery

def simulate(browser,base,mobile,email,user_id,k):
    day=datetime.now(timezone(timedelta(hours=9))).date()-timedelta(days=1)
    rows,sleep=athlete_day(k,day)
    print('QA start',k,day.isoformat(),len(rows),flush=True)
    d=day.isoformat()
    ctx=browser.new_context(**mobile)
    try:
        p=login(ctx,base,email,user_id)
        # Authorized UI appears before enter() fetches the server version.
        # Never write from a new browser without the existing QA snapshot.
        p.wait_for_function("approved && !!stamp && !!sleepRecords['2026-12-25'] && !dirty && !syncBusy && !conflict",timeout=35000)
        if not p.evaluate("!!stamp && !conflict && !dirty && workouts.length>0"):raise RuntimeError('Missing QA snapshot')
        if day <= date(2026,12,25):
            if not p.evaluate('(d)=>!!sleepRecords[d]',d):raise RuntimeError('Historical snapshot missing')
            return
        print('QA snapshot loaded',k,flush=True)
        other=p.evaluate('(d)=>workouts.filter(w=>w.date===d&&!String(w.id).startsWith("sim-")).map(w=>[w.id,w.memo])',d)
        if other:
            if len(other)!=1 or not rows or other[0][1]!=rows[0]['memo']:raise RuntimeError('Unexpected session')
            rows[0]['id']=other[0][0]
        if rows and rows[0]['exercise']=='FULL ROUTE' and not p.evaluate('(d)=>workouts.some(w=>w.date===d)',d):
            nav(p,'entryPage')
            first=rows[0]
            p.locator('#date').fill(d)
            if p.locator('#sleepGate').is_visible():
                duration = '%02d:%02d' % divmod(sleep['minutes'],60)
                for name,value in [('sleepDuration',duration),('sleepScore',sleep['score']),('dailyFatigue',sleep['fatigue']),('dailyStress',sleep['stress'])]:
                    p.locator('#'+name).fill(str(value))
                p.locator('#sleepContinue').click()
            p.locator('#sessionPeriod').select_option('Afternoon')
            p.locator('#category').select_option('Speed')
            p.locator('#speedType + .delta-three-choice button[data-value="full"]').click()
            p.locator('#time').fill(str(first['time']))
            p.locator('#reaction').fill(str(round(first['reaction']*1000)))
            p.locator('#memo').fill(first['memo'])
            p.locator('#saveButton').click()
            p.wait_for_function('([d,m])=>workouts.some(w=>w.date===d&&w.memo===m)',arg=[d,first['memo']],timeout=12000)
            rows[0]['id']=p.evaluate('(d)=>workouts.find(w=>w.date===d).id',d)
        p.evaluate("""([d,rows,sleep])=>{
            const fresh=!sleepRecords[d];
            if(fresh){
                sleepRecords={...sleepRecords,[d]:sleep};
                accountStore.setItem('athlogSleep',JSON.stringify(sleepRecords));
            }
            const ids=new Set(workouts.map(w=>w.id));
            const extra=rows.filter(w=>!ids.has(w.id));
            if(extra.length||fresh){
                if(!persist([...workouts,...extra])) throw Error('Save failed');
            }
        }""",[d,rows,sleep])
        print('QA persisted',k,flush=True)
        p.evaluate('sync()')
        print('QA sync flags',k,p.evaluate('[dirty,syncBusy,conflict]'),flush=True)
        p.wait_for_function('conflict || (!dirty && !syncBusy)',timeout=35000)
        if p.evaluate('conflict'):raise RuntimeError('Snapshot conflict')
    finally:ctx.close()
    ctx=browser.new_context(viewport={'width':1280,'height':900})
    try:
        p=login(ctx,base,email,user_id)
        p.wait_for_function('([d,ids])=>sleepRecords[d]&&ids.every(id=>workouts.filter(w=>w.id===id).length===1)',arg=[d,[r['id'] for r in rows]],timeout=35000)
        print('QA verified second login',k,flush=True)
        nav(p,'statistics');nav(p,'search')
        if rows:
            p.locator('#searchInput').fill(rows[0]['exercise'])
            expect(p.locator('#searchResults')).to_be_visible()
    finally:ctx.close()

def record_failure(role,token,app,step,err):
    # Fixed labels only; raw exception might contain private credentials or training data.
    # Only use allowlisted labels. Never attach form contents or exception text.
    import linecache
    trace=err.__traceback__
    source=''
    while trace:
        if trace.tb_frame.f_code.co_filename==__file__:
            source=linecache.getline(__file__,trace.tb_lineno)
        trace=trace.tb_next
    steps=[
        ('#authSubmit','로그인 버튼 누르기','계정 확인 시작'),
        ('#authEmail','로그인 이메일 입력','이메일 입력 가능'),
        ('#authPassword','로그인 비밀번호 입력','비밀번호 입력 가능'),
        ('#date','훈련 날짜 입력','선택한 날짜 반영'),
        ("'#'+name",'수면 및 컨디션 입력','수면과 컨디션 입력 가능'),
        ('#sleepContinue','수면 입력 후 계속 버튼 누르기','훈련 입력 화면 열림'),
        ('#menuToggle','메뉴 버튼 누르기','메뉴 열기 또는 닫기'),
        ('#langToggle','언어 변경 버튼 누르기','언어 전환'),
        ('#hubSearchInput','허브 선수 검색','선수 검색 결과 표시'),
        ('sync()','동기화 요청','서버에 변경 사항 전송'),
        ('Unexpected session','기존 세션 비교','중복 없이 기록 확인'),
        ('Missing QA snapshot','기존 기록 확인','서버 기록 불러오기'),
        ('authorized','로그인 완료 대기','홈 화면으로 이동'),
        ('!!stamp','기존 기록 불러오기','서버의 저장 시각과 이전 기록 확인'),
        ('#sleep','수면 정보 입력','훈련 종류 선택 화면 열림'),
        ('#sessionPeriod','세션 시간대 선택','오후 시간대 반영'),
        ('#category','종목 선택','스피드 입력란 표시'),
        ('#speedType','풀루트 버튼 선택','시도 기록 입력란 표시'),
        ('#time','풀루트 기록 입력','완등 시간 입력 가능'),
        ('#reaction','반응 시간 입력','반응 시간 반영'),
        ('#memo','시도 메모 입력','메모 입력 가능'),
        ('#saveButton','저장 버튼 누르기','입력한 시도 저장'),
        ('w.memo===m','첫 시도 저장 확인','입력한 시도가 목록에 표시'),
        ('Snapshot conflict','서버 버전 비교','저장 충돌 없이 동기화'),
        ('!syncBusy','동기화 완료 대기','서버 저장 후 대기 상태 해제'),
        ('ids.every','별도 브라우저에서 다시 로그인','수면과 훈련이 중복 없이 표시'),
        ('search','검색','검색 결과 표시'),('swipe','탭 스와이프','선택한 화면으로 이동')]
    action,goal=next(((a,g) for key,a,g in steps if key in source),('화면 동작 확인','요청한 화면 표시'))
    scenario={'daily simulation or sync':'로그인 → 기존 기록 확인 → 훈련·수면 저장 → 새 브라우저에서 조회','browser scenario':'로그인 → 홈 → 탭 이동 → 입력 화면','navigation/search':'허브 열기 → 메뉴 이동 → 검색'}.get(step,'화면 확인')
    reason={'TimeoutError':'제한 시간 안에 완료되지 않음','AssertionError':'검사 결과가 예상과 다름','HTTPError':'서버 요청 실패'}.get(type(err).__name__,'검사 중 예외 발생')
    advice='같은 경로에서 다시 검사하고, 같은 단계에서 멈추면 화면과 검사 코드를 비교해.'
    for keywords,tip in [
        ('로그인 이메일 비밀번호','로그인 화면과 계정 승인 상태를 확인한 뒤 다시 시도해.'),
        ('수면 컨디션','수면 시간·점수와 피로도·스트레스 입력값을 확인한 뒤 계속을 눌러.'),
        ('풀루트 종목 반응 시간대 날짜','훈련 날짜와 필수 항목을 확인하고 스피드 → 풀루트 버튼을 선택해.'),
        ('저장 동기화 서버 기존 별도','기존 기록 로드가 끝나면 다른 브라우저에서 같은 날짜를 확인해. 중복 저장이나 덮어쓰기는 피하고 누락 시 동기화 상태를 확인해.'),
        ('검색','검색 화면이 열린 뒤 같은 검색어로 결과가 표시되는지 확인해.')]:
        if any(word in action for word in keywords.split()) and not (action.startswith('별도') and '로그인' in keywords):
            advice=tip
            break
    description=f'{action} 실패\n검사 경로 · {scenario}\n기대 결과 · {goal}\n실제 결과 · {reason}\n해결 방법 · {advice}\n환경 · Chromium / {VERSION} ({type(err).__name__})'
    import traceback
    frames=[f.lineno for f in traceback.extract_tb(err.__traceback__) if f.filename==__file__]
    if frames:description+=f'\n검사 코드 · browser_qa.py L{frames[-1]}'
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
            identity_review_checks(browser,base,mobile);print('HUB identity review passed',flush=True)
            pager_preview_checks(browser,base,mobile);print('Persistent pager preview old/new, gestures and taps passed',flush=True)
            flow_pager_checks(browser,base,mobile);print('Production flow pager scroll and state checks passed',flush=True)
            restore_checks(browser,base,mobile);print('Session timeout and retry passed',flush=True)
            log_local_ui_checks(browser,base,mobile);print('Local LOG UI navigation checks passed',flush=True)
        if args.authenticated:
            if not PASSWORD:
                print('Authenticated QA NOT CONFIGURED: DELTA_QA_PASSWORD secret missing.',flush=True)
                return 1
            for i,role in enumerate(ROLES):
                token=None
                try:
                    email,token,user=qa_session(i,role)
                    if role=='longtime' and public_error:record_failure(role,token,'HUB','public navigation/search',public_error)
                    daily_ok=True
                    try:simulate(browser,base,mobile,email,user,i+1)
                    except Exception as e:
                        daily_ok=False;record_failure(role,token,'LOG','daily simulation or sync',e);failed+=1
                    log_checks(browser,base,mobile,email,role,user)
                    if daily_ok:print('PASS: '+role,flush=True)
                except Exception as e:
                    record_failure(role,token,'LOG','browser scenario',e);failed+=1
        browser.close()
    return int(failed>0)
if __name__=='__main__':sys.exit(main())
