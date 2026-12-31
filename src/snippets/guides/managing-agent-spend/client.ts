import { Mppx, tempo } from 'mppx/client'
import { privateKeyToAccount } from 'viem/accounts'

const account = privateKeyToAccount(process.env.MPP_PRIVATE_KEY as `0x${string}`)

const mppx = Mppx.create({
  methods: [
    tempo.charge({
      account,
      currencies: ['0x20c0000000000000000000006a37DA5C996874BE'], // OUSD
      decimals: 6,
      expectedRecipients: [process.env.MPP_RECIPIENT as `0x${string}`],
      maxAmount: process.env.MPP_MAX_AMOUNT ?? '0.05',
    }),
  ],
  polyfill: false,
})

const url = process.argv[2] ?? 'http://localhost:3000/resource'
const response = await mppx.fetch(url)
console.log(response.status, await response.text())
