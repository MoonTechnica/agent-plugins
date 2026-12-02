import { copyFile, mkdir, readFile, realpath, stat, writeFile } from 'node:fs/promises'
import { existsSync, realpathSync } from 'node:fs'
import { basename, dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const rendererPath = fileURLToPath(new URL('./comic-renderer.generated.js', import.meta.url))
const asset = (name) => readFile(new URL(`../assets/${name}`, import.meta.url), 'utf8')

export function spreads(count, start) {
  const result = []
  for (let index = 1; index <= count;) {
    const pair = index < count && (index !== 1 || start === 'right')
    result.push(pair ? [index, index + 1] : [index])
    index += pair ? 2 : 1
  }
  return result
}

const isSharedPanel = (panel) => ['partial-spread', 'full-spread'].includes(panel.technique)

export function generationUnits(groups) {
  const pages = []
  const spreads = []
  for (const group of groups) {
    const spreadName = group.pages.length === 2 ? `spread-${group.pages.join('-')}` : undefined
    const shared = spreadName && group.panels.some(isSharedPanel)
    for (const number of group.pages) {
      const name = `page-${number}`
      pages.push({
        name, scope: 'page', pages: [number], width: 800, height: 1100,
        panelIds: group.panels.filter((panel) => Number(panel.page) === number || isSharedPanel(panel)).map((panel) => panel.panel),
        recommendedUnit: shared ? spreadName : name,
      })
    }
    if (spreadName) spreads.push({
      name: spreadName, scope: 'spread', pages: group.pages, width: 1600, height: 1100,
      panelIds: group.panels.map((panel) => panel.panel), recommendedUnit: spreadName,
    })
  }
  return [...pages, ...spreads].map((unit) => ({ ...unit, rough: `${unit.name}.png`, art: `${unit.name}-art.png` }))
}

async function bundleReferences(input, directory, assets) {
  const sourceDirectory = await realpath(dirname(resolve(input)))
  for (const [index, reference] of assets.entries()) {
    if (!reference.source || /^[a-z][a-z\d+.-]*:/i.test(reference.source)) continue
    const source = await realpath(resolve(sourceDirectory, reference.source)).catch(() => undefined)
    if (!source) continue
    const path = relative(sourceDirectory, source)
    if (!path || isAbsolute(path) || path === '..' || path.startsWith(`..${sep}`) || !(await stat(source)).isFile()) continue
    const target = `references/${index + 1}-${basename(source)}`
    await mkdir(resolve(directory, 'references'), { recursive: true })
    if (source !== resolve(directory, target)) await copyFile(source, resolve(directory, target))
    reference.exportPath = target
  }
}

async function build(input, output) {
  const [source, css, reader] = await Promise.all([
    readFile(input, 'utf8'), asset('paper.css'), asset('reader.js'),
  ])
  let standalone = source
    .replace('<!-- comic:styles -->', () => `<style>${css}</style>`)
    .replace('<!-- comic:reader -->', () => `<script type="module">${reader}</script>`)
  if (source.includes('<!-- comic:balloons -->')) {
    const [renderer, license] = await Promise.all([
      readFile(rendererPath, 'utf8'),
      readFile(new URL('./fflate-LICENSE.txt', import.meta.url), 'utf8'),
    ])
    standalone = standalone.replace('<!-- comic:balloons -->', () => `<script>
/* ${license} */
${renderer.replace(/<\/script/gi, '<\\/script')}
const comicBalloonStyles = document.createElement('style')
comicBalloonStyles.textContent = globalThis.comicBalloonLettering
document.head.append(comicBalloonStyles)
// The paged reader renders its visible copies after each navigation.
if (!document.getElementById('comic-reader')) globalThis.renderComicDocumentBalloons(document)
</script>`)
  }
  await writeFile(output, standalone)
}

async function launchBrowser() {
  const { createRequire } = await import('node:module')
  const repoPackage = resolve('frontend/package.json')
  const { chromium } = createRequire(existsSync(repoPackage) ? repoPackage : import.meta.url)('playwright-core')
  const macChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  return chromium.launch({
    executablePath: process.env.COMIC_CHROME || (existsSync(macChrome) ? macChrome : undefined),
  })
}


async function runWorkflow(action, input, target, output) {
  const html = await readFile(input, 'utf8')
  const browser = await launchBrowser()
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 })
    // A loopback origin enables the Web Crypto API used by the shared EPUB renderer.
    // Fulfill it locally in Playwright and block every other request.
    const origin = 'http://localhost/comic-renderer'
    await page.route('**/*', (route) =>
      route.request().url() === origin
        ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8">' })
        : route.abort())
    await page.goto(origin)
    await page.addScriptTag({ path: rendererPath })
    const result = await page.evaluate(({ html, action, target }) =>
      globalThis.prepareComic(html, action, target), { html, action, target })

    if (result.data) {
      const bytes = Buffer.from(result.data.slice(result.data.indexOf(',') + 1), 'base64')
      if (action === 'reference') {
        await writeFile(`${output}.png`, bytes)
        await writeFile(`${output}.json`, JSON.stringify(result.metadata, null, 2) + '\n')
      } else {
        await writeFile(output, bytes)
      }
      return
    }

    if (action === 'deliver' && target === 'html') {
      await writeFile(output, result.markup)
      return
    }

    await page.setViewportSize({ width: result.width ?? 1600, height: result.height ?? 1100 })
    await page.setContent(result.markup)
    await page.evaluate(() => document.fonts.ready)
    if (action === 'review') {
      const paper = page.locator('#preview > :is(.comic-sheet, .comic-crop)')
      await paper.evaluate((element, height) => {
        element.style.height = `${height}px`
        element.style.overflow = 'hidden'
      }, result.height)
      await paper.screenshot({ path: output })
    } else {
      await page.pdf({ path: output, printBackground: true, preferCSSPageSize: true })
    }
  } finally {
    await browser.close()
  }
}

