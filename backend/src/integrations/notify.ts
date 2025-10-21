import fetch from 'node-fetch'

export async function notifyInterested(emailDoc:any) {
  const slackUrl = process.env.SLACK_WEBHOOK_URL
  const webhookSite = process.env.WEBHOOK_SITE_URL

  try {
    if (slackUrl) {
      await fetch(slackUrl, { method: 'POST', headers: { 'Content-Type':'application/json' }, body: JSON.stringify({ text: `*Interested Lead*\n${emailDoc.subject}\nFrom: ${emailDoc.from}` }) })
    }
  } catch(e){ console.error('slack notify failed', e) }

  try {
    if (webhookSite) {
      await fetch(webhookSite, { method: 'POST', headers: { 'Content-Type':'application/json' }, body: JSON.stringify({ event: 'InterestedLead', email: emailDoc }) })
    }
  } catch(e){ console.error('webhook notify failed', e) }
}