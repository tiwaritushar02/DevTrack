# GitHub App setup and operations

DevTrack uses a GitHub App on github.com. The app is optional. Without configuration the existing issue workflow remains available, the GitHub management page explains what is missing and the webhook returns 503.

## Register and install the App

1. In GitHub developer settings, [register a GitHub App](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/registering-a-github-app). Choose a name, set the homepage to your production Vercel origin and limit installation to your account if that covers all repositories.
2. Under user authorization, set the callback to `https://YOUR-VERCEL-HOST/github/callback`. Use the exact same origin as Render's `FRONTEND_URL`. Keep user token expiration enabled. Leave automatic user authorization during installation off. Users start authorization inside DevTrack. The existing Vercel SPA rewrite serves the callback.
3. Enable webhooks and enter `https://YOUR-RENDER-HOST/api/github/webhook`. Generate a random secret such as the output of `openssl rand -hex 32`. Save the same value in Render. Keep TLS verification enabled.
4. Configure only these repository permissions and [event subscriptions](https://docs.github.com/en/webhooks/webhook-events-and-payloads).

| Repository permission | Access | Events |
| --- | --- | --- |
| Metadata | Read, included by GitHub | Repository |
| Contents | Read | Push |
| Pull requests | Read | Pull request |
| Commit statuses | Optional read | Status, for commit CI status updates |

Installation and installation repository events are included by GitHub. No repository writes, organisation permissions, personal access token or private signing key are needed. This integration uses the [GitHub App user authorization flow](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app) for connection verification. It never mints an installation token.

5. Generate a client secret in the App settings. Copy the client ID and secret into Render's environment settings. Install the App using **Only select repositories** and select the required repositories. Approve any updated permission requests when changing an installation.

## Deployment settings

| Service | Variable | Value |
| --- | --- | --- |
| Render | GITHUB_CLIENT_ID | App client ID, distinct from the numeric App ID |
| Render | GITHUB_CLIENT_SECRET | Generated GitHub App client secret |
| Render | GITHUB_WEBHOOK_SECRET | Random secret shared only with the GitHub webhook |
| Render | FRONTEND_URL | Exact Vercel origin, for example `https://example.vercel.app` |
| Render | MONGO_URI, JWT_SECRET | Existing DevTrack database and session settings |
| Vercel | VITE_API_URL | Existing Render API URL, for example `https://example.onrender.com/api` |

Keep GitHub secrets out of Vercel, source control, frontend bundles and logs. Redeploy both services after configuring them. For local development use a separate test App, the local frontend callback and a public HTTPS webhook endpoint forwarding to the backend. Avoid logging callback query strings, raw webhook bodies or authorization headers.

## Connect and verify

1. Sign in to DevTrack as an organisation administrator or the project's manager. Open the project's **GitHub** tab, enter `owner/repository`, and choose **Connect with GitHub**. Use a GitHub account with admin access to the selected repository. Finish in the same browser tab within ten minutes.
2. DevTrack checks user and project access before starting and completing authorization. The callback sends a one-use code and state to Render. A hashed state record binds a short-lived PKCE verifier to the DevTrack account, organisation, project and requested repository. Render verifies the user's [installation and repository access](https://docs.github.com/en/rest/apps/installations) and discards the token after the lookup. Only the binding and identifiers persist. A repository can belong to one DevTrack project at a time. A project can connect several repositories.
3. Check which DevTrack users can access the project before linking private repositories. **All authorised project viewers can read linked metadata**, including commit subject lines, branch names, PR titles and GitHub handles. Opening a private GitHub URL still requires GitHub access. Disconnecting removes current links and stops new events. Audit history is retained.
4. Create an issue. Copy its displayed key and use it in a new branch push, for example `Fix export timeout DEV-101`, or in the PR description, for example `Closes DEV-101`. Substitute the actual issue key. Matching is case insensitive and supports multiple keys. The integration does not change DevTrack issue status.
5. Check **Issue Details → GitHub** and **Activity history**. Use **Refresh links** to reload the links, or reload the page to see both sections. Close or merge the PR to verify updates. Previously linked PRs remain tracked even if their description changes.

## Data flow and recovery

- At backend startup, a sparse unique index and atomic counter support global `DEV-101` style identifiers. Missing keys are assigned in batches of 500 without replacing existing IDs, timestamps, or relationships. Gaps are possible. Allow additional startup time on the first deployment and back up the database before rollout.
- The webhook reads raw JSON before Express parses it, [checks the HMAC-SHA256 signature](https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries) and requires a delivery ID. It matches both installation and repository IDs to the server-side binding. Issue queries use the linked organisation and project. Unmatched events and ping deliveries are acknowledged without issue changes.
- A MongoDB delivery record claims each delivery ID. Concurrent or completed repeats receive 202. Successful deliveries receive 200. On a processing error the claim is released and the endpoint returns 503. After a process crash wait 60 seconds before retrying. A unique index on delivery, issue and resource prevents duplicate audit rows on retry. Keep delivery records for deduplication and monitor their storage growth.
- Pushes record commits and branch activity. PR events record draft, open, closed and merged state. The latest PR update time wins over delayed events. Commit status shows pushed until an optional Status event arrives for the linked SHA. It shows the latest reported status, not a rollup of Checks or Actions. Branch deletes and recreations update existing links. Removing an installation or repository, deleting or transferring a repository disconnects the binding.
- Links are derived from append-only activity rows. No existing GitHub history is imported. Only commits included in branch push payloads are processed. GitHub limits large deliveries and may omit events. Tag pushes are ignored.
- In GitHub App settings, check **Advanced → Recent deliveries** for failures. For 401 compare webhook secrets and ensure the proxy preserves raw bytes. For 503 check Render availability, configuration and MongoDB. After recovery [redeliver the failed webhook](https://docs.github.com/en/webhooks/testing-and-troubleshooting-webhooks/redelivering-webhooks). A sleeping Render service can miss GitHub's response deadline. For an authorization failure confirm the callback origin, selected installation and GitHub admin rights, then start a new connection.

## Automated checks

Install backend and frontend dependencies and Playwright Chromium. Use a disposable loopback MongoDB. The tests create and drop randomly named databases. No GitHub credentials are needed.

```sh
cd backend
TEST_MONGO_PORT=27017 node scripts/testRegistration.js
cd ../frontend
npm run build
npm run lint
# Run npm run dev on localhost:5173 in another terminal before browser tests.
TEST_MONGO_PORT=27017 npx playwright test tests/board.spec.js tests/notifications.spec.js
```

The backend tests simulate GitHub OAuth responses. Browser tests send signed synthetic deliveries through Express. Verify a real installation and a real push after deployment.
