import { writeFile } from "node:fs/promises";

const CLIENT_ID = "178c6fc778ccc68e1d6a"; // GitHub CLI's public OAuth client
const SCOPE = "repo";

const form = (obj) =>
  new URLSearchParams(obj).toString();

async function start() {
  const res = await fetch("https://github.com/login/device/code", {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/x-www-form-urlencoded",
      "user-agent": "moreigga-cave-setup",
    },
    body: form({ client_id: CLIENT_ID, scope: SCOPE }),
  });
  if (!res.ok) throw new Error(`device/code ${res.status}: ${await res.text()}`);
  return res.json();
}

async function poll(device_code, interval) {
  const res = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/x-www-form-urlencoded",
      "user-agent": "moreigga-cave-setup",
    },
    body: form({
      client_id: CLIENT_ID,
      device_code,
      grant_type: "urn:ietf:params:oauth:grant-type:device_code",
    }),
  });
  return res.json();
}

const started = await start();
console.log("VERIFY_URL=" + started.verification_uri);
console.log("USER_CODE=" + started.user_code);
console.log("EXPIRES_IN=" + started.expires_in);

const deadline = Date.now() + Math.min(started.expires_in, 900) * 1000;
let interval = (started.interval || 5) * 1000;

while (Date.now() < deadline) {
  await new Promise((r) => setTimeout(r, interval));
  const out = await poll(started.device_code, interval);
  if (out.access_token) {
    await writeFile(".gh-token", out.access_token, "utf8");
    console.log("TOKEN_OK");
    const me = await fetch("https://api.github.com/user", {
      headers: { authorization: `Bearer ${out.access_token}`, "user-agent": "moreigga-cave-setup" },
    }).then((r) => r.json());
    console.log("LOGIN=" + me.login);
    process.exit(0);
  }
  if (out.error === "authorization_pending") continue;
  if (out.error === "slow_down") {
    interval += 5000;
    continue;
  }
  if (out.error === "expired_token") {
    console.log("EXPIRED");
    process.exit(1);
  }
  if (out.error) {
    console.log("ERROR=" + out.error + " " + (out.error_description || ""));
    process.exit(1);
  }
}
console.log("TIMEOUT");
