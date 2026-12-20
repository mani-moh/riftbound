module.exports = {
  content: ['./index.html', './*.{tsx,ts}', './{components,scene,utils,data}/**/*.{tsx,ts}'],
  theme: { extend: {
    // v40 uses nonstandard alpha steps on overlay surfaces, e.g. bg-[#071120]/82.
    opacity: Object.fromEntries(Array.from({ length: 101 }, (_, n) => [n, String(n / 100)])),
  } },
};
