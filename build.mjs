import {createHash} from 'node:crypto'
import fs from 'node:fs'
import { parse } from 'yaml'
import MarkdownIt from 'markdown-it'
import sharp from 'sharp'
import assert from 'node:assert/strict'
import { render } from './template.mjs'
import previousTitles from './previous-titles.json' with {type:'json'}
import routes from './routes.json' with {type:'json'}

const origin = 'https://help.runningquotient.com'
const groups = [[1,'會員權益'],[8,'單筆紀錄'],[13,'跑力'],[19,'體能'],[20,'技術'],[24,'訓練計畫'],[30,'其他功能'],[Infinity,'訓練應用']]
const md = new MarkdownIt({html:false})
const pages = []
// 保留既有章節書籤，目錄與搜尋只顯示新標題。
const raceBookmarks = new Map([
  ['在哪裡查賽事簡章和路線圖？', '東京馬的關門時間和補給站是用哪一年的資料'],
  ['怎麼跳到指定路段、查看賽道全覽？', '怎麼找到萬金石的石門折返點'],
  ['瀏覽時怎麼查補給站？', '東京馬-臺北馬和萬金石怎麼查補給'],
])
// Numeric IDs and paths are stable, including the retired slot.
const sources = new Map(routes.flatMap((route,i)=>route===null?[]:[
  [i+1,{slug:route,group:groups.find(([last])=>i+1<=last)[1]}]
]))
for(const name of fs.readdirSync('content').sort()){
  if(!/^[A-Z][A-Za-z0-9]+\.md$/.test(name))continue
  const raw=fs.readFileSync('content/'+name,'utf8').replaceAll('\r','')
  const {slug,group,kind}=parse(raw.split('\n---\n')[0].slice(4))
  assert(group && slug,name)
  sources.set(name.slice(0,-3),{slug,group,kind})
}
const pathFor=id=>'/'+sources.get(id).slug+'/'
// A null entry reserves an unpublished article ID without changing any other links.
const published = [...sources.values()].map(p=>p.slug)
assert.equal(new Set(published).size, published.length)
assert.equal(fs.readdirSync('content').filter(f=>f.endsWith('.md')).length,published.length)

