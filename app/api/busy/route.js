import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { googleToken } from '@/lib/providers/google';
import { fetchBusy } from '@/lib/sync';
import { DEFAULT_SET } from '@/lib/engine';

// Créneaux occupés d'une semaine (titres des événements inclus), pour l'affichage du planning.
export async function GET(req) {
  const user = await currentUser(); if (!user) return NextResponse.json({ error: 'non connecté' }, { status: 401 });
  const mon = new URL(req.url).searchParams.get('mon');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(mon || '')) return NextResponse.json({ error: 'semaine invalide' }, { status: 400 });
  const admin = supabaseAdmin();
  const { data: conn } = await admin.from('connections').select('*').eq('user_id', user.id).eq('provider', 'google').maybeSingle();
  if (!conn) return NextResponse.json({ busy: null });
  const { data: prof } = await admin.from('profiles').select('settings').eq('id', user.id).maybeSingle();
  try { const tok = await googleToken(admin, conn); const { busy } = await fetchBusy(tok, [mon], { ...DEFAULT_SET, ...(prof?.settings || {}) }.cals); return NextResponse.json({ busy: busy[mon] }); }
  catch (e) { return NextResponse.json({ error: e.message, code: e.code }, { status: 502 }); }
}
