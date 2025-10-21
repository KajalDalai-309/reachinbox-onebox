import express from 'express'
import dotenv from 'dotenv'
import emailsRouter from './routes/emails'
import { initElasticIndex } from './elastic/client'
import { startAllImap } from './imap/imapService'

dotenv.config()
const app = express()
app.use(express.json())

app.use('/api/emails', emailsRouter)

const PORT = process.env.PORT || 3000

initElasticIndex().then(()=>{
  startAllImap().catch(err=>console.error('IMAP start failed', err))
  app.listen(PORT, ()=> console.log(`Server running on ${PORT}`))
}).catch(err=>{
  console.error('Failed to init ES', err)
  process.exit(1)
})