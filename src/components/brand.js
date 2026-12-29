// The NK BUILDERS logo. The image files live in public/brand and public/icons.

import { COMPANY_NAME, COMPANY_TAGLINE, companyAddressLines, companyContactParts, esc } from '../lib/format.js'

export const LOGO_SRC = '/brand/nk-primary-color.png'

/** The NK symbol as an image. Height in pixels. */
export function logoImg(height, extraClass) {
  const h = height || 40
  return '<img src="' + LOGO_SRC + '" alt="' + esc(COMPANY_NAME) + ' logo" height="' + h +
    '" style="height:' + h + 'px;width:auto" class="shrink-0 ' + (extraClass || '') + '" loading="eager">'
}

/** The full lockup: logo, company name, tagline and location. */
export function brandLockup(company, size) {
  const h = size || 40
  const c = company || {}
  const name = c.name || COMPANY_NAME
  const tagline = c.tagline || COMPANY_TAGLINE
  const loc = [c.district, c.state].filter(Boolean).join(', ')
  return '<span class="flex min-w-0 items-center gap-3">' + logoImg(h) +
    '<span class="min-w-0"><span class="block truncate text-[0.95rem] font-extrabold tracking-[0.06em] text-navy-900 dark:text-white">' +
      esc(name) + '</span>' +
    '<span class="block truncate text-[0.58rem] font-semibold tracking-[0.18em] text-slate-500 uppercase dark:text-slate-400">' +
      esc(tagline) + '</span>' +
    (loc ? '<span class="block truncate text-[0.66rem] font-medium text-slate-500 dark:text-slate-400">' + esc(loc) + '</span>' : '') +
    '</span></span>'
}

/** Full company details, for the profile dropdown and print headers. */
export function companyLines(company) {
  const c = company || {}
  const out = []
  companyAddressLines(c).forEach(function (line) { out.push({ label: 'Address', value: line }) })
  if (c.phone) out.push({ label: 'Phone', value: c.phone })
  if (c.email) out.push({ label: 'Email', value: c.email })
  if (c.gstin) out.push({ label: 'GSTIN', value: c.gstin })
  return out
}

export { companyContactParts }
