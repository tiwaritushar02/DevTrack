const crypto = require("node:crypto");
const { Flow } = require("../models/github");

const digest = value => crypto.createHash("sha256").update(value).digest("base64url");
const random = () => crypto.randomBytes(32).toString("base64url");
const callback = () => new URL("/github/callback", process.env.FRONTEND_URL).href;
const configured = () => Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET &&
    process.env.GITHUB_WEBHOOK_SECRET && process.env.FRONTEND_URL);

async function authorize(scope, fullName) {
    const state = random();
    const verifier = random();
    const query = new URLSearchParams({
        client_id: process.env.GITHUB_CLIENT_ID, redirect_uri: callback(), state,
        code_challenge: digest(verifier), code_challenge_method: "S256"
    });
    await Flow.create({ ...scope, _id: digest(state), fullName, verifier, expires: new Date(Date.now() + 600000) });
    return { state, url: "https://github.com/login/oauth/authorize?" + query };
}

async function github(url, options) {
    const response = await fetch(url, {
        ...options, redirect: "error", signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error("GitHub request failed");
    return response.json();
}

async function findPage(path, field, token, match) {
    for (let page = 1; ; page++) {
        const data = await github(`https://api.github.com${path}?per_page=100&page=${page}`, {
            headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token }
        });
        const found = data[field].find(match);
        if (found || page * 100 >= data.total_count || data[field].length < 100) return found;
    }
}

async function verifyRepository(flow, code) {
    const result = await github("https://github.com/login/oauth/access_token", {
        method: "POST", headers: { Accept: "application/json" },
        body: new URLSearchParams({
            client_id: process.env.GITHUB_CLIENT_ID, client_secret: process.env.GITHUB_CLIENT_SECRET,
            code, code_verifier: flow.verifier, redirect_uri: callback()
        })
    });
    const token = result.access_token;
    if (!token) return null;
    const name = flow.fullName.toLowerCase();
    const installation = await findPage("/user/installations", "installations", token,
        item => !item.suspended_at && item.account.login.toLowerCase() === name.split("/")[0]);
    if (!installation) return null;
    const repo = await findPage(`/user/installations/${installation.id}/repositories`, "repositories", token,
        item => item.full_name.toLowerCase() === name && item.permissions?.admin === true);
    if (!repo) return null;
    return { repositoryId: repo.id, installationId: installation.id, fullName: repo.full_name };
}

module.exports = { configured, authorize, verifyRepository, digest };
