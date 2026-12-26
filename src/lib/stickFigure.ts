import { CANVAS_COLORS, ROUGH } from '../styles/tokens';

type Pen = CanvasRenderingContext2D;
type Point = [number, number];
const { sin, cos, PI } = Math;
const ink = CANVAS_COLORS.ink;
const gold = CANVAS_COLORS.goldDeep;

export function stroke(c: Pen, color: string, width: number, ...points: Point[]) {
  const trace = () => {
    c.beginPath();
    c.moveTo(...points[0]);
    for (const p of points.slice(1)) c.lineTo(...p);
  };
  // Excalidraw-style double pass: a lighter offset sketch line under the ink line.
  c.save();
  c.globalAlpha *= ROUGH.doubleStrokeAlpha;
  c.lineWidth = Math.max(0.6, width * 0.75);
  c.strokeStyle = color;
  c.translate(ROUGH.doubleStrokeOffset, -ROUGH.doubleStrokeOffset * 0.55);
  trace();
  c.stroke();
  c.restore();
  trace();
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function limb(c: Pen, color: string, a: Point, b: Point, d: Point, shoe = false) {
  c.beginPath();
  c.moveTo(...a);
  c.lineTo(b[0] * .8 + a[0] * .2, b[1] * .8 + a[1] * .2);
  c.quadraticCurveTo(...b, b[0] * .8 + d[0] * .2, b[1] * .8 + d[1] * .2);
  c.lineTo(...d);
  c.strokeStyle = color;
  c.lineWidth = 1.55;
  c.stroke();
  if (shoe) stroke(c, color, 1.85, d, [d[0] + 2.2, d[1] + .1]);
}

function trophy(c: Pen, [x,y]: Point, tilt: number) {
  c.save();
  c.translate(x,y);
  c.rotate(tilt);
  stroke(c, CANVAS_COLORS.trophyOutline, 1.3, [-2,1],[2,1],[0,1],[0,-2]);
  for (const s of [-1,1]) stroke(c, gold, 1, [s*2,-6],[s*4,-6],[s*3.7,-4],[s,-3]);
  c.beginPath();
  c.moveTo(-2.7,-7);
  c.lineTo(2.7,-7);
  c.quadraticCurveTo(2,2,-2.7,-5);
  c.closePath();
  c.fillStyle = CANVAS_COLORS.trophyFill;
  c.fill();
  c.strokeStyle = CANVAS_COLORS.trophyStroke;
  c.lineWidth = .85;
  c.stroke();
  stroke(c, CANVAS_COLORS.trophyHighlight, 1, [-1.4,-6],[-1,-4.7]);
  c.restore();
}

export type Pose = {
  cycle: number;
  stride: number;
  sprint: number;
  crouch: number;
  greet: number;
  wave: number;
  finish: number;
};

// The gait uses opposite arm and leg phases. A trailing heel folds up
// under the hip before the knee drives forward on the next step.
export function drawRunner(c: Pen, id: number, pose: Pose) {
  const {cycle, stride, sprint, crouch, greet, wave, finish} = pose;
  const bounce = stride * (0.6 + sprint * 1.35) * sin(cycle) ** 2;
  const hip: Point = [-crouch * 2, 17.5 - bounce + 4.4 * crouch];
  const tilt = .1 + sprint * .23 + crouch * .98 + finish * .35;
  const neck: Point = [hip[0] + 9.2 * sin(tilt), hip[1] - 9.2 * cos(tilt)];
  const shoulder: Point = [neck[0] - sin(tilt), neck[1] + cos(tilt)];
  const head: Point = [neck[0] + 3 * sin(tilt), neck[1] - 3.35];
  const blend = (a: Point, b: Point, k: number): Point =>
    [a[0] + (b[0]-a[0])*k, a[1] + (b[1]-a[1])*k];

  for (const side of [-1,1]) {
    const far = side === -1;
    const color = far ? CANVAS_COLORS.inkFar : ink;
    const drive = side * sin(cycle) * stride;
    const fold = Math.max(0, side * cos(cycle)) * stride;
    const kneeAngle = drive * (.57 + sprint * .43) + fold * .55;
    const knee: Point = [hip[0] + 6.3 * sin(kneeAngle) + side * (1-stride) * 1.6, hip[1] + 6.3 * cos(kneeAngle)];
    const foot: Point = [drive * (6.6 + 2.7*sprint) - fold * 4.3 + (1-stride) * side * 2.6,
      29.3 - fold * (3 + 5.4 * sprint) - bounce * sprint * .55];
    limb(c, color, hip, blend(knee, far ? [-5,27] : [5,22], crouch),
      blend(foot, far ? [-11,29] : [3,29], crouch), true);
    if (far) {
      c.beginPath();
      c.moveTo(...hip);
      c.quadraticCurveTo(hip[0] + (neck[0]-hip[0])*.32, hip[1]-5, ...neck);
      c.strokeStyle = ink;
      c.lineWidth = 1.85;
      c.stroke();
    }
    let elbow: Point = [shoulder[0] - drive * 5.3 - stride * 1.8 + side * (1-stride)*3, shoulder[1]+4.3-Math.abs(drive)*2];
    let hand: Point = [elbow[0] + stride * (2.5 + 2.7*sprint), elbow[1] + 4 - stride * (2 + 2.4*sprint) + drive * 4];
    const reach = far ? -greet : greet;
    const hello = Math.max(0,reach, far ? 0 : wave);
    elbow = blend(elbow,[side * 6.5,10],hello);
    hand = blend(hand,[side * (10.7 + wave * 2 * sin(3*cycle)),5.6],hello);
    elbow = blend(elbow,far ? [-1,18] : [7,23],crouch);
    hand = blend(hand,far ? [-6,16] : [8,29],crouch);
    hand = blend(hand,[shoulder[0]-9,shoulder[1]+side*3],finish);
    limb(c,color,shoulder,elbow,hand);
  }

  drawHead(c,id,head,tilt,cycle);
}

function drawHead(c: Pen, id: number, head: Point, tilt: number, cycle: number) {
  c.beginPath();
  c.ellipse(...head,3.05,3.23,tilt*.3,0,2*PI);
  c.fillStyle = CANVAS_COLORS.figurePaper;
  c.fill();
  c.strokeStyle = ink;
  c.lineWidth = 1.45;
  c.stroke();
  // A small ink headband identifies each runner through changes of position.
  const band = CANVAS_COLORS.bands[id];
  const [x,y] = head;
  stroke(c, band, 1.35, [x-3,y-.55], [x+3,y-1.05]);
  if (id % 2 === 0) stroke(c, band, 1, [x-3,y-.5],[x-5.3,y+.25+sin(cycle)*.7]);
}

// Keep the supporting hand on the pole and both shoes planted. Solve the
// knee position from hip and ankle so the legs flex as the pelvis drops.
function bentKnee(hip: Point, ankle: Point): Point {
  const dx = ankle[0]-hip[0], dy = ankle[1]-hip[1];
  const length = Math.hypot(dx,dy);
  const bend = Math.sqrt(Math.max(0, 6.8**2 - length**2/4)) / length;
  return [hip[0]+dx/2 + dy*bend, hip[1]+dy/2 - dx*bend];
}

export function drawChampion(c: Pen, id: number, seconds: number) {
  // Four bars at 120 BPM. Roll once per bar, sinking lower on the third.
  const phase = PI * seconds;
  const down = (1 - cos(phase)) / 2;
  const dip = down * (4.8 + 2.1 * Math.exp(-((seconds-5)**2)));
  const sway = sin(phase) * 3.5 + .65 * sin(2*phase);
  const hip: Point = [-14 - sway, 18.2 + dip + .55 * sin(phase*4)];
  const shoulder: Point = [-10.2 - .85*sin(phase-.7), 10.5 + dip*.84];
  const cup: Point = [-20.8 - 1.1*cos(phase), 10 + dip*.85 + sin(phase*2)*.9];
  const grip: Point = [0, 7.2 + dip*.82];
  c.fillStyle = CANVAS_COLORS.shadowSoft;
  c.beginPath();
  c.ellipse(-13,30,9,1,0,0,2*PI);
  c.fill();
  const back: Point = [-17.5,29.2];
  const front: Point = [-10,29.2];
  limb(c, CANVAS_COLORS.inkFar, hip, bentKnee(hip,back), back, true);
  limb(c,ink,hip,bentKnee(hip,front),front,true);
  c.beginPath();
  c.moveTo(...shoulder);
  c.bezierCurveTo(shoulder[0]-1,shoulder[1]+5,hip[0]-3.8,hip[1]-2.8,...hip);
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.stroke();
  limb(c,ink,shoulder,[-4.8,shoulder[1]+1.7+sin(phase)],grip);
  limb(c,ink,shoulder,[-16,shoulder[1]+3.5],cup);
  trophy(c,cup,-.2+.16*sin(phase*2));
  drawHead(c,id,[shoulder[0]+.9,shoulder[1]-4.2],.4*sin(phase),phase);
  const glint = .5 + .5*cos(phase*4);
  stroke(c,gold,1,[cup[0]-5,cup[1]-3],[cup[0]-6-glint*2,cup[1]-4]);
  stroke(c,gold,1,[cup[0]-5,cup[1]-1],[cup[0]-6-glint,cup[1]]);
}
