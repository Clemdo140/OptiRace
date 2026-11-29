import { NextResponse } from 'next/server';
import { stravaAuthUrl } from '@/lib/providers/strava';
import { newState } from '@/lib/oauth';
export async function GET() { return NextResponse.redirect(stravaAuthUrl(await newState('strava'))); }
