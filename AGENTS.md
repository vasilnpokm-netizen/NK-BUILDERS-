# Rules for every change in this repository

These are the owner's standing instructions for the NK BUILDERS accounts app.

1. After every change the owner asks for in chat: build the app and test it.
2. Commit with a clear message that says what changed and why.
3. Push to `main`. Never force push.
4. Confirm the GitHub Actions deployment to the live domain succeeded
   (`https://nk-builders.web.app`). Read the latest workflow run.
5. If the build, the test or the deployment fails, do not push broken code.
   Tell the owner why it failed.
6. Never commit secrets (keys, tokens, service accounts) or customer data
   (backups, CSV exports, names, phone numbers). The repository is public.
7. Money stays in paise (whole integers). Receipt numbers are never reused.
8. Deleted entries stay on record. A deleted income entry is a VOID receipt:
   it keeps its number, prints as VOID and never counts in the totals.
