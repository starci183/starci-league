// Same-origin preview for the existing league-dev tunnel. Allow only the two documents and guest preferences.
import {createServer} from 'node:http'
import {createReadStream,statSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {fileURLToPath} from 'node:url'
import {apiHandler} from '../../../packages/server/src/api.ts'
import {tokenHash} from '../../../packages/server/src/store.ts'
import {DEFAULT_BACK,DEFAULT_AVATAR} from '../../../packages/shared/src/online.ts'

const dir=fileURLToPath(new URL('../../../cocos/build/web-desktop/ux-v4/',import.meta.url))
const stateDir=join(process.env.LOCALAPPDATA,'StarCiLeague','moon-preview')
mkdirSync(stateDir,{recursive:true})
const db=new DatabaseSync(join(stateDir,'profiles.sqlite'))
db.exec("CREATE TABLE IF NOT EXISTS preferences (guest_hash TEXT PRIMARY KEY, card_back TEXT NOT NULL CHECK(card_back GLOB '[a-j]'))")
const read=db.prepare('SELECT card_back FROM preferences WHERE guest_hash=?')
const write=db.prepare('INSERT INTO preferences VALUES (?,?) ON CONFLICT(guest_hash) DO UPDATE SET card_back=excluded.card_back')
db.exec('CREATE TABLE IF NOT EXISTS avatars (guest_hash TEXT PRIMARY KEY, avatar TEXT NOT NULL)')
const readAvatar=db.prepare('SELECT avatar FROM avatars WHERE guest_hash=?')
const setAvatar=db.prepare('INSERT INTO avatars VALUES (?,?) ON CONFLICT(guest_hash) DO UPDATE SET avatar=excluded.avatar')
const api=apiHandler([],[],{playerFor:async(token,id,avatar)=>{
 const hash=tokenHash(token)
 if(id)write.run(hash,id)
 if(avatar)setAvatar.run(hash,avatar)
 return {id:hash,name:'',decks:[],cardBack:read.get(hash)?.card_back??DEFAULT_BACK,avatar:readAvatar.get(hash)?.avatar??DEFAULT_AVATAR}
}})
const files=new Map(['StarCi-Moon.html','StarCi-Moon-Info.html'].map(f=>['/ux-v4/'+f,join(dir,f)]))
const port=Number(process.argv[2]||7459)
createServer((req,res)=>{
 const path=req.url.split('?')[0]
 if(!['league-dev.starci.org','127.0.0.1:'+port].includes(req.headers.host))return res.writeHead(403).end()
 if(path==='/decks/back'||path==='/profile/avatar')return api(req,res)
 if(!['GET','HEAD'].includes(req.method))return res.writeHead(405).end()
 if(path==='/')return res.writeHead(302,{location:'/ux-v4/StarCi-Moon.html'}).end()
 const f=files.get(path)
 if(!f)return res.writeHead(404).end()
 res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','content-length':statSync(f).size})
 if(req.method==='HEAD')return res.end()
 createReadStream(f).on('error',()=>res.destroy()).pipe(res)
}).listen(port,'127.0.0.1',()=>console.log('StarCi preview listening on loopback',port))
