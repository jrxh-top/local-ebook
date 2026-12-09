import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const source = path.join(root, 'node_modules', 'pdfjs-dist')
const target = path.join(root, 'public')

for (const dir of ['cmaps', 'standard_fonts']) {
  const from = path.join(source, dir)
  const to = path.join(target, dir)
  if (!fs.existsSync(from)) {
    console.warn(`skip ${dir}: not found`)
    continue
  }
  fs.rmSync(to, { recursive: true, force: true })
  fs.cpSync(from, to, { recursive: true })
  console.log(`copied ${dir}`)
}
