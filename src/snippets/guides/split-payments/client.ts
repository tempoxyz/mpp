import { Mppx, tempo } from 'mppx/client'
import { privateKeyToAccount } from 'viem/accounts'

const account = privateKeyToAccount(process.env.MPP_PRIVATE_KEY as `0x${string}`)

const mppx = Mppx.create({
  methods: [
    tempo.charge({
      account,
      expectedRecipients: [process.env.MPP_RECIPIENT, process.env.PLATFORM] as `0x${string}`[],
    }),
  ],
  polyfill: false,
})

const url = process.argv[2] ?? 'http://localhost:3000/resource'
const response = await mppx.fetch(url)
console.log(response.status, await response.text())
