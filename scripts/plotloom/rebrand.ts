/**
 * Plotloom product-name rewrite over upstream UI copy.
 *
 * Rewrites the upstream product names ("DeepSeek Harness", "DSH", "Harness",
 * "HARNESS") to Plotloom inside string literals of client locale modules, and
 * applies the fixed copy edits in `COPY_EDITS`. Code, comments, identifiers and
 * environment variable names (`DSH_HOME`) are left untouched; "DeepSeek" alone
 * names the model provider and stays.
 *
 * Usage (Node >= 24, run from the repository root):
 *   node scripts/plotloom/rebrand.ts          rewrite files in place
 *   node scripts/plotloom/rebrand.ts --check  list remaining upstream names; exit 1 if any
 *
 * After an upstream merge, take the upstream side of a conflicting locale file
 * and rerun this script.
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = join(import.meta.dirname, '..', '..')
/**
 * Client packages the Plotloom profile loads and shows. Packages that Plotloom
 * disables (plugin manager, Creator drafts, schedule, connectors, experimental
 * panels) keep upstream copy, so their upstream files and tests stay unchanged.
 */
const SEARCH_ROOTS = [
  'packages/client/locale',
  'packages/client/remote-connection',
  'packages/client/ui-agent-preset',
  'packages/client/ui-conversation',
  'packages/client/ui-model-selection',
  'packages/client/ui-settings-account',
  'packages/client/ui-settings-models',
  'packages/client/ui-shortcuts',
  'packages/client/ui-sidebar-browser',
  'packages/client/ui-sidebar-documentpreview',
]
const SKIP_DIRS = new Set(['node_modules', 'lib', 'tests', 'dist', '.turbo'])

/** Product-name rewrites applied inside string literals, in order. */
const NAME_RULES: Array<[RegExp, string]> = [
  [/DeepSeek Harness/g, 'Plotloom'],
  [/\bHARNESS\b/g, 'PLOTLOOM'],
  [/\bDSH\b/g, 'Plotloom'],
  [/\bHarness\b/g, 'Plotloom'],
]

/**
 * Line rules applied before `NAME_RULES`: file, line selector, upstream text,
 * replacement. The signed-out account copy names the DeepSeek platform account,
 * which Plotloom does not own, so it names DeepSeek instead of the app.
 */
