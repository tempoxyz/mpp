import { tempo } from 'mppx/client'
import { privateKeyToAccount } from 'viem/accounts'

const account = privateKeyToAccount(process.env.MPP_PRIVATE_KEY as `0x${string}`)

const session = tempo.session.manager({ account, maxDeposit: '1' })

const url = process.argv[2] ?? 'http://localhost:3000/session'
const response = await session.fetch(url)
console.log(response.status, await response.text())
const receipt = await session.close()
console.log('spent', receipt?.spent)
