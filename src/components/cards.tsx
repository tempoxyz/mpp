import {
  type ComponentType,
  lazy,
  type ReactElement,
  type ReactNode,
} from "react";
import { linkCard } from "./markdown";

type BadgeProps = { children: ReactNode; variant: "info" };
type CardProps = {
  description: string;
  icon: string;
  title: string;
  to: string;
  topRight?: ReactNode;
};

const Badge = lazy(async () => {
  const { Badge } = await import("vocs");
  return { default: Badge };
}) as ComponentType<BadgeProps>;

const Card = lazy(async () => {
  const { Card } = await import("vocs");
  return { default: Card };
}) as ComponentType<CardProps>;

export function QuickstartCard() {
  return (
    <Card
      description="Build a payment-enabled API"
      icon="lucide:rocket"
      title="Quickstart"
      to="/quickstart"
    />
  );
}

export function ClientQuickstartCard() {
  return (
    <Card
      description="Pay for paid APIs as a buyer"
      icon="lucide:user"
      title="Client quickstart"
      to="/quickstart/client"
    />
  );
}

export function ServerQuickstartCard() {
  return (
    <Card
      description="Charge for your API as a seller"
      icon="lucide:server"
      title="Server quickstart"
      to="/quickstart/server"
    />
  );
}

export function WalletCliCard() {
  return (
    <Card
      description="Managed MPP client with built in spend controls and service discovery"
      icon="lucide:terminal"
      title="Tempo Wallet CLI"
      to="https://wallet.tempo.xyz"
    />
  );
}

export function TempoMethodCard() {
  return (
    <Card
      description="Web scale payments with TIP-20 stablecoins on Tempo with sub second settlement"
      icon='<svg viewBox="0 0 24 24"><path fill="currentColor" d="M10.55 17h-2.73l2.53-7.73h-3.24l.71-2.27h9.03l-.71 2.27h-3.07L10.55 17Z"/></svg>'
      title="Tempo"
      to="/payment-methods/tempo"
    />
  );
}

export function EvmMethodCard() {
  return (
    <Card
      description="Stablecoin payments on EVM chains with inline x402 exact compatibility"
      icon="lucide:coins"
      title="EVM"
      to="/payment-methods/evm"
    />
  );
}

export function EvmChargeCard() {
  return (
    <Card
      description="One-time EVM stablecoin payments with inline x402 exact support"
      icon="lucide:coins"
      title="EVM charge"
      to="/payment-methods/evm#charge"
    />
  );
}

export function OneTimePaymentsCard() {
  return (
    <Card
      description="One payment per request, settled on-chain"
      icon="lucide:zap"
      title="Charge per request"
      to="/guides/one-time-payments"
    />
  );
}

export function PayAsYouGoCard() {
  return (
    <Card
      description="Bill per request or per token with off-chain vouchers"
      icon="lucide:repeat"
      title="Bill by usage"
      to="/guides/usage-based"
    />
  );
}

export function PayForSessionsCard() {
  return (
    <Card
      description="Open a session and pay per request as a buyer"
      icon="lucide:wallet"
      title="Pay for sessions"
      to="/guides/pay-for-sessions"
    />
  );
}

export function SubscriptionPaymentsCard() {
  return (
    <Card
      description="Bill buyers on a recurring schedule"
      icon="lucide:calendar-sync"
      title="Sell subscriptions"
      to="/guides/subscription-payments"
    />
  );
}

export function PaymentLinksCard() {
  return (
    <Card
      description="Create a link. Get paid."
      icon="lucide:link"
      title="Create a payment link"
      to="/guides/payment-links"
    />
  );
}

export function ProxyExistingServiceCard() {
  return (
    <Card
      description="Add payments to any API without changing its code"
      icon="lucide:shield"
      title="Proxy an existing service"
      to="/guides/proxy-existing-service"
    />
  );
}

export function ProtocolConceptsCard() {
  return (
    <Card
      description="Learn about MPP's core control flow"
      icon="lucide:book-open"
      title="Protocol concepts"
      to="/protocol"
    />
  );
}

export function TypeScriptSdkCard() {
  return (
    <Card
      description="Get started with `mppx`, the reference implementation of the MPP SDKs"
      icon="simple-icons:typescript"
      title="TypeScript"
      to="/sdk/typescript"
    />
  );
}

export function PythonSdkCard() {
  return (
    <Card
      description="Get started with `pympp`, the official MPP SDK for Python"
      icon="simple-icons:python"
      title="Python"
      to="/sdk/python"
    />
  );
}

