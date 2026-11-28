// Opens the paper once and waits until it is open (a fresh profile fetches the edition first).
// Presses Enter again only if nothing has happened for a long while, never mid-unfold.
module.exports = async (t) => {
  const open = () => t.js(`!!document.querySelector('.reader:not(.reader--hidden)')`);
  for (let attempt = 0; attempt < 3; attempt++) {
    t.key('Return');
    for (let i = 0; i < 40; i++) {
      await t.wait(500);
      if (await open()) return;
    }
  }
  throw new Error('the paper never opened');
};
