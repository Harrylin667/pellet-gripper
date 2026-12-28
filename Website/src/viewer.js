import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { modularBench } from './modular-view.js'
import { mechanism } from './mechanism.js'
import { baseline } from '../../Engineering/model.mjs'

export function viewer(el, onPart) {
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-70, 70, 62, -62, 0.1, 2000)
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  })
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.VSMShadowMap
  const pm = new T.PMREMGenerator(renderer),
    env = new RoomEnvironment()
  scene.environment = pm.fromScene(env, 0.03).texture
  scene.environmentIntensity = 0.72
  env.dispose()
  pm.dispose()
  const canvas = renderer.domElement
  el.prepend(canvas)
  const orbit = new OrbitControls(cam, canvas)
  orbit.minZoom = 0.32
  orbit.maxZoom = 6
  const key = new T.DirectionalLight(0xfff6e8, 1.92)
  key.position.set(-66, 235, 60)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, {
    left: -170,
    right: 170,
    top: 170,
    bottom: -170,
    near: 0.5,
    far: 550,
  })
  key.shadow.radius = 10
  key.shadow.blurSamples = 8
  key.shadow.bias = -0.00012
  key.shadow.normalBias = 0.15
  scene.add(key)
  const rim = new T.DirectionalLight(0xdceaff, 1.65)
  rim.position.set(50, 100, -125)
  scene.add(rim)
  const floor = new T.Mesh(
    new T.PlaneGeometry(700, 700),
    new T.ShadowMaterial({ opacity: 0.083 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.1
  floor.receiveShadow = true
  scene.add(floor)
  let mech,
    bench,
    follow = false,
    hide = [],
    mode = 'home',
    exp = 0,
    dirty = true,
    id = -1,
    focus = -1
  const ray = new T.Raycaster(),
    coord = new T.Vector2()
  function mark(i) {
    if (i === id) return
    id = i
    mech.highlight(id)
    dirty = true
  }
  function model(params) {
    if (mech) {
      scene.remove(mech.root)
      mech.dispose()
    }
    if (bench) {
      scene.remove(bench.group)
      bench.dispose()
      bench = null
    }
    if (mode === 'modular') {
      bench = modularBench(params.modularRun)
      scene.add(bench.group)
    }
    if (mode === 'lab')
      data = params.scoopTrial || assets.active || assets.replay
    mech = mechanism(params)
    scene.add(mech.root)
    id = -1
    visibility(hide)
    dirty = true
  }
  model(baseline)
  function visibility(hidden) {
    hide = hidden
    mech.parts.forEach((arr, i) =>
      arr.forEach((g) => (g.visible = !hide.includes(i))),
    )
    dirty = true
  }
  function project() {
    const w = el.clientWidth,
      h = el.clientHeight
    if (!w || !h) return
    let aspect = w / h
    let size =
      mode === 'modular'
        ? follow
          ? Math.max(68, 108 / aspect)
          : Math.max(170, 246 / aspect)
        : mode === 'lab'
          ? Math.max(238, 342 / aspect)
          : mode === 'home'
            ? Math.max(107, 140 / aspect)
            : Math.max(135 + exp * 42, (148 + exp * 10) / aspect)
    Object.assign(cam, {
      top: size / 2,
      bottom: -size / 2,
      left: (-size * aspect) / 2,
      right: (size * aspect) / 2,
    })
    cam.updateProjectionMatrix()
    dirty = true
  }
  const resize = new ResizeObserver(() => {
    renderer.setSize(el.clientWidth, el.clientHeight)
    project()
  })
  resize.observe(el)
  orbit.addEventListener('change', () => (dirty = true))
  function fit(view = 'iso') {
    follow = mode === 'modular' && view === 'contact'

    const [x, y, z] = {
      iso:
        mode === 'modular'
          ? [0.44, 0.87, 1.6]
          : mode === 'lab'
            ? [0.33, 0.88, 1]
            : mode === 'home'
              ? [0.32, 0.82, 1.34]
              : [0.42, 0.91, 1.24],
      contact: [0.22, 1.6, 1.12],
      front: [0, 0, 1],
      top: [0, 1, 0.00001],
      side: [1, 0, 0],
      bottom: [0, -1, 0.0001],
    }[view]
    orbit.target.set(
      ...(mode === 'modular'
        ? follow
          ? [mech.root.position.x, mech.root.position.y + 10, 49]
          : [48, 32, 32]
        : mode === 'lab'
          ? [70, 36, 40]
          : mode === 'home'
            ? [-2, 19, 20]
            : [0, 21 + exp * 4, 20]),
    )
    cam.position.set(x, y, z).normalize().multiplyScalar(440).add(orbit.target)
    cam.zoom = 1
    orbit.update()
    project()
  }
  function zoom(d) {
    cam.zoom = T.MathUtils.clamp(cam.zoom * d, 0.32, 6)
    project()
  }
  const tray = new T.Group()
  scene.add(tray)
  const mat = new T.MeshStandardMaterial({ color: 0xd6dce0, roughness: 0.8 }),
    edge = new T.MeshStandardMaterial({
      color: 0x8fa1b0,
      transparent: true,
      opacity: 0.27,
      depthWrite: false,
    })
  function panel(w, h, d, x, y, z, m) {
    let o = new T.Mesh(new T.BoxGeometry(w, h, d), m)
    tray.add(o)
    o.position.set(x, y, z)
    o.receiveShadow = true
  }
  for (let x of [0, 140]) {
    panel(124, 2, 104, x, -1, 40, mat)
    for (let side of [-1, 1]) {
      panel(2, 22, 104, x + 61 * side, 11, 40, edge)
      panel(120, 22, 2, x, 11, 40 + 51 * side, edge)
    }
  }
  let data = assets.replay
  const balls = new T.InstancedMesh(
    new T.SphereGeometry((data?.diameter || 6) / 2, 16, 12),
    new T.MeshStandardMaterial({ roughness: 0.26 }),
    400,
  )
  balls.frustumCulled = false
  balls.castShadow = balls.receiveShadow = true
  const colors = [
    0xfd5f16, 0x149fd3, 0xdc2841, 0xefb60b, 0x9ac639, 0xa654ce, 0xf781b3,
  ]
  for (let i = 0; i < balls.count; i++)
    balls.setColorAt(i, new T.Color(colors[i % colors.length]))
  tray.add(balls)
  tray.visible = false
  const matrix = new T.Matrix4()
  // Use only a subset of real solver IDs in the overview. Scrubbing is reversible.
  const sample = new T.Group(),
    tracks = []
  const pts = assets.replay.frames[assets.replay.events.lower].balls
  const disc = document.createElement('canvas')
  disc.width = disc.height = 64
  const context = disc.getContext('2d'),
    shade = context.createRadialGradient(32, 32, 0, 32, 32, 32)
  shade.addColorStop(0, 'rgba(24,28,34,.54)')
  shade.addColorStop(0.5, 'rgba(24,28,34,.13)')
  shade.addColorStop(1, 'rgba(24,28,34,0)')
  context.fillStyle = shade
  context.fillRect(0, 0, 64, 64)
  const shadowMat = new T.MeshBasicMaterial({
    transparent: true,
    map: new T.CanvasTexture(disc),
    depthWrite: false,
  })
  for (let i = 0; i < pts.length; i += 3) {
    let [x, y, z] = pts.slice(i, i + 3)
    if (z < 23 || z > 64 || Math.abs(x) > (z - 4) * 0.43 || i % 5 === 1)
      continue
    let o = new T.Mesh(
      balls.geometry,
      new T.MeshStandardMaterial({
        color: colors[(i / 3) % colors.length],
        roughness: 0.25,
      }),
    )
    o.position.set(x, y, z)
    o.castShadow = true
    o.receiveShadow = true
    sample.add(o)
    let shadow = new T.Mesh(new T.PlaneGeometry(10, 10), shadowMat)
    shadow.rotation.x = -Math.PI / 2
    shadow.position.set(x, 0.01, z)
    sample.add(shadow)
    tracks.push({ i, o, shadow })
  }
  scene.add(sample)
  function pose(angle, explode, frame) {
    sample.visible = mode === 'home'
    if (sample.visible) {
      const { events, frames } = assets.replay
      let j = events.lower
      while (j < events.close - 1 && frames[j + 1].angle > angle) j++
      const a = frames[j],
        b = frames[j + 1]
      const f = T.MathUtils.clamp((a.angle - angle) / (a.angle - b.angle), 0, 1)
      for (let { i, o, shadow } of tracks) {
        o.position
          .fromArray(a.balls, i)
          .lerp(new T.Vector3().fromArray(b.balls, i), f)
        shadow.position.set(o.position.x, 0.01, o.position.z)
        shadow.visible = o.position.y < 3.5
      }
    }
    if (mode === 'modular') {
      bench.pose(frame, mech)
      if (follow) {
        const origin = new T.Vector3(
          mech.root.position.x,
          mech.root.position.y + 10,
          49,
        )
        cam.position.add(origin.clone().sub(orbit.target))
        orbit.target.copy(origin)
        orbit.update()
      }
    } else if (mode === 'lab' && data) {
      let f = data.frames[frame]
      balls.count = data.config.count
      const scale = data.diameter / 6
      mech.root.position.set(f.x, f.y, f.z)
      mech.pose(f.angle)
      for (let i = 0; i < balls.count; i++) {
        let j = i * 3
        balls.setMatrixAt(
          i,
          matrix
            .makeScale(scale, scale, scale)
            .setPosition(f.balls[j], f.balls[j + 1], f.balls[j + 2]),
        )
      }
      balls.instanceMatrix.needsUpdate = true
    } else {
      mech.root.position.set(0, mode === 'home' ? 0.15 : 0, 0)
      mech.pose(angle, explode)
      if (exp !== explode) {
        exp = explode
        project()
      }
    }
    floor.visible = explode === 0 && !['lab', 'modular'].includes(mode)
    dirty = true
  }
  // In narrow layouts one finger scrolls the page. Expand for orbit and zoom.
  const compact = matchMedia('(max-width: 730px), (pointer: coarse)')
  compact.addEventListener('change', () => fullscreen(!!el.closest('.full')))
  function fullscreen(enabled) {
    const interactive = enabled || (mode !== 'home' && !compact.matches)
    orbit.enableZoom = interactive
    orbit.touches.ONE = interactive ? T.TOUCH.ROTATE : null
    canvas.style.touchAction = interactive ? 'none' : 'pan-y'
  }
  function enter(page, params, hidden) {
    mode = page
    // A finger or wheel can scroll past the overview. Full screen enables orbit.
    fullscreen(false)
    tray.visible = page === 'lab'
    hide = hidden
    focus = -1
    data = assets.active || assets.replay
    model(
      page === 'lab'
        ? {
            ...baseline,
            ...(params.scoopTrial || data).config,
            scoopTrial: params.scoopTrial,
          }
        : page === 'home'
          ? { ...params, setback: 0 }
          : params,
    )
    fit()
  }
  canvas.addEventListener('pointermove', (e) => {
    if (
      e.buttons ||
      mode === 'modular' ||
      mode === 'lab' ||
      (mode === 'home' && !el.closest('.full'))
    )
      return
    const r = canvas.getBoundingClientRect()
    coord.set(
      ((e.clientX - r.x) / r.width) * 2 - 1,
      1 - ((e.clientY - r.y) / r.height) * 2,
    )
    ray.setFromCamera(coord, cam)
    let hit = ray
      .intersectObjects(mech.surfaces, false)
      .find((h) => h.object.parent.visible)
    let i = hit?.object.userData.part ?? -1
    mark(i < 0 ? focus : i)
    onPart(i, e.clientX - r.x, e.clientY - r.y)
  })
  canvas.addEventListener('pointerleave', () => {
    mark(focus)
    onPart(-1)
  })
  function render() {
    if (dirty) {
      renderer.render(scene, cam)
      dirty = false
    }
  }
  return {
    model,
    pose,
    fit,
    zoom,
    enter,
    visibility,
    render,
    mark(i) {
      focus = i
      mark(i)
    },
    fullscreen,
    capture() {
      dirty = true
      render()
      return canvas.toDataURL()
    },
    async glb() {
      const { GLTFExporter } = await import(
        'three/addons/exporters/GLTFExporter.js'
      )
      mark(-1)
      const copy = mech.root.clone()
      copy.scale.setScalar(0.001)
      copy.position.set(0, 0, 0)
      return new GLTFExporter().parseAsync(copy, { binary: true })
    },
  }
}
