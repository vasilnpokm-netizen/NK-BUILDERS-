// The NK BUILDERS emblem: navy shield, gold ring, "NK" monogram.

export function emblemSvg(size) {
  const px = size || 44
  return '<svg width="' + px + '" height="' + px + '" viewBox="0 0 64 64" aria-hidden="true" class="shrink-0">' +
    '<path d="M32 2 58 9v24c0 15-11 25-26 29C17 58 6 48 6 33V9L32 2z" fill="#0f2540"></path>' +
    '<path d="M32 6 54 12v21c0 13-9.5 21.5-22 25C19.5 54.5 10 46 10 33V12L32 6z" fill="none" stroke="#e0a33e" stroke-width="1.6"></path>' +
    '<text x="32" y="39" text-anchor="middle" font-family="Georgia,serif" font-size="19" font-weight="700" fill="#e0a33e">NK</text>' +
    '</svg>'
}
