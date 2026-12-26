import { drawRunner, drawChampion, stroke, type Pose } from './stickFigure';
import { DANCE_START, FINISH, PREPARE, type DayOffRace } from './dayOffRace';
import { CANVAS_COLORS } from '../styles/tokens';

const { sin, cos, PI } = Math;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const pulse = (v: number, center: number, radius: number) => ease(1 - Math.abs(v-center)/radius);
const gold = CANVAS_COLORS.gold;
const navy = CANVAS_COLORS.navy;

export function lineup(date: string, round: number, winningLane: boolean) {
  let seed = 2166136261;
  for (const ch of date + round) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const ranks = [0,1,2,3,4];
  for (let i = 4; i > 0; i--) {
    const j = Math.floor(random()*(i+1));
    [ranks[i],ranks[j]] = [ranks[j],ranks[i]];
  }
  // Two adjacent pairs trade places on each straight.
  const middle = random() < .5 ? [1,0,3,2,4] : [2,0,1,4,3];
  const early = random() < .5 ? [2,0,4,1,3] : [1,3,0,2,4];
  const laneFinish = FINISH + (winningLane ? 0 : .18 + random() * .28);
  return ranks.map(rank => ({
    rank, laneFinish, duration: laneFinish + rank * .37 + (rank ? .16 * random() : 0),
    phase: random()*2*PI, early: early[rank], middle: middle[rank],
  }));
}

// Compress the field on short tracks and preserve the exact finish times.
export function position(t: number, runner: ReturnType<typeof lineup>[number], start: number, finish: number) {
  if (t >= runner.duration) return finish + (t-runner.duration)*100;
  const gap = Math.min(48, Math.max(16, (finish-145)*.085));
  const last = finish - gap*runner.rank;
  const segment = (a:number, b:number, p:number) => a + (b-a)*(.7*p + .3*ease(p));
  const end = runner.laneFinish;
  if (t >= end) return segment(last,finish,(t-end)/(runner.duration-end));
  if (finish < 320) return segment(start,last,t/end);
  const first = 145 + (finish-145)*.31 - gap*runner.early;
  const second = 145 + (finish-145)*.68 - gap*runner.middle;
  if (t < 2.4) return segment(start,first,t/2.4);
  if (t < 4.6) return segment(first,second,(t-2.4)/2.2);
  return segment(second,last,(t-4.6)/(end-4.6));
}

type Pen = CanvasRenderingContext2D;
function spark(c: Pen, x: number, y: number, radius: number) {
  for (let i=0; i<4; i++) {
    const angle = PI/2*i + .3;
    stroke(c,gold,1.1,[x+cos(angle)*radius*.45,y+sin(angle)*radius*.45],
      [x+cos(angle)*radius,y+sin(angle)*radius]);
  }
}

function finishLine(c: Pen, x: number, t: number, laneFinish: number) {
  stroke(c,navy,1,[x,4],[x,30]);
  for (let i=0;i<5;i++) for (let j=0;j<3;j++) {
    c.fillStyle = (i+j)%2 ? CANVAS_COLORS.lanePaper : navy;
    c.fillRect(x+i*2.3,3+j*2.3+sin(i*.75+t*5),2.4,2.5);
  }
  if (t<laneFinish) {
    stroke(c,CANVAS_COLORS.laneRed,1.5,[x-3,16],[x+3,15]);
  } else if (laneFinish === FINISH) {
    const age = t-FINISH;
    if (age < 1.6) for (let i=0;i<22;i++) {
      const vx = (i%6-3)*11;
      const px = x + vx*age, py = 16 - (20 + i%5*10)*age + 64*age*age;
      stroke(c,CANVAS_COLORS.confetti[i%3],1.5,[px,py],[px+cos(i+age*9)*3,py+sin(i+age*9)*3]);
    }
  }
}

const resting: Pose = { cycle:0, stride:0, crouch:0, sprint:0, wave:0, greet:0, finish:0 };

