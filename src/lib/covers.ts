interface Palette {
  variant: number
  bg: string
  ink: string
  accent: string
}

const PALETTES: Palette[] = [
  { variant: 0, bg: '#1e463b', ink: '#f1e8d6', accent: '#d7b26a' },
  { variant: 3, bg: '#a9532f', ink: '#f7ecdd', accent: '#f0c98a' },
  { variant: 2, bg: '#1c2b45', ink: '#e6ecf5', accent: '#8fb3d9' },
  { variant: 1, bg: '#d9cdb9', ink: '#2b2620', accent: '#a1482f' },
  { variant: 3, bg: '#e9e3d5', ink: '#24211c', accent: '#b4492f' },
  { variant: 0, bg: '#33302b', ink: '#e9e1d2', accent: '#c9a35f' },
  { variant: 1, bg: '#5b2f39', ink: '#f4e6d8', accent: '#d9a45f' },
  { variant: 2, bg: '#2f3a33', ink: '#e9e7dc', accent: '#b6c39a' },
  { variant: 3, bg: '#2b3a4a', ink: '#e8eef5', accent: '#88a9c4' },
]

function hashString(input: string): number {
  let hash = 0
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0
  }
  return Math.abs(hash)
}

export function paletteFor(seed: string): Palette {
  return PALETTES[hashString(seed) % PALETTES.length]
}

function shade(hex: string, amount: number): string {
  const value = hex.replace('#', '')
  const num = parseInt(value, 16)
  const r = Math.min(255, Math.max(0, ((num >> 16) & 255) + amount))
  const g = Math.min(255, Math.max(0, ((num >> 8) & 255) + amount))
  const b = Math.min(255, Math.max(0, (num & 255) + amount))
  return `rgb(${r}, ${g}, ${b})`
}

function serif(size: number, weight = 600): string {
  return `${weight} ${size}px "Songti SC", "Source Han Serif SC", "Noto Serif SC", "STSong", serif`
}

function sans(size: number, weight = 600): string {
  return `${weight} ${size}px "PingFang SC", "HarmonyOS Sans SC", "Noto Sans SC", sans-serif`
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = []
  let current = ''
  for (const char of text) {
    const next = current + char
    if (ctx.measureText(next).width > maxWidth && current) {
      lines.push(current)
      current = char
    } else {
      current = next
    }
  }
  if (current) lines.push(current)
  return lines
}

export async function makeTxtCover(title: string, author: string): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = 600
  canvas.height = 900
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('当前浏览器不支持 Canvas')

  const palette = paletteFor(title + author)
  const { bg, ink, accent, variant } = palette

  const gradient = ctx.createLinearGradient(0, 0, 600, 900)
  gradient.addColorStop(0, shade(bg, 12))
  gradient.addColorStop(1, shade(bg, -18))
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 600, 900)

  ctx.fillStyle = ink
  ctx.textBaseline = 'top'

  // 顶部标识
  ctx.globalAlpha = 0.72
  ctx.font = sans(18, 600)
  ctx.fillText('TXT', 52, 56)
  ctx.globalAlpha = 1

  ctx.strokeStyle = ink
  ctx.globalAlpha = 0.24
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(52, 96)
  ctx.lineTo(548, 96)
  ctx.stroke()
  ctx.globalAlpha = 1

  if (variant === 0) {
    // 竖排标题
    const size = title.length > 6 ? 54 : 72
    ctx.font = serif(size)
    ctx.textAlign = 'center'
    const chars = [...title]
    const lineHeight = size * 1.24
    const startY = 150
    chars.forEach((char, index) => {
      ctx.fillText(char, 470, startY + index * lineHeight)
    })
    ctx.globalAlpha = 0.72
    ctx.font = sans(18, 500)
    ctx.textAlign = 'left'
    ctx.fillText(author, 54, 800)
    ctx.globalAlpha = 1
  } else if (variant === 1) {
    // 居中排版
    ctx.textAlign = 'center'
    ctx.font = serif(58)
    const lines = wrapLines(ctx, title, 420)
    const total = lines.length * 82
    lines.forEach((line, index) => {
      ctx.fillText(line, 300, 380 - total / 2 + index * 82)
    })
    ctx.fillStyle = accent
    ctx.fillRect(276, 600, 48, 4)
    ctx.fillStyle = ink
    ctx.globalAlpha = 0.72
    ctx.font = sans(18, 500)
    ctx.fillText(author, 300, 800)
    ctx.globalAlpha = 1
  } else if (variant === 2) {
    // 大字水印
    ctx.globalAlpha = 0.2
    ctx.font = serif(300)
    ctx.fillStyle = accent
    ctx.textAlign = 'left'
    ctx.fillText([...title][0] ?? '书', 330, 40)
    ctx.globalAlpha = 1
    ctx.fillStyle = ink
    ctx.font = serif(52)
    const lines = wrapLines(ctx, title, 440)
    lines.forEach((line, index) => {
      ctx.fillText(line, 54, 590 + index * 70)
    })
    ctx.globalAlpha = 0.72
    ctx.font = sans(18, 500)
    ctx.fillText(author, 54, 800)
    ctx.globalAlpha = 1
  } else {
    // 框线极简
    ctx.strokeStyle = ink
    ctx.globalAlpha = 0.22
    ctx.lineWidth = 2
    ctx.strokeRect(28, 28, 544, 844)
    ctx.globalAlpha = 1
    ctx.fillStyle = accent
    ctx.fillRect(500, 60, 36, 36)
    ctx.fillStyle = ink
    ctx.font = serif(54)
    const lines = wrapLines(ctx, title, 420)
    lines.forEach((line, index) => {
      ctx.fillText(line, 56, 610 + index * 74)
    })
    ctx.globalAlpha = 0.72
    ctx.font = sans(18, 500)
    ctx.fillText(author, 56, 800)
    ctx.globalAlpha = 1
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('封面生成失败'))
    }, 'image/png')
  })
}
