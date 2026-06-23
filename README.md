# froidement.ai

Interface inspirée de cordialement.ai, renommée `froidement.ai`, avec deux sens de transformation :

- message brut vers version civilisée ;
- version civilisée vers sens d'origine.

Le site utilise un proxy Node local pour appeler MiniMax sans exposer la clé API dans le navigateur.

## Lancer en local

Créez un fichier `.env.local` à côté de `froidement-server.mjs` :

```env
MINIMAX_API_KEY=your_key_here
MINIMAX_MODEL=MiniMax-M2.5
```

Puis lancez :

```bash
node froidement-server.mjs
```

La page locale sera disponible sur `http://127.0.0.1:8026/`.

## GitHub Pages

GitHub Pages publie l'interface statique. La clé MiniMax ne doit pas être placée dans le code public. Pour une version publique pleinement fonctionnelle avec MiniMax, il faut déployer `froidement-server.mjs` sur un hébergeur serveur ou serverless, puis configurer la page avec l'URL de ce proxy.

## Vercel

Ce repo contient aussi une fonction serverless Vercel dans `api/transform.js`. Dans Vercel, ajoutez au minimum :

```env
MINIMAX_API_KEY=your_key_here
MINIMAX_MODEL=MiniMax-M2.5
```

Puis déployez le dossier racine du repo. La page appellera `/api/transform` automatiquement.
