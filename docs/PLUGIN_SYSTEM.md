# PROSCHOOL plugin system

## Local marketplace

The Tools Studio includes a searchable local plugin marketplace. Plugins are declarative JSON workflows, not downloaded executable scripts. They run in the browser against text the user supplies and can only call the allowlisted operations in `src/utils/pluginEngine.ts`. They do not receive shell, filesystem, network, account, or secret access.

The starter registry lives at `public/plugins/registry.json`. New built-in plugins should use 1–6 safe operations and be tested before merging.

## Hourly AI plugin factory

The optional GitHub Actions workflow `.github/workflows/plugin-factory.yml` runs hourly. To enable it:

1. Add a repository Actions secret named `GEMINI_API_KEY` containing a Gemini Developer API key.
2. Optionally add a repository variable named `GEMINI_MODEL`. The default is `gemini-3.5-flash-lite`.
3. Run **Hourly plugin factory** manually once to verify the key and model are available on the project's free tier.

The workflow generates one declarative plugin, validates the schema and operation allowlist, rejects duplicate names/IDs, then commits only the registry JSON. It never writes generated JavaScript or runs model-generated code.

The factory may skip a run when the model returns an invalid or duplicate manifest, the API quota is exhausted, or the key is unavailable. GitHub scheduled workflows are best-effort and are not guaranteed to start at the exact minute. Gemini free-tier availability and quotas are project-specific; check Google AI Studio's Rate Limits page. No billing card is required for a project that has eligible free-tier API access.

## Adding new operations

Treat plugin operations as a security boundary. Add a deterministic implementation and a regression test in `src/utils/pluginEngine.ts` before allowing the generator to use a new operation. Do not add arbitrary code evaluation, shell commands, unrestricted network access, filesystem access, or credential access to generated plugins.
