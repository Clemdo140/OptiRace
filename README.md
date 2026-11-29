# OptiRace

Web app d'entraînement : tu ajoutes tes compétitions, elle calcule une **jauge de réussite** à partir de tes vrais entraînements, la compare à la tienne et génère un **plan adaptatif** (cadenas, régénération selon ce que tu as vraiment fait), placé dans tes créneaux libres de **Google Agenda**.

Sources de données, chacune reliée directement par l'utilisateur dans l'app (page Connexions) :

| Source | Ce qu'elle apporte | Comment |
|---|---|---|
| **intervals.icu** (recommandé pour Garmin) | activités de la montre, VFC, FC au repos, sommeil, VO2max Garmin, FTP | Athlete ID + clé d'API personnelle |
| **Strava** | activités, meilleurs efforts (records), FTP, zones, mise à jour instantanée (webhook) | OAuth « Se connecter avec Strava » |
| **Google Agenda** | lecture des créneaux occupés, écriture des séances | OAuth |

Stack : Next.js 15 (App Router) · Supabase (Postgres + connexion par e-mail) · Vercel (hébergement + tâche horaire).

---

## Voir l'app tout de suite (mode démo, sans rien configurer)

```bash
npm install
NEXT_PUBLIC_DEMO=1 NEXT_PUBLIC_SUPABASE_URL=https://x.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=x npm run dev
```
Ouvre http://localhost:3000 : données fictives, rien n'est enregistré.

---

## Mise en ligne (≈ 30 min, tout est gratuit)

### 1. Supabase (base de données + comptes)
1. Crée un projet sur https://supabase.com.
2. **SQL Editor** → colle le contenu de `supabase/migrations/0001_init.sql` → *Run*, puis fais de même avec `0002_hr.sql`.
3. **Authentication → URL Configuration** : *Site URL* = l'adresse de ton app (ex. `https://optirace.vercel.app`), et ajoute `https://optirace.vercel.app/auth/callback` dans *Redirect URLs* (plus `http://localhost:3000/auth/callback` pour le développement).
4. **Project Settings → API** : note `Project URL`, `anon public` et `service_role` (secrète).

### 2. Vercel (hébergement)
1. Sur https://vercel.com, *Add New → Project* → importe ce dépôt GitHub.
2. Variables d'environnement : copie `.env.example` et remplis-les (voir étapes 3 et 4 pour Strava et Google). `APP_URL` = l'adresse Vercel du projet, sans `/` final.
3. Déploie. La tâche de `vercel.json` synchronise tout le monde **une fois par jour** : c'est le maximum du plan gratuit (Hobby) de Vercel, qui refuse le déploiement avec une fréquence plus élevée. Le webhook Strava, l'ouverture de l'app et le bouton *Actualiser* restent instantanés.
   - **Synchro toutes les heures, gratuitement** : crée une tâche sur https://cron-job.org qui appelle `https://ton-app.vercel.app/api/cron` chaque heure avec l'en-tête `Authorization: Bearer TON_CRON_SECRET`.
   - Le plan Hobby de Vercel est réservé à un usage personnel, non commercial : pour ouvrir l'app à d'autres personnes à plus grande échelle, il faudra passer au plan Pro.

### 3. Strava (optionnel)
1. https://www.strava.com/settings/api → crée une application.
   - *Authorization Callback Domain* : le domaine de l'app, sans `https://` (ex. `optirace.vercel.app`).
2. Copie *Client ID* et *Client Secret* dans `STRAVA_CLIENT_ID` / `STRAVA_CLIENT_SECRET`, choisis un `STRAVA_VERIFY_TOKEN`.
3. Active le webhook (une seule fois, après le déploiement) :
   ```bash
   curl -X POST https://www.strava.com/api/v3/push_subscriptions \
     -F client_id=TON_CLIENT_ID -F client_secret=TON_CLIENT_SECRET \
     -F callback_url=https://optirace.vercel.app/api/strava/webhook \
     -F verify_token=TON_VERIFY_TOKEN
   ```
> ⚠️ **Limite Strava** : une nouvelle application Strava n'accepte qu'**un seul athlète**. Tu peux passer à 10 depuis le tableau de bord de l'API (Strava demande un abonnement payant pour ça) ; au-delà, il faut une validation par Strava (formulaire *Developer Program*, sans délai garanti). Les autres utilisateurs peuvent passer par **intervals.icu**, qui n'a pas cette limite.

### 4. Google Agenda (optionnel)
1. https://console.cloud.google.com → nouveau projet → **APIs & Services → Library** → active *Google Calendar API*.
2. **OAuth consent screen** : type *External*, ajoute les scopes `calendar.events` et `calendar.readonly`, et ajoute ton adresse (et celles de tes testeurs) dans *Test users* (jusqu'à 100 en mode test ; au-delà, Google demande une vérification de l'app).
3. **Credentials → Create credentials → OAuth client ID** (*Web application*), *Authorized redirect URI* : `https://optirace.vercel.app/api/google/callback`.
4. Copie l'ID et le secret dans `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.

### 5. Garmin via intervals.icu (chaque utilisateur)
1. Compte gratuit sur https://intervals.icu → *Settings → Connections* → relie Garmin Connect.
2. En bas de *Settings*, copie l'**Athlete ID** (`i123456`) et génère une **clé d'API**.
3. Dans l'app : **Connexions → Garmin (via intervals.icu)** → colle-les.

---

## Comment ça marche

- `lib/engine.js` : le moteur (jauge, prédictions, phases, plan, cadenas, régénération, coche « faite comme prévu »). Fonctions pures, utilisées à l'identique par le navigateur et le serveur.
- `lib/data.js` : fusion des sources (une séance vue par Strava et intervals.icu ne compte qu'une fois), records, VFC.
- `lib/sync.js` : synchronisation serveur (Strava, intervals.icu, Google Agenda). Les séances écrites dans Google portent un identifiant privé (`jaugeId`) pour être mises à jour ou supprimées sans doublon.
- Sécurité : chaque table est protégée par la sécurité par ligne de Supabase ; les jetons d'accès ne sont lisibles que par le serveur.
- Tests : `npm test`.

### Règles principales du plan
- **Coche verte** seulement si l'activité est le même jour, le même sport, à ±25 % du volume et de même intensité ; « ≈ » si tu as fait autre chose.
- **Cadenas ouvert** : l'app peut ajuster la séance ; **fermé** : elle ne bouge plus et le reste de la semaine s'organise autour.
- **Plusieurs courses** : une course plus longue ou plus prioritaire proche devient l'objectif, la plus proche sert de préparation (mini-affûtage avant, récupération après).
- **VFC basse** (Garmin) : 15 % sous la moyenne des 7 nuits → la séance dure du jour devient facile.
- **VO2max, VMA et allures** : estimées par la réserve cardiaque (vitesse + fréquence cardiaque des sorties des 8 dernières semaines), avec la FC au repos Garmin si elle est connectée. Les records ne servent que s'ils sont des efforts à fond.
- **Records** : seuls ceux de moins de 6 mois servent aux prédictions.

Ce sont des estimations ; elles ne remplacent pas un avis médical ou un test en laboratoire.
