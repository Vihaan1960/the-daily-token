// Any element on any page whose own text is cut off (overflow hidden, or spilling its box).
module.exports = async (t) => {
  for (let n = 0; n < 8; n++) {
    t.js(`location.hash = '/proof/${n}'; setTimeout(() => location.reload(), 30); 1`).catch(() => {});
    await t.wait(n === 0 ? 4000 : 2200);
    const r = await t.js(`[...document.querySelectorAll('.proof .page *')].filter((e) => { const cs = getComputedStyle(e); return e.children.length < 40 && (e.scrollHeight > e.clientHeight + 2) && cs.overflow !== 'visible' && e.clientHeight > 0 && !e.matches('.page, .page__ink, .page__paper, .page__wear, .mast__name, .banner__hl'); }).map((e) => e.className + ' ' + e.scrollHeight + '>' + e.clientHeight)`);
    t.log(`page ${n + 1}`, JSON.stringify(r));
  }
};
