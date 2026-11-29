import { NextResponse } from 'next/server';
import { googleAuthUrl } from '@/lib/providers/google';
import { newState } from '@/lib/oauth';
export async function GET() { return NextResponse.redirect(googleAuthUrl(await newState('google'))); }
