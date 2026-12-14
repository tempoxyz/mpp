## Motivation

<!-- Describe what the service does, who it serves, and what makes it useful or distinct. -->

- **Service name:**
- **Live service URL:**
- **Provider URL:**
- **OpenAPI or API reference URL:**

**Directory logo (optional):** Add `schemas/icons/<service-id>.png` to this PR. Match the `id` in `schemas/services.ts`. Use a square PNG (96–1024 px per side, up to 256 KiB). No hosted image URL needed. Adding or replacing an icon requires review. When removing a listing, delete its icon in the same PR. Run `pnpm vitest run scripts/build-logos.test.ts` to check it.

## Summary

- [ ] The service is live and accepts MPP payments.
- [ ] This PR adds or updates a listing in `schemas/services.ts` or its directory logo.
- [ ] Listed endpoints, prices, and payment methods match the live service.
- [ ] Public documentation is stable and accessible.
- [ ] `pnpm generate:discovery` succeeds.
- [ ] `pnpm check:types` passes.
- [ ] `pnpm build` succeeds.

## Key design considerations

- **Integration:** <!-- first-party or third-party -->
- **Payment methods and intents:**
- **Provider relationship:** <!-- State whether you own or operate the service. If not, explain the integration. -->
- **Directory fit:** <!-- Explain why this is production-ready and not a duplicate of an existing listing. -->
