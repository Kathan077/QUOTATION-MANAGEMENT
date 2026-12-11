const { join } = require('path');

const config = {};

// Store Puppeteer's Chrome binary inside the server directory on Linux/Render so runtime preserves the build cache
if (process.env.RENDER || process.platform === 'linux') {
  config.cacheDirectory = join(__dirname, '.cache', 'puppeteer');
}

module.exports = config;

