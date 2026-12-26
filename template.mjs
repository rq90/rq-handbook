const escape = value => String(value).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);

const paths = {
  external: 'M6 18 18 6M6 6h12v12',
  right: 'm9 6 6 6-6 6',
  up: 'M12 20V4m-7 7 7-7 7 7',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  link: 'M10 13a5 5 0 0 0 7 .3l3.5-3.5a5 5 0 0 0-7.1-7.1l-2 2M14 11a5 5 0 0 0-7-.3l-3.5 3.5a5 5 0 0 0 7.1 7.1l2-2',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  close: 'M6 6l12 12M6 18 18 6',
  list: 'M3 5h.5M3 12h.5M3 19h.5M8 5h13M8 12h13M8 19h13',
};
const icon = name => `<svg aria-hidden="true" class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
const book = 'RQ 幫助中心';
const rq = 'https://www.runningquotient.com/';
const brand = '<a class="brand" href="/" aria-label="RQ 幫助中心首頁"><img src="/logo.png" alt="RQ 跑力" width="148" height="23"></a>';
const entry = `<a class="entry" href="${rq}user/login">登入 RQ${icon('external')}</a>`;
const supportEmail = 'support@runningquotient.com';
function support(placement) {
  const links = `<div class="support-links" data-support="${placement}">
    <a href="${rq}site/contact">聯絡我們${icon('external')}</a>
    <a href="mailto:${supportEmail}">${supportEmail}</a>
  </div>`;
  if (placement === 'footer') return links;
  return `<section class="support">
    <h2>還需要協助嗎？</h2>
    <p>填寫表單或寄信給 RQ 客服。</p>
    ${links}
  </section>`;
}

function searchForm(home) {
  return `<form role="search" class="search" action="/" hidden>
    ${icon('search')}
    <input type="search" name="q" aria-label="搜尋手冊" placeholder="${home ? '搜尋問題，例如 Garmin 沒有紀錄' : '搜尋手冊'}" maxlength="120" enterkeyhint="search" autocomplete="off" spellcheck="false">
    <button class="clear" type="button" aria-label="清除搜尋" hidden>${icon('close')}</button>
    <kbd aria-hidden="true">/</kbd>
    ${home ? '<button class="submit" type="submit">搜尋</button>' : ''}
  </form>`;
}

function masthead(pages) {
  const shortcuts = [['Missing', '跑完沒紀錄'], ['F112', '手錶沒收到課表'], ['Cancel', '取消訂閱']];
  return `<div class="masthead"><div class="wrap">
    <h1>${book}</h1>
    ${searchForm(true)}
    <nav class="shortcuts" aria-label="常用查詢">
      ${shortcuts.map(([id, label]) => {
        const target = pages.find(p => p.id === id);
        return target ? `<a href="${escape(target.url)}">${label}</a>` : '';
      }).join('')}
    </nav>
  </div></div>`;
}

function pageLink(item, current) {
  return `<a href="${escape(item.url)}"${item.id === current ? ' aria-current="page"' : ''}>${escape(item.title)}</a>`;
}

function gateways(pages) {
  const doors = [
    ['Start','新手上路','從註冊到看懂第一筆跑步紀錄','M4 21V4c5-4 9 4 16 0v10c-7 4-11-4-16 0'],
    ['Faq','常見問題','處理同步、登入與訂閱問題','M9 9a3 3 0 1 1 5 2.3c-1.5 1.1-2 1.4-2 3M12 18h.01M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0'],
    ['Premium','白金會員功能手冊','查詢會員權益與進階分析','M12 21c-4-3-7-5-8-10V5l8-3 8 3v6c-1 5-4 7-8 10ZM8 11l3 3 5-6']
  ];
  const common = [
    ['Missing','紀錄','跑完了，RQ 為什麼沒有這筆紀錄？'],
    ['F112','課表','已排課表，但手錶沒收到怎麼辦？'],
    ['F15','帳號','忘記密碼，怎麼重新登入？'],
    ['Cancel','訂閱','如何取消自動續訂？'],
    ['F65','分析','為什麼沒有即時跑力？']
  ];
  const url = id => escape(pages.find(p=>p.id===id).url);
  return `<div class="wrap gateways">
    <section><h2>使用指南</h2>${doors.map(([id,title,desc,path])=>
      `<a href="${url(id)}" data-nav="${id}"><svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>
      <span><strong>${title}</strong><small>${desc}</small></span>${icon('right')}</a>`).join('')}</section>
    <section><h2>常用解答</h2>${common.map(([id,category,title])=>
      `<a href="${url(id)}" data-nav="${id}"><small>${category}</small>${title}${icon('right')}</a>`).join('')}</section>
  </div>`;
}

function directory(groups) {
  return `<div class="wrap directory" id="directory">
    <nav aria-label="功能分類" class="rail categories">
      <h2>全部主題</h2>
      ${groups.map(group => `<a href="#group-${group[0].id}">${escape(group[0].group)} <span>${group.length}</span></a>`).join('')}
    </nav>
    <div class="catalog" aria-label="所有文章" role="region">
      ${groups.map(group => `<section id="group-${group[0].id}">
        <h2>${escape(group[0].group)}</h2>
        <ul>${group.map(item => `<li>${pageLink(item)}</li>`).join('')}</ul>
      </section>`).join('')}
    </div>
  </div>`;
}

function chapterNav(groups, page) {
  return `<nav class="chapters rail" aria-label="手冊目錄">
    <a class="home-link" href="/#directory">${icon('list')} 手冊目錄</a>
    ${groups.map(([first, ...rest]) => {
      if (!rest.length) return `<a class="single" href="${escape(first.url)}"${first.id === page.id ? ' aria-current="page"' : ''}>${escape(first.group)}</a>`;
      return `<details${first.group === page.group ? ' open' : ''}>
        <summary>${escape(first.group)}${icon('right')}</summary>
        ${[first, ...rest].map(item => pageLink(item, page.id)).join('')}
      </details>`;
    }).join('')}
  </nav>`;
}

function article(groups, page) {
  const group = groups.find(items => items[0].group === page.group) || [page];
  const first = group[0];
  const toc = page.headings.map(section => `<a href="#${escape(section.id)}">${escape(section.text)}</a>`).join('');
  return `<div class="wrap reading">
    ${chapterNav(groups, page)}
    <article>
      <div class="trail">
        <nav aria-label="所在位置"><a href="/#directory">手冊目錄</a>${icon('right')}
          ${page.kind === 'archive' ? '歷史資料' : `<a href="/#group-${first.id}">${escape(page.group)}</a>`}
        </nav>
        <button class="share" type="button" hidden>${icon('link')}複製連結</button>
      </div>
      <h1>${escape(page.title)}</h1>
      <p class="summary">${escape(page.summary)}</p>
      ${page.id === 'F7' ? support('article') : ''}
      ${toc ? `<details class="mobile-toc"><summary>本頁內容${icon('right')}</summary>${toc}</details>` : ''}
      <div class="prose">${page.html}</div>
      ${page.kind==='article' ? `<section hidden class="rating"><h2>這篇有解決問題嗎？</h2>
        <button type="button" value="yes">有</button><button type="button" value="no">還沒有</button>
        <p role="status"></p></section>` : ''}
      ${page.kind === 'article' && page.id !== 'F7' ? support('article') : ''}
      ${group.length > 1 ? `<nav class="more" aria-label="同類文章">
        <h2>繼續閱讀</h2>
        ${group.filter(item => item.id !== page.id).slice(0,4).map(item => pageLink(item)).join('')}
      </nav>` : ''}
    </article>
    ${toc ? `<nav aria-label="本頁內容" class="toc rail"><h2>本頁內容</h2>${toc}</nav>` : ''}
  </div>`;
}

export function render({page, pages, origin, version, coverUrl}) {
  const coverAlt='RQ 幫助中心｜新手上路、常見問題與白金會員手冊';
  const home = !page;
  const order=['查詢指南','開始使用','裝置與同步','帳號設定','會員與訂閱','App 操作','網頁版操作','紀錄排查','訓練課表','分析問題','跑步工具','社群與探索','群組管理','教練服務'];
  const groups = Object.values(Object.groupBy(pages, item => item.group))
    .sort((a,b)=>(order.indexOf(a[0].group)>>>0)-(order.indexOf(b[0].group)>>>0));
  const title = escape(home ? book + '｜新手上路、常見問題與白金會員手冊' : page.title + '｜' + book);
  const summary = home
    ? '從註冊到看懂第一筆跑步紀錄，查詢 RunningQuotient 裝置同步、手錶課表、帳號訂閱與白金會員進階分析教學。'
    : page.summary;
  const description = escape(summary);
  const canonical = escape(new URL(page?.url || '/', origin).href);
  const archive = page?.kind === 'archive';
  const graph = [
    {'@type':'WebSite','@id':origin+'/#site',name:book,url:origin+'/',inLanguage:'zh-Hant-TW'},
    {'@type':home || page.kind==='hub' ? 'CollectionPage':'WebPage','@id':canonical+'#page',
      url:canonical,name:page?.title||book,description:summary,inLanguage:'zh-Hant-TW',isPartOf:{'@id':origin+'/#site'}}
  ];
  if (page && !archive) {
    graph[1].breadcrumb = {'@id':canonical+'#breadcrumb'};
    graph.push({'@type':'BreadcrumbList','@id':canonical+'#breadcrumb',itemListElement:[
      {'@type':'ListItem',position:1,name:book,item:origin+'/'},
      {'@type':'ListItem',position:2,name:page.title,item:canonical}
    ]});
    if (page.kind==='article') graph.push({'@type':'TechArticle',headline:page.title,description:summary,
      inLanguage:'zh-Hant-TW',url:canonical,mainEntityOfPage:{'@id':canonical+'#page'}});
  }
  const jsonLd=JSON.stringify({'@context':'https://schema.org','@graph':graph}).replaceAll('<','\\u003c');
  return `<!doctype html>
