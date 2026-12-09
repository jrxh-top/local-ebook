import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const OUT_DIR = path.join(process.cwd(), 'public', 'icons')

/* ---------------- PNG 编码 ---------------- */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buffer) {
  let crc = 0xffffffff
  for (let i = 0; i < buffer.length; i++) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii')
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0)
  return Buffer.concat([length, typeBuffer, data, crc])
}

function encodePng(width, height, rgba) {
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(
      raw,
      y * (stride + 1) + 1,
    )
  }
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

/* ---------------- 图形 ---------------- */
const CREAM = [241, 232, 214]
const GOLD = [215, 178, 106]

function inPolygon(x, y, points) {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i]
    const [xj, yj] = points[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function mix(a, b, t) {
  return a + (b - a) * t
}

function drawIcon(size, { maskable = false } = {}) {
  const scale = maskable ? 0.78 : 1
  const offset = (1 - scale) / 2
  const project = (x, y) => [(offset + x * scale), (offset + y * scale)]

  const shapes = {
    left: [
      [0.5, 0.345],
      [0.19, 0.4],
      [0.19, 0.7],
      [0.5, 0.645],
    ].map(([x, y]) => project(x, y)),
    right: [
      [0.5, 0.345],
      [0.81, 0.4],
      [0.81, 0.7],
      [0.5, 0.645],
    ].map(([x, y]) => project(x, y)),
    ribbon: [
      [0.474, 0.235],
      [0.526, 0.235],
      [0.526, 0.385],
      [0.5, 0.352],
      [0.474, 0.385],
    ].map(([x, y]) => project(x, y)),
  }

  const SS = 3
  const big = size * SS
  const rgba = new Uint8ClampedArray(size * size * 4)

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0
      let g = 0
      let b = 0
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = (px * SS + sx + 0.5) / big
          const y = (py * SS + sy + 0.5) / big
          let color
          if (inPolygon(x, y, shapes.ribbon)) {
            color = GOLD
          } else if (inPolygon(x, y, shapes.left) || inPolygon(x, y, shapes.right)) {
            color = CREAM
          } else {
            const t = (y + x * 0.3) / 1.3
            color = [
              mix(30, 18, t),
              mix(70, 42, t),
              mix(59, 36, t),
            ]
          }
          r += color[0]
          g += color[1]
          b += color[2]
        }
      }
      const total = SS * SS
      const index = (py * size + px) * 4
      rgba[index] = Math.round(r / total)
      rgba[index + 1] = Math.round(g / total)
      rgba[index + 2] = Math.round(b / total)
      rgba[index + 3] = 255
    }
  }

  return encodePng(size, size, rgba)
}

fs.mkdirSync(OUT_DIR, { recursive: true })
const targets = [
  ['icon-192.png', 192, {}],
  ['icon-512.png', 512, {}],
  ['maskable-512.png', 512, { maskable: true }],
  ['apple-touch-icon.png', 180, {}],
  ['favicon-64.png', 64, {}],
]

for (const [name, size, options] of targets) {
  fs.writeFileSync(path.join(OUT_DIR, name), drawIcon(size, options))
  console.log('generated', name)
}
