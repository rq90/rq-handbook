import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.ico':'image/x-icon','.webp':'image/webp','.xml':'application/xml','.txt':'text/plain'}
export function serve(port=0){
  return createServer(async(req,res)=>{
    const path=new URL(req.url,'http://localhost').pathname
    if(!/^\/[\w./-]*$/.test(path) || path.includes('..')) return res.writeHead(400).end()
    const file='dist'+path+(path.endsWith('/')?'index.html':'')
    try{
      const data=await readFile(file)
      res.writeHead(200,{'Content-Type':types[extname(file)]||'text/plain'}).end(data)
    }catch{
      res.writeHead(404).end()
    }
  }).listen(port,'127.0.0.1')
}
if(import.meta.main) serve(4173)
