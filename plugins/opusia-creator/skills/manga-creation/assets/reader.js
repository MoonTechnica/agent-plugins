const source = document.querySelector('main[data-comic]')
const controls = document.querySelector('#comic-controls')
const stage = document.querySelector('#comic-reader')
const sheets = Array.from(source.children).filter((sheet) => sheet.matches('.comic-sheet'))
const pages = sheets.flatMap((sheet) => sheet.dataset.pages.split(' '))
const select = controls.querySelector('[name=page]')
for (const page of pages) select.add(new Option(page, page))

function draw() {
  const mode = controls.querySelector('[name=view]').value
  const sheet = sheets.find((item) => item.dataset.pages.split(' ').includes(select.value))
  stage.dataset.mode = controls.querySelector('[name=mode]').value
  stage.dataset.view = mode
  stage.replaceChildren()
  for (const item of mode === 'all' ? sheets : [sheet]) {
    const copy = item.cloneNode(true)
    if (stage.dataset.mode === 'art') copy.querySelectorAll('.comic-art').forEach((art) => art.remove())
    if (mode === 'page' && item.dataset.pages.includes(' ')) {
      const crop = document.createElement('div')
      crop.className = 'comic-crop'
      crop.dataset.side = item.dataset.pages.split(' ')[0] === select.value ? 'right' : 'left'
      crop.append(copy)
      stage.append(crop)
    } else stage.append(copy)
  }
  globalThis.renderComicDocumentBalloons?.(stage)
}

controls.addEventListener('change', draw)
controls.addEventListener('click', (event) => {
  const delta = Number(event.target.dataset.step)
  if (!delta) return
  const inSpread = controls.querySelector('[name=view]').value === 'spread'
  const group = sheets.findIndex((item) => item.dataset.pages.split(' ').includes(select.value))
  if (inSpread) {
    const next = sheets[group + delta]
    if (next) select.value = next.dataset.pages.split(' ')[0]
  } else {
    const next = pages[pages.indexOf(select.value) + delta]
    if (next) select.value = next
  }
  draw()
})

source.hidden = true
controls.hidden = false
draw()
