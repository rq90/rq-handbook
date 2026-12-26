// 以現有的白色 RQ 圖標與本機 VI 字型產生分享封面，不將字型檔放進公開網站。
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const mark = process.argv[2]
if (!mark) throw new Error('請提供官方白色 RQ 圖標 PNG 路徑')
const logo = readFileSync(mark).toString('base64')
const width = 1200, height = 630
const radius = 365, lane = 51, halfStraight = 118
const lanes = [0, 1, 2, 3, 4, 5]

function track(r, color, weight, opacity = 1) {
  const h = halfStraight
  return `<path d="M${-h} ${-r} H${h} a${r} ${r} 0 0 1 0 ${2*r} H${-h} a${r} ${r} 0 0 1 0 ${-2*r} Z"
    fill="none" stroke="${color}" stroke-width="${weight}" opacity="${opacity}"/>`
}

function markings(left) {
  const symbols = lanes.slice(0, 3).map(i => `
    <g transform="translate(${radius + lane * (i + 0.5)} 0)">
      ${left ? '<path d="M-10 -17L0 -39L10 -17L0 -22Z M-10 -43L0 -65L10 -43L0 -48Z"/>' :
        `<text y="-15" text-anchor="middle" font-size="32" font-family="Reload">${i+1}</text>
        <path d="M-10 42L0 20L10 42L0 37Z"/>`}
    </g>`).join('')
  return `<g transform="rotate(${left ? 180 : 0}) translate(${halfStraight} 0) rotate(55)" fill="#EBF4EB">
    <path d="M${radius} 0h${6*lane}M${radius} 9h${6*lane}" stroke="#EBF4EB" stroke-width="3"/>
    ${symbols}
  </g>`
}

const browser = await chromium.launch({channel: process.env.CHROME_CHANNEL || 'chrome'})
try {
  const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:3})
  await page.setContent(`<!doctype html><html lang="zh-Hant-TW"><meta charset="utf-8">
    <style>
      @font-face {font-family:Heavy;src:local("GenYoGothicTW-H")}
      @font-face {font-family:Bold;src:local("GenYoGothicTW-B")}
      @font-face {font-family:Reload;src:local("ReloadAlt-Bold")}
      body {margin:0;background:#004533;color:white;overflow:hidden}
      svg {position:absolute;inset:0}
      main {position:relative;display:flex;align-items:center;justify-content:center;flex-direction:column;height:100vh}
      img {width:428px;height:auto;margin:0 0 37px 14px}
      h1 {font:112px/1.14 Heavy;letter-spacing:.03em;margin:0;text-indent:.03em}
      footer {margin-top:32px;display:flex;align-items:center;gap:18px;font:31px/1.3 Bold;letter-spacing:.06em;color:#EBF4EB}
      i {transform:skew(-18deg);height:23px;width:3px;background:#00AB7B}
    </style>
    <svg viewBox="0 0 ${width} ${height}">
      <g transform="translate(600 315) rotate(-34)">
        ${track(radius+3*lane,'#00AB7B',6*lane,0.16)}
        ${track(radius+lane/2,'#00AB7B',lane)}
        ${lanes.map(i=>track(radius+i*lane,i>1?'#00AB7B':'#EBF4EB',2.8,0.96)).join('')}
        ${markings(true)}${markings(false)}
      </g>
    </svg>
    <main>
      <img src="data:image/png;base64,${logo}" alt="RQ">
      <h1>幫助中心</h1>
      <footer>新手上路<i></i>常見問題<i></i>白金會員手冊</footer>
    </main></html>`)
  await page.evaluate(async () => {
    await Promise.all([...document.fonts].map(font => font.load()))
    const img = document.querySelector('img')
    await img.decode()
    if (Math.abs(img.naturalWidth / img.naturalHeight - 2.35) > 0.03) throw Error('請使用無留白的白色 RQ 圖標')
    // 中央正方形範圍要完整容納圖標、標題和三本手冊名稱。
    for (const el of document.querySelectorAll('main > *')) {
      const {left,right} = el.getBoundingClientRect()
      if (left < 310 || right > 890) throw Error('封面文字超出方形預覽範圍')
    }
  })
  await page.screenshot({path:'public/help.png',scale:'css'})
} finally {
  await browser.close()
}
