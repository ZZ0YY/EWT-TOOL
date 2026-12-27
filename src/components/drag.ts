type Position = { x: number; y: number }

export function movable(node: HTMLElement, handle: HTMLElement, key: string) {
  let position = GM_getValue<Position | null>(key, null)
  let start: { id: number; x: number; y: number; left: number; top: number } | null = null
  let moved = false
  const clamp = (n: number) => Math.max(0, Math.min(1, n))

  function place(left?: number, top?: number) {
    if (node.hidden || !node.offsetWidth) return
    const width = Math.max(0, document.documentElement.clientWidth - node.offsetWidth)
    const height = Math.max(0, window.innerHeight - node.offsetHeight)
    if (left !== undefined && top !== undefined) {
      position = {
        x: width ? clamp(left / width) : position?.x ?? 1,
        y: height ? clamp(top / height) : position?.y ?? 1,
      }
    }
    if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) return
    node.style.right = node.style.bottom = "auto"
    node.style.left = Math.round(width * clamp(position.x)) + "px"
    node.style.top = Math.round(height * clamp(position.y)) + "px"
  }

  handle.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0 || start) return
    moved = false
    if (handle !== node && (e.target as Element).closest("button")) return
    const { left, top } = node.getBoundingClientRect()
    start = { id: e.pointerId, x: e.clientX, y: e.clientY, left, top }
    handle.setPointerCapture(e.pointerId)
  }
  handle.onpointermove = e => {
    if (start?.id !== e.pointerId) return
    const dx = e.clientX - start.x, dy = e.clientY - start.y
    if (!moved && Math.hypot(dx, dy) < 6) return
    moved = true
    node.classList.add("dragging")
    place(start.left + dx, start.top + dy)
  }
  handle.onlostpointercapture = e => {
    if (start?.id !== e.pointerId) return
    start = null
    node.classList.remove("dragging")
    if (moved) GM_setValue(key, position)
  }
  handle.addEventListener("click", e => {
    if (moved && e.detail) {
      e.stopImmediatePropagation()
      e.preventDefault()
    }
    moved = false
  }, true)
  window.addEventListener("resize", () => place())
  new ResizeObserver(() => place()).observe(node)
  place()
}
