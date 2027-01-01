// Fügt src/logic.js, src/card.js, src/dim.js (Nacht-Stufe) und src/topbar.js (Kopfleiste) zu einer einzigen Datei ohne Abhängigkeiten zusammen.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const logic = readFileSync('src/logic.js', 'utf8').replace(/^export /gm, '');
const card = readFileSync('src/card.js', 'utf8').replace(/^import \{[\s\S]*?\} from '\.\/logic\.js';\n/, '');
if (/^import /m.test(card) || /^export /m.test(logic)) throw new Error('Unerwarteter import/export im Quelltext');

const dim = readFileSync('src/dim.js', 'utf8').replace(/^export /gm, '');
const topbar = readFileSync('src/topbar.js', 'utf8').replace(/^export /gm, '');

mkdirSync('dist', { recursive: true });
writeFileSync('dist/ha-sysinfo-card.js', `/* ha-sysinfo-card – erzeugt aus src/, nicht von Hand ändern */\n(() => {\n${logic}\n${card}\n})();\n(() => {\n${dim}\nstartDim(window);\n})();\n(() => {\n${topbar}\nstartTopbar(window);\n})();\n`);
console.log('dist/ha-sysinfo-card.js geschrieben');
