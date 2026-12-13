const path = require("path");

// Workaround untuk bug spesifik Node.js v23.0.0 di Windows:
// path.resolve("C:\\", "..") mengembalikan "C:" (tanpa trailing "\\") sehingga memicu
// infinite loop & JavaScript heap out of memory pada npm-run-path / internal-ip saat expo start.
if (
  process.platform === "win32" &&
  /^[a-zA-Z]:$/.test(path.resolve("C:\\", ".."))
) {
  const origResolve = path.resolve.bind(path);
  const patchedResolve = (...args) => {
    const result = origResolve(...args);
    return /^[a-zA-Z]:$/.test(result) ? `${result}\\` : result;
  };
  path.resolve = patchedResolve;
  if (path.win32) {
    path.win32.resolve = patchedResolve;
  }
}

const { getDefaultConfig } = require("expo/metro-config");

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

config.resolver.sourceExts.push("cjs");

module.exports = config;
