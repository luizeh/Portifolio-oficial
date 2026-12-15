/**
 * Gera os cards da seção de projetos do index.html a partir do projetos.json.
 *
 * Substitui tudo entre os comentários PROJETOS:INICIO e PROJETOS:FIM.
 * Uso: node scripts/gerar-projetos.mjs
 *
 * Campos de cada projeto no projetos.json:
 *   id           nome do arquivo do print: imgs/projetos/<id>.webp
 *   nome, tipo   título e subtítulo do card
 *   descricao    texto; links no formato [texto](https://...)
 *   tags         lista de tecnologias
 *   site         (opcional) botão "Acessar site" e endereço do print automático
 *   repositorio  (opcional) botão "Acessar repositório"
 *   print        (opcional) outro endereço para o print, ou false para nunca tirar print
 *   alt          (opcional) texto alternativo da imagem
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const projetos = JSON.parse(readFileSync(join(raiz, 'projetos.json'), 'utf8'))
const caminhoHtml = join(raiz, 'index.html')
const html = readFileSync(caminhoHtml, 'utf8')

const INICIO = '<!-- PROJETOS:INICIO'
const FIM = '<!-- PROJETOS:FIM -->'

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const IND = '                      '
const botao = (href, classe, conteudo) =>
  `${IND}<a\n${IND}  href="${esc(href)}"\n${IND}  target="_blank"\n${IND}  rel="noopener noreferrer"\n${IND}  class="${classe}"\n${IND}  >${conteudo}</a\n${IND}>`

// escapa o texto e transforma [texto](url) em link
const descricao = (texto) =>
  esc(texto).replace(
    /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
    (_, t, u) => `<a class="linkprojeto" href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`,
  )

const semProtocolo = (url) => url.replace(/^https?:\/\//, '').replace(/\/$/, '')

const ids = new Set()
const cards = projetos.map((p, i) => {
  for (const campo of ['id', 'nome', 'tipo', 'descricao']) {
    if (!p[campo]) throw new Error(`Projeto ${i + 1} (${p.nome || p.id || '?'}) sem o campo "${campo}"`)
  }
  if (ids.has(p.id)) throw new Error(`id repetido no projetos.json: ${p.id}`)
  ids.add(p.id)
  if (!p.site && !p.repositorio) throw new Error(`${p.nome}: informe "site" e/ou "repositorio"`)

  const imagem = `imgs/projetos/${p.id}.webp`
  if (!existsSync(join(raiz, imagem))) console.warn(`Aviso: ${imagem} não existe ainda (rode os prints).`)

  const botoes = []
  if (p.site) {
    botoes.push(botao(p.site, 'botao botao-primario',
      'Acessar site <i class="fas fa-arrow-up-right-from-square" aria-hidden="true"></i>'))
  }
  if (p.repositorio) {
    botoes.push(botao(p.repositorio, 'botao botao-contorno',
      '<i class="fab fa-github" aria-hidden="true"></i> Acessar repositório'))
  }

  return `              <article class="projeto${i === 0 ? ' ativo' : ''}" aria-roledescription="slide" aria-label="${esc(p.nome)}">
                <div class="projeto-midia">
                  <div class="navegador">
                    <span class="navegador-pontos"><span></span><span></span><span></span></span>
                    <span class="navegador-url">${esc(semProtocolo(p.site || p.repositorio))}</span>
                  </div>
                  <img
                    src="${imagem}"
                    alt="${esc(p.alt || `Captura de tela do site ${p.nome}`)}"
                    width="1920"
                    height="914"
                    loading="lazy"
                  />
                </div>
                <div class="projeto-info">
                  <div class="projeto-titulo">
                    <h3>${esc(p.nome)}</h3>
                    <p class="projeto-tipo">${esc(p.tipo)}</p>
                  </div>
                  <p class="projeto-descricao">
                    ${descricao(p.descricao)}
                  </p>
                  <div class="projeto-lado">
                    <ul class="tags" aria-label="Tecnologias usadas">
${(p.tags || []).map((t) => `                      <li>${esc(t)}</li>`).join('\n')}
                    </ul>
                    <div class="projeto-botoes">
${botoes.join('\n')}
                    </div>
                  </div>
                </div>
              </article>`
})

const a = html.indexOf(INICIO)
const b = html.indexOf(FIM)
if (a < 0 || b < a) throw new Error('Não achei os marcadores PROJETOS:INICIO / PROJETOS:FIM no index.html')
const fimDoInicio = html.indexOf('-->', a) + 3

let bloco = `\n${cards.join('\n\n')}\n              `
if (html.includes('\r\n')) bloco = bloco.replace(/\r?\n/g, '\r\n')

const novo = html.slice(0, fimDoInicio) + bloco + html.slice(b)
if (novo === html) {
  console.log('index.html já está em dia.')
} else {
  writeFileSync(caminhoHtml, novo)
  console.log(`index.html atualizado com ${projetos.length} projetos.`)
}
