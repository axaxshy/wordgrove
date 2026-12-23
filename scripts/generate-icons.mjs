import { readFileSync, writeFileSync } from 'node:fs'
import { Resvg, initWasm } from '@resvg/resvg-wasm'

await initWasm(readFileSync('node_modules/@resvg/resvg-wasm/index_bg.wasm'))
const svg = readFileSync('public/icons/icon.svg', 'utf8')

for (const [size, name] of [
  [192, 'pwa-192.png'],
  [512, 'pwa-512.png'],
  [512, 'pwa-maskable-512.png'],
  [180, 'apple-touch-icon.png'],
]) {
  const source = name === 'pwa-maskable-512.png' ? svg.replace('rx="112"', 'rx="0"') : svg
  const resvg = new Resvg(source, { fitTo: { mode: 'width', value: size } })
  writeFileSync(`public/icons/${name}`, resvg.render().asPng())
}

// A tiny PNG-in-ICO wrapper keeps Chrome's automatic /favicon.ico request local.
const faviconPng = new Resvg(svg, { fitTo: { mode: 'width', value: 32 } }).render().asPng()
const ico = Buffer.alloc(22)
ico.writeUInt16LE(0, 0)
ico.writeUInt16LE(1, 2)
ico.writeUInt16LE(1, 4)
ico.writeUInt8(32, 6)
ico.writeUInt8(32, 7)
ico.writeUInt8(0, 8)
ico.writeUInt8(0, 9)
ico.writeUInt16LE(1, 10)
ico.writeUInt16LE(32, 12)
ico.writeUInt32LE(faviconPng.length, 14)
ico.writeUInt32LE(22, 18)
writeFileSync('public/favicon.ico', Buffer.concat([ico, Buffer.from(faviconPng)]))
console.log('Generated PWA and Apple touch icons')
