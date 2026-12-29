// Small hash router shared by every page.

const listeners = new Set()

export function currentPath() {
  const raw = (window.location.hash || '').replace(/^#/, '')
  if (!raw || raw === '/') return '/dashboard'
  return raw
}

export function navigate(path) {
  const next = '#' + path
  if (window.location.hash === next) {
    listeners.forEach(function (fn) { fn() })
    return
  }
  window.location.hash = next
}

export function subscribeRoute(fn) {
  listeners.add(fn)
  return function () { listeners.delete(fn) }
}

export function startRouter(onChange) {
  window.addEventListener('hashchange', onChange)
  if (!window.location.hash) window.location.hash = '#/dashboard'
}
