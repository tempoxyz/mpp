import { defineChain } from 'viem'

// Stand-in for the chain definition your Zone operator provides.
export const zoneChain = defineChain({
  id: 4217000003,
  name: 'Zone 3',
  nativeCurrency: { name: 'USD', symbol: 'USD', decimals: 18 },
  rpcUrls: { default: { http: ['https://zone.example.com'] } },
})
