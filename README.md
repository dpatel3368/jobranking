# Halfmoon plumbing value ranking

A customer form for ranking job type and tag combinations, plus a password-protected page that lists every answer. Customers do not need an account.

- `/` is the form. Anyone with the link can submit.
- `/?t=...` is a personal link for one manager. Their name fills in, and submitting again updates their answer.
- `/admin` is the submissions page. It asks for the admin password.

## Deploy

1. **Put the project on Vercel**, either way:
   - From a terminal in this folder: `npx vercel` and follow the prompts (pick your ProBook team).
   - Or push this folder to a GitHub repo, then in Vercel choose Add New, Project, and import that repo. No build settings to change.
2. **Add storage.** In the Vercel project, open Storage, create a Redis Cloud database and connect it to this project. Use its full connection URL in the secret production environment variable `JOBRANKING_REDIS_URL` (or `REDIS_URL`). Never commit the URL.
3. **Set the admin password.** Settings, Environment Variables, add `ADMIN_PASSWORD` with a password only your team knows.
4. **Redeploy** so the storage and password take effect: Deployments, the latest one, Redeploy (or `npx vercel --prod`).
5. Open `https://<your-project>.vercel.app/admin`, sign in, and create a personal link for each manager.

Send customers the production address (`<your-project>.vercel.app` or your own domain). Preview addresses ask for a Vercel login.

## Changing the form

The rows, their current order and all the wording live in `public/index.html`. The rows are the `DATA` list near the top of the script, in your current value order. Edit, then redeploy.

## Reusing it for another customer

Deploy a copy as a new Vercel project, or keep one storage and set a different `FORM_ID` environment variable on each project so their answers stay separate.
