'use client';
import { useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
export default function Login() {
  const [email, setEmail] = useState(''), [sent, setSent] = useState(false), [err, setErr] = useState('');
  async function go(e) {
    e.preventDefault(); setErr('');
    const { error } = await supabaseBrowser().auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/auth/callback` } });
    if (error) setErr(error.message); else setSent(true);
  }
  return (
    <div className="login">
      <form onSubmit={go}>
        <h1>Jauge de course</h1>
        {sent ? <p>Un lien de connexion vient de partir vers <b>{email}</b>. Ouvre-le sur cet appareil.</p> : <>
          <p className="note">Entre ton e-mail : tu reçois un lien pour te connecter, sans mot de passe. Un compte est créé à la première connexion.</p>
          <label>E-mail<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
          <button className="pri" type="submit">Recevoir le lien</button>
          {err && <p className="err">{err}</p>}
        </>}
      </form>
    </div>
  );
}
