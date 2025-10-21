
import React, { useEffect, useState } from 'react'

type Email = {
  id: string;
  subject: string;
  from: string;
  date: string;
  aiCategory?: string;
  accountId?: string;
  folder?: string;
  body?: string;
}

export default function App() {
  const [emails, setEmails] = useState<Email[]>([])
  const [q, setQ] = useState('')
  const [accountFilter, setAccountFilter] = useState('')
  const [folderFilter, setFolderFilter] = useState('')
  const [accounts, setAccounts] = useState<string[]>([])
  const [folders, setFolders] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedReply, setSelectedReply] = useState<{ id: string, reply?: string } | null>(null)

  useEffect(()=>{ fetchAll() }, [])

  async function fetchAll() {
    setLoading(true)
    const res = await fetch('/api/emails')
    const data = await res.json()
    setEmails(data)
    const uniqueAccounts = Array.from(new Set(data.map((e:any)=>e.accountId).filter(Boolean)))
    const uniqueFolders = Array.from(new Set(data.map((e:any)=>e.folder).filter(Boolean)))
    setAccounts(uniqueAccounts)
    setFolders(uniqueFolders)
    setLoading(false)
  }

  async function doSearch() {
    setLoading(true)
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (accountFilter) params.set('account', accountFilter)
    if (folderFilter) params.set('folder', folderFilter)
    const res = await fetch('/api/emails/search?'+params.toString())
    const data = await res.json()
    setEmails(data)
    setLoading(false)
  }

  async function suggestReply(id:string) {
    setSelectedReply({ id, reply: 'Generating...' })
    try {
      const res = await fetch('/api/emails/'+encodeURIComponent(id)+'/suggest-reply', { method: 'POST' })
      const j = await res.json()
      setSelectedReply({ id, reply: j.reply || 'No reply generated.' })
    } catch(e) {
      setSelectedReply({ id, reply: 'Failed to generate reply.' })
    }
  }

  return (
    <div style={{ padding: 24, fontFamily: 'Inter, Arial, sans-serif', maxWidth: 900, margin: '0 auto' }}>
      <h1 style={{ marginBottom: 6 }}>ReachInbox — Onebox Demo</h1>
      <div style={{ color:'#666', marginBottom: 18 }}>Real-time IMAP → Elasticsearch → AI tags → RAG replies</div>

      <div style={{ display:'flex', gap:8, marginBottom: 12 }}>
        <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search subject or body..." style={{ flex:1, padding:8 }} />
        <button onClick={doSearch} style={{ padding:'8px 12px' }}>Search</button>
        <button onClick={fetchAll} style={{ padding:'8px 12px' }}>Refresh</button>
      </div>

      <div style={{ display:'flex', gap:8, marginBottom: 18 }}>
        <select value={accountFilter} onChange={e=>setAccountFilter(e.target.value)}>
          <option value=''>All accounts</option>
          {accounts.map(a=>(<option key={a} value={a}>{a}</option>))}
        </select>
        <select value={folderFilter} onChange={e=>setFolderFilter(e.target.value)}>
          <option value=''>All folders</option>
          {folders.map(f=>(<option key={f} value={f}>{f}</option>))}
        </select>
        <div style={{ marginLeft:'auto', fontSize:13, color:'#444' }}>{loading ? 'Loading...' : `${emails.length} emails`}</div>
      </div>

      <div style={{ background:'#fff', borderRadius:8, boxShadow:'0 6px 18px rgba(0,0,0,0.06)', padding:12 }}>
        {emails.length===0 && <div style={{ padding:20, color:'#777' }}>No emails yet. Send test emails or refresh.</div>}
        {emails.map((e:any)=>(
          <div key={e.id} style={{ padding:12, borderBottom:'1px solid #f2f2f2', display:'flex', gap:12 }}>
            <div style={{ width:48, height:48, borderRadius:8, background:'#f5f7fa', display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700 }}>{(e.from||' ')[0]}</div>
            <div style={{ flex:1 }}>
              <div style={{ display:'flex', gap:12, alignItems:'center' }}>
                <div style={{ fontSize:16, fontWeight:600 }}>{e.subject}</div>
                <div style={{ marginLeft:'auto', fontSize:13 }}>{new Date(e.date).toLocaleString()}</div>
              </div>
              <div style={{ color:'#666', marginTop:6, fontSize:14 }}>{e.from}</div>
              <div style={{ marginTop:8, display:'flex', gap:8, alignItems:'center' }}>
                <span style={{ background:'#eef6ff', color:'#0366d6', padding:'4px 8px', borderRadius:6, fontSize:12 }}>{e.aiCategory || 'Uncategorized'}</span>
                <button onClick={()=>suggestReply(e.id)} style={{ padding:'6px 10px', borderRadius:6, marginLeft:8 }}>Suggest Reply</button>
                <button onClick={async ()=>{ await navigator.clipboard.writeText(e.body||e.subject||''); alert('copied'); }} style={{ padding:'6px 10px', borderRadius:6 }}>Copy Text</button>
              </div>
              {selectedReply?.id === e.id && (
                <div style={{ marginTop:10, background:'#fafafa', padding:10, borderRadius:6 }}>
                  <div style={{ fontSize:13, fontWeight:600 }}>Suggested Reply</div>
                  <div style={{ marginTop:6, whiteSpace:'pre-wrap' }}>{selectedReply.reply}</div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div style={{ marginTop:18, color:'#999', fontSize:13 }}>
        Tip: Use <b>Refresh</b> to re-query server. Suggest-Reply calls RAG endpoint and will return fallback text when no LLM key provided.
      </div>
    </div>
  )
}
