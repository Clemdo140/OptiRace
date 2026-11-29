import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/supabase/server';
import DataProvider from '@/components/DataProvider';
import Sidebar from '@/components/Sidebar';
export const dynamic = 'force-dynamic';
export default async function AppLayout({ children }) {
  if (process.env.NEXT_PUBLIC_DEMO === '1') return <DataProvider userId="demo"><div className="app"><Sidebar /><main><p className="banner">Mode démo : données fictives, rien n&apos;est enregistré.</p>{children}</main></div></DataProvider>;
  const user = await currentUser();
  if (!user) redirect('/login');
  return <DataProvider userId={user.id}><div className="app"><Sidebar /><main>{children}</main></div></DataProvider>;
}
