module.exports = async (t) => {
  await t.js(`window.__errs = []; window.addEventListener('error', (e) => window.__errs.push(e.message)); 1`);
  await t.wait(10000);
  await t.js(`window.__errs = window.__errs || []; 1`);
  t.log('before', JSON.stringify(await t.js(`({ fold: document.querySelector('.fold')?.className, intro: !!document.querySelector('.intro'), errs: window.__errs, active: document.activeElement?.className })`)));
  t.key('Return');
  await t.wait(2500);
  t.log('after Enter', JSON.stringify(await t.js(`({ fold: document.querySelector('.fold')?.className, errs: window.__errs })`)));
  for (let i = 0; i < 12; i++) { await t.js(`window.dispatchEvent(new WheelEvent('wheel', { deltaY: 150, cancelable: true })); 1`); await t.wait(30); }
  await t.wait(2500);
  t.log('after wheel', JSON.stringify(await t.js(`({ fold: document.querySelector('.fold')?.className, errs: window.__errs })`)));
};
