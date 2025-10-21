
import express from 'express'
import client from '../elastic/client'
import { queryContexts, upsertContexts } from '../vector/qdrant'
import { embedText } from '../ai/classifier'
import fetch from 'node-fetch'

const router = express.Router()

router.get('/', async (req, res) => {
  const resp = await client.search({ index: 'emails', body: { query: { match_all: {} }, size: 50 } })
  res.json(resp.body.hits.hits.map((h:any)=>({ id: h._id, ...(h._source as any) })))
})

router.get('/search', async (req, res) => {
  const q = (req.query.q as string) || ''
  const account = req.query.account as string
  const folder = req.query.folder as string

  const must:any[] = q ? [{ multi_match: { query: q, fields: ['subject','body'] } }] : []
  const filter:any[] = []
  if (account) filter.push({ term: { accountId: account } })
  if (folder) filter.push({ term: { folder } })

  const resp = await client.search({ index: 'emails', body: { query: { bool: { must, filter } }, size: 50 } })
  res.json(resp.body.hits.hits.map((h:any)=>({ id: h._id, ...(h._source as any) })))
})

// Seed contexts for RAG: POST /api/emails/contexts
router.post('/contexts', async (req, res) => {
  try {
    const docs = req.body.docs // [{ id, text }]
    if (!Array.isArray(docs)) return res.status(400).json({ error: 'docs array required' })
    const result = await upsertContexts('product_context', docs)
    res.json({ ok: true, result })
  } catch(e){ console.error(e); res.status(500).json({ error: 'fail' }) }
})

// POST /api/emails/:id/suggest-reply (RAG flow)
router.post('/:id/suggest-reply', async (req, res) => {
  try {
    const id = req.params.id
    const es = await client.get({ index: 'emails', id })
    const email = es.body._source as any
    const originalText = email.body || (email.subject || '')

    // 1. Retrieve top K contexts from Qdrant
    const contexts = await queryContexts('product_context', originalText, 3)
    const contextTexts = (contexts?.result || contexts?.data || []).map((c:any)=>c.payload?.text || c.payload?.text || '')

    // 2. Build prompt with system instruction, contexts, and original email
    const systemInstruction = `You are a helpful assistant that writes concise, professional email replies based ONLY on the context provided.`
    const promptParts = [
      systemInstruction,
      '--- Retrieved context:',
      ...contextTexts,
      '--- Original email:',
      email.body || email.subject || '',
      '--- Instruction: Based ONLY on the context provided and the original email, draft a professional and concise reply. Keep it short.'
    ]
    const prompt = promptParts.join('\n\n')

    // 3. Call LLM to generate reply. If GEMINI_API_KEY not set, fallback to template.
    const key = process.env.GEMINI_API_KEY
    if (!key) {
      const fallback = `Thank you for reaching out. ${contextTexts[0] ? 'Regarding: '+contextTexts[0].slice(0,120) : ''} Please share your availability for a meeting.`
      return res.json({ reply: fallback })
    }

    const payload = { model: process.env.GEMINI_MODEL || 'gemini-lite', prompt, max_tokens: 200, temperature: 0.2 }
    const url = process.env.GEMINI_API_URL || 'https://api.openai.com/v1/completions'
    const r = await fetch(url, { method:'POST', headers: { 'Content-Type':'application/json', 'Authorization': 'Bearer '+key }, body: JSON.stringify(payload) })
    const j = await r.json().catch(()=>null)
    let reply = ''
    if (j?.choices && j.choices[0] && typeof j.choices[0].text === 'string') reply = j.choices[0].text.trim()
    else if (typeof j?.result?.output_text === 'string') reply = j.result.output_text.trim()
    else reply = `Thanks for your message. Please share availability.`

    res.json({ reply, context: contextTexts })
  } catch(e){ console.error(e); res.status(500).json({ error: 'fail' }) }
})

export default router