for (const [id,{slug,group,kind='article'}] of sources) {
  assert.match(slug,/^[a-z0-9-]+(?:[./][a-z0-9-]+)*$/)
  const file = 'content/'+String(id).padStart(2,'0')+'.md'
  const source = fs.readFileSync(file,'utf8').replaceAll('\r','')
  const [,meta,body] = source.match(/^---\n([\s\S]+?)\n---\n([\s\S]+)/) || []
  assert(meta && body,file)
  const {title,summary,keywords} = parse(meta)
  for(const field of [title,summary,keywords]) assert(typeof field==='string' && field.trim(),file)
  const headings = [], tokens = md.parse(body,{}), words=[]
  for (const [n,tok] of tokens.entries()) {
    if(tok.type==='heading_open'){
      assert(['h2','h3'].includes(tok.tag),file)
      const text = tokens[n+1].content
      const key = text.replace(/[^\p{L}\p{N}]+/gu,'-').replace(/-$/,'')
      assert(!headings.some(h=>h.id===key) && key,file)
      tok.attrSet('id',key)
      headings.push({id:key,text})
      const bookmark = id === 'RaceSimulator' && raceBookmarks.get(text)
      if (bookmark) {
        const alias = new tok.constructor('span_open','span',1)
        alias.attrSet('id',bookmark)
        tokens[n+1].children.unshift(alias)
        tokens[n+1].children.push(new tok.constructor('span_close','span',-1))
      }
    }
    if(tok.type!=='inline') continue
    for (const child of tok.children) {
      if(child.type==='text') words.push(child.content)
      if(child.type==='link_open'){
        const href=child.attrGet('href')
        const match=href.match(/^([a-zA-Z0-9]+)\.md$/)
        if(match){
          const target=Number(match[1]) || match[1]
          assert(sources.has(target),file+' '+href)
          child.attrSet('href',pathFor(target))
        } else if (href.startsWith('mailto:')) {
          assert.equal(href, 'mailto:support@runningquotient.com?subject='+encodeURIComponent('申請 RQ 教練 MCP'), file)
        } else assert(/^https:\/\//.test(href) && !href.includes('gitbook.io'),file+' '+href)
        if (id==='McpCoach' && (href.startsWith('mailto:') || href==='https://www.runningquotient.com/site/contact')) {
          child.attrSet('data-support','inline')
        }
      }
      if(child.type==='image'){
        const src=child.attrGet('src')
        assert.match(src,/^\/images\/[\w-]+\.webp$/)
        assert(child.content && tok.children.length===1 && tokens[n-1].type==='paragraph_open',file)
        const {width,height}=await sharp('public'+src).metadata()
        child.attrSet('width',String(width))
        child.attrSet('height',String(height))
        child.attrSet('loading','lazy')
        child.attrSet('decoding','async')
        // Show one control at reading size when the source is a strip of phone screens.
        const region=child.attrGet('title')
        if (region?.startsWith('xywh=')) {
          assert(/^xywh=\d+,\d+,\d+,\d+$/.test(region),file)
          const [x,y,w,h]=region.slice(5).split(',').map(Number)
          assert(w>0 && h>0 && x+w<=width && y+h<=height,file+' '+region)
          child.attrs=child.attrs.filter(([key])=>key!=='title')
          const style='--frame:'+w+'px;aspect-ratio:'+w+'/'+h+
            ';--scale:'+(width/w*100)+'%;--x:'+(-x/w*100)+'%;--y:'+(-y/h*100)+'%'
          const start=new tok.constructor('html_inline','',0)
          const end=new tok.constructor('html_inline','',0)
          start.content='<span class="detail-view" style="'+style+'">'
          end.content='</span>'
          tok.children=[start,child,end]
        }
        tokens[n-1].tag='figure'
        tokens[n+1].tag='figure'
        const caption=new tok.constructor('html_inline','',0)
        caption.content='<figcaption>'+md.utils.escapeHtml(child.content)+'</figcaption>'
        tok.children.push(caption)
      }
    }
  }
  assert(headings.length,file)
  const html=md.renderer.render(tokens,md.options,{})
  pages.push({id,title,summary,keywords,url:pathFor(id),group,kind,headings,html,text:words.join(' ')})
}

const current = pages.filter(p=>p.kind!=='archive')
for(const key of ['title','summary']) assert.equal(new Set(current.map(p=>p[key])).size,current.length,'Duplicate '+key)
function save(path,content){
  fs.writeFileSync('dist/'+path,content)
}
fs.rmSync('dist',{recursive:true,force:true})
fs.cpSync('public','dist',{recursive:true})
// Keep /help.png available for old shares. A new cover gets a fresh preview URL.
const coverBytes=fs.readFileSync('public/help.png')
const {format,width,height}=await sharp(coverBytes).metadata()
assert(format==='png' && width===1200 && height===630, 'Expected a 1200 × 630 PNG share cover')
const coverFile='rq-help-'+createHash('sha256').update(coverBytes).digest('hex').slice(0,12)+'.png'
save(coverFile,coverBytes)
const coverUrl=origin+'/'+coverFile
// Preserve old article names in search without displaying outdated headings on the site.
for (const [id, names] of Object.entries(previousTitles)) {
  assert(current.some(p=>String(p.id)===id), 'Missing destination for '+id)
  assert(Array.isArray(names) && names.length && new Set(names).size===names.length, id)
  for (const name of names) assert(typeof name==='string' && name.trim() && name.length<=120, id)
}
const search=JSON.stringify(current.map(({html,headings,...p})=>({...p,previousTitles:previousTitles[p.id]})))
const bundle=createHash('sha256').update(search)
for(const file of ['site.css','site.js','metrics.js']) bundle.update(fs.readFileSync('public/'+file))
const version=bundle.digest('hex').slice(0,12)
for(const page of [null,...pages]){
  const path = page ? page.url.slice(1) : ''
  fs.mkdirSync('dist/'+path,{recursive:true})
  save(path+'index.html', render({page,pages:current,origin,version,coverUrl}))
}
save('search.json',search)
save('CNAME',new URL(origin).hostname+'\n')
save('.nojekyll','')
save('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
  ['/',...current.map(p=>p.url)].map(p=>'<url><loc>'+origin+p+'</loc></url>').join('\n')+'\n</urlset>')
save('robots.txt','User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n')
save('404.html','<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>找不到這一頁｜RQ 跑力</title><link rel="stylesheet" href="/site.css"><main class="wrap"><h1>找不到這一頁</h1><a href="/">回到 RQ 幫助中心搜尋</a></main></html>')
console.log(pages.length+' 篇手冊已建置')
