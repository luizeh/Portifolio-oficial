/**
 * Tira o print de cada projeto do projetos.json e salva em imgs/projetos/<id>.webp.
 *
 * A janela tem a mesma proporção da moldura do portfólio (1920 × 914), então o
 * hero de cada site aparece inteiro e centralizado, sem recorte depois.
 *
 * Uso:
 *   node scripts/tirar-prints.mjs              todos os projetos com site
 *   node scripts/tirar-prints.mjs lzdev        só os ids informados
 *   node scripts/tirar-prints.mjs --faltando   só os que ainda não têm imagem
 *
 * Projetos sem "site" (ou com "print": false) ficam com a imagem colocada à mão.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { chromium } from 'playwright'

const LARGURA = 1920
const ALTURA = 914
const ESPERA_MS = 6000 // tempo para animações de entrada e fontes terminarem
const QUALIDADE = 0.82

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const projetos = JSON.parse(readFileSync(join(raiz, 'projetos.json'), 'utf8'))
const pasta = join(raiz, 'imgs', 'projetos')
mkdirSync(pasta, { recursive: true })

const args = process.argv.slice(2)
const soFaltando = args.includes('--faltando')
const ids = args.filter((a) => !a.startsWith('--'))

const desconhecidos = ids.filter((id) => !projetos.some((p) => p.id === id))
if (desconhecidos.length) {
  console.error(`Projeto não encontrado no projetos.json: ${desconhecidos.join(', ')}`)
  process.exit(1)
}

const alvos = projetos
  .map((p) => ({ ...p, url: p.print === false ? null : p.print || p.site, arquivo: join(pasta, `${p.id}.webp`) }))
  .filter((p) => (ids.length ? ids.includes(p.id) : true))
  .filter((p) => (soFaltando ? !existsSync(p.arquivo) : true))
  .filter((p) => {
    if (p.url) return true
    if (ids.includes(p.id) || !existsSync(p.arquivo)) {
      console.warn(`${p.nome}: sem "site" para fotografar — coloque a imagem à mão em imgs/projetos/${p.id}.webp`)
    }
    return false
  })

if (!alvos.length) {
  console.log('Nenhum print para tirar.')
  process.exit(0)
}

const navegador = await chromium.launch()
const contexto = await navegador.newContext({
  viewport: { width: LARGURA, height: ALTURA },
  deviceScaleFactor: 1,
  locale: 'pt-BR',
  timezoneId: 'America/Sao_Paulo',
  colorScheme: 'dark',
})
let falhas = 0

for (const p of alvos) {
  const pagina = await contexto.newPage()
  try {
    await pagina.goto(p.url, { waitUntil: 'load', timeout: 60_000 })
    await pagina.evaluate(() => document.fonts.ready)
    await pagina.waitForTimeout(ESPERA_MS)
    const png = await pagina.screenshot({ type: 'png' })

    // converte para WebP no próprio Chromium (sem dependência extra)
    const webp = await pagina.evaluate(
      async ([b64, q]) => {
        const img = new Image()
        img.src = `data:image/png;base64,${b64}`
        await img.decode()
        const c = document.createElement('canvas')
        c.width = img.naturalWidth
        c.height = img.naturalHeight
        c.getContext('2d').drawImage(img, 0, 0)
        return c.toDataURL('image/webp', q).split(',')[1]
      },
      [png.toString('base64'), QUALIDADE],
    )
    writeFileSync(p.arquivo, Buffer.from(webp, 'base64'))
    console.log(`✓ ${p.nome} → imgs/projetos/${p.id}.webp`)
  } catch (erro) {
    falhas++
    console.error(`✗ ${p.nome} (${p.url}): ${erro.message}`)
  } finally {
    await pagina.close()
  }
}

await navegador.close()
if (falhas) process.exit(1)
