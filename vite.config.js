import { defineConfig } from 'vite'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Generate the offline file list after Vite writes the hashed game and worker bundles.
function offlineBuild() {
  return {
    name: 'solitaire-offline',
    apply: 'build',
    writeBundle({ dir }, bundle) {
      if (!bundle['index.html']) return
      const source = readFileSync('src/service-worker.js', 'utf8')
      const version = createHash('sha256').update(source)
      const files = readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter(file => file.isFile() && file.name !== 'sw.js' && file.name !== '.DS_Store')
        .map(file => join(file.parentPath, file.name).slice(dir.length + 1).replaceAll('\\', '/'))
        // Only the system reads the icons, while installing the app.
        .filter(file => !file.startsWith('icons/'))
        .sort()
      for (const file of files) version.update(file).update(readFileSync(join(dir, file)))
      // Hosts such as Cloudflare Pages redirect index.html to its folder, and browsers
      // reject a cached redirect for a navigation. Cache the page under the folder URL.
      const urls = files.map(file => file === 'index.html' ? './' : file)
      const worker = source.replace('__BUILD__', version.digest('hex').slice(0, 16))
        .replace('__FILES__', JSON.stringify(urls))
      writeFileSync(join(dir, 'sw.js'), worker)
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [offlineBuild()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/three/build/three.core')) return 'three-core'
          if (id.includes('/three/')) return 'three-renderer'
        },
      },
    },
  },
})
