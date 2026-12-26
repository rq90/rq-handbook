'use strict';
// No tag or persistent measurement until the reader explicitly opts in.
const helpStats = (() => {
  const measurement = 'G-XYYQWZGX3C';
  const key = 'rq-help-analytics';
  const doc = document.body.dataset;
  const url = new URL(location.href);
  const initial = url.searchParams.get('q') || '';
  const channel = ['premium_manual', 'watch_sync'].find(value =>
    url.searchParams.get('utm_source') === 'rq_email' && url.searchParams.get('utm_content') === value);
  const platform = ['ios','android'].find(value =>
    url.searchParams.get('utm_source')==='more' && url.searchParams.get('utm_medium')==='button' &&
    url.searchParams.get('utm_campaign')===value);
  const landing = document.querySelector('link[rel=canonical]').href;
  let safe = true;
  if (url.search) {
    try { history.replaceState(history.state, '', url.pathname + url.hash); }
    catch { safe = false; }
  }
  let active = false;
  let choice;
  try { choice = localStorage.getItem(key); } catch {}
  const prefs = document.querySelector('.privacy');
  const panel = document.createElement('section');
  panel.className = 'wrap consent';
  panel.setAttribute('aria-label', '統計設定');
  panel.innerHTML = '<p>是否允許使用 Google Analytics 統計文章瀏覽、搜尋結果數、解答回饋與客服連結點擊？不傳送搜尋原文或信件內容。拒絕也能使用完整手冊。</p>' +
    '<button type="button" value="yes">允許統計</button><button type="button" value="no">不要統計</button>';
  panel.hidden = !!choice;
  document.querySelector('footer').append(panel);
  prefs.hidden = false;
  prefs.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    if (!panel.hidden) panel.querySelector('button').focus();
  });

  function gtag() { window.dataLayer.push(arguments); }
  const allowed = {
    help_nav:['destination'],help_search:['topic','result_count'],help_select:['target_id','position'],
    help_feedback:['article_id','solved'],help_article:['article_id'],help_search_error:['error_type'],
    help_handoff:['destination','article_id'],help_contact:['article_id','placement','method']
  };
  function send(event, fields) {
    if (!active || !allowed[event]) return;
    const values = {};
    for (const name of allowed[event]) {
      const value = fields[name];
      if (!Number.isInteger(value) && !(typeof value==='string' && /^[a-zA-Z0-9_]{1,35}$/.test(value))) return;
      values[name] = value;
    }
    gtag('event',event,{...values, send_to:measurement});
  }
  function enable() {
    if (!safe || active || doc.kind==='archive' || location.origin !== 'https://help.runningquotient.com' || location.search) return;
    active = true;
    window['ga-disable-'+measurement] = false;
    window.dataLayer ||= [];
    gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    gtag('js',new Date());
    const config = {
      send_page_view:false, page_location:landing, page_referrer:'', allow_google_signals:false,
      allow_ad_personalization_signals:false, cookie_domain:location.hostname, cookie_prefix:'rqhelp'
    };
    if (channel) Object.assign(config,{campaign_source:'rq_email',campaign_medium:'email',
      campaign_name:'premium_welcome_1',campaign_content:channel});
    if (platform) Object.assign(config,{campaign_source:'more',campaign_medium:'button',campaign_name:platform});
    gtag('config',measurement,config);
    gtag('event','page_view',{page_title:document.title,send_to:measurement});
    if (doc.kind==='article') send('help_article',{article_id:doc.doc});
    const tag=document.createElement('script');
    tag.async=true;
    tag.src='https://www.googletagmanager.com/gtag/js?id='+measurement;
    document.head.append(tag);
  }
  if (choice==='yes') enable();
  panel.addEventListener('click', e => {
    if (!e.target.matches('button')) return;
    choice = e.target.value;
    try { localStorage.setItem(key,choice); } catch {}
    if (choice==='yes') enable();
    else if (active) {
      active=false;
      window['ga-disable-'+measurement]=true;
      gtag('consent','update',{analytics_storage:'denied'});
      location.reload();
    }
    panel.hidden=true;
    prefs.focus({preventScroll:true});
    document.querySelector('.feedback').textContent=choice==='yes'?'已選擇允許統計':'已停用統計';
  });
  document.addEventListener('click', e=>{
    const link=e.target.closest('a');
    if (!link) return;
    const support=link.closest('[data-support]');
    if (support) {
      send('help_contact',{article_id:doc.doc,placement:support.dataset.support,
        method:link.protocol==='mailto:'?'email':'form'});
      return;
    }
    if (link.dataset.nav) send('help_nav',{destination:link.dataset.nav});
    if (link.hostname==='www.runningquotient.com') send('help_handoff',{destination:'web',article_id:doc.doc});
  });
  const rating=document.querySelector('.rating');
  if (rating) {
    rating.hidden=false;
    rating.addEventListener('click', e=>{
      if (!e.target.matches('button')) return;
      const solved=e.target.value;
      send('help_feedback',{article_id:doc.doc,solved});
      for (const button of rating.querySelectorAll('button')) button.remove();
      rating.querySelector('p').innerHTML=(active?'謝謝你的回饋。':'未啟用統計，選擇只留在本頁。') +
        (solved==='no' && doc.doc!=='F7'?' <a href="/contact/">查看問題回報步驟</a>':'');
    });
  }
  return {initial,send};
})();
