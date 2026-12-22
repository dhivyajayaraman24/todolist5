const { readFileSync } = require('node:fs');
const { join } = require('node:path');

function readPackageJson() {
  return JSON.parse(readFileSync(join(__dirname, 'package.json'), 'utf8'));
}

module.exports = {
  readPackageJson,
};
