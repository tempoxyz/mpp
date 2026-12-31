import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { Mppx, tempo } from 'mppx/hono'
import { Proxy, Service } from 'mppx/proxy'
import { Mppx as MppxServer, Store } from 'mppx/server'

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

const proxy = Proxy.create({
  services: [
    Service.from('weather', {
      baseUrl: 'https://api.open-meteo.com',
      routes: {
        'GET /v1/forecast': MppxServer.create({
          methods: mppx.methods,
          secretKey: process.env.MPP_SECRET_KEY,
        }).charge({ amount: '0.1' }),
      },
    }),
  ],
})

const app = new Hono()

app.get('/free', (c) => c.json({ data: 'free content' }))

app.all('/weather/*', (c) => proxy.fetch(c.req.raw))

app.get(
  '/resource',
  mppx.charge({ amount: '0.1' }), // 0.10 OUSD per request
  (c) => c.json({ data: 'paid content' }),
)

serve({ fetch: app.fetch, port: 3000 })
console.log('Listening on http://localhost:3000')
