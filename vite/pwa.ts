import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'

const publicFiles = ['manifest.webmanifest', 'moon.svg']

async function listAssets(directory: string, path: string): Promise<string[]> {
  const entries = await readdir(resolve(directory, path), { withFileTypes: true })
  const files = await Promise.all(entries.map((entry) => {
    const child = `${path}/${entry.name}`
    return entry.isDirectory() ? listAssets(directory, child) : child
  }))
  return files.flat()
}

export function lunaPwa(): Plugin {
  let config: ResolvedConfig

  return {
    name: 'luna-pwa',
    apply: 'build',
    configResolved(resolved) {
      config = resolved
    },
    async writeBundle(output, bundle) {
      const directory = resolve(config.root, output.dir ?? config.build.outDir)
      const source = await readFile(resolve(config.root, 'src/pwa/service-worker.js'), 'utf8')
      const assets = [...new Set([
        'index.html',
        ...Object.keys(bundle).filter((name) => !/\.(?:map|mp3)$/i.test(name)),
        ...publicFiles,
        ...(await listAssets(directory, 'art')),
        ...(await listAssets(directory, 'cities')),
        ...(await listAssets(directory, 'icons')),
      ])].sort()

      const hash = createHash('sha256').update(source)
      const contents = await Promise.all(assets.map((path) => readFile(resolve(directory, path))))
      for (const [index, path] of assets.entries()) {
        hash.update(path).update('\0').update(contents[index]).update('\0')
      }
      const release = { version: hash.digest('hex').slice(0, 20), assets }

      await writeFile(resolve(directory, 'sw.js'), `const LUNA_RELEASE = ${JSON.stringify(release)};\n${source}`)
    },
  }
}
