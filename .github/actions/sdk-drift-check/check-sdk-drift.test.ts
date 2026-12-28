import { describe, expect, it } from "vitest";
import {
  extractSidebarLinksFromContent,
  getSdkExports,
  parseLink,
  type SidebarReference,
} from "./check-sdk-drift.js";

describe("extractSidebarLinksFromContent", () => {
  const prefix = "/sdk/typescript";

  it("extracts links with double quotes", () => {
    const content = `
			{ text: "Challenge", link: "/sdk/typescript/core/Challenge.from" },
			{ text: "Credential", link: "/sdk/typescript/core/Credential.serialize" },
		`;
    const links = extractSidebarLinksFromContent(content, prefix);
    expect(links).toEqual([
      "/sdk/typescript/core/Challenge.from",
      "/sdk/typescript/core/Credential.serialize",
    ]);
  });

  it("extracts links with single quotes", () => {
    const content = `
			{ text: 'Mpay', link: '/sdk/typescript/client/Mpay.create' },
		`;
    const links = extractSidebarLinksFromContent(content, prefix);
    expect(links).toEqual(["/sdk/typescript/client/Mpay.create"]);
  });

  it("handles mixed quotes", () => {
    const content = `
			{ text: "A", link: "/sdk/typescript/core/A" },
			{ text: 'B', link: '/sdk/typescript/client/B' },
		`;
    const links = extractSidebarLinksFromContent(content, prefix);
    expect(links).toEqual([
      "/sdk/typescript/core/A",
      "/sdk/typescript/client/B",
    ]);
  });

  it("ignores links with different prefix", () => {
    const content = `
			{ text: "Home", link: "/" },
			{ text: "Docs", link: "/docs/intro" },
			{ text: "SDK", link: "/sdk/typescript/core/Challenge" },
		`;
    const links = extractSidebarLinksFromContent(content, prefix);
    expect(links).toEqual(["/sdk/typescript/core/Challenge"]);
  });

  it("returns empty array when no matches", () => {
    const content = `{ text: "Home", link: "/" }`;
    const links = extractSidebarLinksFromContent(content, prefix);
    expect(links).toEqual([]);
  });

  it("handles special characters in prefix", () => {
    const content = `{ link: "/api/v1.0/test" }`;
    const links = extractSidebarLinksFromContent(content, "/api/v1.0");
    expect(links).toEqual(["/api/v1.0/test"]);
  });
});

