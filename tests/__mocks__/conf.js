// Mock conf module to avoid ESM issues
class Conf {
  constructor(options = {}) {
    this.store = options.defaults || {};
    this.projectName = options.projectName || 'test';
  }

  get(key) {
    return this.store[key];
  }

  set(key, value) {
    if (typeof key === 'object') {
      Object.assign(this.store, key);
    } else {
      this.store[key] = value;
    }
  }

  has(key) {
    return key in this.store;
  }

  delete(key) {
    delete this.store[key];
  }

  clear() {
    this.store = {};
  }
}

module.exports = { default: Conf };
