import { DISTRICTS, MODES, esc, formatRupeesPlain, isValidISODate, isValidPhone, normalizePhone, parsePaise, todayISO } from '../lib/format.js'
import { addEntry, getEntry, getState, updateEntry } from '../lib/store.js'
import { firestoreErrorText } from '../lib/cloud.js'
import { errorBanner, pageHeader, toast } from '../lib/ui.js'
import { navigate } from '../lib/router.js'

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

/** Text for a failed save. */
function friendly(error) {
  if (error && error.message && !error.code) return error.message
  return firestoreErrorText(error)
}

function modeOptions(current) {
  return MODES.map(function (m) {
    return '<option value="' + esc(m) + '"' + (m === current ? ' selected' : '') + '>' + esc(m) + '</option>'
  }).join('')
}

export function entryPage(root, params) {
  const editId = params && params.id ? params.id : null
  const existing = editId ? getEntry(editId) : null
  const value = existing || {
    type: 'income', date: todayISO(), party: '', phone: '', address: '', district: '',
    site: '', description: '', amount: null, mode: 'Cash'
  }

  root.innerHTML = pageHeader(
    existing ? 'Edit entry' : 'Add entry',
    existing ? 'The receipt number does not change.' : 'Income gets a new receipt number. Expense does not.',
    '<a class="btn btn-ghost" href="#/transactions">All transactions</a>'
  ) +
    '<div class="panel max-w-3xl">' +
      '<div data-error></div>' +
      '<form data-form novalidate>' +
        '<div class="mb-4">' +
          '<span class="label">Type</span>' +
          '<div class="flex flex-wrap gap-2">' +
            '<label class="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-semibold dark:border-slate-700">' +
              '<input type="radio" name="type" value="income" class="h-4 w-4 accent-gold-600"' + (value.type === 'income' ? ' checked' : '') + '> Income' +
            '</label>' +
            '<label class="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-semibold dark:border-slate-700">' +
              '<input type="radio" name="type" value="expense" class="h-4 w-4 accent-gold-600"' + (value.type === 'expense' ? ' checked' : '') + '> Expense' +
            '</label>' +
          '</div>' +
        '</div>' +
        '<div class="grid gap-4 sm:grid-cols-2">' +
          '<div class="field"><label class="label" for="eDate">Date *</label>' +
            '<input class="input" id="eDate" type="date" required value="' + esc(value.date) + '"></div>' +
          '<div class="field"><label class="label" for="eParty">Name *</label>' +
            '<input class="input" id="eParty" type="text" maxlength="80" required value="' + esc(value.party) + '" autocomplete="off"></div>' +
          '<div class="field"><label class="label" for="eAmount">Amount (₹) *</label>' +
            '<input class="input" id="eAmount" type="text" inputmode="decimal" required placeholder="0.00" value="' +
              esc(value.amount ? formatRupeesPlain(value.amount) : '') + '" autocomplete="off"></div>' +
          '<div class="field"><label class="label" for="ePhone">Phone</label>' +
            '<input class="input" id="ePhone" type="tel" maxlength="16" inputmode="tel" placeholder="98470 12345" value="' +
              esc(value.phone) + '" autocomplete="off"></div>' +
          '<div class="field sm:col-span-2"><label class="label" for="eAddress">Address (optional)</label>' +
            '<textarea class="input" id="eAddress" maxlength="160" placeholder="House, street, place">' + esc(value.address) + '</textarea></div>' +
          '<div class="field"><label class="label" for="eDistrict">District (optional)</label>' +
            '<select class="input" id="eDistrict">' + districtOptions(value.district) + '</select></div>' +
          '<div class="field"><label class="label" for="eMode">Payment mode *</label>' +
            '<select class="input" id="eMode">' + modeOptions(value.mode) + '</select></div>' +
          '<div class="field"><label class="label" for="eSite">Project / Site</label>' +
            '<input class="input" id="eSite" type="text" maxlength="120" value="' + esc(value.site) + '" autocomplete="off"></div>' +
          '<div class="field"><label class="label" for="eDesc">Description</label>' +
            '<input class="input" id="eDesc" type="text" maxlength="120" value="' + esc(value.description) + '" autocomplete="off"></div>' +
        '</div>' +
        '<div class="mt-5 flex flex-wrap gap-2">' +
          '<button class="btn btn-gold" type="submit" data-submit>' + (existing ? 'Update entry' : 'Save entry') + '</button>' +
          '<button class="btn btn-ghost" type="button" data-cancel>Cancel</button>' +
        '</div>' +
      '</form>' +
    '</div>'

  const form = root.querySelector('[data-form]')
  const errorBox = root.querySelector('[data-error]')

  function showError(message) {
    errorBox.innerHTML = message ? errorBanner(message) : ''
  }

  form.addEventListener('submit', async function (ev) {
    ev.preventDefault()
    showError('')

    const typeEl = form.querySelector('input[name="type"]:checked')
    const data = {
      type: typeEl ? typeEl.value : 'income',
      date: root.querySelector('#eDate').value,
      party: root.querySelector('#eParty').value.trim(),
      phone: normalizePhone(root.querySelector('#ePhone').value),
      address: root.querySelector('#eAddress').value.trim(),
      district: root.querySelector('#eDistrict').value,
      site: root.querySelector('#eSite').value.trim(),
      description: root.querySelector('#eDesc').value.trim(),
      mode: root.querySelector('#eMode').value,
      amount: parsePaise(root.querySelector('#eAmount').value)
    }

    if (!isValidISODate(data.date)) return showError('Enter a valid date.')
    if (!data.party) return showError('Enter the name.')
    if (!isValidPhone(data.phone)) return showError('Phone must be 10 digits and start with 6 to 9.')
    if (data.amount === null) return showError('Enter an amount above zero, for example 1500.50.')
    if (MODES.indexOf(data.mode) < 0) return showError('Select a payment mode.')

    const submit = form.querySelector('[data-submit]')
    if (submit.disabled) return
    submit.disabled = true
    const label = submit.textContent
    submit.textContent = 'Saving…'

    try {
      if (existing) {
        await updateEntry(existing.id, data)
        toast('Entry updated: ' + data.party)
      } else {
        const created = await addEntry(data)
        toast(data.type === 'income'
          ? 'Income saved. Receipt ' + created.receiptNo
          : 'Expense saved: ' + data.party)
      }
      navigate('/dashboard')
    } catch (error) {
      showError(friendly(error))
      submit.disabled = false
      submit.textContent = label
    }
  })

  root.querySelector('[data-cancel]').addEventListener('click', function () {
    navigate(existing ? '/transactions' : '/dashboard')
  })

  setTimeout(function () { root.querySelector('#eParty').focus() }, 40)
  return function () {}
}

export function entryPageTitle() {
  return 'Add Entry · ' + (getState().entries.length || 0) + ' entries'
}