<html lang="zh-Hant-TW">
<head>
  <meta charset="utf-8">
  <meta name="referrer" content="no-referrer">
  ${archive?'<meta name="robots" content="noindex,follow">':`<script type="application/ld+json">${jsonLd}</script>`}
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <link rel="canonical" href="${canonical}">
  <link rel="icon" href="/favicon.ico">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:type" content="${home ? 'website' : 'article'}">
  <meta property="og:image" content="${coverUrl}">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${coverAlt}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${coverUrl}">
  <meta name="twitter:image:alt" content="${coverAlt}">
  <link rel="stylesheet" href="/site.css?v=${version}">
  <script src="/metrics.js?v=${version}" defer></script>
  <script src="/site.js?v=${version}" defer></script>
</head>
<body data-version="${version}" data-doc="${page?.id||'Home'}" data-kind="${page?.kind||'home'}" class="${home ? 'home' : 'guide'}" id="top">
  <a class="skip" href="#content">跳到主要內容</a>
  <header><div class="wrap">
    ${brand}
    ${home ? '<a href="#directory">手冊目錄</a>' : searchForm(false)}
    ${entry}
  </div></header>
  <main id="content">
    ${home ? masthead(pages) : ''}
    <section id="results" aria-labelledby="result-count" hidden>
      <div class="result-header"><div id="result-count" role="heading" aria-level="${home ? 2 : 1}" aria-live="polite"></div>
        <button type="button">返回${home ? '目錄' : '文章'}${icon('close')}</button>
      </div>
      <div id="matches"></div>
      <template id="empty-support">${support('no_results')}</template>
    </section>
    <div id="browse">${home ? gateways(pages) + directory(groups) : article(groups, page)}</div>
  </main>
  <footer><div class="wrap">
    <a href="/">${book}</a>
    ${support('footer')}
    <a href="/archive/">歷年活動</a>
    <button type="button" class="privacy" hidden>統計設定</button>
    <a href="#top">回到頂端 ${icon('up')}</a>
  </div></footer>
  <p class="feedback" role="status" aria-live="polite"></p>
  <dialog aria-label="檢視大圖">
    <button type="button" aria-label="關閉大圖">${icon('close')}</button>
    <p></p>
  </dialog>
</body>
</html>`.replace(/[ \t]+$/gm, '');
}
