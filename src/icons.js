const icons = {
  trophy: '<path d="M7 4h10v5c0 4-2 6-5 6s-5-2-5-6zM7 6H3c0 4 1.5 6 5 6M17 6h4c0 4-1.5 6-5 6M12 15v3m-4 3h8m-6-3h4l1 3H9z"/>',
  moves: '<path d="M3 7h17m-4-4 4 4-4 4m5 6H4m4 4-4-4 4-4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6.5V12l3.5 2"/>',
  audio: '<path d="M11.5 4 6 8.5H3v7h3l5.5 4.5zM15.5 8.5a5.3 5.3 0 0 1 0 7m2.8-10a9.4 9.4 0 0 1 0 13"/>',
  muted: '<path d="M11.5 4 6 8.5H3v7h3l5.5 4.5zM16 10l5 5m0-5-5 5"/>',
  help: '<circle cx="12" cy="12" r="9.3"/><path d="M9.3 9.3a2.8 2.8 0 1 1 4.1 2.4c-1 .6-1.4 1.1-1.4 2m0 3h.01"/>',
  gear: '<path d="m9.6 4 .6-1.8h3.6l.6 1.8 1.8 1 1.9-.4L20.5 7 20 9l1 1.6 1 .5v3l-1.6.6-1.1 1.9.4 1.8-2.5 2.3-1.8-.6-1.5.7-.6 1.3h-3.1l-.7-1.6-1.9-.9-1.8.4-2.3-2.5.6-1.9-.9-1.7-1.4-.6V10l1.7-.6 1-1.8-.4-1.8L6.6 3.6l1.6.7Z" transform="translate(.1 .1) scale(.98)"/><circle cx="12" cy="12" r="3.45"/>',
  undo: '<path d="m8 5-5 5 5 5m-5-5h10a7 7 0 0 1 7 7v2"/>',
  hint: '<path d="M9.5 18h5m-4 3h3M9 15.5c0-2-3.5-3.2-3.5-7a6.5 6.5 0 0 1 13 0c0 3.8-3.5 5-3.5 7z"/>',
  new: '<rect x="9" y="6" width="11.5" height="15" rx="2.2"/><path d="M6 17.8a2 2 0 0 1-1.8-1.7L2.6 5.7a2 2 0 0 1 1.7-2.3l7.9-1.2a2 2 0 0 1 2.1 1M12.4 13.5H17m-2.3-2.3v4.6"/>',
  close: '<path d="M6 6l12 12M6 18 18 6"/>',
  restart: '<path d="M3.5 5v5h5m-5 0a8.5 8.5 0 1 1 .6 6"/>',
  history: '<path d="M3.5 5v5h5m-5 0a8.5 8.5 0 1 1 .6 6M12 7.5V12l3 2"/>',
  sparkles: '<path d="M10 3q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9Zm9-1v6m-3-3h6m-3 12v4m-2-2h4"/>'
}

export function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round">' + icons[name] + '</svg>'
}

export function initIcons() {
  document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon) })
}
