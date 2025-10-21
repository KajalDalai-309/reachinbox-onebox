
import Imap from 'node-imap'
import { simpleParser } from 'mailparser'
import client from '../elastic/client'
import { classifyEmail } from '../ai/classifier'
import { notifyInterested } from '../integrations/notify'

type ImapConfig = {
  user: string; password: string; host: string; port: number; tls: boolean;
}

function buildConfigFromEnv(index:number): ImapConfig | null {
  const user = process.env[`IMAP_USER_${index}`]
  if (!user) return null
  return {
    user,
    password: process.env[`IMAP_PASS_${index}`] || '',
    host: process.env[`IMAP_HOST_${index}`] || 'imap.gmail.com',
    port: parseInt(process.env[`IMAP_PORT_${index}`] || '993', 10),
    tls: (process.env[`IMAP_TLS_${index}`] || 'true') === 'true'
  }
}

export async function startAllImap() {
  for (let i=1;i<=2;i++) {
    const cfg = buildConfigFromEnv(i)
    if (cfg) {
      startImapForAccount(cfg).catch(err=>console.error('startImapForAccount err', err))
      // small stagger to avoid simultaneous connections flapping on CI
      await new Promise(r=>setTimeout(r, 500))
    }
  }
}

export function startImapForAccount(cfg: ImapConfig) {
  let imap: any = null
  let reconnectTimer: NodeJS.Timeout | null = null

  const connect = () => {
    imap = new Imap({
      user: cfg.user,
      password: cfg.password,
      host: cfg.host,
      port: cfg.port,
      tls: cfg.tls
    } as any)

    imap.once('ready', onReady)
    imap.once('error', onError)
    imap.once('end', onEnd)
    imap.once('close', onClose)

    console.log('Connecting IMAP for', cfg.user)
    imap.connect()
  }

  const onReady = () => {
    console.log('IMAP ready for', cfg.user)
    openAndSync()
    // set periodic no-op to keep connection alive if server requires activity
    const keepAlive = setInterval(()=>{
      try {
        // node-imap exposes 'idle' internally; sending a noop by calling status
        imap.noop?.()
      } catch(e){
        console.warn('keepalive noop failed', e)
      }
    }, 25*60*1000) // every 25 minutes

    // clear keepAlive on end/close
    imap.once('end', ()=>clearInterval(keepAlive))
    imap.once('close', ()=>clearInterval(keepAlive))
  }

  const onError = (err:any) => {
    console.error('IMAP error for', cfg.user, err)
  }

  const onEnd = () => {
    console.log('IMAP connection ended for', cfg.user)
  }

  const onClose = (hadError:any) => {
    console.log('IMAP connection closed for', cfg.user, 'hadError=', hadError)
    // attempt reconnect with backoff
    if (reconnectTimer) clearTimeout(reconnectTimer)
    reconnectTimer = setTimeout(()=>{
      console.log('Reconnecting IMAP for', cfg.user)
      connect()
    }, 5000)
  }

  function openAndSync() {
    imap.openBox('INBOX', false, (err:any, box:any) => {
      if (err) {
        console.error('openBox err', err)
        return
      }
      // initial sync: fetch last 30 days using IMAP date format DD-MMM-YYYY
      const since = new Date(); since.setDate(since.getDate()-30)
      const day = since.getDate()
      const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
      const sinceStr = `${day}-${monthNames[since.getMonth()]}-${since.getFullYear()}`
      imap.search(['SINCE', sinceStr], function(err:any, results:any){
        if (err) { console.error('search err', err); return }
        if (!results || results.length===0) {
          console.log('No messages in the last 30 days for', cfg.user)
        } else {
          const fetchIds = results.slice(-500) // limit to last 500 ids for safety
          const f = imap.fetch(fetchIds, { bodies: '', struct: true })
          f.on('message', function(msg:any, seqno:number){
            let buffer = ''
            msg.on('body', function(stream:any, info:any){
              stream.on('data', function(chunk:any){ buffer += chunk.toString('utf8') })
              stream.once('end', async function(){ 
                try {
                  const parsed = await simpleParser(buffer)
                  await handleParsedEmail(parsed, cfg.user)
                } catch(e){ console.error('parse initial msg err', e) }
              })
            })
            msg.once('end', function(){ /* message finished */ })
          })
          f.once('error', function(err:any){ console.error('fetch error', err) })
        }
      })

      // real-time: IDLE via 'mail' events; when new mail arrives fetch unseen
      imap.on('mail', function(numNewMsgs:number){
        console.log('New mail event', numNewMsgs, 'for', cfg.user)
        imap.search(['UNSEEN'], function(err:any, results:any){
          if (err) return console.error('UNSEEN search err', err)
          if (!results || results.length===0) return
          const fetchIds = results.slice(-20)
          const f = imap.fetch(fetchIds, { bodies: '' , markSeen: true })
          f.on('message', function(msg:any, seqno:number){
            let buffer = ''
            msg.on('body', function(stream:any, info:any){
              stream.on('data', function(chunk:any){ buffer += chunk.toString('utf8') })
              stream.once('end', async function(){
                try {
                  const parsed = await simpleParser(buffer)
                  await handleParsedEmail(parsed, cfg.user)
                } catch(e){ console.error('parse new msg err', e) }
              })
            })
          })
          f.once('error', function(err:any){ console.error('fetch error', err) })
        })
      })

      // expunge/deletes handling
      imap.on('expunge', function(seqno:number){ console.log('Message expunged', seqno) })
    })
  }

  async function handleParsedEmail(parsed:any, accountId:string) {
    try {
      const doc:any = {
        subject: parsed.subject || '(no subject)',
        body: parsed.text || parsed.html || '',
        accountId,
        folder: 'INBOX',
        date: parsed.date || new Date(),
        from: parsed.from?.text || '',
        to: (parsed.to?.value || []).map((t:any)=>t.address),
        indexedAt: new Date()
      }
      // index to Elasticsearch
      const indexResp = await client.index({ index: 'emails', body: doc })
      const docId = indexResp.body?._id || indexResp.body?._id || indexResp.body?._id
      // classify
      const category = await classifyEmail(doc.body)
      if (category) {
        try {
          await client.update({ index: 'emails', id: indexResp.body._id, body: { doc: { aiCategory: category } } })
          doc.aiCategory = category
        } catch(e){ console.warn('ES update failed', e) }
      }
      // trigger notifications
      if (doc.aiCategory === 'Interested') {
        await notifyInterested(doc)
      }
      console.log('Processed email:', doc.subject, 'from', doc.from)
    } catch (e) {
      console.error('handleParsedEmail error', e)
    }
  }

  // start connection
  connect()
  return Promise.resolve()
}
