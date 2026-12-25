# Creates a Turso database, copies the local data into it, links it to the Vercel project and redeploys.
# The secrets go straight from the Turso CLI to Vercel; nothing is written to disk or printed.
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)
$db = 'ak-tech-erp'

function Assert-Ok($step) { if ($LASTEXITCODE -ne 0) { throw "Failed: $step" } }

$project = (Get-Content .vercel\project.json -Raw | ConvertFrom-Json).projectName
if ($project -ne $db) { throw "This folder is linked to '$project', not '$db'." }

# this CLI exits with code 0 even when logged out, so read what it says
function Test-LoggedOut { "$(turso auth whoami)" -match 'not logged in' }
if (Test-LoggedOut) { turso auth login }
if (Test-LoggedOut) { throw 'Turso login did not finish. Run: turso auth login' }

if ("$(turso db show $db --url)".Trim() -notmatch '^libsql://') { turso db create $db; Assert-Ok 'create database' }

$env:TURSO_DATABASE_URL = "$(turso db show $db --url)".Trim(); Assert-Ok 'database url'
$env:TURSO_AUTH_TOKEN = "$(turso db tokens create $db)".Trim(); Assert-Ok 'database token'
if ($env:TURSO_DATABASE_URL -notmatch '^libsql://\S+$') { throw 'Turso did not return a database URL. Nothing was sent to Vercel.' }
if ($env:TURSO_AUTH_TOKEN -notmatch '^[\w-]+\.[\w-]+\.[\w-]+$') { throw 'Turso did not return a token. Nothing was sent to Vercel.' }

# refuses to overwrite a database that already has tables
node scripts/copy-to-turso.mjs
if ($LASTEXITCODE -ne 0) { throw 'Data not copied (see the message above). Nothing was sent to Vercel.' }

$bytes = New-Object byte[] 48
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$jwt = [Convert]::ToBase64String($bytes) -replace '[+/=]', ''

vercel env add TURSO_DATABASE_URL production --value $env:TURSO_DATABASE_URL --sensitive --force --yes; Assert-Ok 'TURSO_DATABASE_URL'
vercel env add TURSO_AUTH_TOKEN production --value $env:TURSO_AUTH_TOKEN --sensitive --force --yes; Assert-Ok 'TURSO_AUTH_TOKEN'
vercel env add JWT_SECRET production --value $jwt --sensitive --force --yes; Assert-Ok 'JWT_SECRET'
Remove-Item Env:TURSO_AUTH_TOKEN, Env:TURSO_DATABASE_URL

vercel deploy --prod --yes; Assert-Ok 'deploy'
Write-Host "Done: https://$db.vercel.app"
