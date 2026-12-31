import { Mppx, stripe } from 'mppx/client'


const mppx = Mppx.create({
  methods: [
    stripe({
      createToken: async ({ paymentMethod }) => {
        const res = await fetch('http://localhost:3000/create-spt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paymentMethod }),
        })
        return (await res.json()).spt
      },
      paymentMethod: 'pm_card_visa',
    }),
  ],
  polyfill: false,
})

const url = process.argv[2] ?? 'http://localhost:3000/resource'
const response = await mppx.fetch(url)
console.log(response.status, await response.text())