async function inspect(input, directory, proof, panelId) {
  const browser = await launchBrowser()
  try {
    const page = await browser.newPage({ viewport: { width: 1664, height: 1180 }, deviceScaleFactor: 1 })
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto(pathToFileURL(resolve(input)).href)
    await page.locator('#comic-reader .comic-sheet').first().waitFor()
    await page.evaluate(() => document.fonts.ready)
    const info = await page.evaluate(() => {
      const comic = document.querySelector('main[data-comic]')
      const characters = new Set((comic.dataset.characters || '').split(' '))
      const ids = new Set()
      const issues = []
      for (const item of comic.querySelectorAll('[id]')) {
        if (ids.has(item.id)) issues.push(`Duplicate ID: ${item.id}`)
        ids.add(item.id)
      }
      for (const character of comic.querySelectorAll('[data-character], [data-speaker]')) {
        const id = character.dataset.character ?? character.dataset.speaker
        if (!characters.has(id)) issues.push(`Unregistered character: ${id}`)
      }
      return {
        issues,
        start: comic.dataset.start,
        groups: Array.from(comic.querySelectorAll('.comic-sheet'), (sheet) => ({
          pages: sheet.dataset.pages.split(' ').map(Number),
          panels: Array.from(sheet.querySelectorAll('[data-panel]'), (item) => ({
            ...item.dataset,
            characters: [
              ...item.querySelectorAll('[data-character]'),
              ...Array.from(sheet.querySelectorAll('[data-character][data-panel-ref]'))
                .filter((actor) => actor.dataset.panelRef === item.dataset.panel && !item.contains(actor)),
            ].map((actor) => ({ ...actor.dataset })),
          })).sort((first, second) => Number(first.page) - Number(second.page) || Number(first.order) - Number(second.order)),
          balloons: Array.from(sheet.querySelectorAll('[data-balloon]'), (item) => ({
            ...item.dataset, text: item.querySelector(':scope > span')?.textContent ?? item.textContent,
            placement: item.getAttribute('style'),
          })),
          effects: Array.from(sheet.querySelectorAll('[data-sfx]'), (item) => ({ ...item.dataset, text: item.textContent })),
        })),
        brief: comic.querySelector('[data-comic-brief]')?.textContent,
        artStyle: comic.querySelector(':scope > [data-comic-style]')?.textContent?.trim() || undefined,
        drawingTraits: comic.querySelector(':scope > [data-comic-drawing]')?.textContent?.trim() || undefined,
        assets: Array.from(comic.querySelectorAll('[data-comic-asset]'), (item) => ({
          ...item.dataset, note: item.textContent,
        })),
      }
    })
    errors.push(...info.issues)
    for (const { pages, panels, balloons } of info.groups) {
      const ids = new Set(panels.map((panel) => panel.panel))
      const order = new Set()
      for (const panel of panels) {
        const key = `${panel.page}:${panel.order}`
        if (!pages.includes(Number(panel.page)) || !Number.isInteger(Number(panel.order)) ||
          Number(panel.order) < 1 || order.has(key)) errors.push(`Invalid panel order: ${panel.panel}`)
        order.add(key)
      }
      if (balloons.some((balloon) => balloon.panelRef && !ids.has(balloon.panelRef))) {
        errors.push(`Unknown panel reference on sheet ${pages.join(' ')}`)
      }
    }
    const pages = info.groups.flatMap((group) => group.pages)
    if (JSON.stringify(info.groups.map((group) => group.pages.map((number) => number - pages[0] + 1))) !==
        JSON.stringify(spreads(pages.length, info.start))) errors.push('Invalid RTL spread pairing')
    if (panelId) {
      const group = info.groups.find((item) => item.panels.some((panel) => panel.panel === panelId))
      if (!group) throw new Error(`Unknown panel: ${panelId}`)
      await page.selectOption('[name=page]', String(group.pages[0]))
      await page.selectOption('[name=view]', 'spread')
      await page.selectOption('[name=mode]', 'art')
      const markup = page.locator('#comic-reader [data-panel]').filter({ visible: true })
      const index = await markup.evaluateAll((panels, id) => panels.findIndex((panel) => panel.dataset.panel === id), panelId)
      if (index < 0) throw new Error(`Panel is invisible: ${panelId}`)
      await markup.nth(index).screenshot({ path: directory })
      return
    }
    if (proof) {
      const encoded = (await readFile(proof.image)).toString('base64')
      await page.selectOption('[name=page]', String(pages[0]))
      await page.selectOption('[name=view]', 'page')
      await page.locator('#comic-reader .comic-sheet').evaluate(async (sheet, base64) => {
        const image = document.createElement('img')
        image.className = 'comic-art'
        image.src = `data:image/png;base64,${base64}`
        sheet.insertBefore(image, sheet.querySelector('.comic-overlay'))
        await image.decode()
      }, encoded)
      await page.locator('#comic-reader').screenshot({ path: proof.output })
      return
    }
    if (directory) await mkdir(directory, { recursive: true })
    const captures = generationUnits(info.groups)
    for (const { pages: [number], scope: view, name, width, height, rough, art } of captures) {
      await page.selectOption('[name=page]', String(number))
      await page.selectOption('[name=view]', view)
      const stage = page.locator('#comic-reader')
      if (directory) {
        await stage.evaluate((element, size) => {
          Object.assign(element.style, {
            position: 'absolute', left: '0', top: '80px', margin: '0',
            width: `${size.width}px`, height: `${size.height}px`,
          })
        }, { width, height })
      }
      const clipped = await stage.locator('[data-balloon] > span').evaluateAll((spans) =>
        spans.filter((span) => span.scrollHeight > span.clientHeight + 1 || span.scrollWidth > span.clientWidth + 1)
          .map((span) => span.textContent))
      if (clipped.length) errors.push(`${name}: clipped text ${clipped.join(' / ')}`)
      if (!directory) continue
      await stage.screenshot({ path: resolve(directory, rough) })
      await page.selectOption('[name=mode]', 'art')
      await stage.screenshot({ path: resolve(directory, art) })
      await page.selectOption('[name=mode]', 'clean')
    }
    if (errors.length) throw new Error(errors.join('\n'))
    if (directory) {
      const contact = captures.filter(({ scope }) => scope === 'page')
      const spreadsOnly = captures.filter(({ scope }) => scope === 'spread')
      const cards = (items) => items.map(({ name }) =>
        `<figure><a href="${name}.png"><img src="${name}.png" alt="${name}"></a><figcaption>${name}</figcaption></figure>`
      ).join('')
      await writeFile(resolve(directory, 'index.html'), `<!doctype html><html lang="ja"><meta charset="utf-8">
<title>全ページのプレビュー</title><style>body{font:16px system-ui;background:#dedfdc;margin:16px}
section{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
figure{margin:0;text-align:center} img{display:block;width:100%;height:auto}
@media(max-width:700px){section{grid-template-columns:repeat(2,minmax(0,1fr))}}</style>
<h1>単ページ</h1><section id="pages">${cards(contact)}</section>
<h1>見開き</h1><section id="spreads">${cards(spreadsOnly)}</section></html>`)
      await page.setViewportSize({ width: 1032, height: 1460 })
      await page.goto(pathToFileURL(resolve(directory, 'index.html')).href)
      await page.locator('#pages').screenshot({ path: resolve(directory, 'contact-pages.png') })
      await page.locator('#spreads').screenshot({ path: resolve(directory, 'contact-spreads.png') })
      await bundleReferences(input, directory, info.assets)
      await page.addScriptTag({ path: rendererPath })
      const finish = await page.evaluate(({ artStyle, drawingTraits }) =>
        globalThis.comicImageInstructions(artStyle, drawingTraits), {
        artStyle: info.artStyle ?? '',
        drawingTraits: info.drawingTraits ?? '',
      })
      await writeFile(resolve(directory, 'handoff.json'), JSON.stringify({
        schema: 'opusia.comic.handoff.v1', direction: 'rtl',
        artPrompt: [
          'Draw finished Japanese narrative manga. Use the first reference for layout and staging. Preserve framing, action, panel boundaries, gutters, and right-to-left reading order. Use additional references for character identity, setting, or the specified finish.',
          finish,
        ].join('\n'),
        ...info, captures,
      }, null, 2))
    }
    console.log(`${pages.length} pages and ${captures.length - pages.length} spreads checked`)
  } finally {
    await browser.close()
  }
}

