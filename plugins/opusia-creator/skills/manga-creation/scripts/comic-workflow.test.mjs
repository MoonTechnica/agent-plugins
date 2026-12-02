import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

test('the reusable spread starter builds and yields two pages and one shared generation unit', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'comic-spread-starter-'))
  const cli = fileURLToPath(new URL('./comic.mjs', import.meta.url))
  const entry = join(directory, 'comic.mjs')
  const starter = fileURLToPath(new URL('../assets/spread-starter.html', import.meta.url))
  const run = (...args) => promisify(execFile)(process.execPath, [entry, ...args])
  const episode = join(directory, 'episode.html')
  try {
    await symlink(cli, entry, 'file')
    await run('build', starter, episode)
    const { stdout } = await run('validate', episode)
    assert.match(stdout, /2 pages and 1 spreads checked/)
    for (const [target, width, pages] of [
      ['8', 800, ['8']],
      ['9', 800, ['9']],
      ['spread:8', 1600, ['8', '9']],
    ]) {
      const proof = join(directory, 'proof.png')
      await run('review', episode, target, proof)
      const png = await readFile(proof)
      assert.equal(png.readUInt32BE(16), width)
      assert.equal(png.readUInt32BE(20), 1100)
      const reference = join(directory, 'reference')
      await run('reference', episode, target, reference)
      const metadata = JSON.parse(await readFile(`${reference}.json`, 'utf8'))
      assert.deepEqual(metadata.pages, pages)
      assert.equal(metadata.width, width)
      assert.match(metadata.prompt, /partial-spread/)
      assert.equal(metadata.prompt.includes('[bridge-step]'), target !== '9')
      assert.equal(metadata.prompt.includes('[lighthouse-light]'), target !== '8')
    }
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})

test('standalone names render the same native balloon outlines as Studio exports', async () => {
  const repoPackage = resolve('frontend/package.json')
  const { chromium } = createRequire(existsSync(repoPackage) ? repoPackage : import.meta.url)('playwright-core')
  const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  const browser = await chromium.launch({
    executablePath: process.env.COMIC_CHROME || (existsSync(chrome) ? chrome : undefined),
  })
  const directory = await mkdtemp(join(tmpdir(), 'comic-balloons-'))
  const cli = fileURLToPath(new URL('./comic.mjs', import.meta.url))
  const run = (...args) => promisify(execFile)(process.execPath, [cli, ...args])
  try {
    const page = await browser.newPage()
    for (const format of ['manga', 'webtoon']) {
      const input = join(directory, 'source.html')
      const standalone = join(directory, 'standalone.html')
      const delivered = join(directory, 'delivered.html')
      const height = format === 'webtoon' ? 1280 : 1100
      await writeFile(input, `<!doctype html><meta charset="utf-8"><title>Paper Door</title>
        <!-- comic:styles -->
        <main data-comic data-comic-format="${format}">
          <section class="comic-sheet" data-pages="1">
            <svg viewBox="0 0 800 ${height}"></svg>
            <div class="comic-overlay"><div data-balloon="line" data-kind="talk" data-opusia-preset
              data-callout-shape="ellipse" data-balloon-tail-x="90" data-balloon-tail-y="140"
              style="left:10%;top:10%;width:25%;height:10%"><span>聞こえる？</span></div></div>
          </section>
        </main>
        ${format === 'manga' ? `<div id="comic-controls" hidden>
          <select name="page"></select><select name="view"><option value="page"></option></select>
          <select name="mode"><option value="clean"></option></select>
          </div><div id="comic-reader"></div>` : ''}
        <!-- comic:balloons -->
        ${format === 'manga' ? '<!-- comic:reader -->' : ''}`)
      await run('build', input, standalone)
      await run('deliver', input, 'html', delivered)
      const readOutline = async (file, root) => {
        await page.goto(pathToFileURL(file).href)
        const balloon = page.locator(`${root} [data-balloon="line"]`)
        assert.equal(await balloon.locator('span').textContent({ timeout: 2000 }), '聞こえる？')
        const outline = balloon.locator('svg[data-balloon-preset]')
        assert.equal(await outline.count(), 1)
        return {
          viewBox: await outline.getAttribute('viewBox'),
          paths: await outline.locator('path').evaluateAll((paths) => paths.map((path) => path.getAttribute('d'))),
        }
      }
      const preview = await readOutline(standalone, format === 'manga' ? '#comic-reader' : 'main')
      assert.ok(preview.paths.length)
      assert.deepEqual(preview, await readOutline(delivered, 'body'))
    }
  } finally {
    await browser.close()
    await rm(directory, { recursive: true, force: true })
  }
})

test('agents can render a stored name and deliver manga and Webtoon without Studio', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'comic-workflow-'))
  const cli = fileURLToPath(new URL('./comic.mjs', import.meta.url))
  const run = (...args) => promisify(execFile)(process.execPath, [cli, ...args])
  const episode = async (format, height) => {
    const input = join(directory, `${format}.html`)
    await writeFile(input, `<!doctype html><title>Paper Door</title>
      <style>.comic-sheet { position: relative; aspect-ratio:800/${height} }
      .comic-sheet svg { width:100% } .comic-overlay { position:absolute; inset:0 }</style>
      <main data-comic data-comic-format="${format}">
        <section class="comic-sheet" data-pages="1" data-scroll-beat="Hands reach the door">
          <svg viewBox="0 0 800 ${height}">
            <g data-panel="door" data-page="1" data-order="1" data-direction="Push the door">
              <rect width="800" height="${height}" fill="navy"/>
              <g data-character="jun" data-bones="Weight shifts to the front foot"
                data-hands="Palm flat on the door" data-expression="Eyebrows lift"/>
            </g>
          </svg>
          <div class="comic-overlay"><div data-balloon="line"><span>Can you hear me?</span></div></div>
        </section>
      </main>`)
    return input
  }
  try {
    const manga = await episode('manga', 1100)
    const webtoon = await episode('webtoon', 1280)
    for (const [input, height] of [[manga, 1100], [webtoon, 1280]]) {
      const prefix = join(directory, 'reference')
      await run('reference', input, '1', prefix)
      const image = await readFile(`${prefix}.png`)
      assert.equal(image.readUInt32BE(16), 800)
      assert.equal(image.readUInt32BE(20), height)
      const { prompt } = JSON.parse(await readFile(`${prefix}.json`, 'utf8'))
      assert.match(prompt, /Push the door/)
      assert.match(prompt, /bones: Weight shifts to the front foot/)
      assert.match(prompt, /hands: Palm flat on the door/)
      assert.match(prompt, /expression: Eyebrows lift/)
      const review = join(directory, 'review.png')
      await run('review', input, '1', review)
      assert.equal((await readFile(review)).readUInt32BE(20), height)
    }
    for (const [input, format, magic] of [
      [manga, 'pdf', '%PDF'],
      [manga, 'epub', 'PK'],
      [webtoon, 'canvas', 'PK'],
    ]) {
      const output = join(directory, format)
      await run('deliver', input, format, output)
      assert.equal((await readFile(output)).subarray(0, magic.length).toString(), magic)
    }
    const html = join(directory, 'vertical.html')
    await run('deliver', webtoon, 'html', html)
    assert.match(await readFile(html, 'utf8'), /Can you hear me\?/)
    await assert.rejects(run('deliver', webtoon, 'epub', join(directory, 'bad.epub')), /Webtoon/)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
