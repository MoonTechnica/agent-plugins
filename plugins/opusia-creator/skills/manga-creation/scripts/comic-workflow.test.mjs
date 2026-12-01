import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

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
