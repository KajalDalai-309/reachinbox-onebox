
import axios from 'axios'
import { embedText } from '../ai/classifier'

const QDRANT = process.env.QDRANT_URL || 'http://localhost:6333'

async function ensureCollection(collection: string, vectorSize = 1536) {
  try {
    await axios.get(`${QDRANT}/collections/${collection}`)
  } catch (e) {
    // create collection
    await axios.put(`${QDRANT}/collections/${collection}`, {
      vectors: { size: vectorSize, distance: 'Cosine' }
    }).catch(err=>{ console.warn('create collection err', err?.response?.data || err.message) })
  }
}

export async function upsertContexts(collection: string, docs: { id: string, text: string }[]) {
  await ensureCollection(collection)
  // Prepare points
  const points = []
  for (const d of docs) {
    const vector = await embedText(d.text)
    points.push({ id: d.id, vector, payload: { text: d.text } })
  }
  // Qdrant upsert
  const payload = { points }
  try {
    const resp = await axios.put(`${QDRANT}/collections/${collection}/points`, payload)
    return resp.data
  } catch(e){ console.error('qdrant upsert err', e?.response?.data || e.message); throw e }
}

export async function queryContexts(collection: string, queryText: string, topK = 3) {
  await ensureCollection(collection)
  const vector = await embedText(queryText)
  try {
    const resp = await axios.post(`${QDRANT}/collections/${collection}/points/search`, { vector, top: topK, with_payload: true })
    return resp.data
  } catch(e){ console.error('qdrant search err', e?.response?.data || e.message); return null }
}
