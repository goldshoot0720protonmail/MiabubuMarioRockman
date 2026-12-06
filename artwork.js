// The artwork preference belongs to each game. It never enters a gameplay save.
class ArcadeArtwork {
  constructor(game) {
    this.key = 'miabubu.' + game + '.art';
    this.control = document.getElementById('art-style');
    this.images = new Map();
    try {
      if (localStorage.getItem(this.key) === 'new') this.control.value = 'new';
    } catch {}
  }
  get style() { return this.control.value; }
  save() {
    try { localStorage.setItem(this.key, this.style); } catch {}
  }
  image(path) {
    if (!this.images.has(path)) {
      this.images.set(path, new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => { this.images.delete(path); reject(new Error(path)); };
        image.src = path;
      }));
    }
    return this.images.get(path);
  }
}
