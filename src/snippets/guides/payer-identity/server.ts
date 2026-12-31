import { serve } from '@hono/node-server'
import { Hono } from 'hono'
// [!region payer]
import { Credential } from 'mppx'
// [!endregion payer]
import { Mppx, tempo } from 'mppx/hono'
import { Store } from 'mppx/server'

const mppx = Mppx.create({
  methods: [
    tempo.charge({
      currencies: ['0x20c0000000000000000000006a37DA5C996874BE'], // OUSD
      recipient: process.env.MPP_RECIPIENT as `0x${string}`,
      store: Store.memory(), // use a shared store in production
      testnet: true, // Tempo testnet (Moderato)
    }),
  ],
  secretKey: process.env.MPP_SECRET_KEY,
})

const app = new Hono()

app.get('/free', (c) => c.json({ data: 'free content' }))

app.get(
  '/resource',
  mppx.charge({ amount: '0.1' }), // 0.10 OUSD per request
  // [!region payer]
  (c) => {
    const payer = Credential.fromRequest(c.req.raw).source
    return c.json({ data: 'paid content', payer })
  },
  // [!endregion payer]
)

// [!region me-route]
app.get(
  '/me',
  mppx.charge({ amount: '0' }),
  (c) => c.json({ payer: Credential.fromRequest(c.req.raw).source }),
)
// [!endregion me-route]

serve({ fetch: app.fetch, port: 3000 })
console.log('Listening on http://localhost:3000')
