const { TestEnvironment } = require('jest-environment-jsdom');

// React Router and the shared data service use Web APIs missing from jsdom.
module.exports = class BrowserEnvironment extends TestEnvironment {
  async setup() {
    await super.setup();
    Object.assign(this.global, { TextEncoder, TextDecoder, structuredClone });
  }
};
