# MotionCut AI — Stage 2

## Added
- Supabase email/password authentication
- Private Supabase Storage upload using TUS resumable uploads
- Project metadata stored in `public.projects`
- My Projects listing, signed URL preview/download, and delete
- Upload progress indicator

## Install
```bash
npm install
npm run dev
```

## Required `.env.local`
```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

Set the same variables in Vercel Project Settings → Environment Variables, then redeploy.

## Supabase prerequisites
1. Create a **private** Storage bucket named `videos`.
2. Run the SQL schema and RLS policies supplied in the Stage 2 instructions.
3. Enable Email provider in Authentication.
4. Set Auth → URL Configuration → Site URL to your Vercel deployment URL. Add `http://localhost:3000/**` and your Vercel URL to Redirect URLs if using email confirmation.

## Security
- Uses only the publishable/anon key in the browser.
- Storage and database access rely on RLS policies scoped to `auth.uid()`.
- No service-role key is used in the frontend.

## Notes
- Upload uses Supabase Storage resumable TUS protocol.
- Ensure the Supabase Storage bucket file-size limit allows your desired maximum upload size.
- Stage 2 stores original video only. AI analysis, B-roll, and rendered MP4 are not implemented yet.
