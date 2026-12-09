# Hosting, resilience, and BYOK

## Current deployment topology

- **Cloudflare Pages — primary static deployment:** `https://proschool-platform.pages.dev`. The project is connected to `ARARAT33/Proschool`, production branch `main`, build command `npm run build`, output directory `dist`. It uses static assets only; no Cloudflare Worker, Pages Function, database, or paid storage is required for the current front end.
- **GitHub — source of truth and quality gate:** pushes to `main` run TypeScript checks, unit tests, MCP stdio smoke tests, and a production build. Cloudflare Pages automatically deploys commits from `main`.
- **Vercel — planned Node.js/MCP runtime:** `vercel.json` and `api/mcp.ts` are ready for a Vercel Node.js Function deployment. The Vercel project could not be created through the connected account because the API returned 403 Forbidden. Do not describe remote MCP as live until a Vercel project is created and `/mcp` is verified.
- **Local MCP — available without hosting:** run `npm run mcp:stdio` in a local checkout. This is the no-host route for compatible MCP clients.

## Resilience model

The static application should remain deployable independently of the MCP runtime. Keep the UI, PWA assets, learning content, tools, and local workspace features independent from server APIs. If the remote MCP or a third-party provider is unavailable, show a clear offline/unavailable state and keep local features usable. A static deployment cannot guarantee that third-party AI APIs, DNS, or hosting providers are always available.

For stronger hosting redundancy, add another static deployment target only after its repository integration and build are verified. Do not route the production domain or change DNS until the alternate deployment is healthy.

## BYOK and account model

- Proschool does not require an application account, login, or registration for the BYOK Copilot.
- Users bring their own API key from a supported provider (Gemini, OpenAI, Anthropic, OpenRouter, Groq, Mistral, DeepSeek) or use a local Ollama / OpenAI-compatible endpoint.
- The API key is held in page memory only. It is not sent to Proschool hosting and is not written to localStorage. Legacy saved keys from older versions are erased when settings load.
- Non-secret provider/model/endpoint preferences and personal AI instructions are stored locally on the device. No Proschool account or cloud profile is created.
- The selected AI provider receives the prompt and any project/file context only after the user explicitly approves the external send. The provider's own terms, data retention, CORS behavior, model availability, and quotas still apply.
- A provider API key generally requires an account with that provider. “No Proschool registration” does not mean “no provider account or API key.” Local Ollama can avoid a cloud AI account but requires the user's own computer and a running local model.

## Deployment steps for Vercel

1. Open the Vercel dashboard and import `ARARAT33/Proschool` into the intended Hobby team.
2. Keep the Vite defaults: build command `npm run build`, output directory `dist`.
3. Deploy the `main` branch.
4. Verify `https://<your-vercel-domain>/mcp.json` returns JSON (not the static app HTML).
5. Verify a JSON-RPC POST to `/mcp` completes MCP initialization and `tools/list`.
6. Only then advertise the Vercel deployment as the remote MCP endpoint.

Vercel Hobby is intended for personal, non-commercial use and remains subject to current plan limits. Cloudflare Pages Free has its own build/file limits. Review provider terms and current quotas before using this architecture for a commercial or high-availability service.
