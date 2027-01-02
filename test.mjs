import {chromium} from 'playwright'
import AxeBuilder from '@axe-core/playwright'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {serve} from './serve.mjs'
const index=JSON.parse(readFileSync('dist/search.json'))
// Keep existing bookmarks to the coaching section working as guides are added.
assert.match(readFileSync('dist/index.html','utf8'),/<section id="group-F31">\s*<h2>教練服務<\/h2>/)
assert.equal(index.find(p=>p.id==='McpCoach')?.group,'教練服務')
assert.match(readFileSync('dist/coach/coach-mcp/index.html','utf8'),/class="prose">[\s\S]*?<a href="\/web\/member-mcp\/"/)
assert.match(readFileSync('dist/web/member-mcp/index.html','utf8'),/class="prose">[\s\S]*?<a href="\/coach\/coach-mcp\/"/)
const paths=['/',...index.map(p=>p.url),'/archive/']
const origin='https://help.runningquotient.com'
const cover=readFileSync('dist/index.html','utf8').match(/<meta property="og:image" content="([^"]+)">/)[1]
assert.equal(new URL(cover).origin,origin)
assert.match(new URL(cover).pathname,/^\/rq-help-[0-9a-f]{12}\.png$/)
assert.deepEqual(readFileSync('dist'+new URL(cover).pathname),readFileSync('public/help.png'))
const sitemap=readFileSync('dist/sitemap.xml','utf8')
assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]),paths.slice(0,-1).map(p=>origin+p))
assert.equal(index.filter(x=>typeof x.id==='number').length,38)
assert.equal(index.length,new Set(index.map(p=>p.title)).size)
assert(!/gitbook\.io/.test(JSON.stringify(index)))
const server=serve()
await new Promise(resolve=>server.once('listening',resolve))
const base=process.env.SITE_URL||'http://127.0.0.1:'+server.address().port
const browser=await chromium.launch(process.env.CHROME_CHANNEL==='chromium'?{}:{channel:'chrome'})
const errors=[]
try{
  const ctx=await browser.newContext({baseURL:base,locale:'zh-TW',reducedMotion:'reduce'})
  const page=await ctx.newPage()
  page.on('pageerror',err=>errors.push(String(err)))
  page.on('response',r=>{if (r.status()>=400) errors.push(r.url()+' '+r.status())})
  page.setDefaultTimeout(6500)
  async function checkDetails(scope) {
    const frames=scope.locator('.detail-view')
    const bounds=await frames.evaluateAll(views=>views.map(view=>{
      const box=view.getBoundingClientRect()
      const img=view.querySelector('img')
      const rect=img.getBoundingClientRect()
      const scale=rect.width/img.naturalWidth
      return [box.left-rect.left,box.top-rect.top,box.width,box.height].map(px=>Math.round(px/scale))
    }))
    return bounds
  }
  const watchSteps=['android-sync','ios-watch-entry','ios-watch-linked','ios-watch-list','ios-watch-settings']
  const nativeSteps={
    2:['android-advanced-analysis','web-lap-selection'],
    12:['ios-period-runlevel','web-runlevel-history'],
    14:['ios-period-fitness','android-period-fitness'],
    20:['ios-period-compare','android-tech-compare'],
    F67:['android-period-fitness','ios-period-fitness'],
    F69:['ios-period-type','android-period-type'],
    8:['ios-lap-entry','ios-lap-settings','ios-lap-recovery','android-lap-entry','android-lap-settings','android-lap-recovery','demo-recovery'],
    F46:['ios-health-entry','ios-health-workouts'],
    F57:['ios-health-reupload'],
    F58:['ios-health-settings'],
    RecordPrivacy:['ios-account-picker','web-default-record-privacy','ios-edit-privacy','ios-edit-save'],
    DistanceUnit:['demo-profile-zone','ios-unit-row','ios-unit-mile','ios-lap-miles'],
    N29:['ios-share-menu','ios-private-link','ios-pb-mile'],
    N58:['ios-account-entry','android-more'],
    F40:['ios-account-basic','ios-account-apple'],
    F8:['ios-account-lifetime'],
    F16:['ios-account-notifications','web-email-notifications'],
    F11:['ios-account-email'],
    F41:[],
    24:watchSteps,
    N47:['android-workout-quick'],
    N49:['ios-tests'],
    N51:['ios-tests','web-race-estimate'],
    N54:['ios-posture-tips','ios-posture-import','ios-form-camera-compare-entry','ios-form-camera-compare-picker','ios-form-camera-compare-split','ios-form-camera-compare-flip','ios-form-camera-compare-aligned','ios-form-camera-compare-overlay','android-posture-upload','demo-posture-web'],
    N52:['ios-tests'],
    N53:['ios-tools-more'],
    N56:['ios-tools-more'],
    26:['ios-tools-more','android-shoes-entry','android-shoe-form','android-shoe-menu','android-shoe-edit'],
    39:['android-more','android-garmin-workout','demo-workout-links'],
    F45:['ios-devices','android-more','ios-device-limit','android-multiple-sources','demo-overlap'],
    F47:['android-connect-garmin'],
    F48:['ios-device-connected','android-connect-strava','ios-strava-actions'],
    F50:['android-connect-coros'],
    F51:['android-strava-remove'],
    F52:['android-garmin-linked'],
    F53:['ios-garmin-remove'],
    F54:['web-upload-activity','demo-upload-file'],
    N34:['android-best-overview','ios-best-ranking','ios-best-basic'],
    BestAdd:['ios-best-time','ios-best-add','android-best-add','demo-best-create'],
    BestReview:['ios-best-pending','android-best-source','demo-best-review'],
    N26:['ios-month-list','ios-month-switch','ios-month-calendar','ios-month-mi','android-month-day','ios-month-zones','android-month-heart'],
    RecordFilter:['ios-filter-form','ios-filter-results','android-month-filter','android-month-results','ios-filter-mi','ios-results-mi'],
    N4:['android-profile-me','ios-more-profile','ios-birthday','android-profile-birthday'],
    N19:['ios-me-tabs'],
    N46:['ios-tests','android-tools-list','android-tools-extra','ios-tools-more'],
    N59:['android-profile-public','ios-private-profile','android-profile-height','ios-avatar-menu'],
    N60:['android-profile-options','ios-frame-preview','ios-frame-locked','android-profile-frame-lock'],
    F21:['ios-public-profile','android-profile-name','demo-profile-name'],
    BikeFTP:['ios-power-zone','ios-bike-ftp','android-cycling-ftp','android-ftp-picker','demo-cycling-ftp'],
    TimeZone:['ios-zone-entry','ios-zone-taiwan','android-profile-zone','demo-profile-zone'],
    RunCalculator:['android-tools-calculator','web-calculator-input','web-calculator-output'],
    N103:['demo-profile-size'],
    F35:['ios-memberguide-invite-redeem','android-memberguide-pair','android-memberguide-redeem','demo-memberguide-redeem'],
    N70:['android-memberguide-invite','demo-memberguide-invite'],
    F34:[],
    F43:['ios-memberguide-upgrade','android-memberguide-upgrade','ios-memberguide-basic'],
    F38:['ios-memberguide-apple','ios-memberguide-web'],
    F42:[],
    Billing:['demo-memberguide-apple','demo-memberguide-play'],
    F60:['ios-pacereview-menu','android-pacereview-menu','demo-pacereview-menu'],
    F65:['android-pacereview-question','ios-pacereview-pure','android-pacereview-pure'],
    F72:['ios-pacereview-nohr','android-pacereview-nohr'],
    32:['ios-pacereview-summary'],
    WebCalendarWeek:['web-calendar-week'],
    F76:['ios-edit-save','ios-edit-miles'],
    WebLanguage:['web-language-menu'],
    F7:['web-contact-form','ios-report-entry','android-report-entry','ios-mail-alert'],
    F14:['ios-login-links','web-login'],
    F19:['ios-account-options','android-account-options','demo-change-email','demo-email-pending'],
    F20:['ios-account-links','ios-delete-notice','android-delete-notice','android-delete-confirm'],
    N109:['demo-coach-invite','demo-coach-connected','demo-coach-full'],
    N111:['demo-coach-permission','demo-coach-menu'],
    N44:['ios-race','ios-race-menu','android-race-menu','ios-finish-form','android-finish-form','ios-countdown-form','android-countdown-form','ios-pinned-race'],
    N25:['android-rank-filter','android-rank-board','ios-rank-status','web-rank-select'],
    F101:['ios-rank-gender','ios-rank-join','android-rank-conditions'],
    F102:['ios-rank-switch'],
    N42:['ios-training-menu','android-training-menu'],
    F104:['ios-copy-menu','android-plan-copy-menu','ios-copy-date','android-plan-copy-date'],
    F108:['ios-plan-list','android-plan-list','ios-plan-dates','ios-plan-review','android-plan-review','demo-plan-date'],
    F111:['ios-remove-menu','android-plan-remove','ios-remove-confirm','demo-plan-history'],
    F113:['android-plan-copy-basic','ios-access-expired'],
    StrengthFollow:['web-follow-start','web-follow-player'],
    F31:[],
    F44:['demo-coachguide-human-billing'],
    F94:['web-coachguide-daily'],
    F95:['demo-coachguide-processing-billing','demo-coachguide-paidend-record'],
    F96:[],
    F97:['demo-coachguide-reply','demo-coachguide-group-active','demo-coachguide-group-member'],
    F98:['web-plan-history-entry','demo-coachguide-plan-free'],
    PlanPace:['web-plan-history'],
    KuofengUsage:['demo-ai-analysis-usage'],
    Multisport:['demo-sport-race-list','demo-sport-race-pinned','demo-sport-race-legs','demo-sport-race-type','demo-sport-race-transition','demo-sport-segment-privacy','demo-sport-race-about'],
    F78:[],
    F79:['ios-groupguide-list','android-groupguide-visitor','android-groupguide-review'],
    F82:['ios-groupguide-admin','android-groupguide-admin','ios-groupguide-cover','android-groupguide-edit'],
    F83:['ios-groupguide-home','ios-groupguide-member'],
    F84:['demo-groupguide-join'],
    F85:['demo-groupguide-tabs'],
    F86:[],
    F89:[],
    F90:['demo-groupguide-links','demo-groupguide-days'],
    F91:['ios-groupguide-copy','ios-groupguide-date','android-groupguide-copy','android-groupguide-date','demo-groupguide-copy'],
    F6:['ios-discguide-bulletin'],
    F49:['demo-discguide-strava'],
    F73:['ios-discguide-basic','android-discguide-basic','ios-discguide-power','android-discguide-power'],
    N6:['demo-discguide-multi'],
    N9:['demo-discguide-file'],
    N22:['ios-discguide-news','android-discguide-articles','android-discguide-courses'],
    F28:['demo-billing-actions'], F30:['demo-billing-actions'],
    F33:['demo-invoice-phone','demo-invoice-company'],
    N21:['web-year-entry','demo-year-month','web-year-tag-picker'],
    N32:['ios-month-note','android-month-note'],
    GroupOwner:['demo-group-admin'],
    F24:['demo-best-year','android-best-years'],
    N35:['android-record-tabs','ios-run-menu','android-run-locked','ios-run-paused'],
    N36:['ios-run-outdoor','android-run-gps','android-run-nonet','ios-target-km','ios-target-miles','android-run-goaltime'],
    N37:['ios-run-keep-screen','ios-run-distance','android-run-changed'],
    PendingRun:['android-run-pending','android-run-blocked'],
    ManualRun:['demo-manual-run','demo-manual-same-day','demo-manual-detail']
  }
  const androidSteps={
    F47:[0,142,1080,2214],F48:[0,142,1080,2214],F50:[0,142,1080,2214],
    F51:[0,946,1080,612],F52:[0,142,1080,672],
    "19":[0,1427,1080,360],"20":[0,284,1080,648],"23":[0,142,1080,965],"27":[0,594,1080,1052],"30":[0,1337,1080,444],"35":[0,750,1080,1065],"39":[0,1337,1080,293]}
  let imgs=0
  for(const width of [390,1366]){
    await page.setViewportSize({width,height:844})
    for(const [position,path] of paths.entries()){
      const item=index[position-1]
      const id=item?.id ?? (path==='/' ? 0 : 'Archive')
      const res=await page.goto(path)
      assert.equal(res.status(),200,path)
      const preview=await page.evaluate(()=>['og:image','twitter:image','og:image:width','og:image:height','og:image:type'].map(
        tag=>document.querySelector(`meta[property="${tag}"],meta[name="${tag}"]`)?.content))
      assert.deepEqual(preview,[cover,cover,'1200','630','image/png'],path)
      assert.equal(await page.locator('h1').innerText(),item?item.title:id==='Archive'?'歷年活動與訓練營紀錄':'RQ 幫助中心')
      const issues=await page.evaluate(async paths=>{
        const result=[]
        const canonical=document.querySelector('link[rel=canonical]').href
        if(document.querySelector('header .entry')?.href!=='https://www.runningquotient.com/user/login')result.push('RQ login')
        if([...document.links].some(a=>a.hostname==='www.runningquotient.com'&&a.pathname==='/'))result.push('RQ landing page')
        if (canonical!=='https://help.runningquotient.com'+location.pathname)result.push('canonical')
        if(document.querySelectorAll('h1').length!==1)result.push('H1')
        if (/gitbook\.io|[?&]token=/.test(document.documentElement.innerHTML))result.push('excluded')
        if(location.pathname==='/archive/'){
          if(!document.querySelector('meta[name=robots]')?.content.includes('noindex'))result.push('archive robots')
        }else{
          const graph=JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph']
          if(graph[1].url!==canonical||graph[1].name!==document.querySelector('h1').innerText)result.push('schema')
          if(location.pathname!=='/'&&graph[2].itemListElement.at(-1).item!==canonical)result.push('breadcrumb')
        }
        if(document.documentElement.scrollWidth>innerWidth)result.push('overflow')
        for (const place of ['footer','article']) {
          const expected=place==='footer'||document.body.dataset.kind==='article'
          const links=[...document.querySelectorAll(`[data-support="${place}"] a`)]
          if(links.length!==(expected?2:0) || expected && (
            links[0]?.href!=='https://www.runningquotient.com/site/contact' ||
            links[1]?.href!=='mailto:support@runningquotient.com' ||
            links.some(a=>a.getBoundingClientRect().height<44)
          )) result.push('support links: '+place)
        }
        const destinations={
          McpCoach:['mailto:support@runningquotient.com?subject='+encodeURIComponent('申請 RQ 教練 MCP'),'https://www.runningquotient.com/site/contact'],
          F7:['https://www.runningquotient.com/site/contact'],
          F5:['https://apps.apple.com/tw/developer/perpetuum-online-corp/id1056011435','https://play.google.com/store/apps/details?id=com.runningquotient.runningquotient'],
          F42:['https://play.google.com/store/account/subscriptions','https://support.google.com/googleplay/answer/9818348?hl=zh-Hant&co=GENIE.Platform%3DAndroid']
        }[document.body.dataset.doc]
        if(destinations){
          const external=[...document.querySelectorAll('article .prose a')].filter(a=>a.origin!==location.origin).map(a=>a.href)
          if(JSON.stringify(external)!==JSON.stringify(destinations))result.push('article destinations')
        }
        const ids=[...document.querySelectorAll('[id]')].map(el=>el.id)
        if(ids.length!==new Set(ids).size)result.push('duplicate id')
        for(const a of document.links){
          if(a.origin!==location.origin)continue
          if(!paths.includes(a.pathname))result.push(a.href)
          if(a.pathname===location.pathname&&a.hash&&!ids.includes(decodeURIComponent(a.hash.slice(1))))result.push(a.hash)
        }
        for(const img of document.images){
          img.loading='eager'
          await img.decode().catch(()=>result.push(img.src))
          if(!img.naturalWidth || !img.alt)result.push(img.src)
        }
        return result
      },paths)
      if(issues.length)errors.push([width,path,issues])
      if(id==='N4') assert.deepEqual(await checkDetails(page.locator('article')),[[0,142,1080,504],[130,555,820,1400]])
      if(id==='N46') assert.deepEqual(await checkDetails(page.locator('article')),[[0,425,1080,1140],[0,1415,1080,935]])
      if(id==='N59') assert.deepEqual(await checkDetails(page.locator('article')),[[0,142,1080,1276],[55,805,970,884]])
      if(id==='N60') assert.deepEqual(await checkDetails(page.locator('article')),[[54,985,972,538],[32,918,1016,660]])
      if(id==='F21') assert.deepEqual(await checkDetails(page.locator('article')),[[60,961,960,558]])
      if(id==='BikeFTP') assert.deepEqual(await checkDetails(page.locator('article')),[[0,1204,1080,314],[65,830,950,875]])
      if(id==='TimeZone') assert.deepEqual(await checkDetails(page.locator('article')),[[0,142,1080,865]])
      if(id==='RunCalculator') assert.deepEqual(await checkDetails(page.locator('article')),[[0,1050,1080,700]])
      if(id==='F7') assert.deepEqual(await checkDetails(page.locator('article')),[[0,2075,1080,277]])
      if(id==='F19') assert.deepEqual(await checkDetails(page.locator('article')),[[0,142,1080,603]])
      if(id==='F20') assert.deepEqual(await checkDetails(page.locator('article')),[[0,142,1080,1610],[60,970,960,556]])
      if(id==='N44') assert.deepEqual(await checkDetails(page.locator('article')),[[0,142,1080,525],[0,142,1080,1000],[0,142,1080,932]])
      if(id==='N25') assert.deepEqual(await checkDetails(page.locator('article')),[[0,142,1080,490],[0,142,1080,908]])
      if(id==='F101') assert.deepEqual(await checkDetails(page.locator('article')),[[64,1030,952,432]])
      if(id==='F102') assert.deepEqual(await checkDetails(page.locator('article')),[])
      if(id==='N42') assert.deepEqual(await checkDetails(page.locator('article')),[[0,142,1080,984]])
      if(id==='F104') assert.deepEqual(await checkDetails(page.locator('article')),[[0,142,1080,670],[130,560,820,1380]])
      if(id==='F108') assert.deepEqual(await checkDetails(page.locator('article')),[[0,142,1080,880],[0,142,1080,2214]])
      if(id==='F111') assert.deepEqual(await checkDetails(page.locator('article')),[[0,142,1080,1960]])
      if(id==='F113') assert.deepEqual(await checkDetails(page.locator('article')),[[0,962,1080,580]])
      if(id==='N26') assert.deepEqual(await checkDetails(page.locator('article')),[[0,390,1080,1821],[0,1260,1080,955]])
      if(id==='RecordFilter') assert.deepEqual(await checkDetails(page.locator('article')),[[0,142,1080,1130],[0,142,1080,1235]])
      if(id==='N32') assert.deepEqual(await checkDetails(page.locator('article')),[[0,142,1080,972]])
      if(id==='F45') assert.deepEqual(await checkDetails(page.locator('article')),[[0,1337,1080,293],[0,946,1080,612]])
      if(id===26) assert.deepEqual(await checkDetails(page.locator('article')),[[0,942,1080,872],[0,142,1080,1930]])
      if(id===24) assert.deepEqual(await checkDetails(page.locator('article')),[[0,142,1080,956]])
      if(nativeSteps[id]){
        const sources=await page.locator('article figure img').evaluateAll(imgs=>imgs.map(img=>img.getAttribute('src')))
        assert.deepEqual(sources,nativeSteps[id].map(name=>'/images/'+name+'.webp'))
      }
      if(androidSteps[id]) assert.deepEqual(await checkDetails(page.locator('article')),[androidSteps[id]])
      if(width===390){
        for(const zoom of await page.locator('.zoom').all()){
          await zoom.click()
          await page.locator('dialog img').waitFor()
          const shown=page.locator('dialog img')
          assert.equal(await shown.getAttribute('src'),await zoom.locator('img').getAttribute('src'))
          if(await zoom.locator('.detail-view').count()){
            const expected=await checkDetails(zoom)
            const modal=page.locator('dialog')
            await modal.locator('img').evaluate(el=>el.decode())
            assert.deepEqual(await checkDetails(modal),expected)
            await page.keyboard.press('=')
            await modal.locator('.detail-view.full').waitFor()
            assert.deepEqual(await checkDetails(modal),expected)
            await page.keyboard.press('-')
            await modal.locator('.detail-view:not(.full)').waitFor()
            await page.keyboard.press('=')
            // Positioned, cropped images must never cover the fixed close button.
            await modal.evaluate(el=>el.scrollTo(el.scrollWidth,el.scrollHeight))
            await modal.locator('button').click()
            await modal.waitFor({state:'hidden'})
          } else if(nativeSteps[id]){
            await page.keyboard.press('=')
            await page.locator('dialog img.full').waitFor()
            await page.keyboard.press('-')
            await page.locator('dialog img:not(.full)').waitFor()
          }
          if(await page.locator('dialog').isVisible()) await page.keyboard.press('Escape')
          await page.locator('dialog img').waitFor({state:'detached'})
          imgs++
        }
      }
      if(process.env.AXE_ALL || [0,1,2,3,13,20,24,29,35].includes(id)){
        const {violations}=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
        for(const v of violations)errors.push([width,id,v.id,v.nodes[0].target,v.nodes[0].failureSummary])
      }
      if(process.env.SCREEN_DIR) await page.screenshot({path:process.env.SCREEN_DIR+'/'+width+'-'+id+'.png'})
    }
    console.log(width,paths.length,'pages',errors.length,'issues')
  }
  await page.goto('/')
  await page.keyboard.press('/')
  assert(await page.locator('input[name=q]').evaluate(el=>document.activeElement===el))
  for(const [q,id] of [['白金歡迎信','PremiumWelcome'],['為什麼沒收到歡迎信','PremiumWelcome'],['收不到開通信','PremiumWelcome'],['退訂歡迎信','F16'],['退訂信件','F16'],['退訂 email','F16'],['關閉電子報','F16'],['取消白金續訂','Billing'],['跑鞋最多幾雙',26],['課表怎麼傳到手錶？',24],['間歇有進步嗎',36],['恢復秒數',8],['自動同步課表到手錶',24],['已安排的課表',24],['佳明',39],['ＡＰＰＬＥ ＷＡＴＣＨ',24],['心跳峰值',3],['有氧基礎',27],['Garmin 沒收到課表',39],['如何運用白金',31],['區段分析',7],['移除 Logo',1],['隱藏標誌',1],['各強度區間',17],['體能表現散佈圖',19],['已下載影片',30],['檢測與現況',27]]){
    await page.fill('input[name=q]',q)
    await page.waitForFunction(()=>document.querySelector('#result-count').textContent!=='搜尋中…')
    const hits=await page.locator('#matches a').evaluateAll(els=>els.map(a=>a.pathname))
    if(!hits.slice(0,3).includes(index.find(p=>p.id===id).url))errors.push([q,hits.slice(0,3)])
  }
  const scenarios = [
    ['教練 MCP','McpCoach'],['申請 RQ 教練 MCP','McpCoach'],
    ['Strava 立即同步','F48'],['取消 Strava 同步','F51'],['COROS 紀錄連接','F50'],
    ['中斷 Garmin','F53'],['已有裝置連接','F45'],['忘記開錶','ManualRun'],
    ['更新我的公開名稱','F21'],['編輯個人簡介','N59'],['頭像框鎖住','N60'],['修改生日','N4'],['腳掌長','N103'],
    ['修改預設時區','TimeZone'],['自行車 FTP','BikeFTP'],['跑力計算機','RunCalculator'],['等效成績','RunCalculator'],
    ['圈圈行事曆','WebCalendarWeek'],['僅計跑步','WebCalendarWeek'],['每週跑量','WebCalendarWeek'],
    ['經期記錄','N46'],['PB 獎牌','N29'],['iPhone 切換英里','DistanceUnit'],
    ['無法直接寄送信件','F7'],['問題回報','N57'],['問題回報寄不出去','F7'],['變更電子郵件通知','F16'],['查詢登入信箱','F11'],['第三方登入','F14'],['忘記密碼','F15'],
    ['更新密碼或電子郵件','F19'],['換信箱','F19'],['等待電子郵件驗證','F19'],['取消變更信箱','F19'],
    ['刪除 RQ 帳號','F20'],['註銷帳戶','F20'],['新增學員','N109'],['學員連結已達上限','N109'],
    ['取消教練授權','N111'],['連錯教練','N111'],['移除學員','N111'],['取消教練訂閱','F44'],
    ['從 RQ 下載原檔','N15'],['匯出分析數據','N15'],['如何更正英里數','F76'],['置頂賽事','N44'],['完賽記錄','N44'],['新增倒數','N44'],['賽事鎖定','N44'],
    ['跑力排名','N25'],['加入跑力排行榜','F101'],['跑力排行榜上榜條件','F101'],['取消加入排行榜','F102'],
    ['RQ 百傑','Top100'],['全馬成績排行榜','Top100'],['馬拉松排行榜','Top100'],['Top 100','Top100'],
    ['退出百傑榜','F102'],['群組管理員如何調整加入條件、紀錄和排行榜？','F90'],
    ['上個月跑了多少公里','F67'],['上個月的里程','F67'],['跑力變化為什麼只能查42天',12],
    ['輸入推薦序號','F35'],['邀請碼在哪輸入','F35'],['邀請朋友','N70'],['複製邀請連結','N70'],
    ['升級會員','F43'],['單次購買','F43'],['RQ幣全額折抵','F34'],['為什麼還要刷卡','F34'],
    ['管理訂閱','Billing'],['iPhone 管理訂閱','F38'],['Android 管理訂閱','F41'],['更新期限','F38'],
    ['重新分析','F60'],['純配速分析','F60'],['無法分析即時跑力','F65'],['沒有心率資訊','F72'],['即時跑力問號','F65'],
    ['上月跑量','F67'],['自訂日期','F67'],['紀錄類型','F69'],['不分析','F69'],
    ['跑姿錄影及分析','N54'],['匯入影片','N54'],['收片碼','N54'],['原片名額','N54'],
    ['複製課表','F104'],['複製至個人課表','F104'],['課表複製','F104'],['加入訓練計畫','F108'],['尚未擁有訓練計畫','F108'],
    ['訓練計畫使用紀錄','F111'],['刪除剩餘課表','F111'],['移除訓練計畫','F111'],['不能複製課表','F113'],['此課表目前無法查看','F113'],['新增自訂課表','N42'],
    ['三聯式發票','F33'],['手機載具','F33'],['公司統編','F33'],['變更下期方案','F28'],['換卡','F30'],
    ['年度總覽','N21'],['年度跑步報告','N21'],['年跑量','N21'],['本月里程','N26'],
    ['各區間持續時間',17],['本月各區間持續時間','N26'],['月跑量','N26'],['同一天跑兩次','N26'],['紀錄篩選','RecordFilter'],
    ['切換語言','WebLanguage'],['更改語系','WebLanguage'],['繁體中文','WebLanguage'],
    ['篩選距離','RecordFilter'],['英里怎麼篩選','RecordFilter'],['最短距離英里','RecordFilter'],
    ['篩選結果找不到','RecordFilter'],['查跑步紀錄日期','RecordFilter'],['查當天活動','N26'],
    ['篩選條件','RecordFilter'],['搜尋跑步紀錄','RecordFilter'],['寫心得','N32'],['心得描述','N32'],
    ['群組擁有者退出','GroupOwner'],['取消群組管理員','GroupOwner'],['轉移群組','GroupOwner'],
    ['新增管理者','GroupOwner'],['群組交接','GroupOwner'],['取消群組管理者','GroupOwner'],
    ['PB','N34'],['個人最佳成績','N34'],['歷年最佳成績','N34'],['手動新增 PB','BestAdd'],
    ['新增最佳成績','BestAdd'],['補登比賽成績','BestAdd'],['成績待確認','BestReview'],
    ['等待核對','BestReview'],['PB 沒更新','BestReview'],['自動更新近期最佳成績','F24'],
    ['近一年最佳成績','F24'],['同跑力對應各距離最佳成績',11],
    ['賽事模擬器','RaceSimulator'],['賽道模擬器','RaceSimulator'],
    ['手機開始跑步','N35'],['記錄距離不足','N35'],['長按解鎖','N35'],
    ['室外跑步','N36'],['GPS 訊號不良','N36'],['跑步機距離不準','N37'],
    ['修改室內跑步距離','N37'],['待上傳','PendingRun'],['手機跑步沒同步','PendingRun'],
    ['無法自動上傳','PendingRun'],['跑步紀錄處理中','PendingRun'],
    ['手動紀錄目前只能在網站刪除','ManualRun'],['補登重複怎麼刪掉','ManualRun'],
    ['補登里程','ManualRun'],['手動新增跑步紀錄','ManualRun'],['手動輸入距離','ManualRun'],
    ['iPhone 恢復購買','F40'],['Android 還原購買','F41'],['Google Play 恢復購買','F41'],
    ['Apple Watch 補傳','F57'],['Apple Health 停止同步','F58'],['Apple Watch 同步課表',24],
    ['鐵人三項','Multisport'],['複合 FIT','Multisport'],['週期化計畫 配速','PlanPace'],['更新跑力','PlanCoachRunlevel'],['重排課表 教練','PlanCoachRunlevel'],['AI 分析用量','KuofengUsage'],['AI用量','KuofengUsage'],
    ['隱藏地圖','RecordPrivacy'],['預設紀錄權限','RecordPrivacy'],['公里改成英里','DistanceUnit'],
    ['取消群組自動傳送課表','F88'],['群組課表傳到手錶','F88'],['複製群組課表','F91'],
    ['COROS 課表','N68'],['高馳以前的紀錄','F56'],['佳明重新授權','F53'],['手錶課表按了略過','F107'],
    ['取消 iOS 白金訂閱','F39'],['Google Play 停止扣款','F42'],['如何製作浮水印','N29'],
    ['RQ 幫助中心','Home'],['其他 ( ··· )','N57'],
    ['橫向分段表',8],['分段表單位',8],['恢復秒數英里',8],['iPhone 目標距離','N36'],
    ['跑步目標英里','N36'],['自訂跑步距離','N36'],['修改總距離','F76'],
    ['分段顯示設定找不到恢復秒數',8],['最多可選取 9 個',8],['查看此數據',19],
    ['建立帳號','N3'],['忘記密碼','F15'],['我的會員期限','F8'],['取消訂閱','Cancel'],['取消群組訂閱','F89'],
    ['手動上傳','F54'],['Garmin 紀錄','F47'],['Garmin 沒有紀錄','F52'],['Apple 健康','F46'],
    ['Garmin 跑完沒紀錄','F52'],['佳明沒同步','Missing'],['取消白金','Billing'],
    ['一鍵跟練','StrengthFollow'],
    ['線上教練換卡','F31'],['直接付款下期費用','F31'],['取消真人教練','F44'],
    ['日常訓練方案','F94'],['AI教練需要白金嗎','F94'],['首月免費怎麼取消','F95'],
    ['恢復試用','F95'],['第一個月費用扣款處理中','F95'],['教練付款紀錄','F96'],
    ['徐國峰AI退費','F96'],['教練回饋留言','F97'],['學員限定群組','F97'],
    ['同時兩場比賽','F98'],['放棄計畫','F98'],['停止AI續訂','F95'],
    ['取消AI訓練計畫','F98'],
    ['群組付款紀錄','F78'],['群組取消申請','F79'],['群組封面怎麼改','F82'],
    ['群組有哪些功能','F83'],['跑團不公開','F84'],['訓練營公告','F85'],
    ['群組每月收費','F86'],['線上課程在哪看','F87'],['群組停止扣款','F89'],
    ['群組可提前查看的天數','F90'],['分組課表複製','F91'],['訓練營報名前','F114'],
    ['跑力是不是進步了','F68'],['官方公告','F6'],['哪裡下載RQ','F5'],
    ['本月熱門文章','N22'],['實體課程活動','N22'],['功率體重比','F73'],
    ['平均功率不見了','F73'],['同樣成績跑力不同','F62'],['GPX距離差異','F75'],
    ['跑步機跑力','F77'],['Zwift怎麼匯入','N9'],['馬拉松世界手錶','F49'],
    ['不同平台數據','F74'],['跑錶品牌','N10'],
    ['取消徐國峰 AI','F95'],['取消一對一教練','F44'],['Garmin 過去紀錄','F55'],
    ['手錶沒收到課表','F112'],['Garmin 課表',39],['Garmin 沒收到課表',39],
    ['沒有即時跑力','F65'],['跑鞋',26],['白金 權益',1]
  ]
  for(const [query,want] of scenarios){
    await page.fill('input[name=q]',query)
    await page.waitForFunction(()=>document.querySelector('#result-count').textContent!=='搜尋中…')
    const first=await page.locator('#matches a').first().getAttribute('data-id')
    if(first!==String(want))errors.push([query,first,want])
    assert.equal(new URL(page.url()).search,'')
  }
  // Shared former names can have more than one destination, including both sync directions.
  const previous=JSON.parse(readFileSync('previous-titles.json'))
  for (const [id,names] of Object.entries(previous)){
    for (const name of names){
      await page.fill('input[name=q]',name)
      await page.waitForFunction(()=>document.querySelector('#result-count').textContent!=='搜尋中…')
      const top=await page.locator('#matches a[data-id]').evaluateAll(links=>links.slice(0,3).map(a=>a.dataset.id))
      if(!top.includes(id))errors.push([name,id,top])
    }
  }
  // Every article must be discoverable by its full title, including titles with spaces.
  for(const item of index){
    await page.fill('input[name=q]',item.title)
    await page.waitForFunction(()=>document.querySelector('#result-count').textContent!=='搜尋中…')
    const first=await page.locator('#matches a').first().getAttribute('href')
    if(first!==item.url)errors.push([item.title,first])
  }
  await page.fill('input[name=q]','nomatch987654')
  await page.getByText('沒有符合的文章').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('#directory').waitFor()
  await page.goto('/?q=Garmin')
  await page.locator('#matches a').first().waitFor()
  await page.keyboard.press('Control+k')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await page.waitForURL(url=>url.pathname!=='/')
  const nojs=await browser.newPage({javaScriptEnabled:false,baseURL:base})
  await nojs.goto('/')
  const links=await nojs.locator('a').evaluateAll(els=>els.map(a=>a.pathname))
  for(const path of paths)assert(links.includes(path),path)
  await nojs.goto(index.find(p=>p.id===24).url)
  await nojs.locator('article img').evaluateAll(images=>Promise.all(images.map(img=>{img.loading='eager';return img.decode()})))
  assert.deepEqual(await checkDetails(nojs.locator('article')),[[0,142,1080,956]])
  assert.deepEqual(await nojs.locator('article figure img').evaluateAll(imgs=>imgs.map(img=>img.getAttribute('src'))),
    watchSteps.map(name=>'/images/'+name+'.webp'))
  console.log(imgs,'image dialogs, search, keyboard and no-JS directory checked')
  if(errors.length)console.error(JSON.stringify(errors.slice(0,12)))
  assert.equal(errors.length,0)
}finally{
  await browser.close()
  server.close()
}
