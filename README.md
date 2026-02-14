# LangGraph Multi-Agent Prototype (Next.js + MongoDB)

## Stack
- Next.js 14 (App Router)
- LangGraph.js (`@langchain/langgraph`)
- Gemini (`@langchain/google-genai`, model: `gemini-2.5-flash`)
- JWT simulation (`jsonwebtoken`)
- MongoDB (`mongodb`)

## Setup
1. Install dependencies:
   - `npm install`
2. Create env file:
   - `cp .env.example .env.local`
3. Fill env values:
   - `GOOGLE_API_KEY`
   - `AUTH_SECRET`
   - `MONGODB_URI`
   - `MONGODB_DB` (optional)
4. Run:
   - `npm run dev`

## API
POST `/api/agent-chat`

Body:
```json
{
  "message": "Can I see my bank details?",
  "userRole": "customer"
}
```

Roles:
- `guest`: blocked by auth gatekeeper
- `customer`: verified
- `admin`: verified
