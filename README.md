# FriendAwards 🏆

Les awards du Nouvel An entre potes : chacun vote une fois par catégorie, puis la cérémonie révèle les gagnants le 31 décembre.

Stack : Next.js · Supabase · Vercel.

## Mise en place

1. Crée un projet sur [supabase.com](https://supabase.com) (gratuit).
2. Dans **SQL Editor**, exécute `supabase/schema.sql`, puis `supabase/seed.sql`.
3. Copie `.env.example` en `.env.local` et remplis :
   - `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` (Project Settings > API)
   - `SESSION_SECRET` : une longue chaîne aléatoire
   - `ADMIN_PASSWORD` : le mot de passe de la régie (`/admin`)
4. `npm install && npm run dev` puis http://localhost:3000

### Régie (`/admin`)

- Voir en direct qui a voté (rafraîchi toutes les 10 s)
- Réinitialiser le vote de quelqu'un (s'il a été volé), générer un nouveau PIN
- Ajouter ou supprimer des participants et des awards, changer l'ordre de la cérémonie
- Ouvrir ou fermer les votes, autoriser ou non le vote pour soi
- Voir les résultats (caché par défaut, pour éviter les spoilers)

### Photos de profil

Une fois connecté, chacun peut ajouter sa photo (« 📷 Ajouter ma photo »). Le fond est retiré directement dans le navigateur par une IA ([@imgly/background-removal](https://github.com/imgly/background-removal-js), licence AGPL : ce dépôt est public, ce qui la respecte), puis la photo est cadrée tête et épaules. On peut garder le fond si le détourage ne plaît pas. Les photos sont stockées dans Supabase Storage (bucket `photos`).

### Codes PIN

Les PIN de test sont `1111` (Rania), `2222` (Victor) et `3333` (Homero).
Pour en changer un, dans le SQL Editor : `select set_pin('Rania', '4821');`
Après 5 mauvais codes, le compte est bloqué 10 minutes.

### Réglages (table `settings`)

- `voting_open` : `true` / `false`
- `allow_self_vote` : autoriser à voter pour soi-même (`false` par défaut)

## La cérémonie

Depuis la régie : **Lancer la cérémonie 🎬** (ou `/ceremonie`). À projeter en plein écran.

- **Espace** ou **→** : étape suivante · **←** : retour · **F** : plein écran
- `?etape=N` pour reprendre à une étape après un rafraîchissement (le numéro est affiché en bas à droite)
- **Répétition** sans base de données, avec de faux résultats : `/ceremonie/demo`

Sur le site de vote, le présentateur est toujours à l'écran (colonne à gauche sur ordinateur, bandeau en haut sur mobile) : il dit `commence-vote` quand un votant arrive sur son bulletin et `fin-vote` quand il envoie ses votes.

Déroulé : intro → les votants défilent (`remercier-vote`) → pour chaque award : les nommés, puis `gagnant` (« et celui qui remporte cet award est nul autre que… »), roulement de tambour, et le nom du gagnant avec une fanfare et des applaudissements → final « Bonne année 2027 ».
L'ordre des sons se change dans [src/app/ceremonie/script.ts](src/app/ceremonie/script.ts).

Enregistrements facultatifs, joués automatiquement s'ils existent :
- `public/audio/awards/1.mp3`, `2.mp3`… quand le titre de l'award apparaît (numéro = ordre dans la régie)
- `public/audio/noms/homero.mp3`… le prénom du gagnant, dit juste après le tambour en même temps que la fanfare (minuscules, sans accents)
