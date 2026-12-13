export function bindSheetDrag(layer: HTMLElement, close: () => void): () => void {
  const sheet = layer.querySelector<HTMLElement>('.sheet')!, grab = layer.querySelector<HTMLElement>('[data-grab]')!
  const ac = new AbortController()
  const { signal } = ac
  let d: { y0: number; dy: number; samples: Array<[number, number]> } | null = null
  grab.addEventListener('pointerdown', (e) => {
    d = { y0: e.clientY, dy: 0, samples: [[performance.now(), 0]] }
    sheet.classList.add('is-drag')
    grab.setPointerCapture(e.pointerId)
  }, { signal })
  grab.addEventListener('pointermove', (e) => {
    if (!d) return
    const raw = e.clientY - d.y0
    d.dy = raw < 0 ? raw * 0.2 : raw
    d.samples.push([performance.now(), d.dy]); if (d.samples.length > 8) d.samples.shift()
    sheet.style.translate = `0 ${d.dy}px`
  }, { signal })
  const end = () => {
    if (!d) return
    const [[t1, y1], [t2, y2]] = [d.samples[0], d.samples[d.samples.length - 1]]
    const v = t2 > t1 ? ((y2 - y1) / (t2 - t1)) * 1000 : 0
    sheet.classList.remove('is-drag')
    sheet.style.translate = ''
    const shut = d.dy > sheet.offsetHeight * 0.25 || (v > 600 && d.dy > 20)
    d = null
    if (shut) close()
  }
  grab.addEventListener('pointerup', end, { signal })
  grab.addEventListener('pointercancel', end, { signal })
  return () => { ac.abort(); sheet.classList.remove('is-drag'); sheet.style.translate = '' }
}
