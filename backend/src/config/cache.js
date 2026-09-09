// Simple in-memory cache with TTL for frequently-accessed data
// (exchange rates, chatbot website config, etc.)
const cache = new Map();

function get(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function set(key, value, ttlSeconds = 300) {
  cache.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

function del(key) {
  cache.delete(key);
}

function clear() {
  cache.clear();
}

module.exports = { get, set, del, clear };