<br>
<br>

<p align="center">
  <a href="https://mpp.dev">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="public/lockup-light.svg">
      <img alt="Machine Payments Protocol" src="public/lockup-dark.svg" width="auto" height="120">
    </picture>
  </a>
</p>

<br>
<br>

# mpp

The open protocol for machine-to-machine payments.

[![Website](https://img.shields.io/badge/website-mpp.dev-black)](https://mpp.dev)
[![IETF Spec](https://img.shields.io/badge/IETF-Spec-blue)](https://datatracker.ietf.org/doc/draft-httpauth-payment/)
[![License](https://img.shields.io/badge/license-MIT%2FApache--2.0-blue)](LICENSE-MIT)

[MPP](https://mpp.dev), the Machine Payments Protocol, is an open standard for machine-to-machine payments co-authored by [Tempo](https://tempo.com) and [Stripe](https://stripe.com). Its core is published as an [IETF Specification](https://datatracker.ietf.org/doc/draft-httpauth-payment/). Paid HTTP services typically require API keys, billing accounts, or checkout flows to be set up before a client can make a request. MPP lets agents, apps, and people pay inline with the request through an [HTTP `402 Payment Required` flow](https://mpp.dev/protocol/http-402). Common use cases include agentic payments, usage-based billing, and machine-to-machine commerce.

You can get started today by reading the [protocol overview](https://mpp.dev/protocol), jumping straight to the [quickstart](https://mpp.dev/quickstart), or exploring the [SDKs](https://mpp.dev/sdk).

## What's in this repo

This repository contains the source for [mpp.dev](https://mpp.dev). It is the primary home for MPP documentation, protocol explainers, SDK references, and the directory of live MPP-enabled services. Start here if you are new to MPP, regardless of the language or platform you use.

- **Documentation:** quickstart guides, protocol explainers, and SDK references
- **Service directory:** a registry of MPP-enabled services at [mpp.dev/services](https://mpp.dev/services)

## Development

```bash
pnpm install      # Install dependencies
pnpm run dev      # Start development server
pnpm run build    # Production build
pnpm run check:sdk-drift # Validate SDK reference pages against mppx exports
pnpm run preview  # Preview production build
```

Run the real Tempo charge integration test against the bootstrapped localnet:

```bash
docker compose up -d --wait tempo
pnpm test:integration
docker compose down
```

Set `TEMPO_LOCALNET_IMAGE` to pin a release tag or image digest. Set
`TEMPO_RPC_URL` to run the same test against an existing localnet.

### Publish a blog post

1. Copy [`templates/blog-post.mdx`](templates/blog-post.mdx) to `src/pages/blog/<slug>.mdx`.
2. Replace the title, descriptions, date, subtitle, and body.
3. Run `pnpm test`, `pnpm check:types`, and `pnpm build`.

Post frontmatter is the source of truth. The build validates it, orders the blog index, adds shared post chrome, renders semantic Markdown, and generates `/rss.xml`. You don't need to edit a post registry or duplicate the date elsewhere.

## Contributing to the service directory

The service directory at [mpp.dev/services](https://mpp.dev/services) is curated for live, production-ready MPP services.

Read the [service submission guide](https://mpp.dev/services#list-your-service), then use the [service pull request template](https://github.com/tempoxyz/mpp/blob/main/.github/PULL_REQUEST_TEMPLATE/service.md) when you open your PR.

### Submit a pull request to this repo

If you want your service included in the curated `mpp.dev/services` list, open a PR and complete this checklist:

#### Required

- [ ] Your service is **live and accepting payments** via MPP (not a placeholder or coming-soon)
- [ ] You've added your entry to `schemas/services.ts`
- [ ] Registry generation succeeds: `pnpm generate:discovery`
- [ ] Types pass: `pnpm check:types`
- [ ] Build succeeds: `pnpm build`

#### Recommended

- [ ] Register your service on [MPPScan](https://www.mppscan.com/register) (by Merit Systems). It follows the standard MPP discovery format and makes your service discoverable by agents immediately, no PR required

#### Review criteria

We prioritize services that are **high quality and novel**. We may not approve services that duplicate existing functionality or aren't yet production-ready.

### Add a new service

1. **Edit `schemas/services.ts`:** add a new entry to the `services` array:

```ts
{
  categories: ["ai"],
  description: "What your service does.",
  docs: {
    apiReference: "https://api.example.com/openapi.json",
    homepage: "https://docs.example.com",
    llmsTxt: "https://docs.example.com/llms.txt",
  },
  endpoints: [
    { amount: "5000", desc: "Generate completions", route: "POST /v1/completions" },
    { desc: "List models", route: "GET /v1/models" },
  ],
  id: "my-service",
  integration: "first-party",
  intent: "charge",
  name: "My Service",
  payments: [TEMPO_PAYMENT],
  provider: { name: "Example Inc.", url: "https://example.com" },
  realm: "api.example.com",
  serviceUrl: "https://api.example.com",
  tags: ["chat", "llm"],
  url: "https://example.com",
}
```

## Contributing

Contributions to documentation, the service directory, and site improvements are welcome.

Other contributions go elsewhere:

- **SDK bugs, feature requests, and inconsistencies**: open an issue in the SDK's repository ([mppx](https://github.com/wevm/mppx), [mpp-rs](https://github.com/tempoxyz/mpp-rs), [pympp](https://github.com/tempoxyz/pympp), [mpp-go](https://github.com/tempoxyz/mpp-go)). The SDKs don't accept pull requests from external contributors.
- **Protocol changes**: open a pull request in [tempoxyz/mpp-specs](https://github.com/tempoxyz/mpp-specs).
- **Questions**: ask in the [MPP Developers Telegram group](https://t.me/mpp_devs).

### Pull request checklist

1. **Types pass**: `pnpm check:types`
2. **Build succeeds**: `pnpm build`
3. **Lint passes**: `pnpm check:ci`
4. **SDK references stay in sync** (if touching SDK docs or `vocs.config.ts`): `pnpm check:sdk-drift`
5. **E2E tests pass** (if touching terminal or interactive components): `pnpm test:e2e`

### Types of contributions

| Change type | Process |
|-------------|---------|
| Typo or editorial fix | Direct PR to `main` |
| New documentation page | Follow existing page structure in `src/pages/` |
| New service listing | Register on [MPPScan](https://www.mppscan.com/register) for immediate discovery; open a PR to include it in the curated `mpp.dev/services` list |
| Service update | Edit the service entry in `schemas/services.ts`, regenerate, PR |
| New component | Follow patterns in `src/components/` |
| Site configuration | Open an issue first for discussion |

## SDKs

| Repository | Language |
|------------|----------|
| [tempoxyz/mpp-go](https://github.com/tempoxyz/mpp-go) | Go |
| [tempoxyz/pympp](https://github.com/tempoxyz/pympp) | Python |
| [stripe/mpp-rb](https://github.com/stripe/mpp-rb) | Ruby |
| [tempoxyz/mpp-rs](https://github.com/tempoxyz/mpp-rs) | Rust |
| [wevm/mppx](https://github.com/wevm/mppx) | TypeScript |

The normative IETF Specification source is in [tempoxyz/mpp-specs](https://github.com/tempoxyz/mpp-specs).

## Security

See [`SECURITY.md`](./SECURITY.md) for reporting vulnerabilities.

## License

Licensed under either of [Apache License, Version 2.0](./LICENSE-APACHE) or [MIT License](./LICENSE-MIT) at your option.

Unless you explicitly state otherwise, any contribution intentionally submitted
for inclusion in these crates by you, as defined in the Apache-2.0 license,
shall be dual licensed as above, without any additional terms or conditions.

## Generated Markdown

See [Maintaining generated Markdown](./MARKDOWN.md) for component renderers, validation modes, temporary overrides, and deployment verification.

## Worker metrics

The Worker sends application metrics through its account's `METRICS_STREAM`
binding with `@tempoxyz/cfwm`. Logpush handles batches that exhaust Pipeline
retries and preserves legacy logging in environments without the binding.
