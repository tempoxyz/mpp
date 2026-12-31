import { Mppx, tempo } from 'mppx/client'
import { createClient, http } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { zoneChain } from './zone.config'

const account = privateKeyToAccount(process.env.MPP_PRIVATE_KEY as `0x${string}`)

const zone = createClient({
  account,
  chain: zoneChain,
  transport: http(process.env.ZONE_RPC_URL, {
    fetchOptions: { headers: { 'X-Authorization-Token': process.env.ZONE_AUTH_TOKEN! } },
  }),
})

const mppx = Mppx.create({
  methods: [tempo.charge({ account, zone: { client: zone } })],
  polyfill: false,
})

const url = process.argv[2] ?? 'http://localhost:3000/resource'
const response = await mppx.fetch(url)
console.log(response.status, await response.text())
