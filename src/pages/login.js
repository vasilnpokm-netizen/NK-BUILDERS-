import { COMPANY_NAME, COMPANY_TAGLINE, companyTagline, esc } from '../lib/format.js'
import { LOGO_SRC } from '../components/brand.js'
import { authErrorText, login, resetPassword } from '../lib/cloud.js'
import { errorBanner } from '../lib/ui.js'

/** Login page. Shown when no user is signed in. There is no sign-up. */
export function loginPage(root) {
  root.innerHTML =
    '<div class="flex min-h-screen items-center justify-center px-4 py-10">' +
      '<div class="w-full max-w-md">' +
        '<div class="mb-6 flex flex-col items-center text-center">' +
          '<img src="' + LOGO_SRC + '" alt="' + esc(COMPANY_NAME) + ' logo" style="height:96px;width:auto">' +
          '<h1 class="mt-3 text-2xl font-extrabold tracking-[0.1em]">' + esc(COMPANY_NAME) + '</h1>' +
          '<p class="text-[0.6rem] font-semibold tracking-[0.24em] text-slate-500 uppercase dark:text-slate-400">' +
            esc(companyTagline({})) + '</p>' +
        '</div>' +
        '<div class="panel">' +
          '<h2 class="text-lg">Sign in</h2>' +
          '<p class="hint mb-4">Use your NK BUILDERS account. The entries are kept in Cloud Firestore.</p>' +
          '<div data-error></div>' +
          '<form data-form novalidate>' +
            '<div class="mb-3 field">' +
              '<label class="label" for="loginEmail">Email</label>' +
              '<input class="input" id="loginEmail" type="email" autocomplete="username" required placeholder="name@example.com">' +
            '</div>' +
            '<div class="mb-1 field">' +
              '<label class="label" for="loginPassword">Password</label>' +
              '<input class="input" id="loginPassword" type="password" autocomplete="current-password" required placeholder="Your password">' +
            '</div>' +
            '<div class="mb-4 text-right">' +
              '<button type="button" class="text-xs font-semibold text-brand-500 underline-offset-2 hover:underline" data-forgot>Forgot password?</button>' +
            '</div>' +
            '<button class="btn btn-primary w-full" type="submit" data-submit>Sign in</button>' +
          '</form>' +
        '</div>' +
        '<p class="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">' +
          'No sign-up here. The owner of the Firebase project adds each user in Authentication → Users.' +
        '</p>' +
        '<p class="mt-2 text-center text-[0.68rem] text-slate-400">' + esc(COMPANY_TAGLINE) + ' · accounts</p>' +
      '</div>' +
    '</div>'

  const form = root.querySelector('[data-form]')
  const email = root.querySelector('#loginEmail')
  const password = root.querySelector('#loginPassword')
  const errorBox = root.querySelector('[data-error]')
  const submit = root.querySelector('[data-submit]')

  function showError(message) {
    errorBox.innerHTML = message ? errorBanner(message) : ''
  }

  root.querySelector('[data-forgot]').addEventListener('click', async function () {
    const address = email.value.trim()
    if (!address) return showError('Type your email address first, then click Forgot password.')
    try {
      await resetPassword(address)
      errorBox.innerHTML = '<p class="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">' +
        'Password reset email sent to ' + esc(address) + '.</p>'
    } catch (error) {
      showError(authErrorText(error))
    }
  })

  form.addEventListener('submit', async function (ev) {
    ev.preventDefault()
    const address = email.value.trim()
    const secret = password.value
    if (!address) return showError('Enter your email address.')
    if (!secret) return showError('Enter your password.')

    submit.disabled = true
    submit.textContent = 'Signing in…'
    showError('')
    try {
      await login(address, secret)
      // main.js reacts to the auth change and paints the dashboard.
    } catch (error) {
      showError(authErrorText(error))
      submit.disabled = false
      submit.textContent = 'Sign in'
    }
  })

  setTimeout(function () { email.focus() }, 50)
  return function () {}
}
