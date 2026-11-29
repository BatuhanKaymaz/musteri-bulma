#!/bin/sh
# n8n container'i icinde calisir: Credentials olusturur, workflow'lari ice aktarip yayinlar.
set -eu
DIR=/opt/lead-hunter
CREDS=$(mktemp)
trap 'rm -f "$CREDS"' EXIT

node -e '
const e = process.env;
const anthropic = e.BOOTSTRAP_AI_PROVIDER === "anthropic";
const rawKey = e.BOOTSTRAP_AI_API_KEY || "";
const key = rawKey.startsWith("CHANGE_ME") ? "" : rawKey;
process.stdout.write(JSON.stringify([
  { id: "lhCredPostgres01", name: "LeadHunter DB", type: "postgres",
    data: { host: "postgres", port: 5432, database: "leadhunter", user: "app_user", password: e.BOOTSTRAP_APP_DB_PASSWORD, ssl: "disable" } },
  { id: "lhCredAiHeader01", name: "LeadHunter AI", type: "httpHeaderAuth",
    data: anthropic ? { name: "x-api-key", value: key || "AYARLANMADI" } : { name: "Authorization", value: "Bearer " + (key || "AYARLANMADI") } },
  { id: "lhCredPanelAuth1", name: "LeadHunter Panel", type: "httpBasicAuth",
    data: { user: e.BOOTSTRAP_PANEL_USER, password: e.BOOTSTRAP_PANEL_PASSWORD } },
]));
' > "$CREDS"

n8n import:credentials --input="$CREDS"
n8n import:workflow --separate --input="$DIR/workflows"

for file in "$DIR"/workflows/*.json; do
  id=$(node -e 'console.log(require(process.argv[1]).id)' "$file")
  n8n publish:workflow --id="$id"
done
echo "bootstrap: tamam"
