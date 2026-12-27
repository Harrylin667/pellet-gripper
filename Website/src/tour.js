// Real, already-published photographs. The tour never changes the model or active trial.
import { createElement, X, ChevronLeft, ChevronRight, Plus } from 'lucide'
const icon = (glyph, size = 20) =>
  createElement(glyph, {
    width: size,
    height: size,
    'stroke-width': 1.85,
    'aria-hidden': true,
  }).outerHTML
const metadata = [
  {
    photo: 2,
    tab: ['Drive', '传动'],
    title: ['One input. Two arms.', '一只舵机，两根摇臂。'],
    body: [
      'Look underneath the mounting plate. The two gears mesh, so turning one swings the arms in opposite directions. The 3D model assumes equal gear sizes.',
      '从安装板下方看，两只齿轮彼此啮合。一侧转动，带动两根摇臂反向摆动。三维模型假设两只齿轮的齿数相同。',
    ],
  },
  {
    photo: 3,
    tab: ['Scoops', '双铲'],
    title: ['Room for a pellet.', '给小球留一点余地。'],
    body: [
      'The two printed floors stop just short of meeting. The slot is slightly narrower than a pellet, giving it room to move as the edges approach. Jam resistance still needs testing.',
      '两片打印底板合拢时特意留了一条比球径略窄的缝。这样既能给小球留出避让空间，又能托住它。实际防卡效果仍需试验。',
    ],
  },
  {
    photo: 0,
    tab: ['Guards', '挡板'],
    title: ['A raised edge for the ride.', '挡住向外滚动的小球。'],
    body: [
      'The short walls at the ends of the scoops help keep pellets inside during the lift. In Experiments, switch off the end guards to see where the simulated pellets escape.',
      '铲斗两端的短挡板用于减少提起和搬运时的飞溅与滚落。在模拟实验里切换到「去端挡板」，就能观察小球从哪里掉出去。',
    ],
  },
]
export const tourButton = (t) =>
  `<button class="inspect" data-act="inspect" aria-haspopup="dialog" aria-controls="inspection"><span class="tour-wide">${t('A closer look', '实物细节')}</span><span class="tour-short">${t('Details', '细节')}</span><i>${icon(Plus, 17)}</i></button>`

export function productTour(t, photoNames, photos) {
  const dialog = document.createElement('dialog')
  dialog.id = 'inspection'
  dialog.setAttribute('aria-labelledby', 'tour-title')
  document.body.append(dialog)
  let current = 0,
    start
  const buttons = () => [...dialog.querySelectorAll('[data-slide]')]
  function show(index) {
    current = (index + metadata.length) % metadata.length
    const d = metadata[current]
    const picture = dialog.querySelector('img')
    picture.src = photos[d.photo]
    picture.alt = photoNames()[d.photo]
    dialog.querySelector('h2').textContent = t(...d.title)
    dialog.querySelector('p').textContent = t(...d.body)
    dialog.querySelector('.tour-index').textContent =
      '0' + (current + 1) + ' / 03'
    buttons().forEach((btn, n) =>
      btn.setAttribute('aria-pressed', String(n === current)),
    )
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      picture.animate(
        [
          { opacity: 0.6, transform: 'scale(1.015)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 350, easing: 'ease-out' },
      )
  }
  dialog.addEventListener('click', (e) => {
    const target = e.target.closest('button')
    if (e.target === dialog || target?.classList.contains('close'))
      dialog.close()
    else if (target?.hasAttribute('data-slide')) show(+target.dataset.slide)
    else if (target?.hasAttribute('data-step'))
      show(current + Number(target.dataset.step))
  })
  dialog.addEventListener('keydown', (e) => {
    if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return
    e.preventDefault()
    show(current + (e.key === 'ArrowRight' ? 1 : -1))
    if (e.target.hasAttribute('data-slide')) buttons()[current].focus()
  })
  dialog.addEventListener(
    'touchstart',
    (e) => {
      start =
        e.touches.length === 1 && e.target.closest('figure,button')
          ? e.touches[0]
          : null
    },
    { passive: true },
  )
  dialog.addEventListener(
    'touchend',
    (e) => {
      if (!start) return
      const dx = e.changedTouches[0].clientX - start.clientX,
        dy = e.changedTouches[0].clientY - start.clientY
      start = null
      // A browser may suppress the synthesized click immediately after a swipe.
      // Only handle deliberate, stationary button taps and consume that one click.
      const button = e.target.closest('button')
      if (button) {
        if (
          e.cancelable &&
          Math.hypot(dx, dy) <= 10 &&
          e.touches.length === 0
        ) {
          e.preventDefault()
          button.click()
        }
        return
      }
      if (Math.abs(dx) > 48 && Math.abs(dx) > 1.6 * Math.abs(dy))
        show(current + (dx < 0 ? 1 : -1))
    },
    { passive: false },
  )
  dialog.addEventListener('touchcancel', () => {
    start = null
  })
  dialog.addEventListener('close', () => {
    start = null
    if (!dialog.open) dialog.replaceChildren()
  })
  return function open() {
    dialog.innerHTML = `<section class="tour-layout">
    <button class="close" aria-label="${t('Close', '关闭')}" autofocus>${icon(X)}</button>
    <figure><img draggable="false" alt=""></figure>
    <section class="tour-copy">
      <div class="tour-top"><span>${t('Prototype details', '实物细节')}</span><span class="tour-index"></span></div>
      <div class="tour-story" aria-live="polite" aria-atomic="true"><h2 id="tour-title"></h2><p></p></div>
      <div class="tour-controls">
        <button data-step="-1" aria-label="${t('Previous detail', '上一个细节')}">${icon(ChevronLeft)}</button>
        <div role="group" aria-label="${t('Component', '部件')}">${metadata.map((d, n) => `<button data-slide="${n}">${t(...d.tab)}</button>`).join('')}</div>
        <button data-step="1" aria-label="${t('Next detail', '下一个细节')}">${icon(ChevronRight)}</button>
      </div>
    </section></section>`
    show(0)
    dialog.showModal()
    dialog.scrollTop = 0
  }
}
