#!/usr/bin/env node
/**
 * Plotloom launcher: boots the `plotloom` dsh profile (base + web + Plotloom bundle)
 * with its own home directory, so Plotloom settings, providers and sessions never
 * mix with a plain DeepSeek Harness install.
 *
 * Usage: plotloom [project-folder] [--port <n>] [--no-open] [other web flags]
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { createInterface } from 'node:readline'
import { fileURLToPath, pathToFileURL } from 'node:url'

const MIN_NODE = [24, 22, 3]
const DEFAULT_PORT = '4270'

const [major, minor, patch] = process.versions.node.split('.').map(Number)
const nodeOk = major > MIN_NODE[0]
  || (major === MIN_NODE[0] && (minor > MIN_NODE[1] || (minor === MIN_NODE[1] && patch >= MIN_NODE[2])))
if (!nodeOk) {
  console.error(`plotloom: Node ${MIN_NODE.join('.')} or newer is needed; this is Node ${process.versions.node}.`)
  process.exit(1)
}

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const builtBin = join(repoRoot, 'apps/cli/lib/bin.js')
const sourceBin = join(repoRoot, 'apps/cli/src/bin.ts')

const args = process.argv.slice(2)
let projectDir
if (args.length > 0 && !args[0].startsWith('-')) {
  projectDir = resolve(args.shift())
  if (!existsSync(projectDir)) mkdirSync(projectDir, { recursive: true })
  if (!statSync(projectDir).isDirectory()) {
    console.error(`plotloom: ${projectDir} is not a folder.`)
    process.exit(1)
  }
}
if (!args.includes('--port')) args.push('--port', DEFAULT_PORT)

const env = { ...process.env }
env.DSH_HOME ??= join(homedir(), '.plotloom')
mkdirSync(env.DSH_HOME, { recursive: true })

const launch = existsSync(builtBin) && process.env.PLOTLOOM_FROM_SOURCE !== '1'
  ? [builtBin]
  : ['--import', pathToFileURL(createRequire(join(repoRoot, 'package.json')).resolve('tsx/esm')).href, sourceBin]

const child = spawn(process.execPath, [...launch, '--profile', 'plotloom', ...args], {
  cwd: projectDir ?? process.cwd(),
  env,
  stdio: ['inherit', 'pipe', 'pipe'],
})

/** Upstream log prefixes shown to the writer under the Plotloom name. */
const PREFIXES = [
  [/^dsh web: (https?:\/\/\S+)/, 'Plotloom is running. Open $1'],
  [/^dsh web:/, 'plotloom:'],
  [/^dsh:/, 'plotloom:'],
]
function relay(stream, target) {
  createInterface({ input: stream, crlfDelay: Infinity }).on('line', (line) => {
    const rule = PREFIXES.find(([pattern]) => pattern.test(line))
    target.write(`${rule === undefined ? line : line.replace(rule[0], rule[1])}\n`)
  })
}
relay(child.stdout, process.stdout)
relay(child.stderr, process.stderr)
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal))
child.on('exit', (code, signal) => process.exit(signal ? 1 : (code ?? 0)))
