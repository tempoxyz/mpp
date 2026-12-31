import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { Mppx, tempo } from 'mppx/hono'
import { Store } from 'mppx/server'
// [!region plan]
import { privateKeyToAccount } from 'viem/accounts'

const store = Store.memory()
// [!endregion plan]

const mppx = Mppx.create({
  methods: [
    tempo.charge({
      currencies: ['0x20c0000000000000000000006a37DA5C996874BE'], // OUSD
      recipient: process.env.MPP_RECIPIENT as `0x${string}`,
      // [!region plan]
      store,
      // [!endregion plan]
      testnet: true, // Tempo testnet (Moderato)
    }),
    // [!region plan]
    tempo.subscription({
      amount: '1.00', // 1 OUSD per week
      currencies: ['0x20c0000000000000000000006a37DA5C996874BE'], // OUSD
      periodCount: '1',
      periodUnit: 'week',
      recipient: process.env.MPP_RECIPIENT as `0x${string}`,
      feePayer: privateKeyToAccount(process.env.MPP_FEE_PAYER_KEY as `0x${string}`), // pays gas
      requireCredential: true, // later requests prove the payer too
      resolve: async ({ source }) => {
        if (!source) return null
        return { key: `payer:${source.chainId}:${source.address}:plan:pro` }
      },
      store,
      subscriptionExpires: new Date('2027-12-31T00:00:00.000Z'),
      testnet: true,
    }),
    // [!endregion plan]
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

// [!region route]
app.get('/pro', mppx.subscription({}), (c) => c.json({ data: 'pro content' }))
// [!endregion route]

serve({ fetch: app.fetch, port: 3000 })
console.log('Listening on http://localhost:3000')
