const paths = {
  log: "M5 3h14v18H5zM9 8h6M9 12h6M9 16h3",
  paper: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z M14 3v6h6 M8 14l2.5 2.5L16 11",
  settings: "M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  close: "M6 6l12 12M18 6 6 18",
  refresh: "M20 10a8 8 0 1 0-.6 6M20 4v6h-6",
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  math: "M4 7h6M7 4v6M15 7h5M5 15l4 4m0-4-4 4m10-4h5m-5 4h5",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  globe: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18",
  lab: "M8 3h8m-6 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8",
  send: "M3 10l18-7-7 18-3-8-8-3M11 13 21 3",
  check: "M4 12l5 5L20 6"
}

export function icon(name: keyof typeof paths) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
}

export function subjectIcon(subject: string) {
  const name = /数学/.test(subject) ? "math" : /语文|历史/.test(subject) ? "book" :
    /英语|地理/.test(subject) ? "globe" : /物理|化学|生物/.test(subject) ? "lab" : "paper"
  return `<i class="${name}">${icon(name)}</i>`
}

export const illustration = `<svg aria-hidden="true" viewBox="0 0 156 112" width="156" height="112">
  <defs>
    <linearGradient id="sheet" x2=".7" y2="1"><stop stop-color="#84caff"/><stop offset="1" stop-color="#2761f6"/></linearGradient>
    <linearGradient id="seal" x2=".4" y2="1"><stop stop-color="#4eb4ff"/><stop offset="1" stop-color="#124be0"/></linearGradient>
  </defs>
  <rect x="42" y="14" width="62" height="82" rx="11" transform="rotate(-16 73 55)" fill="url(#sheet)"/>
  <g transform="rotate(9 85 53)">
    <rect x="54" y="12" width="62" height="82" rx="11" fill="#fff" stroke="#cedfff" stroke-width="2"/>
    <path d="M68 31h20" stroke="#2761f6" stroke-width="6" stroke-linecap="round"/>
    <path d="M68 46h34M68 58h34M68 70h16" stroke="#c5d9ff" stroke-width="5" stroke-linecap="round"/>
  </g>
  <circle cx="108" cy="80" r="21" fill="url(#seal)" stroke="white" stroke-width="3"/>
  <path d="M99 80l6 6 12-13" stroke="white" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M24 50v12m-6-6h12m104-29v10m-5-5h10" stroke="#78abff" stroke-width="3" stroke-linecap="round"/>
</svg>`
