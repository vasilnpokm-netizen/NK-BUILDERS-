import { COMPANY_NAME, COMPANY_TAGLINE, esc } from '../lib/format.js'
import { emblemSvg } from '../components/emblem.js'
import { authErrorText, login, register, resetPassword } from '../lib/cloud.js'
import { errorBanner } from '../lib/ui.js'

/** Login page. Shown when no user is signed in. */
export function loginPage(root) {
  let mode = 'signin'

  root.innerHTML =
    '<div class="flex min-h-[80vh] items-center justify-center px-1 py-6">' +
      '<div class="w-full max-w-md">' +
        '<div class="mb-6 flex flex-col items-center text-center">' +
          emblemSvg(64) +
          '<h1 class="mt-3 font-[var(--font-display)] text-2xl font-extrabold tracking-[0.14em] text-navy-900 dark:text-white">' +
            esc(COMPANY_NAME) + '</h1>' +
          '<p class="text-[0.62rem] font-semibold tracking-[0.24em] text-slate-500 dark:text-slate-400">' +
            esc(COMPANY_TAGLINE) + '</p>' +
        '</div>' +
        '<div class="panel">' +
          '<h2 class="text-lg" data-title>Sign in</h2>' +
          '<p class="hint mb-4" data-sub>Use your NK BUILDERS account. The data is kept in Firestore.</p>' +
          '<div data-error></div>' +
          '<form data-form novalidate>' +
            '<div class="mb-3 field">' +
              '<label class="label" for="loginEmail">Email</label>' +
              '<input class="input" id="loginEmail" type="email" autocomplete="username" required placeholder="name@example.com">' +
            '</div>' +
            '<div class="mb-1 field">' +
              '<label class="label" for="loginPassword">Password</label>' +
              '<input class="input" id="loginPassword" type="password" autocomplete="current-password" required placeholder="At least 6 characters">' +
            '</div>' +
            '<div class="mb-4 text-right">' +
              '<button type="button" class="text-xs font-semibold text-navy-800 underline-offset-2 hover:underline dark:text-gold-400" data-forgot>Forgot password?</button>' +
            '</div>' +
            '<button class="btn btn-gold w-full" type="submit" data-submit>Sign in</button>' +
          '</form>' +
          '<p class="mt-4 text-center text-sm text-slate-500 dark:text-slate-400">' +
            '<span data-switch-text>New here?</span> ' +
            '<button type="button" class="font-semibold text-navy-800 underline-offset-2 hover:underline dark:text-gold-400" data-switch>Create an account</button>' +
          '</p>' +
        '</div>' +
        '<p class="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">' +
          'Forgot the email? Ask the owner of the Firebase project to add a user in Authentication → Users.' +
        '</p>' +
      '</div>' +
    '</div>'

  const form = root.querySelector('[data-form]')
  const email = root.querySelector('#loginEmail')
  const password = root.querySelector('#loginPassword')
  const errorBox = root.querySelector('[data-error]')
  const submit = root.querySelector('[data-submit]')
  const title = root.querySelector('[data-title]')
  const sub = root.querySelector('[data-sub]')
  const switchText = root.querySelector('[data-switch-text]')
  const switchBtn = root.querySelector('[data-switch]')

  function showError(message) {
    errorBox.innerHTML = message ? errorBanner(message) : ''
  }

  function applyMode() {
    const isSignup = mode === 'signup'
    title.textContent = isSignup ? 'Create account' : 'Sign in'
    sub.textContent = isSignup
      ? 'Make the first account for this app. Then use it on every device.'
      : 'Use your NK BUILDERS account. The data is kept in Firestore.'
    submit.textContent = isSignup ? 'Create account' : 'Sign in'
    password.setAttribute('autocomplete', isSignup ? 'new-password' : 'current-password')
    switchText.textContent = isSignup ? 'Already have an account?' : 'New here?'
    switchBtn.textContent = isSignup ? 'Sign in' : 'Create an account'
    showError('')
  }

  switchBtn.addEventListener('click', function () {
    mode = mode === 'signup' ? 'signin' : 'signup'
    applyMode()
  })

  root.querySelector('[data-forgot]').addEventListener('click', async function () {
    const address = email.value.trim()
    if (!address) return showError('Type your email address first, then click Forgot password.')
    try {
      await resetPassword(address)
      showError('')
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
    if (mode === 'signup' && secret.length < 6) return showError('Use a password with at least 6 characters.')

    submit.disabled = true
    const original = submit.textContent
    submit.textContent = mode === 'signup' ? 'Creating…' : 'Signing in…'
    showError('')
    try {
      if (mode === 'signup') await register(address, secret)
      else await login(address, secret)
      // main.js reacts to the auth change and paints the dashboard.
    } catch (error) {
      showError(authErrorText(error))
      submit.disabled = false
      submit.textContent = original
    }
  })

  applyMode()
  setTimeout(function () { email.focus() }, 50)
  return function () {}
}
