import { serve } from '@hono/node-server'
import { Hono } from 'hono'
// [!region stripe-method]
import { Mppx, stripe } from 'mppx/hono'
import Stripe from 'stripe'
// [!endregion stripe-method]

const mppx = Mppx.create({
  methods: [
    // [!region stripe-method]
    stripe.spt({
      client: new Stripe(process.env.STRIPE_SECRET_KEY!),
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
  mppx.charge({ amount: '1', currency: 'usd', decimals: 2 }), // $1.00 per request
  // [!endregion price]
  (c) => c.json({ data: 'paid content' }),
)

// [!region create-spt]
app.post('/create-spt', async (c) => {
  const { paymentMethod } = await c.req.json()
  const res = await fetch('https://api.stripe.com/v1/test_helpers/shared_payment/granted_tokens', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${process.env.STRIPE_SECRET_KEY}:`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      payment_method: paymentMethod,
      'usage_limits[currency]': 'usd',
      'usage_limits[max_amount]': '100',
      'usage_limits[expires_at]': String(Math.floor(Date.now() / 1000) + 300),
    }),
  })
  if (!res.ok) return c.json({ error: 'Failed to create SPT' }, 400)
  return c.json({ spt: (await res.json()).id })
})
// [!endregion create-spt]

serve({ fetch: app.fetch, port: 3000 })
console.log('Listening on http://localhost:3000')