export function paintRace(c: Pen, width: number, height: number, phase: DayOffRace['phase'],
  elapsed: number, team: ReturnType<typeof lineup>) {
  c.clearRect(0,0,width,height);
  c.save();
  c.lineCap = c.lineJoin = 'round';
  const scale = Math.min(.94, (width-32)/221, height/33);
  if (scale <= 0) { c.restore(); return; }
  c.translate(0,height-32*scale);
  c.scale(scale,scale);
  const w = width/scale;
  const finish = w-36;
  const running = phase === 'racing';
  const podium = phase === 'podium';
  const t = running ? elapsed : podium ? 10 : phase === 'ready' ? PREPARE : elapsed;
  const champion = team.findIndex(r => r.duration === FINISH);
  const draw = (id: number, x: number, pose: Pose, direction = 1, y = 0) => {
    c.save();
    c.translate(x,y);
    c.scale(direction,1);
    c.fillStyle = CANVAS_COLORS.shadow;
    c.beginPath();
    c.ellipse(0,30,7,.9,0,0,2*PI);
    c.fill();
    drawRunner(c,id,pose);
    c.restore();
  };

  if (running && t < team[0].laneFinish + 2.05) finishLine(c,finish,t,team[0].laneFinish);
  if (running && t < .34) spark(c,19,11,8*(1-t/.34));
  for (let i=0; i<team.length; i++) {
    const start = 32/scale + 10 + i*21.4;
    const runner = team[i];
    if (!running && !podium) {
      const travel = 3.65;
      const p = clamp(t/travel);
      const x = start - (32/scale + 108) * (1-p);
      const contact = i < 2 ? 4.32 : 4.94;
      const hello = pulse(t,contact,.57);
      const stride = 1-ease((t-3.32)/.43);
      const crouch = ease((t-6.15-i*.12)/.75);
      const cycle = t*5.9 + i*1.6;
      draw(i,x,{...resting,cycle,stride,crouch,
        greet: i<4 ? (i%2 ? -1 : 1)*hello : 0,
        wave: i===4 ? pulse(t,4.8,1.2) : 0,
      },1,-pulse(t,5.8+i*.11,.24)*1.5);
      if ((i===0 || i===2) && hello>.86) spark(c,x+10.7,3,3*hello);
      continue;
    }
    if (podium || t > runner.duration + .72) continue;
    const x = position(t, runner, start, finish);
    const power = ease(t/.48);
    const cycle = (t*1.26 + (x-start)/(finish-start)*5.6 + .09*sin(2*t+i))*2*PI + runner.phase;
    const lane = (i%3-1)*1.35*power;
    if (power>.85) {
      const flick = .5+.5*cos(cycle*2);
      stroke(c,CANVAS_COLORS.dustBlue,1,[x-12,16+lane],[x-15-5*flick,16+lane]);
      stroke(c,CANVAS_COLORS.dustLight,1,[x-10,19+lane],[x-14-3*flick,19+lane]);
      stroke(c,CANVAS_COLORS.dustWarm,1,[x-9,29],[x-10-3*flick,29-2*flick]);
    }
    draw(i,x,{...resting, cycle, stride:power, sprint:power, crouch:1-power,
      finish:pulse(t,runner.duration,.32)},1,lane);
  }

  if (champion >= 0 && (podium || running && t >= DANCE_START - .85)) {
    const age = podium ? .5 : t-DANCE_START;
    if (age < 0) {
      draw(champion,w+15-ease(1+age/.85)*31,{...resting,cycle:age*8,stride:1},-1);
    } else {
      // The solo has the full line height even on a narrow phone.
      c.translate(w,32);
      c.scale(.94/scale,.94/scale);
      c.translate(-2,-32);
      stroke(c,gold,1.7,[0,3],[0,30]);
      spark(c,-1,4,3);
      drawChampion(c,champion,age);
    }
  }
  c.restore();
}
