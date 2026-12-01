// Lumen Trawler — the glowing tow-net. One job: a chain of light that trails the skiff.
import { NET_LINK_GAP, NET_LINK_RADIUS } from './config.js';

// A net is a list of points, head at the skiff's stern. Each frame the head is
// pushed to the skiff position and points are re-spaced along the trail so the
// chain keeps a constant link gap, like beads on a string.
export function createNet() {
  return { links: [] };
}

export function netReset(net, x, y) {
  net.links = [];
  for (let i = 0; i < 4; i++) net.links.push({ x: x - (i + 1) * NET_LINK_GAP, y });
}

export function netGrow(net, count) {
  for (let i = 0; i < count; i++) {
    const tail = net.links[net.links.length - 1];
    if (!tail) break;
    net.links.push({ x: tail.x, y: tail.y });
  }
}

// Follow the skiff: walk the chain from the head, pulling each link toward the
// one ahead until it sits exactly NET_LINK_GAP away.
export function netFollow(net, headX, headY) {
  const links = net.links;
  if (links.length === 0) return;
  let px = headX;
  let py = headY;
  for (let i = 0; i < links.length; i++) {
    const link = links[i];
    let dx = link.x - px;
    let dy = link.y - py;
    const d = Math.hypot(dx, dy) || 0.0001;
    const pull = NET_LINK_GAP / d;
    link.x = px + dx * pull;
    link.y = py + dy * pull;
    px = link.x;
    py = link.y;
  }
}

// Snip the net at link index: the tail from that link onward is lost.
// Returns how many links were lost.
export function netSnip(net, index) {
  const lost = net.links.length - index;
  net.links.length = index;
  return lost;
}

// Lay the chain out in a gently curling line trailing behind the head point
// (used to stage a screenshot: grown links all start stacked on the tail).
export function netArrange(net, headX, headY, angle) {
  let x = headX;
  let y = headY;
  let a = angle + Math.PI;
  for (let i = 0; i < net.links.length; i++) {
    a += 0.045; // a slight curl, like a towed net in a current
    x += Math.cos(a) * NET_LINK_GAP;
    y += Math.sin(a) * NET_LINK_GAP;
    net.links[i].x = x;
    net.links[i].y = y;
  }
}

export function netLength(net) {
  return net.links.length;
}

export function netLinkRadius() {
  return NET_LINK_RADIUS;
}
