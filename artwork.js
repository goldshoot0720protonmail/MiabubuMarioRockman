// Share in-flight and loaded images across character changes.
class ArcadeArtwork {
  constructor() {
    this.images = new Map();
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
