import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..', '..')
const WEB_DIR = path.join(ROOT_DIR, 'web')
const OUT_JSON = path.join(__dirname, 'lighthouse_results.json')
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300))
  }
  throw new Error(`Preview server did not become ready at ${url}`)
}

function runCommand(cmd, args, cwd, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd,
      shell: true,
      env: { ...process.env, ...extraEnv },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (d) => {
      stdout += d.toString()
    })
    child.stderr.on('data', (d) => {
      stderr += d.toString()
    })
    child.on('exit', (code) => {
      if (code === 0) resolve({ stdout, stderr })
      else reject(new Error(`Command failed (${code}): ${cmd} ${args.join(' ')}\n${stderr}`))
    })
  })
}

async function main() {
  const preview = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
    cwd: WEB_DIR,
    shell: true,
    stdio: 'ignore',
  })

  try {
    await waitForServer('http://127.0.0.1:4173/')
    const routes = ['/', '/tour', '/tour/trekking-dinh-ban-co']
    const summary = []

    for (const route of routes) {
      const slug = route === '/' ? 'home' : route.replace(/^\/+/, '').replace(/[^a-z0-9]+/gi, '_')
      const outPath = path.join(__dirname, `.lh-${slug}.json`)
      await runCommand(
        'npx',
        [
          'lighthouse',
          `http://127.0.0.1:4173${route}`,
          '--output=json',
          `--output-path="${outPath}"`,
          '--only-categories=performance,seo,accessibility,best-practices',
          '--chrome-flags="--headless=new --no-sandbox --disable-gpu"',
          '--quiet',
        ],
        WEB_DIR,
        { CHROME_PATH: EDGE_PATH }
      )

      const report = JSON.parse(await fs.readFile(outPath, 'utf8'))
      await fs.rm(outPath, { force: true })

      const cats = report.categories || {}
      const audits = report.audits || {}
      summary.push({
        route,
        scores: {
          performance: Math.round((cats.performance?.score ?? 0) * 100),
          seo: Math.round((cats.seo?.score ?? 0) * 100),
          accessibility: Math.round((cats.accessibility?.score ?? 0) * 100),
          best_practices: Math.round((cats['best-practices']?.score ?? 0) * 100),
        },
        vitals: {
          fcp_ms: Math.round(audits['first-contentful-paint']?.numericValue ?? 0),
          lcp_ms: Math.round(audits['largest-contentful-paint']?.numericValue ?? 0),
          cls: Number((audits['cumulative-layout-shift']?.numericValue ?? 0).toFixed(4)),
          tbt_ms: Math.round(audits['total-blocking-time']?.numericValue ?? 0),
        },
      })
    }

    const payload = {
      timestamp: new Date().toISOString(),
      target: 'http://127.0.0.1:4173 (web/dist prerendered)',
      routes: summary,
    }
    await fs.writeFile(OUT_JSON, JSON.stringify(payload, null, 2), 'utf8')
    console.log(JSON.stringify(payload, null, 2))
  } finally {
    if (process.platform === 'win32' && preview.pid) {
      await runCommand('taskkill', ['/PID', String(preview.pid), '/T', '/F'], WEB_DIR).catch(() => {})
    } else {
      preview.kill('SIGTERM')
    }
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