const entry = process.argv[1]
if (entry && existsSync(entry) && realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url))) {
  const [action, first, second, third] = process.argv.slice(2)
  if (action === 'build' && first && second) await build(first, second)
  else if (action === 'pdf' && first && second) {
    if (third && third !== 'pages' && third !== 'spreads') throw new Error('PDF layout must be pages or spreads')
    await runWorkflow('deliver', first, third === 'spreads' ? 'pdf-spreads' : 'pdf', second)
  }
  else if (['reference', 'review', 'deliver'].includes(action) && first && second && third) {
    await runWorkflow(action, first, second, third)
  }
  else if (action === 'validate' && first) await inspect(first)
  else if (action === 'export' && first && second) await inspect(first, second)
  else if (action === 'panel' && first && second && third) await inspect(first, third, undefined, second)
  else if (action === 'proof' && first && second && third) await inspect(first, undefined, { image: second, output: third })
  else throw new Error('comic reference HTML PAGE_OR_SPREAD PREFIX | comic review HTML PAGE_OR_SPREAD PNG | comic deliver HTML FORMAT OUTPUT | comic build SOURCE HTML | comic validate HTML | comic pdf HTML PDF [pages|spreads] | comic export HTML DIRECTORY | comic panel HTML PANEL_ID PNG | comic proof HTML ART.png PNG')
}
