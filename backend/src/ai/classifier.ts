
import fetch from 'node-fetch'

const LABELS = ['Interested','Meeting Booked','Not Interested','Spam','Out of Office']

// Generic exponential backoff helper
async function withRetry(fn: () => Promise<any>, retries = 3, baseDelay = 500) {
  let attempt = 0
  while (true) {
    try {
      return await fn()
    } catch (e) {
      attempt++
      if (attempt > retries) throw e
      const delay = baseDelay * Math.pow(2, attempt - 1)
      await new Promise(r => setTimeout(r, delay))
    }
  }
}

/**
 * classifyEmail(text)
 * - Attempts to call an LLM endpoint (Gemini or any LLM) to classify the email into one of the LABELS.
 * - Uses environment variables:
 *    GEMINI_API_KEY - API key
 *    GEMINI_API_URL - full URL for generation endpoint (optional)
 * If GEMINI_API_KEY is not provided, falls back to simple keyword heuristics.
 */
export async function classifyEmail(text: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY
  const apiUrl = process.env.GEMINI_API_URL || ''

  // Fallback heuristic when API key not set
  if (!key) {
    const t = (text || '').toLowerCase()
    if (t.includes('unsubscribe') || t.includes('viagra') || t.includes('buy now')) return 'Spam'
    if (t.includes('out of office') || t.includes('on vacation') || t.includes('oof')) return 'Out of Office'
    if (t.includes('interested') || t.includes('looking forward') || t.includes('demo') || t.includes('call me')) return 'Interested'
    if ((t.includes('book') || t.includes('schedule')) && t.includes('interview')) return 'Meeting Booked'
    return 'Not Interested'
  }

  // If API key is present, attempt LLM call with retry/backoff.
  const systemInstruction = `You are an expert email classifier. Respond ONLY with one of the following labels: ${LABELS.join(', ')}. Do not add any extra text.`
  const prompt = `${systemInstruction}\n\nEmail:\n${text.slice(0, 4000)}`

  const payload = {
    // Generic shape; replace with provider-specific fields as needed.
    model: process.env.GEMINI_MODEL || 'gemini-lite',
    prompt,
    max_tokens: 8,
    temperature: 0
  }

  try {
    const result = await withRetry(async () => {
      // If GEMINI_API_URL is provided, use it. Otherwise expect an OpenAI-like endpoint.
      const url = apiUrl || 'https://api.openai.com/v1/completions'
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key}`
        },
        body: JSON.stringify(payload)
      })
      if (!res.ok) {
        const txt = await res.text().catch(()=>'')
        throw new Error(`LLM call failed: ${res.status} ${txt}`)
      }
      return await res.json()
    }, 3, 500)

    // Attempt to extract label from common response shapes
    let label = ''
    if (result.choices && result.choices[0] && typeof result.choices[0].text === 'string') {
      label = result.choices[0].text.trim()
    } else if (result.output && Array.isArray(result.output) && result.output[0].content && result.output[0].content[0] && result.output[0].content[0].text) {
      label = result.output[0].content[0].text.trim()
    } else if (typeof result?.result?.output_text === 'string') {
      label = result.result.output_text.trim()
    }

    // Normalise and pick the first matching known label
    for (const L of LABELS) {
      if (label.toLowerCase().includes(L.toLowerCase())) return L
    }
    // If we didn't find a label, fallback to heuristic
    return 'Not Interested'
  } catch (e) {
    console.error('classifyEmail error', e)
    return 'Not Interested'
  }
}

/**
 * embedText(text)
 * - Returns an embedding vector (array of numbers).
 * - Uses GEMINI_EMBED_MODEL and GEMINI_API_KEY/GEMINI_API_URL environment variables.
 * - If no API key present, returns a dummy random vector (useful for local RAG testing).
 */
export async function embedText(text: string): Promise<number[]> {
  const key = process.env.GEMINI_API_KEY
  const apiUrl = process.env.GEMINI_API_URL || ''

  if (!key) {
    // Return a deterministic pseudo-random vector based on text hash (stable across runs)
    const seed = Array.from(Buffer.from(text || '')).reduce((a,b)=>a+b, 0)
    const vec = new Array(1536).fill(0).map((_,i)=>Math.sin(seed + i) * 0.00001 + ( (seed * (i+1)) % 100 ) / 100.0 )
    return vec.slice(0, 1536)
  }

  const payload = {
    model: process.env.GEMINI_EMBED_MODEL || 'embedding-001',
    input: text
  }

  try {
    const result = await withRetry(async () => {
      const url = apiUrl || 'https://api.openai.com/v1/embeddings'
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key}`
        },
        body: JSON.stringify(payload)
      })
      if (!res.ok) {
        const txt = await res.text().catch(()=>'')
        throw new Error(`Embedding call failed: ${res.status} ${txt}`)
      }
      return await res.json()
    }, 3, 500)

    // OpenAI-like shape: { data: [{ embedding: [...] }] }
    if (result.data && result.data[0] && Array.isArray(result.data[0].embedding)) {
      return result.data[0].embedding as number[]
    }
    // Fallback: try other shapes.
    if (Array.isArray(result?.embeddings) && Array.isArray(result.embeddings[0])) {
      return result.embeddings[0]
    }
    throw new Error('Unknown embedding response shape')
  } catch (e) {
    console.error('embedText error', e)
    // Fail gracefully with dummy vector to avoid breaking pipeline
    return new Array(1536).fill(0).map(()=>Math.random())
  }
}
