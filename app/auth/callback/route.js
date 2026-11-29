import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';
// Retour du lien magique envoyé par e-mail
export async function GET(req) {
  const u = new URL(req.url), code = u.searchParams.get('code');
  if (code) { const sb = await supabaseServer(); await sb.auth.exchangeCodeForSession(code); }
  return NextResponse.redirect(`${u.origin}/`);
}