describe("parseLink", () => {
  const prefix = "/sdk/typescript";

  describe("core area links", () => {
    it("parses namespace with member", () => {
      const result = parseLink("/sdk/typescript/core/Challenge.from", prefix);
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/core/Challenge.from",
        area: "core",
        namespace: "Challenge",
        member: "from",
      });
    });

    it("parses namespace without member", () => {
      const result = parseLink("/sdk/typescript/core/Expires", prefix);
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/core/Expires",
        area: "core",
        namespace: "Expires",
      });
    });

    it("handles members with multiple dots", () => {
      const result = parseLink(
        "/sdk/typescript/core/Challenge.fromResponse",
        prefix,
      );
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/core/Challenge.fromResponse",
        area: "core",
        namespace: "Challenge",
        member: "fromResponse",
      });
    });
  });

  describe("client area links", () => {
    it("parses client namespace with member", () => {
      const result = parseLink("/sdk/typescript/client/Mpay.create", prefix);
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/client/Mpay.create",
        area: "client",
        namespace: "Mpay",
        member: "create",
      });
    });

    it("parses client transport methods", () => {
      const result = parseLink("/sdk/typescript/client/Transport.http", prefix);
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/client/Transport.http",
        area: "client",
        namespace: "Transport",
        member: "http",
      });
    });

    it("maps method docs to the actual client export", () => {
      const result = parseLink(
        "/sdk/typescript/client/Method.tempo.charge",
        prefix,
      );
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/client/Method.tempo.charge",
        area: "client",
        namespace: "tempo",
        member: "charge",
      });
    });

    it("maps session manager docs to tempo.session", () => {
      const result = parseLink(
        "/sdk/typescript/client/Method.tempo.session-manager",
        prefix,
      );
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/client/Method.tempo.session-manager",
        area: "client",
        namespace: "tempo",
        member: "session",
      });
    });

    it("maps the migration guide as docs-only", () => {
      const link = "/sdk/typescript/migrate-0-24";
      expect(parseLink(link, prefix)).toEqual<SidebarReference>({
        link,
        area: "core",
        namespace: "migrate-0-24",
        docsOnly: true,
      });
    });

    it("maps MCP client docs to the MCP SDK entrypoint", () => {
      const result = parseLink("/sdk/typescript/client/McpClient.wrap", prefix);
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/client/McpClient.wrap",
        area: "client",
        namespace: "McpClient",
        member: "wrap",
        entrypoint: "mcp/client",
      });
    });

    it("maps client Mppx instance methods as docs-only", () => {
      const result = parseLink(
        "/sdk/typescript/client/Mppx.preparePayment",
        prefix,
      );
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/client/Mppx.preparePayment",
        area: "client",
        namespace: "Mppx",
        member: "preparePayment",
        docsOnly: true,
      });
    });

    it("maps Html docs to the html entrypoint", () => {
      const result = parseLink("/sdk/typescript/Html.init", prefix);
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/Html.init",
        area: "core",
        namespace: "Html",
        member: "init",
        entrypoint: "html",
      });
    });
  });

  describe("server area links", () => {
    it("parses server namespace with member", () => {
      const result = parseLink(
        "/sdk/typescript/server/Mpay.toNodeListener",
        prefix,
      );
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/server/Mpay.toNodeListener",
        area: "server",
        namespace: "Mpay",
        member: "toNodeListener",
      });
    });

    it("maps method docs to the actual server export", () => {
      const result = parseLink(
        "/sdk/typescript/server/Method.stripe.charge",
        prefix,
      );
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/server/Method.stripe.charge",
        area: "server",
        namespace: "stripe",
        member: "charge",
      });
    });

    it("maps Mppx instance methods as docs-only", () => {
      const result = parseLink(
        "/sdk/typescript/server/Mppx.broadcastCredential",
        prefix,
      );
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/server/Mppx.broadcastCredential",
        area: "server",
        namespace: "Mppx",
        member: "broadcastCredential",
        docsOnly: true,
      });
    });
  });

  describe("special entrypoints", () => {
    it("parses middleware entrypoints", () => {
      const result = parseLink("/sdk/typescript/middlewares/hono", prefix);
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/middlewares/hono",
        area: "middlewares",
        namespace: "hono",
        entrypoint: "hono",
      });
    });

    it("parses proxy entrypoint", () => {
      const result = parseLink("/sdk/typescript/proxy", prefix);
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/proxy",
        area: "proxy",
        namespace: "proxy",
        entrypoint: "proxy",
      });
    });

    it("parses cli entrypoint", () => {
      const result = parseLink("/sdk/typescript/cli", prefix);
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/cli",
        area: "cli",
        namespace: "cli",
        entrypoint: "cli",
      });
    });

    it("parses html custom docs page as docs-only", () => {
      const result = parseLink("/sdk/typescript/html/custom", prefix);
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/html/custom",
        area: "html",
        namespace: "custom",
        entrypoint: "html",
        docsOnly: true,
      });
    });

    it("maps Tempo exports to the Tempo entrypoint", () => {
      const result = parseLink("/sdk/typescript/tempo.mach", prefix);
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/tempo.mach",
        area: "core",
        namespace: "tempo",
        member: "mach",
        entrypoint: "tempo",
      });
    });

    it.each([
      ["client", "EmailOtpError", "Client"],
      ["client", "prover", "Client"],
      ["client", "sendCode", "Client"],
      ["client", "verifyCode", "Client"],
      ["server", "verifier", "Server"],
    ])("maps EmailOtp.%s.%s to %s", (area, member, namespace) => {
      const link = `/sdk/typescript/${area}/EmailOtp.${member}`;
      expect(parseLink(link, prefix)).toEqual<SidebarReference>({
        link,
        area,
        namespace,
        member,
        entrypoint: "extensions/identity/email-otp",
      });
    });

    it.each([
      ["client", "prover", "Client", "prover"],
      ["server", "verifier", "Server", "verifier"],
      ["core", "sign", "Attestation", "sign"],
      ["core", "Constants", "Attestation", "Constants"],
      ["core", "Jwks.resolver", "Jwks", "resolver"],
    ])("maps %s Attestation.%s to %s.%s", (area, path, namespace, member) => {
      const link = `/sdk/typescript/${area}/Attestation.${path}`;
      expect(parseLink(link, prefix)).toEqual<SidebarReference>({
        link,
        area,
        namespace,
        member,
        entrypoint: "extensions/identity/attestation",
      });
    });

    it("maps EmailOtp.Constants to the extension's Constants export", () => {
      const link = "/sdk/typescript/core/EmailOtp.Constants";
      expect(parseLink(link, prefix)).toEqual<SidebarReference>({
        link,
        area: "core",
        namespace: "EmailOtp",
        member: "Constants",
        entrypoint: "extensions/identity/email-otp",
      });
    });

    it.each([
      "from",
      "Rejection",
    ])("maps Identity.%s to the identity entrypoint", (member) => {
      const link = `/sdk/typescript/core/Identity.${member}`;
      expect(parseLink(link, prefix)).toEqual<SidebarReference>({
        link,
        area: "core",
        namespace: "Identity",
        member,
        entrypoint: "identity",
      });
    });

    it("maps x402 pages to their subpath entrypoints", () => {
      const result = parseLink("/sdk/typescript/x402/mcp", prefix);
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/x402/mcp",
        area: "x402",
        namespace: "mcp",
        entrypoint: "x402/mcp",
      });
    });

    it.each([
      ["Erc8004", "client", "prover", "Client", "erc8004", false],
      ["Link", "server", "tokenVerifier", "Server", "link", false],
      ["Persona", "server", "paymentCheck", "Server", "persona", true],
      ["Poppy", "client", "prover", "Client", "poppy", false],
      ["TempoId", "server", "create", "Server", "tempo", false],
      ["World", "client", "prover", "Client", "world", false],
    ])("maps %s %s docs to the identity extension entrypoint", (name, area, member, namespace, extension, docsOnly) => {
      const link = `/sdk/typescript/${area}/${name}.${member}`;
      expect(parseLink(link, prefix)).toEqual<SidebarReference>({
        link,
        area,
        namespace,
        member,
        entrypoint: `extensions/identity/${extension}`,
        docsOnly,
      });
    });

    it.each([
      ["Identity.SigningKey", "Identity", "SigningKey", "identity"],
      ["Identity.Verifier", "Identity", "Verifier", "identity"],
      ["Link.Types", "Link", "Types", "extensions/identity/link"],
      ["Persona.Types", "Persona", "Types", "extensions/identity/persona"],
      ["Discovery.Types", "Discovery", "Types", "discovery"],
    ])("maps %s as a type-only page", (path, namespace, member, entrypoint) => {
      const link = `/sdk/typescript/core/${path}`;
      expect(parseLink(link, prefix)).toEqual<SidebarReference>({
        link,
        area: "core",
        namespace,
        member,
        entrypoint,
        docsOnly: true,
      });
    });

    it.each([
      ["Identity.Server.headersOf", "Server", "headersOf", "identity"],
      [
        "TempoId.Issuer.create",
        "Issuer",
        "create",
        "extensions/identity/tempo",
      ],
      ["World.Issuer.create", "Issuer", "create", "extensions/identity/world"],
    ])("maps nested export %s", (path, namespace, member, entrypoint) => {
      const link = `/sdk/typescript/core/${path}`;
      expect(parseLink(link, prefix)).toEqual<SidebarReference>({
        link,
        area: "core",
        namespace,
        member,
        entrypoint,
        docsOnly: false,
      });
    });

    it.each([
      ["assets", "assets"],
      ["Siwx", "Siwx"],
    ])("maps x402/%s to the x402 export", (path, member) => {
      const link = `/sdk/typescript/x402/${path}`;
      expect(parseLink(link, prefix)).toEqual<SidebarReference>({
        link,
        area: "x402",
        namespace: "x402",
        member,
        entrypoint: "x402",
      });
    });
  });

  describe("top-level links (default to core)", () => {
    it("treats top-level as core area", () => {
      const result = parseLink("/sdk/typescript/Challenge.from", prefix);
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/Challenge.from",
        area: "core",
        namespace: "Challenge",
        member: "from",
      });
    });

    it("handles top-level namespace without member", () => {
      const result = parseLink("/sdk/typescript/Expires", prefix);
      expect(result).toEqual<SidebarReference>({
        link: "/sdk/typescript/Expires",
        area: "core",
        namespace: "Expires",
      });
    });
  });

  describe("edge cases", () => {
    it("returns null for empty relative path", () => {
      const result = parseLink("/sdk/typescript/", prefix);
      expect(result).toBeNull();
    });

    it("returns null for exact prefix match", () => {
      const result = parseLink("/sdk/typescript", prefix);
      expect(result).toBeNull();
    });
  });
});

