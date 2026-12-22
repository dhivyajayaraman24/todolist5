const { transformSync } = require('esbuild');

module.exports = {
  process(sourceText, sourcePath) {
    const result = transformSync(sourceText, {
      format: 'cjs',
      loader: sourcePath.endsWith('.jsx') ? 'jsx' : 'js',
      sourcefile: sourcePath,
      sourcemap: 'inline',
      target: 'node18',
    });

    return {
      code: result.code,
    };
  },
};
