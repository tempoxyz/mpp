import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { Mppx, evm, tempo } from 'mppx/hono'
import { Store } from 'mppx/server'

const mppx = Mppx.create({
  methods: [
    tempo.charge({
      currencies: ['0x20c0000000000000000000006a37DA5C996874BE'], // OUSD
      recipient: process.env.MPP_RECIPIENT as `0x${string}`,
      store: Store.memory(), // use a shared store in production
      testnet: true, // Tempo testnet (Moderato)
    }),
    evm.charge({
      currency: evm.assets.baseSepolia.USDC,
      recipient: process.env.X402_RECIPIENT as `0x${string}`,
      x402: { facilitator: 'https://x402.org/facilitator' },
    }),
  ],
  secretKey: process.env.MPP_SECRET_KEY,
})

const app = new Hono()

app.get('/free', (c) => c.json({ data: 'free content' }))

app.get(
  '/resource',
  mppx.charge({ amount: '0.1' }), // 0.10 OUSD per request
  (c) => c.json({ data: 'paid content' }),
)

serve({ fetch: app.fetch, port: 3000 })
console.log('Listening on http://localhost:3000')
