export type FigureMotion = 'run' | 'jump' | 'roll' | 'dance' | 'dodge';

type Point = { x: number; y: number };
const point = (p: Point, angle: number, length: number): Point => ({
  x: p.x + Math.sin(angle) * length,
  y: p.y + Math.cos(angle) * length,
});
const mix = (a: Point, b: Point, t: number): Point => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});
const xy = (p: Point) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`;

// Round the joint while keeping the long, flowing lines of an ink drawing.
function limb(start: Point, joint: Point, end: Point, foot = false) {
  const before = mix(start, joint, 0.76);
  const after = mix(joint, end, 0.24);
  const tip = foot
    ? ` Q ${xy({ x: end.x + 1, y: end.y + 0.5 })} ${xy({ x: end.x + 3.2, y: end.y + 0.2 })}`
    : ` Q ${xy({ x: end.x + 0.6, y: end.y - 0.4 })} ${xy({ x: end.x + 0.2, y: end.y - 1.1 })}`;
  return `M ${xy(start)} L ${xy(before)} Q ${xy(joint)} ${xy(after)} L ${xy(end)}${tip}`;
}

export function drawWalker(time: number, stride: number, effort: number, crouch: number) {
  const wave = Math.sin(time);
  const beat = Math.cos(time);
  const swing = (0.62 + effort * 0.48) * stride;
  const blend = (a: number, b: number) => a + (b - a) * crouch;
  const legs = [blend(swing * wave, 0.95), blend(-swing * wave, -0.65)];
  const bends = [
    blend(0.12 + stride * (0.18 + effort * 0.75) * Math.max(0, beat), 1.1),
    blend(0.12 + stride * (0.18 + effort * 0.75) * Math.max(0, -beat), 1.3),
  ];
  const arms = [
    blend(-swing * wave * 0.9 - 0.12, -0.05),
    blend(swing * wave * 0.9 - 0.12, -1.7),
  ];
  const elbow = 0.38 + effort * 0.72;
  const lean = 0.12 + effort * 0.38 + crouch * 0.95;
  const reach = legs.map((angle, i) =>
    Math.cos(angle) * 8.1 + Math.cos(angle - bends[i]) * 8.2);
  const hip = { x: 17.5, y: 40.3 - Math.max(...reach) - stride * (1 - crouch) * Math.abs(beat) * 0.7 };
  const neck = { x: hip.x + Math.sin(lean) * 12.3, y: hip.y - Math.cos(lean) * 12.3 };
  const shoulder = mix(neck, hip, 0.2);
  const head = { x: neck.x + Math.sin(lean) * 3.3, y: neck.y - 4.1 };
  const torso = `M ${xy(neck)} Q ${xy({ x: neck.x - 1.1, y: (neck.y + hip.y) / 2 })} ${xy(hip)}`;
  const legPaths = legs.map((angle, i) => {
    const knee = point(hip, angle, 8.1);
    return limb(hip, knee, point(knee, angle - bends[i], 8.2), true);
  });
  const armPaths = arms.map((angle) => {
    const joint = point(shoulder, angle, 6.5);
    return limb(shoulder, joint, point(joint, angle + elbow, 6.1));
  });
  return {
    torso, arms: armPaths, legs: legPaths,
    head: `translate(${xy(head)}) rotate(${lean * 35 - 8})`,
  };
}
