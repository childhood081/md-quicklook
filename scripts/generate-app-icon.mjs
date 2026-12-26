import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const output = resolve('src-tauri/target/brand')
const icons = resolve('src-tauri/icons')
const source = 'src/assets/brand.svg'
mkdirSync(output, { recursive: true })
function icon(input, ...args) {
  execFileSync(process.execPath, ['node_modules/@tauri-apps/cli/tauri.js', 'icon', input, '--output', output, ...args], { stdio: 'inherit' })
}
// iOS masks the full-bleed artwork itself. Only desktop files have transparent corners.
icon(source, '--png', '1024')
copyFileSync(resolve(output, '1024x1024.png'), resolve(icons, 'app-icon-source.png'))
const desktop = resolve(output, 'desktop.svg')
writeFileSync(desktop, readFileSync(source, 'utf8').replace('<rect ', '<rect rx="220" '))
icon(desktop)
for (const name of readdirSync(icons)) {
  if (name !== 'app-icon-source.png' && /\.(ico|icns|png)$/.test(name)) {
    copyFileSync(resolve(output, name), resolve(icons, name))
  }
}
