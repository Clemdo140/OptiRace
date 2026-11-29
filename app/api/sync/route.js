import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/supabase/server';
import { syncUser } from '@/lib/sync';
export const maxDuration = 60;
export async function POST(req) {
  const user = await currentUser(); if (!user) return NextResponse.json({ error: 'non connecté' }, { status: 401 });
  const { only = null } = await req.json().catch(() => ({}));
  return NextResponse.json(await syncUser(user.id, { only }));
}
