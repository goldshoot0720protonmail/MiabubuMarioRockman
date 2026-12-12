// 只夠 CodeAudio 解碼器用的極簡 XML 樹：getAttribute、hasAttribute、getElementsByTagNameNS。
class Node {
  constructor(name, attrs) {
    this.localName = name;
    this.attrs = attrs;
    this.children = [];
  }
  getAttribute(name) { return this.attrs[name] ?? null; }
  hasAttribute(name) { return name in this.attrs; }
  getElementsByTagNameNS(_ns, name) {
    const found = [];
    const walk = node => node.children.forEach(child => {
      if (child.localName === name) found.push(child);
      walk(child);
    });
    walk(this);
    return found;
  }
}

export function parseXml(text) {
  const root = new Node("#root", {});
  const stack = [root];
  for (const [, close, name, rest, selfClose] of text.matchAll(/<(\/?)([\w:-]+)([^>]*?)(\/?)>/g)) {
    if (close) { stack.pop(); continue; }
    const attrs = Object.fromEntries([...rest.matchAll(/([\w:-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
    const node = new Node(name, attrs);
    stack.at(-1).children.push(node);
    if (!selfClose) stack.push(node);
  }
  return root;
}
