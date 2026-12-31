import { serve } from '@hono/node-server'
import { Hono } from 'hono'
// [!region stripe-method]
import { Mppx, stripe, tempo } from 'mppx/hono'
import { Store } from 'mppx/server'
import Stripe from 'stripe'

const stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY!)
// [!endregion stripe-method]

const mppx = Mppx.create({
  methods: [
    tempo.charge({
      currencies: ['0x20c0000000000000000000006a37DA5C996874BE'], // OUSD
      recipient: process.env.MPP_RECIPIENT as `0x${string}`,
      store: Store.memory(), // use a shared store in production
      testnet: true, // Tempo testnet (Moderato)
    }),
    // [!region stripe-method]
    stripe.spt({
      client: stripeClient,
      currency: 'usd',
      decimals: 2,
      networkId: process.env.STRIPE_NETWORK_ID!,
      paymentMethodTypes: ['card'],
    }),
    // [!endregion stripe-method]
  ],
  secretKey: process.env.MPP_SECRET_KEY,
})

const app = new Hono()

app.get('/free', (c) => c.json({ data: 'free content' }))

app.get(
  '/resource',
  // [!region price]
  mppx.charge({ amount: '1' }), // $1.00: 1 OUSD or 1 USD by card
  // [!endregion price]
  (c) => c.json({ data: 'paid content' }),
)

serve({ fetch: app.fetch, port: 3000 })
console.log('Listening on http://localhost:3000')