export function RustSdkCard() {
  return (
    <Card
      description="Get started with `mpp-rs`, the official MPP SDK for Rust"
      icon="simple-icons:rust"
      title="Rust"
      to="/sdk/rust"
    />
  );
}

export function GoSdkCard() {
  return (
    <Card
      description="Get started with `mpp-go`, the official MPP SDK for Go"
      icon="simple-icons:go"
      title="Go"
      to="/sdk/go"
    />
  );
}

export function MppxCreateReferenceCard({ to }: { to: string }) {
  return (
    <Card
      description="Full API documentation"
      icon="lucide:book-open"
      title="Mppx.create reference"
      to={to}
    />
  );
}

export function PaymentMethodsCard() {
  return (
    <Card
      description="Method-specific request schemas"
      icon="lucide:credit-card"
      title="Payment Methods"
      to="/payment-methods"
    />
  );
}

export function Http402Card() {
  return (
    <Card
      description="The 402 status code that signals payment is required"
      icon="lucide:alert-circle"
      title="HTTP 402"
      to="/protocol/http-402"
    />
  );
}

export function ChallengesCard() {
  return (
    <Card
      description="Server-issued payment requirements in WWW-Authenticate"
      icon="lucide:file-question"
      title="Challenges"
      to="/protocol/challenges"
    />
  );
}

export function CredentialsCard() {
  return (
    <Card
      description="Client-submitted payment proofs in Authorization"
      icon="lucide:key"
      title="Credentials"
      to="/protocol/credentials"
    />
  );
}

export function ReceiptsCard() {
  return (
    <Card
      description="Server acknowledgment of successful payment"
      icon="lucide:receipt"
      title="Receipts"
      to="/protocol/receipts"
    />
  );
}

export function TransportsCard() {
  return (
    <Card
      description="HTTP and MCP transport bindings"
      icon="lucide:network"
      title="Transports"
      to="/protocol/transports"
    />
  );
}

export function LightningMethodCard() {
  return (
    <Card
      description="Bitcoin payments over the Lightning Network"
      icon="lucide:zap"
      title="Lightning"
      to="/payment-methods/lightning"
    />
  );
}

export function LightningChargeCard() {
  return (
    <Card
      description="One-time payments using BOLT11 invoices"
      icon="lucide:zap"
      title="Lightning charge"
      to="/payment-methods/lightning#charge"
    />
  );
}

export function LightningSessionCard() {
  return (
    <Card
      description="Prepaid metered access with per-request billing"
      icon="lucide:waves"
      title="Lightning session"
      to="/payment-methods/lightning#session"
    />
  );
}

export function XrplMethodCard() {
  return (
    <Card
      description="Payments in XRP and tokens, Payment Channels in XRP"
      icon="simple-icons:xrp"
      title="XRPL"
      to="/payment-methods/xrpl"
    />
  );
}

export function XrplChargeCard() {
  return (
    <Card
      description="One-time payments in XRP, issued currencies or MPT"
      icon="simple-icons:xrp"
      title="XRPL charge"
      to="/payment-methods/xrpl#charge"
    />
  );
}

export function XrplSessionCard() {
  return (
    <Card
      description="Off-chain vouchers over a native Payment Channel"
      icon="simple-icons:xrp"
      title="XRPL session"
      to="/payment-methods/xrpl#session"
    />
  );
}

export function StellarMethodCard() {
  return (
    <Card
      description="Smart contract payments on Stellar"
      icon="simple-icons:stellar"
      title="Stellar"
      to="/payment-methods/stellar"
    />
  );
}

export function StellarChargeCard() {
  return (
    <Card
      description="One-time SAC token transfers settled on-chain"
      icon="simple-icons:stellar"
      title="Stellar charge"
      to="/payment-methods/stellar#charge"
    />
  );
}

export function StellarChannelCard() {
  return (
    <Card
      description="Pay-as-you-go payments over one-way payment channels"
      icon="simple-icons:stellar"
      title="Stellar channel"
      to="/payment-methods/stellar#session"
    />
  );
}

export function SolanaMethodCard() {
  return (
    <Card
      description="Native SOL and SPL token payments on Solana"
      icon="simple-icons:solana"
      title="Solana"
      to="/payment-methods/solana"
    />
  );
}

export function SolanaChargeCard() {
  return (
    <Card
      description="One-time payments with signed transactions or confirmed signatures"
      icon="simple-icons:solana"
      title="Solana charge"
      to="/payment-methods/solana#charge"
    />
  );
}

export function SolanaSessionCard() {
  return (
    <Card
      description="Pay-as-you-go metered payments with off-chain vouchers and on-chain settlement"
      icon="simple-icons:solana"
      title="Solana session"
      to="/payment-methods/solana#session"
    />
  );
}

