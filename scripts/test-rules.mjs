import { build } from 'esbuild'
import { tmpdir } from 'node:os'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
const mode = process.argv[2]
const balance = mode === 'balance' || mode === 'mastery'
if (balance) process.argv.splice(2, 1)
const dir = await mkdtemp(join(tmpdir(), 'mage-rules-'))
try {
  const out = join(dir, 'rules.mjs')
  await build({
    entryPoints: [
      mode === 'mastery' ? 'tests/mastery.ts' : balance ? 'tests/expedition.ts' : 'tests/rules.ts',
    ],
    platform: 'node',
    bundle: true,
    format: 'esm',
    outfile: out,
  })
  await import(pathToFileURL(out).href)
} finally {
  await rm(dir, { recursive: true, force: true })
}
