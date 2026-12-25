# FriendAwards 🏆

Les awards du Nouvel An entre potes : chacun vote une fois par catégorie, puis la cérémonie révèle les gagnants le 31 décembre.

Stack : Next.js · Supabase · Vercel.

## Mise en place

1. Crée un projet sur [supabase.com](https://supabase.com) (gratuit).
2. Dans **SQL Editor**, exécute `supabase/schema.sql`, puis `supabase/seed.sql`.
3. Copie `.env.example` en `.env.local` et remplis :
   - `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` (Project Settings > API)
   - `SESSION_SECRET` : une longue chaîne aléatoire
4. `npm install && npm run dev` puis http://localhost:3000

### Codes PIN

Les PIN de test sont `1111` (Rania), `2222` (Victor) et `3333` (Homero).
Pour en changer un, dans le SQL Editor : `select set_pin('Rania', '4821');`
Après 5 mauvais codes, le compte est bloqué 10 minutes.

### Réglages (table `settings`)

- `voting_open` : `true` / `false`
- `allow_self_vote` : autoriser à voter pour soi-même (`false` par défaut)