export function ClearingMethodCard() {
  return (
    <Card
      description="Guaranteed payments from one deposit, settled net by 4Mica"
      icon="lucide:merge"
      title="Clearing"
      to="/payment-methods/clearing"
    />
  );
}

export function ClearingChargeCard() {
  return (
    <Card
      description="One-time payments backed by a 4Mica guarantee"
      icon="lucide:merge"
      title="Clearing charge"
      to="/payment-methods/clearing#charge"
    />
  );
}

export function MonadMethodCard() {
  return (
    <Card
      description="ERC-20 token payments on Monad"
      icon='<svg viewBox="0 0 105 105"><path fill="currentColor" d="M52.02 0C37 0 0 37.34 0 52.5S37 105 52.02 105c15.02 0 52.02-37.34 52.02-52.5S67.04 0 52.02 0Zm-8.1 82.52c-6.34-1.74-23.37-31.81-21.64-38.2 1.73-6.39 31.52-23.58 37.85-21.84 6.34 1.74 23.37 31.81 21.64 38.2-1.73 6.39-31.52 23.58-37.85 21.84Z"/></svg>'
      title="Monad"
      to="/payment-methods/monad"
    />
  );
}

export function MonadChargeCard() {
  return (
    <Card
      description="Immediate one-time payments settled on Monad"
      icon='<svg viewBox="0 0 105 105"><path fill="currentColor" d="M52.02 0C37 0 0 37.34 0 52.5S37 105 52.02 105c15.02 0 52.02-37.34 52.02-52.5S67.04 0 52.02 0Zm-8.1 82.52c-6.34-1.74-23.37-31.81-21.64-38.2 1.73-6.39 31.52-23.58 37.85-21.84 6.34 1.74 23.37 31.81 21.64 38.2-1.73 6.39-31.52 23.58-37.85 21.84Z"/></svg>'
      title="Monad charge"
      to="/payment-methods/monad#charge"
    />
  );
}

export function NearIntentsMethodCard() {
  return (
    <Card
      description="Cross-chain payments settled by NEAR Intents"
      icon="simple-icons:near"
      title="NEAR Intents"
      to="/payment-methods/nearintents"
    />
  );
}

export function NearIntentsChargeCard() {
  return (
    <Card
      description="One-time cross-chain payments via 1Click deposit addresses"
      icon="simple-icons:near"
      title="NEAR Intents charge"
      to="/payment-methods/nearintents#charge"
    />
  );
}

export function RedotPayMethodCard() {
  return (
    <Card
      description="Payments with RedotPay balance and stablecoin rails"
      icon="lucide:wallet-cards"
      title="RedotPay"
      to="/payment-methods/redotpay"
    />
  );
}

export function RedotPayChargeCard() {
  return (
    <Card
      description="One-time payments with RedotPay payment proofs"
      icon="lucide:wallet-cards"
      title="RedotPay charge"
      to="/payment-methods/redotpay#charge"
    />
  );
}

export function StripeMethodCard() {
  return (
    <Card
      description="Traditional payment methods through Stripe"
      icon="simple-icons:stripe"
      title="Stripe"
      to="/payment-methods/stripe"
    />
  );
}

export function CardMethodCard() {
  return (
    <Card
      description="Card payments via encrypted network tokens"
      icon="lucide:credit-card"
      title="Card"
      to="/payment-methods/card"
    />
  );
}

export function CardChargeCard() {
  return (
    <Card
      description="One-time payments using encrypted network tokens"
      icon="lucide:credit-card"
      title="Card charge"
      to="/payment-methods/card#charge"
    />
  );
}

export function CustomMethodCard() {
  return (
    <Card
      description="Build your own method or extend existing methods with the SDK."
      icon="lucide:anvil"
      title="Custom"
      to="/payment-methods/custom"
    />
  );
}

export function TempoChargeCard() {
  return (
    <Card
      description="Immediate one-time payments settled on-chain"
      icon='<svg viewBox="0 0 24 24"><path fill="currentColor" d="M10.55 17h-2.73l2.53-7.73h-3.24l.71-2.27h9.03l-.71 2.27h-3.07L10.55 17Z"/></svg>'
      title="Tempo charge"
      to="/payment-methods/tempo/charge"
    />
  );
}

export function TempoSessionCard() {
  return (
    <Card
      description="Pay-as-you-go payment sessions over payment channels"
      icon="lucide:waves"
      title="Session"
      to="/payment-methods/tempo/session"
      topRight={<Badge variant="info">Recommended</Badge>}
    />
  );
}

