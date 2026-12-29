import {
  DISTRICTS, esc, formatDate, formatDateTime, formatMoney, isValidPhone, normalizePhone, todayISO
} from '../lib/format.js'
import {
  buildBackup, clearAllEntries, clearCompany, getActiveEntries, getState, hasSafetyCopy, importLegacyData,
  legacyEntryCount, previewBackup, readSafetyCopy, restoreFrom, saveCompany, subscribe, totals,
  undoRestore
} from '../lib/store.js'
import { firestoreErrorText } from '../lib/cloud.js'
import { downloadText, emptyState, errorBanner, pageHeader, toast } from '../lib/ui.js'
import { openReceipt } from '../lib/invoice.js'

function districtOptions(current) {
  let html = '<option value="">Select district</option>'
  DISTRICTS.forEach(function (d) {
    html += '<option value="' + esc(d) + '"' + (d === current ? ' selected' : '') + '>' + esc(d) + '</option>'
  })
  html += '<option value="Other"' + (current === 'Other' ? ' selected' : '') + '>Other</option>'
  if (current && DISTRICTS.indexOf(current) < 0 && current !== 'Other') {
    html += '<option value="' + esc(current) + '" selected>' + esc(current) + '</option>'
  }
  return html
}

function csvCell(value) {
  const s = String(value == null ? '' : value)
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}

function failText(error) {
  if (error && error.message && !error.code) return error.message
  return firestoreErrorText(error)
}

/** The preview shown before a restore. */
function previewHtml(preview, currentCount) {
  const rows = []
  rows.push(['Entries in the file', String(preview.entries.length) +
    (preview.repeats ? ' · dropped ' + preview.repeats + (preview.repeats === 1 ? ' repeat' : ' repeats') : '')])
  if (preview.deleted) {
    rows.push(['In the recycle bin', preview.deleted +
      (preview.deleted === 1 ? ' entry' : ' entries') + ' · not in the totals'])
  }
  rows.push(['Total income', formatMoney(preview.income)])
  rows.push(['Total expense', formatMoney(preview.expense)])
  rows.push(['Balance', formatMoney(preview.balance)])
  rows.push(['Dates', formatDate(preview.from) + ' to ' + formatDate(preview.to)])
  if (preview.receipts) {
    rows.push(['Receipts', preview.receiptFrom + ' to ' + preview.receiptTo + ' · ' + preview.receipts +
      (preview.receipts === 1 ? ' number' : ' numbers')])
  }
  rows.push(['Next receipt number', preview.nextSeq
    ? 'NK-' + String(preview.nextSeq).padStart(4, '0')
    : 'not in the file'])
  rows.push(['Company details', preview.hasCompany
    ? preview.companyFields + ' of 7 fields in the file'
    : 'none in the file, the current details stay'])
  rows.push(['Backup made', preview.exportedAt ? formatDateTime(preview.exportedAt) : 'not in the file'])
  rows.push(['Current data', currentCount + (currentCount === 1 ? ' entry' : ' entries') +
    ' will be replaced. The copy is kept for “Bring back earlier data”.'])

  return '<div class="mb-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 dark:border-slate-700 dark:bg-slate-800/40">' +
    '<p class="mb-2 text-sm font-bold">What this file holds</p>' +
    '<table class="w-full text-sm"><tbody>' +
      rows.map(function (r) {
        return '<tr><th class="w-2/5 py-0.5 pr-3 text-left align-top font-medium text-slate-500 dark:text-slate-400">' +
          esc(r[0]) + '</th><td class="py-0.5 align-top font-semibold">' + esc(r[1]) + '</td></tr>'
      }).join('') +
    '</tbody></table>' +
    '<p class="hint mt-2">A second copy of the same entry or the same receipt number is dropped, so a restore never makes a duplicate.</p>' +
  '</div>'
}

