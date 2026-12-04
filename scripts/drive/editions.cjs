// What the desktop app really reads: the newest editions from the main process, and whether
// they came from the network or from the disk cache.
module.exports = async (t) => {
  await t.wait(8000);
  t.log('index', JSON.stringify(await t.js(`window.dailyToken.getJSON('index.json').then((r) => ({ offline: r.offline, newest: r.data.slice(0, 3).map((e) => e.date + ' ' + e.headline.slice(0, 40)) }))`)));
};
