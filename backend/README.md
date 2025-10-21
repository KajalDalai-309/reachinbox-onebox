
# 🚀 ReachInbox Onebox — AI-Powered Email System

### 🧠 Overview
ReachInbox Onebox is a **real-time AI email platform** that synchronizes emails using IMAP IDLE, indexes them in Elasticsearch, categorizes messages via Gemini LLM, and generates smart replies using Retrieval-Augmented Generation (RAG) powered by Qdrant.

It’s designed as a **production-ready backend assignment** demonstrating scalable architecture, AI integration, and full-stack coherence.

---

## ⚙️ Core Architecture

```
IMAP → Node.js (TypeScript) → Elasticsearch → Gemini → Qdrant → Express API → React UI
```

### Components
1. **IMAP Sync (Phase 1)** – Real-time sync via IMAP IDLE (no polling).
2. **Search Index (Phase 2)** – Emails indexed in Elasticsearch for full-text + keyword search.
3. **AI Categorization (Phase 3)** – Gemini LLM classifies incoming emails.
4. **Integrations (Phase 4)** – Slack + webhook triggers for ‘Interested’ leads.
5. **Frontend (Phase 5)** – Minimal React UI with filters, AI tags, and one-click reply.
6. **RAG Suggested Replies (Phase 6)** – Context-aware email replies via Qdrant + Gemini.

---

## 🧩 Setup

### 1️⃣ Clone & Install
```bash
git clone <repo>
cd reachinbox-onebox

# Backend setup
cd backend
cp .env.example .env
npm install

# Start infrastructure
docker-compose up -d  # runs Elasticsearch + Qdrant

# Run backend
npm run dev

# Frontend setup
cd ../frontend
npm install
npm start
```

---

## 🔐 Environment Variables

```
IMAP_USER_1=your@email.com
IMAP_PASS_1=xxxx
IMAP_HOST_1=imap.gmail.com
IMAP_PORT_1=993
IMAP_TLS_1=true

ELASTICSEARCH_URL=http://localhost:9200
QDRANT_URL=http://localhost:6333

GEMINI_API_KEY=your_api_key
GEMINI_API_URL=https://api.openai.com/v1/completions
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/xxx
WEBHOOK_SITE_URL=https://webhook.site/yourid
```

---

## 🧠 Key API Endpoints

| Endpoint | Purpose |
|-----------|----------|
| `GET /api/emails` | Fetch all emails |
| `GET /api/emails/search?q=` | Search by subject/body |
| `POST /api/emails/contexts` | Upload product data for RAG |
| `POST /api/emails/:id/suggest-reply` | Generate contextual AI reply |

---

## 🧱 Tech Stack
- **Backend:** Node.js + TypeScript + Express
- **Search:** Elasticsearch
- **Vector DB:** Qdrant
- **AI:** Gemini API (Classification + Embedding)
- **UI:** React + Tailwind (light CSS)
- **Infra:** Docker Compose (Elasticsearch + Qdrant)

---

## 🧩 RAG Flow
1. Convert email text into an embedding vector.
2. Query Qdrant for top-K similar context chunks.
3. Construct a prompt using system instruction + context + original email.
4. Generate concise, professional reply via Gemini.

---

## 🎬 Demo Script (4–5 min)

### 🎥 Scene 1 – Intro (20s)
> “Hi, I’m Kajal Dalai. This project—ReachInbox Onebox—turns your inbox into an AI-powered workspace. Let me walk you through how it works.”

### 🧩 Scene 2 – Architecture (40s)
> “It starts with the IMAP IDLE service. The moment a new email arrives, it’s parsed, indexed in Elasticsearch, and sent to Gemini LLM for instant categorization—Interested, Spam, Meeting Booked, etc.”

### ✉️ Scene 3 – Real-Time Sync (50s)
> “As I send a test email, it appears instantly here—tagged automatically as *Interested*. I can filter or search it instantly using Elasticsearch.”

### 🤖 Scene 4 – AI Categorization + Webhook (40s)
> “When an email is categorized as ‘Interested’, Slack and a webhook trigger instantly notify my sales bot.”

### 💡 Scene 5 – RAG Suggested Reply (60s)
> “Now, I’ll click *Suggest Reply*. The system retrieves relevant product data from Qdrant, builds a context, and Gemini drafts a professional response automatically.”

### 🖥️ Scene 6 – UI Overview (40s)
> “Minimal, fast, and clean—email list, filters, and instant AI suggestions—all integrated smoothly.”

### 🏁 Scene 7 – Wrap-Up (20s)
> “That’s ReachInbox Onebox—a complete AI backend workflow built from scratch. Thank you!”

---

## 🧮 Evaluation Checklist
- ✅ Real-time IMAP IDLE (no polling)
- ✅ Elasticsearch full-text search
- ✅ Gemini classification integration
- ✅ Slack + webhook triggers
- ✅ RAG-based suggested replies
- ✅ Clean TypeScript architecture
- ✅ Professional README + demo-ready UI

---

### 👩‍💻 Developer
**Kajal Dalai**  
_B.Tech | CSE | Innovation & AI Systems_

---

📦 Submission-ready, real-time AI email platform demonstrating complete backend engineering flow.
