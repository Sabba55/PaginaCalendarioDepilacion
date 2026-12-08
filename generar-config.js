// node generar-config.js cada vez que cambie el .env.
const fs = require('fs');

const env = {};
for (const linea of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
  const m = linea.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}

fs.writeFileSync(
  'sitio/config.js',
  'const CSV_RESERVAS = ' + JSON.stringify(env.CSV_RESERVAS || '') + ';\n' +
  'const CSV_NO_DISPONIBLES = ' + JSON.stringify(env.CSV_NO_DISPONIBLES || '') + ';\n'
);
console.log('sitio/config.js generado');