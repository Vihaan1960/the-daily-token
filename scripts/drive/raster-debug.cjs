module.exports = async (t) => {
  await t.wait(9000); t.key('Return'); await t.wait(9000);
  t.key('Right'); await t.wait(2500); t.key('Right'); await t.wait(4000);
  t.log(JSON.stringify(await t.js(`(async () => {
    // rasterise the current page now so __lastRasterSvg is page 3
    const svg = window.__lastRasterSvg; if (!svg) return 'no svg';
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;left:0;top:0;width:1100px;height:1700px;opacity:0;pointer-events:none'; document.body.appendChild(f);
    f.srcdoc = '<!doctype html><html><body style="margin:0">' + svg + '</body></html>';
    await new Promise((r) => f.onload = r); await new Promise((r) => setTimeout(r, 800));
    const d = f.contentDocument;
    const page = d.querySelector('.page'); const pageNo = page.dataset.page;
    const live = [...document.querySelectorAll('.reader .leaf .page')].find((p) => p.dataset.page === pageNo);
    const tops = (root) => [...root.querySelectorAll('.news, .gfx, .also, .upd')].slice(0, 12).map((e) => Math.round(e.offsetTop) + ':' + Math.round(e.offsetHeight));
    return { pageNo, iframe: tops(page), live: tops(live) };
  })()`)));
};