export function settingsPage(root) {
  let pendingRestore = null
  let busy = false

  function paint() {
    const state = getState()
    const c = state.company
    const active = getActiveEntries()
    const binCount = state.entries.length - active.length
    const legacy = legacyEntryCount()

    let html = pageHeader('Settings', 'Company details print on every receipt. Backups keep the data safe.')

    html += '<div class="grid gap-4 lg:grid-cols-3">' +
      '<div class="panel lg:col-span-2">' +
        '<h2 class="text-base">Company details</h2>' +
        '<p class="hint mb-3">Empty fields stay hidden on receipts. Saved in Cloud Firestore.</p>' +
        '<div data-company-error></div>' +
        '<form data-company-form novalidate><div class="grid gap-3 sm:grid-cols-2">' +
          '<div class="field"><label class="label" for="cName">Company name</label>' +
            '<input class="input" id="cName" maxlength="80" placeholder="NK BUILDERS" value="' + esc(c.name) + '"></div>' +
          '<div class="field"><label class="label" for="cTagline">Tagline</label>' +
            '<input class="input" id="cTagline" maxlength="80" placeholder="CONTRACTING AND ENGINEERING" value="' + esc(c.tagline) + '"></div>' +
          '<div class="field sm:col-span-2"><label class="label" for="cAddress">Address</label>' +
            '<textarea class="input" id="cAddress" maxlength="200" placeholder="Building, street, place">' + esc(c.address) + '</textarea></div>' +
          '<div class="field"><label class="label" for="cDistrict">District</label>' +
            '<select class="input" id="cDistrict">' + districtOptions(c.district) + '</select></div>' +
          '<div class="field"><label class="label" for="cState">State</label>' +
            '<input class="input" id="cState" maxlength="60" placeholder="Kerala" value="' + esc(c.state) + '"></div>' +
          '<div class="field"><label class="label" for="cPin">PIN code</label>' +
            '<input class="input" id="cPin" maxlength="6" inputmode="numeric" placeholder="6 digits" value="' + esc(c.pin) + '"></div>' +
          '<div class="field"><label class="label" for="cPhone">Phone</label>' +
            '<input class="input" id="cPhone" type="tel" maxlength="16" inputmode="tel" placeholder="98470 12345" value="' + esc(c.phone) + '"></div>' +
          '<div class="field"><label class="label" for="cEmail">Email</label>' +
            '<input class="input" id="cEmail" type="email" maxlength="80" placeholder="name@example.com" value="' + esc(c.email) + '"></div>' +
          '<div class="field"><label class="label" for="cGstin">GSTIN (optional)</label>' +
            '<input class="input" id="cGstin" maxlength="15" value="' + esc(c.gstin) + '"></div>' +
        '</div>' +
        '<div class="mt-4 flex flex-wrap gap-2">' +
          '<button class="btn btn-primary" type="submit">Save company details</button>' +
          '<button class="btn btn-ghost" type="button" data-clear-company>Clear company details</button>' +
        '</div></form>' +
      '</div>' +

      '<div class="space-y-4">' +
        '<div class="panel">' +
          '<h2 class="text-base">Account</h2>' +
          '<p class="hint mt-1">Signed in with email and password.</p>' +
          '<button class="btn btn-ghost mt-3 w-full" type="button" data-signout>Sign out</button>' +
        '</div>' +
        '<div class="panel">' +
          '<h2 class="text-base">Data</h2>' +
          '<p class="hint mt-1">' + active.length + ' entries · income ' +
            esc(formatMoney(totals(active).income)) + ' · expense ' +
            esc(formatMoney(totals(active).expense)) + '</p>' +
          (binCount
            ? '<p class="hint mt-1">' + binCount + (binCount === 1 ? ' entry' : ' entries') +
              ' in the recycle bin, not in the totals.</p>'
            : '') +
          '<div class="mt-3 grid gap-2">' +
            '<button class="btn btn-ghost" type="button" data-backup>Download JSON backup</button>' +
            '<button class="btn btn-ghost" type="button" data-csv>Download CSV</button>' +
            '<a class="btn btn-ghost" href="#/recycle-bin">Open the recycle bin</a>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>'

    if (legacy > 0) {
      html += '<div class="panel mt-4">' +
        '<h2 class="text-base">Import the old browser data</h2>' +
        '<p class="hint mb-3">This browser still has ' + legacy + (legacy === 1 ? ' entry' : ' entries') +
          ' from the earlier version of the app. Import copies them into Firestore. An entry that is already there is skipped, so a second import adds nothing.</p>' +
        '<button class="btn btn-primary" type="button" data-import>Import ' + legacy +
          (legacy === 1 ? ' entry' : ' entries') + '</button>' +
      '</div>'
    }

    html += '<div class="panel mt-4">' +
      '<h2 class="text-base">Restore and clear</h2>' +
      '<p class="hint mb-3">Restore replaces the current entries after you confirm. The earlier data is kept, so you can bring it back.</p>' +
      '<input class="input mb-2" type="file" accept="application/json,.json" data-file>' +
      '<p class="hint mb-2" data-file-info></p>' +
      '<div data-preview></div>' +
      '<div class="flex flex-wrap gap-2">' +
        '<button class="btn btn-danger" type="button" data-restore disabled>Restore from file</button>' +
        '<button class="btn btn-ghost" type="button" data-undo' + (hasSafetyCopy() ? '' : ' hidden') + '>Bring back earlier data</button>' +
        '<button class="btn btn-danger" type="button" data-clear>Clear all entries</button>' +
      '</div>' +
    '</div>'

    root.innerHTML = html

    const companyError = root.querySelector('[data-company-error]')
    root.querySelector('[data-company-form]').addEventListener('submit', async function (ev) {
      ev.preventDefault()
      companyError.innerHTML = ''
      const pin = root.querySelector('#cPin').value.replace(/\D/g, '')
      const phone = root.querySelector('#cPhone').value.trim()
      const email = root.querySelector('#cEmail').value.trim()
      const gstin = root.querySelector('#cGstin').value.replace(/\s+/g, '').toUpperCase()
      if (pin && !/^\d{6}$/.test(pin)) return (companyError.innerHTML = errorBanner('PIN code must be 6 digits.'))
      if (!isValidPhone(phone)) return (companyError.innerHTML = errorBanner('Phone must be 10 digits and start with 6 to 9.'))
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return (companyError.innerHTML = errorBanner('Enter a valid email address.'))
      if (gstin && !/^[0-9A-Z]{15}$/.test(gstin)) return (companyError.innerHTML = errorBanner('GSTIN must be 15 letters and digits.'))
      try {
        await saveCompany({
          name: root.querySelector('#cName').value,
          tagline: root.querySelector('#cTagline').value,
          address: root.querySelector('#cAddress').value,
          district: root.querySelector('#cDistrict').value,
          state: root.querySelector('#cState').value,
          pin,
          phone: normalizePhone(phone),
          email,
          gstin
        })
        toast('Company details saved.')
        paint()
      } catch (error) {
        companyError.innerHTML = errorBanner(failText(error))
      }
    })

    root.querySelector('[data-clear-company]').addEventListener('click', async function () {
      if (!window.confirm('Clear all company details?')) return
      try {
        await clearCompany()
        toast('Company details cleared.')
        paint()
      } catch (error) {
        toast(failText(error), 'error')
      }
    })

    root.querySelector('[data-signout]').addEventListener('click', async function () {
      const { logout } = await import('../lib/cloud.js')
      await logout()
    })

    root.querySelector('[data-backup]').addEventListener('click', async function () {
      try {
        const data = await buildBackup()
        downloadText('nk-builders-backup-' + todayISO() + '.json', JSON.stringify(data, null, 2), 'application/json')
        toast('Backup download started: ' + data.entries.length + ' entries, recycle bin included.')
      } catch (error) {
        toast(failText(error), 'error')
      }
    })

    root.querySelector('[data-csv]').addEventListener('click', function () {
      const lines = ['Date,Type,Party,Phone,Address,District,Project/Site,Description,Amount (INR),Mode,Receipt No']
      getActiveEntries().forEach(function (e) {
        lines.push([formatDate(e.date), e.type === 'income' ? 'Income' : 'Expense', e.party, e.phone, e.address,
          e.district, e.site, e.description, (e.amount / 100).toFixed(2), e.mode, e.receiptNo || '']
          .map(csvCell).join(','))
      })
      downloadText('nk-builders-entries-' + todayISO() + '.csv',
        '\uFEFF' + lines.join('\r\n') + '\r\n', 'text/csv;charset=utf-8')
      toast('CSV download started.')
    })

    const importBtn = root.querySelector('[data-import]')
    if (importBtn) {
      importBtn.addEventListener('click', async function () {
        if (busy) return
        if (!window.confirm('Copy the entries from this browser into Firestore? Entries that are already there are skipped.')) return
        busy = true
        importBtn.disabled = true
        importBtn.textContent = 'Importing…'
        try {
          const result = await importLegacyData()
          toast('Import done: ' + result.imported + ' added, ' + result.skipped + ' already there.')
          busy = false
          paint()
        } catch (error) {
          toast(failText(error), 'error')
          busy = false
          importBtn.disabled = false
          importBtn.textContent = 'Import ' + legacy + (legacy === 1 ? ' entry' : ' entries')
        }
      })
    }

    const fileInput = root.querySelector('[data-file]')
    const info = root.querySelector('[data-file-info]')
    const previewBox = root.querySelector('[data-preview]')
    const restoreBtn = root.querySelector('[data-restore]')
    let pendingPreview = null

    fileInput.addEventListener('change', function () {
      pendingRestore = null
      pendingPreview = null
      restoreBtn.disabled = true
      info.textContent = ''
      previewBox.innerHTML = ''
      const file = fileInput.files && fileInput.files[0]
      if (!file) return
      const reader = new FileReader()
      reader.onload = function () {
        let data = null
        try { data = JSON.parse(String(reader.result)) } catch (e) {
          info.textContent = 'The file could not be read. Choose a valid JSON backup.'
          return
        }
        const preview = previewBackup(data)
        if (!preview || !preview.entries.length) {
          info.textContent = 'This file has no valid entries.'
          return
        }
        pendingRestore = data
        pendingPreview = preview
        previewBox.innerHTML = previewHtml(preview, getState().entries.length)
        restoreBtn.disabled = false
      }
      reader.onerror = function () { info.textContent = 'The file could not be read.' }
      reader.readAsText(file)
    })

    restoreBtn.addEventListener('click', async function () {
      if (!pendingRestore || !pendingPreview || busy) return
      const currentCount = getState().entries.length
      if (!window.confirm('Replace the current ' + currentCount + ' entries with ' +
        pendingPreview.entries.length + ' entries from the file? The current data is kept, so you can bring it back.')) return
      busy = true
      restoreBtn.disabled = true
      try {
        await restoreFrom(pendingRestore)
        toast('Restore done: ' + pendingPreview.entries.length + ' entries.')
        pendingRestore = null
        pendingPreview = null
        busy = false
        paint()
      } catch (error) {
        toast(failText(error), 'error')
        busy = false
        restoreBtn.disabled = false
      }
    })

    root.querySelector('[data-undo]').addEventListener('click', async function () {
      if (busy) return
      const earlier = readSafetyCopy()
      if (!earlier) return toast('There is no earlier data to bring back.', 'warn')
      if (!window.confirm('Bring back the data from before the restore?')) return
      busy = true
      try {
        if (await undoRestore()) toast('Earlier data brought back.')
        else toast('The earlier data could not be read.', 'error')
      } catch (error) {
        toast(failText(error), 'error')
      }
      busy = false
      paint()
    })

    root.querySelector('[data-clear]').addEventListener('click', async function () {
      if (busy) return
      const count = getState().entries.length
      if (!count) return toast('There is no data to clear.', 'warn')
      if (!window.confirm('Remove all ' + count + ' entries? Take a backup first.')) return
      if (!window.confirm('Are you sure? This clears every entry. Receipt numbers stay used.')) return
      busy = true
      try {
        if (await clearAllEntries()) toast('All entries cleared.')
      } catch (error) {
        toast(failText(error), 'error')
      }
      busy = false
      paint()
    })
  }

  paint()
  return subscribe(function () {
    // Firestore keeps the page in step with other devices.
    if (!document.body.contains(root)) return
  })
}

export { emptyState, openReceipt }