export function TempoSubscriptionCard() {
  return (
    <Card
      description="Recurring stablecoin payments for paid API plans"
      icon="lucide:calendar-check"
      title="Tempo subscription"
      to="/payment-methods/tempo/subscription"
      topRight={<Badge variant="info">New</Badge>}
    />
  );
}

export function StripeChargeCard() {
  return (
    <Card
      description="One-time payments through Stripe"
      icon="lucide:credit-card"
      title="Charge"
      to="/payment-methods/stripe#charge"
    />
  );
}

export function GoCoreTypesCard() {
  return (
    <Card
      description="Challenge, Credential, Receipt types"
      icon="lucide:box"
      title="Core types"
      to="/sdk/go#core-types"
    />
  );
}

export function GoClientCard() {
  return (
    <Card
      description="Handle 402 responses automatically"
      icon="lucide:send"
      title="Client"
      to="/sdk/go#client"
    />
  );
}

export function GoServerCard() {
  return (
    <Card
      description="Protect endpoints with payments"
      icon="lucide:server"
      title="Server"
      to="/sdk/go#server"
    />
  );
}

export function PythonCoreTypesCard() {
  return (
    <Card
      description="Challenge, Credential, Receipt types"
      icon="lucide:box"
      title="Core types"
      to="/sdk/python#core-types"
    />
  );
}

export function PythonClientCard() {
  return (
    <Card
      description="Handle 402 responses automatically"
      icon="lucide:send"
      title="Client"
      to="/sdk/python#client"
    />
  );
}

export function PythonServerCard() {
  return (
    <Card
      description="Protect endpoints with payments"
      icon="lucide:server"
      title="Server"
      to="/sdk/python#server"
    />
  );
}

export function RubySdkCard() {
  return (
    <Card
      description="Get started with `mpp-rb`, the official MPP SDK for Ruby"
      icon="simple-icons:ruby"
      title="Ruby"
      to="/sdk/ruby"
    />
  );
}

export function RubyCoreTypesCard() {
  return (
    <Card
      description="Challenge, Credential, Receipt types"
      icon="lucide:box"
      title="Core types"
      to="/sdk/ruby#core-types"
    />
  );
}

export function RubyClientCard() {
  return (
    <Card
      description="Handle 402 responses automatically"
      icon="lucide:send"
      title="Client"
      to="/sdk/ruby#client"
    />
  );
}

export function RubyServerCard() {
  return (
    <Card
      description="Protect endpoints with payments"
      icon="lucide:server"
      title="Server"
      to="/sdk/ruby#server"
    />
  );
}

type StaticCard = () => ReactElement<CardProps>;

function defineCard<Component extends StaticCard>(component: Component) {
  return Object.assign(component, {
    toMarkdown: () => {
      const { description, title, to } = component().props;
      return linkCard({ description, title, to });
    },
  });
}

export const staticCards = [
  CardChargeCard,
  CardMethodCard,
  ChallengesCard,
  ClearingChargeCard,
  ClearingMethodCard,
  ClientQuickstartCard,
  CredentialsCard,
  CustomMethodCard,
  EvmChargeCard,
  EvmMethodCard,
  GoClientCard,
  GoCoreTypesCard,
  GoSdkCard,
  GoServerCard,
  Http402Card,
  LightningChargeCard,
  LightningMethodCard,
  LightningSessionCard,
  MonadChargeCard,
  MonadMethodCard,
  NearIntentsChargeCard,
  NearIntentsMethodCard,
  OneTimePaymentsCard,
  PayAsYouGoCard,
  PayForSessionsCard,
  PaymentLinksCard,
  PaymentMethodsCard,
  ProtocolConceptsCard,
  ProxyExistingServiceCard,
  PythonClientCard,
  PythonCoreTypesCard,
  PythonSdkCard,
  PythonServerCard,
  QuickstartCard,
  ReceiptsCard,
  RedotPayChargeCard,
  RedotPayMethodCard,
  RubyClientCard,
  RubyCoreTypesCard,
  RubySdkCard,
  RubyServerCard,
  RustSdkCard,
  ServerQuickstartCard,
  SolanaChargeCard,
  SolanaMethodCard,
  SolanaSessionCard,
  SubscriptionPaymentsCard,
  StellarChannelCard,
  StellarChargeCard,
  XrplChargeCard,
  XrplMethodCard,
  XrplSessionCard,
  StellarMethodCard,
  StripeChargeCard,
  StripeMethodCard,
  TempoChargeCard,
  TempoMethodCard,
  TempoSessionCard,
  TempoSubscriptionCard,
  TransportsCard,
  TypeScriptSdkCard,
  WalletCliCard,
] as const satisfies readonly StaticCard[];

for (const component of staticCards) {
  defineCard(component);
}
