// Frames of the reader's turn (rest B), posed at fixed P (screenshots are too slow to catch a
// 1.6 s turn in flight): forward from page 2 to 3, with one sheet already on the bundle.
module.exports = async (t) => {
  await t.wait(9000);
  t.key('Return');
  await t.wait(4500);
  t.key('Right');
  await t.wait(2600); // page 2, one sheet on the bundle; idle bitmaps done
  const names = [];
  for (const P of [0.08, 0.2, 0.35, 0.5, 0.62, 0.75, 0.88, 0.97]) {
    const gl = await t.js(`document.querySelector('.reader').__pose(${P})`);
    await t.wait(260);
    const n = `bf-${String(Math.round(P * 100)).padStart(2, '0')}`;
    await t.shot(n);
    names.push(n);
    if (!gl) t.log('not drawn with WebGL at', P);
  }
  await t.js(`document.querySelector('.reader').__pose(0)`);
  t.log('frames', names.join(','));
};
