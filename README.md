# Gravetread website

The game as an ordinary website: any browser, no account for players, co-op by link or four-letter code.
Players connect to each other directly; the site only introduces them, and carries the game when a network blocks direct connections.

- `public/`      the game (plain files, nothing to build)
- `worker.js`    the small room server behind `/ws`
- `wrangler.jsonc`  Cloudflare settings; the project name must stay `gravetread`, or change it here too

## Put it online (Cloudflare, free plan)
1. Put this folder in a private GitHub repository.
2. Sign up at https://dash.cloudflare.com and open **Workers & Pages**, then **Create application**.
3. Choose **GitHub**, sign in, pick the repository, keep the name `gravetread`, and press **Save and Deploy**.
4. The game is then at `https://gravetread.<your-name>.workers.dev`. Every later push updates it.

Free plan limits (Dec 2026): 100,000 room requests a day, with 20 relayed messages counting as one. Direct play uses almost none.
