import { Client } from '@elastic/elasticsearch'

const client = new Client({ node: process.env.ELASTIC_URL || 'http://localhost:9200' })

export async function initElasticIndex() {
  const exists = await client.indices.exists({ index: 'emails' })
  if (!exists.body) {
    await client.indices.create({
      index: 'emails',
      body: {
        mappings: {
          properties: {
            subject: { type: 'text' },
            body: { type: 'text' },
            accountId: { type: 'keyword' },
            folder: { type: 'keyword' },
            date: { type: 'date' },
            aiCategory: { type: 'keyword' },
            from: { type: 'text' },
            to: { type: 'keyword' },
            indexedAt: { type: 'date' }
          }
        }
      }
    })
    console.log('Created emails index')
  } else {
    console.log('Emails index exists')
  }
}

export default client