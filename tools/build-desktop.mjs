// Bygger REDHUE-DESKTOP.zip: privat Windows-udgave, der kører på 127.0.0.1:4747 uden Netlify.
//   node tools/build-drop.mjs && node tools/build-desktop.mjs
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync, statSync, readdirSync } from "node:fs";
import { execSync } from "node:child_process";
const root = new URL("..", import.meta.url).pathname, out = root + "desktop-build/REDHUE-Desktop/";
if (!existsSync(root + "dist/index.html")) throw new Error("Kør først: node tools/build-drop.mjs");
rmSync(root + "desktop-build", { recursive: true, force: true }); mkdirSync(out + "app", { recursive: true });

// 1) Appen (kun de offentlige filer – ingen serverkode i app-mappen)
for (const f of readdirSync(root + "dist")) if (!["netlify", "_redirects", "_headers", "INDHOLD.txt"].includes(f)) cpSync(root + "dist/" + f, out + "app/" + f, { recursive: true });

// 2) Server + alle 8 dele i én fil, kun Node.js kræves
await build({ entryPoints: [root + "desktop/server.mjs"], bundle: true, platform: "node", format: "esm", target: "node20", outfile: out + "redhue.mjs", legalComments: "none", logLevel: "error",
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" } });

// 3) Startfiler
for (const f of ["REDHUE.bat", "Stop REDHUE.bat", "Lav genvej på skrivebordet.bat", "Tag backup.bat", "redhue.ico"]) cpSync(root + "desktop/" + f, out + f);
const ver = (readFileSync(root + "index.html", "utf8").match(/const VERSION = "([^"]+)"/) || [])[1];
writeFileSync(out + "LÆS-MIG.txt", `REDHUE Desktop ${ver} – privat udgave til din egen computer (Windows)
=====================================================================

KOM I GANG (første gang)
1. Installer Node.js (LTS) fra https://nodejs.org – kun én gang.
2. Pak denne mappe ud et fast sted, fx Dokumenter\\REDHUE-Desktop (ikke inde i zip-filen).
3. Dobbeltklik "Lav genvej på skrivebordet.bat".
4. Dobbeltklik REDHUE på skrivebordet. Appen åbner i sit eget vindue.

AI-AGENTER, COACH OG MOR/FAR
Åbn filen ".env" i Notesblok og skriv din nøgle efter ANTHROPIC_API_KEY=
(fra console.anthropic.com). Kør "Stop REDHUE.bat" og start REDHUE igen.
Alt andet virker uden nøgle.

FULD ADGANG
I ".env" står din egen ejer-nøgle (REDHUE_DEV_KEY=REDHUE-…). Den laves automatisk første
gang og findes kun på din computer. Indtast den i appen under Pro. En PRO-nøgle virker også.

HVOR LIGGER MINE DATA?
• Appens data (mission, pipeline, wallet …): i vinduets egen profil,
  %LOCALAPPDATA%\\REDHUE\\vindue. Tag kopi i appen: Indstillinger → Sikkerhedskopi.
• Serverdata (chat, feedback, deling): mappen "data" her. "Tag backup.bat" pakker den og .env.
Intet sendes til Netlify. Kun AI-tekst går til Anthropic, og vejr/YouTube hentes fra DMI og YouTube.

STOP
Luk vinduet "REDHUE server" på proceslinjen, eller kør "Stop REDHUE.bat".

PRIVAT
Serveren lytter kun på 127.0.0.1 – andre computere på netværket kan ikke forbinde.
Del aldrig .env eller mappen data.

FEJL?
• "Node.js mangler": installer Node.js, og start igen.
• Port optaget: en anden REDHUE kører allerede – den bruges så bare.
• Se fejl i vinduet "REDHUE server".
`.replace(/\n/g, "\r\n"));

// 4) Zip
const zip = root + "desktop-build/REDHUE-DESKTOP.zip";
execSync(`cd "${root}desktop-build" && zip -qr "${zip}" REDHUE-Desktop`);
console.log(`Desktop klar · ${ver} · ${Math.round(statSync(zip).size / 1024)} KB → desktop-build/REDHUE-DESKTOP.zip`);
