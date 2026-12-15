import { LandingPage } from "../components/LandingPage";
import { MarketingHead } from "../components/MarketingHead";
import { Footer } from "../components/marketing/Footer";
import { StructuredData } from "../components/StructuredData";
import { FEATURED_SERVICE_IDS } from "../data/registry";
import { readServiceLogos } from "../data/service-logos";

const homepageStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@id": "https://mpp.dev/#organization",
      "@type": "Organization",
      alternateName: "MPP",
      logo: "https://mpp.dev/marketing/mpp-logo.svg",
      name: "Machine Payments Protocol",
      sameAs: [
        "https://www.wikidata.org/wiki/Q140387814",
        "https://github.com/tempoxyz/mpp",
        "https://github.com/tempoxyz/mpp-specs",
        "https://paymentauth.org",
        "https://x.com/mpp",
      ],
      url: "https://mpp.dev/",
    },
    {
      "@id": "https://mpp.dev/#website",
      "@type": "WebSite",
      alternateName: "MPP",
      description:
        "The open standard for machine-to-machine payments over HTTP 402.",
      name: "MPP — Machine Payments Protocol",
      publisher: { "@id": "https://mpp.dev/#organization" },
      url: "https://mpp.dev/",
    },
    {
      "@id": "https://mpp.dev/sdk/typescript/#software",
      "@type": ["SoftwareApplication", "SoftwareSourceCode"],
      applicationCategory: "DeveloperApplication",
      codeRepository: "https://github.com/wevm/mppx",
      description:
        "TypeScript SDK for clients and servers that use the Machine Payments Protocol.",
      name: "mppx",
      offers: {
        "@type": "Offer",
        price: 0,
        priceCurrency: "USD",
      },
      operatingSystem: "Any",
      url: "https://mpp.dev/sdk/typescript/",
    },
  ],
} as const;

export default function HomePage() {
  const logos = readServiceLogos();
  const featuredLogos = Object.fromEntries(
    FEATURED_SERVICE_IDS.flatMap((id) => (logos[id] ? [[id, logos[id]]] : [])),
  );
  return (
    <>
      <MarketingHead
        description="MPP is the open standard for agentic payments from Tempo and Stripe. Agents, apps and people pay for APIs per request, with no API keys or checkout."
        imageDescription="Pay for APIs per request, with no API keys or checkout"
        path="/"
        title="Machine Payments Protocol for agentic payments"
      />
      <StructuredData data={homepageStructuredData} />
      <LandingPage logos={featuredLogos} />
      <Footer />
    </>
  );
}
