import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'

const host = 'https://help.runningquotient.com'
const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL==='chromium'?undefined:'chrome'})
try {
  // Local build with the public origin. No request can reach Analytics or the product.
  const context=await browser.newContext({serviceWorkers:'block'})
  const requests=[]
  await context.route('**/*',async route=>{
    const u=new URL(route.request().url())
    if(u.origin!==host){
      requests.push(u.href)
      return route.fulfill({contentType:'application/javascript',body:''})
    }
    const path='dist'+u.pathname+(u.pathname.endsWith('/')?'index.html':'')
    return route.fulfill({path})
  })
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const ledger=()=>page.evaluate(()=>(window.dataLayer||[]).map(entry=>Array.from(entry)))
  const events=async key=>(await ledger()).filter(x=>x[0]==='event'&&x[1]===key)
  // Exercise real activation without opening a mail client or submitting anything.
  await page.addInitScript(()=>document.addEventListener('click',e=>{
    if (e.target.closest('[data-support] a, header .entry, .prose a[href^="mailto:"], .prose a[href="https://www.runningquotient.com/site/contact"]')) e.preventDefault()
  },true))
  const contact=async (placement,article_id,enabled=true)=>{
    const links=page.locator(`[data-support="${placement}"] a`)
    assert.deepEqual(await links.evaluateAll(els=>els.map(a=>a.href)),[
      'https://www.runningquotient.com/site/contact','mailto:support@runningquotient.com'])
    const before=(await events('help_contact')).length
    await links.first().locator('svg').click()
    await links.last().press('Enter')
    assert.deepEqual((await events('help_contact')).slice(before).map(e=>e[2]),enabled?
      ['form','email'].map(method=>({article_id,placement,method,send_to:'G-XYYQWZGX3C'})):[])
    assert.equal((await events('help_handoff')).length,0)
  }
  const coachUrl=host+'/coach/coach-mcp/'
  const coachContacts=async ()=>{
    await page.locator('.prose a[href^="mailto:"]').press('Enter')
    await page.locator('.prose a[href="https://www.runningquotient.com/site/contact"]').click()
  }
  await page.goto(coachUrl)
  await coachContacts()
  assert.deepEqual(await ledger(),[])
  assert.deepEqual(requests,[])
  await page.goto(host+'/?q=Garmin')
  await page.locator('#matches a').first().waitFor()
  assert.equal(page.url(),host+'/')
  await contact('footer','Home',false)
  assert.deepEqual(await ledger(),[])
  assert.deepEqual(requests,[])
  await page.locator('.consent [value=no]').click()
  await page.reload()
  await contact('footer','Home',false)
  assert.deepEqual(requests,[])
  await page.goto(coachUrl)
  await coachContacts()
  assert.deepEqual(await ledger(),[])
  assert.deepEqual(requests,[])
  await page.goto(host+'/')
  await page.locator('.privacy').click()
  await page.locator('.consent [value=yes]').click()
  await page.waitForFunction(()=>window.dataLayer?.length>=4)
  assert.equal((await events('page_view')).length,1)
  const search = page.locator('input[name=q]')
  await search.fill('test.person+qa@example.org')
  await page.getByText('沒有符合的文章').waitFor()
  await contact('no_results','Home')
  assert.equal((await events('help_select')).length,0)
  assert.equal((await events('help_search')).length,0)
  await search.press('Enter')
  await search.press('Enter')
  assert.equal((await events('help_search')).length,1)
  await search.fill('Garmin 課表')
  await page.locator('#matches a[data-id="39"]').first().waitFor()
  assert.equal(await page.locator('[data-support="no_results"]').count(),0)
  await page.locator('#matches a').first().click({modifiers:['Control']})
  await page.locator('#matches a').first().click({modifiers:['Control']})
  assert.equal((await events('help_search')).length,2)
  const selects=await events('help_select')
  assert.equal(selects.length,1)
  assert.equal(selects[0][2].target_id,'39')
  assert.equal(selects[0][2].position,1)
  assert.equal((await events('page_view')).length,1)
  assert(!/example\.org|test\.person|Garmin|課表/.test(JSON.stringify((await ledger()).filter(e=>e[1]!=='page_view'))))
  await page.goto(host+'/basicvspremium/?utm_source=rq_email&utm_content=premium_manual&q=private-value')
  assert.equal(page.url(),host+'/basicvspremium/')
  assert.equal((await events('page_view')).length,1)
  assert.equal((await events('help_article')).length,1)
  assert(!JSON.stringify(await ledger()).includes('private-value'))
  assert.equal((await ledger()).find(a=>a[0]==='config')[2].campaign_content,'premium_manual')
  await page.keyboard.press('Escape')
  await page.locator('.rating [value=no]').click()
  assert.equal((await events('help_feedback')).length,1)
  assert.equal(await page.locator('.rating button').count(),0)
  const article=await page.locator('body').getAttribute('data-doc')
  await contact('article',article)
  await contact('footer',article)
  await search.fill('private-value-zzzz')
  await page.getByText('沒有符合的文章').waitFor()
  await contact('no_results',article)
  assert(!/private-value|mailto:|support@/.test(JSON.stringify(await ledger())))
  await page.goto(coachUrl+'?q=private-coach-query')
  await page.keyboard.press('Escape')
  assert.equal(page.url(),coachUrl)
  assert.equal((await ledger()).find(e=>e[0]==='config')[2].page_location,coachUrl)
  assert.equal((await events('page_view')).length,1)
  const coachEvent={article_id:'McpCoach',send_to:'G-XYYQWZGX3C'}
  assert.deepEqual((await events('help_article')).map(e=>e[2]),[coachEvent])
  await coachContacts()
  assert.deepEqual((await events('help_contact')).map(e=>e[2]),
    ['email','form'].map(method=>({...coachEvent,placement:'inline',method})))
  assert.equal((await events('help_handoff')).length,0)
  assert(!/private-coach-query|mailto:|support@|subject=|申請 RQ 教練 MCP/.test(JSON.stringify(await ledger())))
  await page.goto(host+'/archive/')
  await contact('footer','Archive',false)
  assert.deepEqual(await ledger(),[])
  for (const platform of ['ios','android','unspecified']) {
    await page.goto(host+'/start/?utm_source=more&utm_medium=button&utm_campaign='+platform)
    const config=(await ledger()).find(a=>a[0]==='config')[2]
    assert.equal(config.campaign_name,platform==='unspecified'?undefined:platform)
    assert.equal(config.page_location,host+'/start/')
  }
  await page.locator('header .entry').click()
  assert.deepEqual((await events('help_handoff')).map(e=>e[2]),[
    {destination:'web',article_id:'Start',send_to:'G-XYYQWZGX3C'}])
  assert(requests.length>0 && requests.every(r=>r==='https://www.googletagmanager.com/gtag/js?id=G-XYYQWZGX3C'))
  await page.locator('.privacy').click()
  await page.locator('.consent [value=no]').click()
  await page.waitForFunction(()=>localStorage.getItem('rq-help-analytics')==='no')
  await page.goto(host+'/')
  await contact('footer','Home',false)
  assert.deepEqual(await ledger(),[])
  assert.deepEqual(errors,[])
  console.log('Consent, opt-out, deep links, event counts, result selection and privacy checks passed (offline).')
} finally { await browser.close() }
