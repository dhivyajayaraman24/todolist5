const { createHash } = require('node:crypto');
const { transformSync } = require('esbuild');

const TRANSFORMER_CACHE_VERSION = 'jsx-automatic-v1';

module.exports = {
  getCacheKey(sourceText, sourcePath, options) {
    return createHash('sha256')
      .update(TRANSFORMER_CACHE_VERSION)
      .update('\0')
      .update(sourcePath)
      .update('\0')
      .update(sourceText)
      .update('\0')
      .update(options.configString)
      .digest('hex');
  },

  process(sourceText, sourcePath) {
    const result = transformSync(sourceText, {
      format: 'cjs',
      jsx: 'automatic',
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
