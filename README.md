# MotionCut AI — Stage 1

Next.js foundation for an AI-assisted talking-head video editor.

## Architecture direction
- Next.js App Router on Vercel
- Gemini via official `@google/genai` SDK (Stage 2)
- Supabase database and object storage (Stage 2)
- Pexels stock footage API (Stage 3)
- Remotion + FFmpeg cloud rendering worker (Stage 4)

## Requirements
- Node.js 22+ (Node 24 is suitable)
- npm
- VS Code

## Run locally
```bash
npm install
npm run dev
```
Open http://localhost:3000.

## Stage 1 included
- Dashboard UI
- Drag-and-drop video selection
- Local video preview and metadata
- Basic format and 1 GB UI size validation
- Editing preset and aspect-ratio selection

This stage does NOT upload video to cloud, call Gemini, search Pexels, or render output. The continue button is intentionally a placeholder.

## Next stages
1. Supabase cloud upload and project records
2. Speech transcription + Gemini editing plan
3. Pexels B-roll and SFX selection
4. Remotion composition + cloud rendering worker
5. Render status, preview, and download

Copy `.env.example` to `.env.local` in Stage 2. Never expose secret keys in `NEXT_PUBLIC_` variables.
