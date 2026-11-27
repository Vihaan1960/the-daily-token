module.exports = async (t) => {
  await t.wait(9000);
  t.key('Return');
  await t.wait(3500);
  await t.shot('links-debug');
  t.log(JSON.stringify(await t.js(`(() => { const r = document.querySelector('.reader').getBoundingClientRect(); const out = []; for (const el of document.querySelectorAll('.reader .leaf:not(.leaf--far) a')) { const b = el.getBoundingClientRect(); const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); out.push([el.textContent, Math.round(b.left), Math.round(b.top), hit ? (hit.className || hit.tagName) : null]); } return { win: [innerWidth, innerHeight], reader: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], cls: document.querySelector('.reader').className, sample: out.slice(0, 6) }; })()`)));
};