const LINE_RULES: Array<[string, RegExp, RegExp, string]> = [
  ['packages/client/ui-settings-account/src/client/locales.ts',
    /settingsSignedOut(Title|Description)['"]?\s*:/, /DeepSeek Harness/g, 'DeepSeek'],
]

/** Exact copy edits: file, upstream text, Plotloom text. Each upstream text must occur exactly once. */
const COPY_EDITS: Array<[string, string, string]> = [
  ['packages/client/ui-agent-preset/src/client/locales.ts',
    "sectionIntro: 'Choose the agent’s tools and how it works. Use Standard mode for everyday tasks, or Creator mode to add capabilities to Plotloom.',",
    "sectionIntro: 'Choose the agent’s tools and how it works. Each writing mode, such as Novel and story, sets the skills and tools the agent uses for that kind of work.',"],
  ['packages/client/ui-settings-account/src/client/locales.ts',
    "loginDescription: 'Sign in to your DeepSeek account or add an API Key to get started. Your projects and files are stored locally.',",
    "loginDescription: 'Sign in to your DeepSeek account or add a DeepSeek API key to start writing. To use another AI provider, close this and open Settings → Models. Your stories and files stay on this computer.',"],
  ['packages/client/ui-conversation/src/client/locales.ts',
    "'hero.preview': 'Preview',", "'hero.preview': 'Beta',"],
  ['packages/client/ui-conversation/src/client/locales.ts',
    "'placeholder.hero': 'Describe what you want to build, / commands, @ files or sessions',",
    "'placeholder.hero': 'Describe your story, chapter or idea, / commands, @ files or sessions',"],
]

/** Plotloom mark inlined into the standalone login page (copy of packages/plotloom/ui-brand/assets/plotloom-mark.svg). */
const LOGIN_MARK = '<svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">'
  + '<rect width="32" height="32" rx="8" fill="#2E2A6B"/><path d="M10 7H14V21L12 26L10 21Z" fill="#FBF8F3"/>'
  + '<path d="M12 20.4V24" stroke="#2E2A6B" stroke-width="1" stroke-linecap="round"/><circle cx="12" cy="19.6" r="0.9" fill="#2E2A6B"/>'
  + '<path d="M14 8.75H18.5A5.25 5.25 0 0 1 18.5 19.25H14" stroke="#FBF8F3" stroke-width="3.5"/>'
  + '<path d="M15.2 12.6H20.8M15.2 15.4H20.8" stroke="#F2A93B" stroke-width="1.5" stroke-linecap="round"/></svg>'

/** Whole-file rewrites outside locale modules (web app shell). */
const SHELL_FILES: Array<[string, Array<[RegExp, string]>]> = [
  ['packages/client/remote-connection/src/login-page.ts', [
    [/background:light-dark\(#fafafa,#171717\);color:light-dark\(#222,#eee\)/, 'background:light-dark(#fbf8f3,#14110f);color:light-dark(#14110f,#f4efe6)'],
    [/background:light-dark\(#fff,#232324\)/, 'background:light-dark(#fffdf9,#1e1a17)'],
    [/body\[data-qr-pending\]\{background:light-dark\(#fff,#171717\)\}/, 'body[data-qr-pending]{background:light-dark(#fbf8f3,#14110f)}'],
    [/button\{cursor:pointer;font-weight:500;color:light-dark\(#fff,#222\);background:light-dark\(#222,#eee\);border:0\}/, 'button{cursor:pointer;font-weight:500;color:light-dark(#fbf8f3,#14110f);background:light-dark(#2e2a6b,#c9c4f7);border:0}'],
    [/button:focus-visible,a:focus-visible\{outline:2px solid currentColor;/, 'button:focus-visible,a:focus-visible{outline:2px solid #f2a93b;'],
    [/button:not\(:disabled\):hover\{background:light-dark\(#3c3c3d,#d4d4d4\)\}/, 'button:not(:disabled):hover{background:light-dark(#3b3685,#dcd8fa)}'],
    [/<main class="page"><section id="auth-card"/, `<main class="page"><div class="plotloom-brand">${LOGIN_MARK}<span>Plotloom</span></div><section id="auth-card"`],
    [/(?<!\.plotloom-brand\{display:none\})\.wordmark\{font-size/, ".page:has(.plotloom-brand){flex-direction:column}.plotloom-brand{display:flex;align-items:center;gap:10px;margin:0 0 20px;font-family:Georgia,'Noto Serif Devanagari',serif;font-size:22px;font-weight:600;color:light-dark(#14110f,#f4efe6)}body[data-qr-pending] .plotloom-brand{display:none}.wordmark{font-size"],
  ]],
  ['apps/web/index.html', [
    [/<title>[^<]*<\/title>/, '<title>Plotloom</title>'],
    [/(name="apple-mobile-web-app-title" content=")[^"]*"/, '$1Plotloom"'],
  ]],
  ['apps/web/public/manifest.webmanifest', [
    [/"name": "[^"]*"/, '"name": "Plotloom"'],
    [/"short_name": "[^"]*"/, '"short_name": "Plotloom"'],
    [/"theme_color": "[^"]*"/, '"theme_color": "#2E2A6B"'],
    [/"background_color": "[^"]*"/, '"background_color": "#FBF8F3"'],
  ]],
]

/**
 * Locale modules left as upstream. The Desktop onboarding mounts only in the
 * Desktop app, which Plotloom does not ship, and its copy describes DeepSeek
 * platform credits that a product-name swap would misattribute to Plotloom.
 */
const EXCLUDED = new Set([
  'packages/client/ui-settings-account/src/client/locales/onboarding.ts',
])

function isLocaleModule(name: string, path: string): boolean {
  if (!name.endsWith('.ts') || EXCLUDED.has(relative(ROOT, path))) return false
  return name === 'locales.ts' || name.endsWith('-locales.ts') || /\/locales\/[^/]+\.ts$/.test(path)
}

function* walk(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue
    const path = join(dir, name)
    if (statSync(path).isDirectory()) yield* walk(path)
    else if (isLocaleModule(name, path)) yield path
  }
}

/** Split TypeScript source into string-literal and other spans; comments and code are "other". */
function mapStrings(source: string, map: (literal: string) => string): string {
  let out = ''
  let i = 0
  while (i < source.length) {
    const c = source.charAt(i)
    const next = source[i + 1]
    if (c === '/' && next === '/') {
      const end = source.indexOf('\n', i)
      const stop = end === -1 ? source.length : end
      out += source.slice(i, stop)
      i = stop
    } else if (c === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2)
      const stop = end === -1 ? source.length : end + 2
      out += source.slice(i, stop)
      i = stop
    } else if (c === "'" || c === '"' || c === '`') {
      let j = i + 1
      while (j < source.length && source[j] !== c) j += source[j] === '\\' ? 2 : 1
      out += map(source.slice(i, j + 1))
      i = j + 1
    } else {
      out += c
      i += 1
    }
  }
  return out
}

/** Attribution stays verbatim: Plotloom credits the upstream project by name. */
const ATTRIBUTION = /open-source DeepSeek Harness/

function rewriteNames(literal: string): string {
  if (ATTRIBUTION.test(literal)) return literal
  let result = literal
  for (const [pattern, replacement] of NAME_RULES) result = result.replace(pattern, replacement)
  return result
}

const check = process.argv.includes('--check')
const findings: string[] = []
let changed = 0

const files = SEARCH_ROOTS.flatMap(root => [...walk(join(ROOT, root))])
for (const file of files) {
  const rel = relative(ROOT, file)
  const source = readFileSync(file, 'utf8')
  let next = source
  for (const [target, selector, pattern, replacement] of LINE_RULES) {
    if (target !== rel) continue
    next = next.split('\n').map(line => selector.test(line) ? line.replace(pattern, replacement) : line).join('\n')
  }
  next = mapStrings(next, rewriteNames)
  for (const [target, from, to] of COPY_EDITS) {
    if (target !== rel) continue
    if (next.includes(to)) continue
    const count = next.split(from).length - 1
    if (count !== 1) throw new Error(`rebrand: ${rel}: expected one occurrence of ${from}, found ${count}`)
    next = next.replace(from, to)
  }
  if (next === source) continue
  if (check) {
    const before = source.split('\n')
    const after = next.split('\n')
    before.forEach((line, index) => { if (line !== after[index]) findings.push(`${rel}:${index + 1}: ${line.trim().slice(0, 140)}`) })
  } else {
    writeFileSync(file, next)
    changed += 1
  }
}

for (const [rel, rules] of SHELL_FILES) {
  const file = join(ROOT, rel)
  const source = readFileSync(file, 'utf8')
  let next = source
  for (const [pattern, replacement] of rules) {
    if (!pattern.test(next)) {
      if (next.includes(replacement.replace('$1', ''))) continue
      throw new Error(`rebrand: ${rel}: pattern ${pattern} did not match`)
    }
    next = next.replace(pattern, replacement)
  }
  if (next === source) continue
  if (check) findings.push(`${rel}: upstream shell values`)
  else { writeFileSync(file, next); changed += 1 }
}

if (check) {
  for (const line of findings) console.log(line)
  console.log(`rebrand --check: ${findings.length} upstream product-name line(s) left`)
  process.exitCode = findings.length === 0 ? 0 : 1
} else {
  console.log(`rebrand: rewrote ${changed} file(s)`)
}
