import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { layout } from './scene-layout.js'
import { model, disposeTree } from './scene-model.js'
import { drawPlan, drawSensor } from './scene-plan.js'
import { effective } from './config.js'

// Bounds in the motion envelope, rather than the single pose at the
// current slider position. This avoids recentering mid-cycle.
function envelope(l) {
  const { cx, cz, width: w, depth: d, peak, travel, c, armY, radius: r } = l
  const corners = []
  function box(x0, x1, y0, y1, z0, z1) {
    for (const x of [x0, x1])
      for (const y of [y0, y1])
        for (const z of [z0, z1]) corners.push(new T.Vector3(x, y, z))
  }
  box(cx - w / 2, cx + w / 2, -6, 0, cz - d / 2, cz + d / 2)
  const reach = c.spacing / 2 + r
  box(-reach, travel + reach, armY, peak, -1.3 * r, r)
  box(
    cx - w / 2,
    cx + w / 2,
    Math.min(0, l.jaws.left.bottom, l.jaws.right.bottom),
    armY + 3 + l.lift,
    cz - d / 2,
    cz + d / 2,
  )
  return corners
}

function space(canvas, redraw) {
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  })
  if (!context) throw Error('WebGL2 unavailable')
  const renderer = new T.WebGLRenderer({ canvas, context })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = renderer.extensions.has('EXT_color_buffer_float')
    ? T.VSMShadowMap
    : T.PCFSoftShadowMap
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.05, 2000)
  const pmrem = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment(),
    env = pmrem.fromScene(room, 0.04)
  scene.environment = env.texture
  scene.environmentIntensity = 0.62
  room.dispose()
  pmrem.dispose()
  const sun = new T.DirectionalLight(0xfff9ed, 1.96)
  sun.castShadow = true
  const { shadow } = sun
  shadow.mapSize.set(1024, 1024)
  shadow.bias = -0.00017
  shadow.normalBias = 0.14
  shadow.radius = 4
  shadow.blurSamples = 9
  const rim = new T.DirectionalLight(0xcddfff, 1.45)
  rim.position.set(2, 2, -4)
  scene.add(sun, sun.target, rim)
  const orbit = new OrbitControls(camera, canvas)
  orbit.minZoom = 0.32
  orbit.maxZoom = 6
  orbit.maxPolarAngle = Math.PI * 0.52
  orbit.addEventListener('change', redraw)
  let object,
    sceneLayout,
    aspect = 1,
    mode = 'iso',
    projected
  function project() {
    if (!projected) return
    const span = Math.max(projected.y, projected.x / aspect) * 0.55
    Object.assign(camera, {
      left: -span * aspect,
      right: span * aspect,
      top: span,
      bottom: -span,
    })
    camera.updateProjectionMatrix()
  }
  function fit(id) {
    mode = id
    if (!sceneLayout) return
    const l = sceneLayout
    const extent = Math.max(
      l.width,
      l.depth,
      l.peak,
      Math.abs(l.jaws.left.bottom),
      Math.abs(l.jaws.right.bottom),
    )
    const direction = new T.Vector3(
      ...(mode === 'top' ? [0, 1, 0.00001] : [0.5, 1.05, 1.48]),
    ).normalize()
    camera.position.copy(direction)
    camera.lookAt(0, 0, 0)
    const inv = camera.quaternion.clone().invert()
    const box = new T.Box3().setFromPoints(
      envelope(l).map((v) => v.applyQuaternion(inv)),
    )
    projected = box.getSize(new T.Vector3())
    orbit.target.copy(
      box.getCenter(new T.Vector3()).applyQuaternion(camera.quaternion),
    )
    camera.position.copy(orbit.target).addScaledVector(direction, 4 * extent)
    camera.zoom = 1
    camera.far = 10 * extent
    project()
    orbit.update()
  }
  return {
    update(l, result) {
      if (object) disposeTree(object.root)
      object = model(l, result)
      scene.add(object.root)
      sceneLayout = l
      const size = Math.max(l.width, l.depth, l.peak)
      sun.target.position.set(l.cx, l.peak * 0.3, l.cz)
      sun.position
        .copy(sun.target.position)
        .add(new T.Vector3(-0.85, 2.4, 0.42).multiplyScalar(size))
      const side = size * 0.9
      Object.assign(shadow.camera, {
        left: -side,
        right: side,
        top: side,
        bottom: -side,
        near: 0.1,
        far: size * 5,
      })
      shadow.camera.updateProjectionMatrix()
      fit(mode)
    },
    pose(s) {
      object?.pose(s)
    },
    size(w, h, pixel) {
      renderer.setPixelRatio(pixel)
      renderer.setSize(w, h, false)
      aspect = w / h
      project()
    },
    fit,
    draw() {
      renderer.render(scene, camera)
    },
    dispose() {
      orbit.dispose()
      if (object) disposeTree(object.root)
      shadow.dispose()
      env.dispose()
      renderer.dispose()
    },
  }
}

export function createScene(host) {
  function append() {
    const el = document.createElement('canvas')
    el.style.cssText = 'display:block;width:100%;height:100%;'
    host.appendChild(el)
    return el
  }
  const flat = append(),
    ctx = flat.getContext('2d')
  let gl,
    canvas,
    frame = 0,
    disposed = false
  let l,
    s,
    w = 0,
    h = 0,
    pixel = 1,
    mode = 'iso'
  function render() {
    frame = 0
    if (!w || !h || !l || !s || disposed) return
    if (gl && mode !== 'camera') {
      gl.draw()
      return
    }
    ctx.setTransform(pixel, 0, 0, pixel, 0, 0)
    ctx.clearRect(0, 0, w, h)
    if (mode === 'camera') drawSensor(ctx, l, w, h)
    else drawPlan(ctx, l, s, w, h)
  }
  function redraw() {
    if (!frame && !disposed) frame = requestAnimationFrame(render)
  }
  function layers() {
    const useGL = gl && mode !== 'camera'
    flat.style.display = useGL ? 'none' : 'block'
    if (canvas) canvas.style.display = useGL ? 'block' : 'none'
  }
  if (new URLSearchParams(location.search).get('view') !== 'plan') {
    canvas = append()
    try {
      gl = space(canvas, redraw)
    } catch {
      canvas.remove()
      canvas = null
    }
  }
  layers()
  function resize() {
    w = host.clientWidth
    h = host.clientHeight
    if (w < 1 || h < 1) return
    pixel = Math.min(2, devicePixelRatio || 1)
    flat.width = Math.round(w * pixel)
    flat.height = Math.round(h * pixel)
    gl?.size(w, h, pixel)
    redraw()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  return {
    plan: !gl,
    update(c, pair, result) {
      l = layout(effective(c), pair)
      s = {
        left: c.left.open,
        right: c.right.open,
        lift: 0,
        travel: 0,
        held: false,
      }
      gl?.update(l, result)
      gl?.pose(s)
      redraw()
    },
    pose(value) {
      s = value
      gl?.pose(s)
      redraw()
    },
    view(id) {
      mode = id === 'fit' ? 'iso' : id
      layers()
      if (mode !== 'camera') gl?.fit(mode)
      redraw()
    },
    dispose() {
      disposed = true
      observer.disconnect()
      if (frame) cancelAnimationFrame(frame)
      gl?.dispose()
      canvas?.remove()
      flat.remove()
    },
  }
}