describe("integration: extract and parse", () => {
  const prefix = "/sdk/typescript";

  it("extracts and parses real vocs config snippet", () => {
    const vocsConfigSnippet = `
			sidebar: {
				"/": [
					{
						text: "Client Reference",
						items: [
							{
								text: "Fetch",
								collapsed: true,
								items: [
									{ text: ".from", link: "/sdk/typescript/client/Fetch.from" },
									{ text: ".polyfill", link: "/sdk/typescript/client/Fetch.polyfill" },
								],
							},
						],
					},
					{
						text: "Core Reference",
						items: [
							{
								text: "Challenge",
								collapsed: true,
								items: [
									{ text: ".deserialize", link: "/sdk/typescript/core/Challenge.deserialize" },
									{ text: ".from", link: "/sdk/typescript/core/Challenge.from" },
								],
							},
							{ text: "Expires", link: "/sdk/typescript/core/Expires" },
						],
					},
				],
			}
		`;

    const links = extractSidebarLinksFromContent(vocsConfigSnippet, prefix);
    expect(links).toHaveLength(5);

    const parsed = links
      .map((link) => parseLink(link, prefix))
      .filter((r): r is SidebarReference => r !== null);

    expect(parsed).toHaveLength(5);

    expect(parsed[0]).toMatchObject({
      area: "client",
      namespace: "Fetch",
      member: "from",
    });
    expect(parsed[1]).toMatchObject({
      area: "client",
      namespace: "Fetch",
      member: "polyfill",
    });
    expect(parsed[2]).toMatchObject({
      area: "core",
      namespace: "Challenge",
      member: "deserialize",
    });
    expect(parsed[3]).toMatchObject({
      area: "core",
      namespace: "Challenge",
      member: "from",
    });
    expect(parsed[4]).toMatchObject({
      area: "core",
      namespace: "Expires",
    });
    expect(parsed[4].member).toBeUndefined();
  });
});

describe("getSdkExports", () => {
  it("resolves identity sidebar references against the installed SDK", async () => {
    const exports = await getSdkExports("mppx");
    for (const path of [
      "client/EmailOtp.EmailOtpError",
      "client/EmailOtp.prover",
      "client/EmailOtp.sendCode",
      "client/EmailOtp.verifyCode",
      "core/EmailOtp.Constants",
      "server/EmailOtp.verifier",
      "core/Identity.Rejection",
      "core/Identity.from",
      "core/Identity.Headers",
      "core/Identity.Status",
      "core/Identity.anyOf",
      "client/Attestation.prover",
      "server/Attestation.verifier",
      "core/Attestation.Constants",
      "core/Attestation.Jwks.resolver",
      "core/Attestation.decode",
      "core/Attestation.sign",
      "core/Attestation.verify",
    ]) {
      const ref = parseLink(`/sdk/typescript/${path}`, "/sdk/typescript")!;
      const area = ref.entrypoint ?? ref.area;
      const namespace = exports[`${area}:${ref.namespace}`];
      if (namespace) {
        if (ref.member) expect(namespace.members).toContain(ref.member);
      } else {
        expect(exports[`${area}:${ref.member}`]).toBeDefined();
      }
    }
  });
});
