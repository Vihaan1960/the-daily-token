module.exports = async (t) => {
  await t.wait(4000);
  const r = await t.js(`(async () => {
    const c0 = document.createElement('canvas'); c0.width = c0.height = 8; const g0 = c0.getContext('2d'); g0.fillStyle = '#f00'; g0.fillRect(0,0,8,8);
    const png = c0.toDataURL();
    const blob = await (await fetch(png)).blob();
    const tryOne = async (bg, delay) => {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><foreignObject width="40" height="40"><div xmlns="http://www.w3.org/1999/xhtml" style="width:40px;height:40px;background-image:' + bg + '"></div></foreignObject></svg>';
      const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await img.decode();
      if (delay) await new Promise(r => setTimeout(r, delay));
      const c = document.createElement('canvas'); c.width = c.height = 40; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      return [...g.getImageData(20, 20, 1, 1).data].join(',');
    };
    const tx = getComputedStyle(document.documentElement).getPropertyValue('--tx-paper').slice(0, 60);
    return { direct: await tryOne('url(' + png + ')', 0), delayed: await tryOne('url(' + png + ')', 300), viaVar: tx };
  })()`);
  t.log(JSON.stringify(r));
};
