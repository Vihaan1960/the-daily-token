// Section 1: body text size and ink on all eight pages, and any copy that does not fit.
module.exports = async (t) => {
  for (let n = 0; n < 8; n++) {
    t.js(`location.hash = '/proof/${n}'; setTimeout(() => location.reload(), 30); 1`).catch(() => {});
    await t.wait(n === 0 ? 4000 : 2200);
    t.log(`page ${n + 1}`, JSON.stringify(await t.js(`(() => {
      const sizes = new Set([...document.querySelectorAll('.proof .body p, .proof .upd')].map((e) => getComputedStyle(e).fontSize));
      const ink = getComputedStyle(document.querySelector('.proof .page')).color;
      const over = [...document.querySelectorAll('.proof [data-overflow]')].map((e) => e.className.split(' ')[0] + ' needs ' + (e.scrollWidth / e.clientWidth).toFixed(2) + 'x width');
      return { body: [...sizes].join(' '), ink, overflow: over };
    })()`)));
    if (process.env.DT_SHOTS) await t.shot(`${process.env.DT_SHOTS}-${n + 1}`);
  }
};
