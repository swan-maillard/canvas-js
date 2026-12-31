import {TAU, clamp, mix, smooth} from "../maths.js";

// The colour of the face, and of the eyelids.
const SKINS = [
    ["#f4a259", "#e08a3e"],
    ["#f2c14e", "#dba52f"],
    ["#a8c686", "#8aab66"],
    ["#8ecae6", "#6aaed0"],
    ["#f28482", "#d96866"],
    ["#c8b6e2", "#a994cb"],
];
const INK = "#2b1d1a";

const between = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** His features are drawn at random every time the page opens. */
const makeFeatures = () => {
    const [skin, lid] = pick(SKINS);
    return {
        skin,
        lid,
        eyeSize: between(0.8, 1.1),
        eyeGap: between(0.12, 0.5),
        pupil: between(0.3, 0.46),
        sleepy: between(0.05, 0.4), // how low the eyelids are
        browTilt: between(-0.25, 0.3),
        browWidth: between(0.07, 0.17),
        noseLength: between(0.8, 1.3),
        noseWidth: between(0.45, 0.95),
        noseSide: pick([-1, 1]),
        mouthWidth: between(0.7, 1.45),
        mouthTilt: between(-0.12, 0.12),
    };
};

/** One eye. It looks at the pointer, blinks, and closes when it gets poked. */
class Eye {
    constructor(side, features) {
        this.side = side;
        this.features = features;
        this.lookX = this.lookY = 0;
        this.closed = 0;
        this.pokedUntil = 0;
    }

    place(faceX, faceY, unit) {
        this.radius = unit * this.features.eyeSize;
        this.x = faceX + this.side * (this.radius + unit * this.features.eyeGap);
        this.y = faceY;
    }

    /** The pupil goes towards the pointer, but stays inside the eye. Each eye looks by itself, so it can squint. */
    update(target, blink, time) {
        const dx = target.x - this.x;
        const dy = target.y - this.y;
        const distance = Math.hypot(dx, dy) || 1;
        const far = Math.min(distance, this.radius * 0.5);
        this.lookX = mix(this.lookX, (dx / distance) * far, 0.22);
        this.lookY = mix(this.lookY, (dy / distance) * far, 0.22);
        this.closed = mix(this.closed, time < this.pokedUntil ? 1 : blink, 0.4);
    }

    contains({x, y}) {
        return Math.hypot(x - this.x, y - this.y) < this.radius;
    }

    draw(ctx, surprise) {
        const {x, y, radius} = this;
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, TAU);
        ctx.fillStyle = "#fff";
        ctx.fill();
        ctx.clip();

        const [px, py] = [x + this.lookX, y + this.lookY];
        const pupil = radius * (this.features.pupil + surprise * 0.08);
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(px, py, pupil, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(px + pupil * 0.36, py - pupil * 0.36, pupil * 0.26, 0, TAU);
        ctx.fill();

        // The eyelid comes down, with a round edge.
        const lid = mix(mix(this.features.sleepy, 0, surprise), 1.02, this.closed);
        ctx.fillStyle = this.features.lid;
        ctx.beginPath();
        ctx.moveTo(x - radius * 1.1, y - radius * 1.2);
        ctx.lineTo(x + radius * 1.1, y - radius * 1.2);
        const edge = y - radius + lid * 2 * radius;
        const bend = radius * mix(-0.3, 0.3, this.closed);
        ctx.lineTo(x + radius * 1.1, edge - bend);
        ctx.quadraticCurveTo(x, edge + bend, x - radius * 1.1, edge - bend);
        ctx.fill();
        ctx.restore();

        ctx.beginPath();
        ctx.arc(x, y, radius, 0, TAU);
        ctx.stroke();
    }

    drawBrow(ctx, surprise) {
        const {x, y, radius, side} = this;
        const tilt = this.features.browTilt * radius;
        ctx.lineWidth = radius * this.features.browWidth;
        const height = y - radius * mix(1.34, 1.62, surprise) + this.closed * radius * 0.12 + this.lookY * 0.25;
        ctx.beginPath();
        ctx.moveTo(x - side * radius * 0.7, height + radius * 0.1 + tilt);
        ctx.quadraticCurveTo(x, height - radius * 0.3, x + side * radius * 0.75, height + radius * 0.16 - tilt);
        ctx.stroke();
    }
}

/** Strabulin follows the pointer with his eyes, and gets worried when it comes close. */
export class Strabulin {
    constructor(stage) {
        this.stage = stage;
        this.features = makeFeatures();
        this.eyes = [new Eye(-1, this.features), new Eye(1, this.features)];
        this.surprise = 0;
        this.nextBlink = 2;
        this.target = {x: stage.width / 2, y: stage.height / 2};
        this.resize();
    }

    resize() {
        const {width, height} = this.stage;
        this.unit = Math.min(width / 6.4, height / (this.stage.isDemo ? 6.2 : 7));
        this.x = width / 2;
        this.y = height / 2 - this.unit * 0.75;
        for (const eye of this.eyes) eye.place(this.x, this.y, this.unit);
    }

    press() {
        for (const eye of this.eyes) if (eye.contains(this.stage.pointer)) eye.pokedUntil = this.stage.time + 0.9;
    }

    demo(time) {
        const {pointer, width, height} = this.stage;
        const near = 0.5 + 0.5 * Math.sin(time * 0.5);
        pointer.x = width / 2 + Math.cos(time * 1.3) * width * mix(0.04, 0.45, near);
        pointer.y = height * 0.55 + Math.sin(time * 1.7) * height * mix(0.03, 0.4, near);
    }

    update(time) {
        const {pointer, isDemo} = this.stage;
        if (pointer.inside || isDemo) this.target = {x: pointer.x, y: pointer.y};
        const distance = Math.hypot(this.target.x - this.x, this.target.y - this.y - this.unit * 0.9);
        const isClose = (pointer.inside || isDemo) && 1 - smooth(this.unit * 0.8, this.unit * 2.2, distance);
        this.surprise = mix(this.surprise, isClose || 0, 0.09);
        if (time > this.nextBlink + 0.13) this.nextBlink = time + 1.5 + Math.random() * 3.5;
        const blink = time > this.nextBlink ? 1 : 0;
        for (const eye of this.eyes) eye.update(this.target, blink, time);
    }

    draw(ctx) {
        const {width, height} = this.stage;
        const {unit, surprise} = this;
        ctx.fillStyle = this.features.skin;
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = INK;
        ctx.lineCap = ctx.lineJoin = "round";
        for (const eye of this.eyes) {
            ctx.lineWidth = unit * 0.09;
            eye.draw(ctx, surprise);
            eye.drawBrow(ctx, surprise);
        }
        ctx.lineWidth = unit * 0.09;
        // The whole face leans a little towards what it looks at.
        const leanX = clamp((this.target.x - this.x) / width, -0.5, 0.5) * unit * 0.35;
        const leanY = clamp((this.target.y - this.y) / height, -0.5, 0.5) * unit * 0.2;
        ctx.save();
        ctx.translate(this.x + leanX, this.y + leanY);
        this.drawNose(ctx);
        this.drawMouth(ctx);
        ctx.restore();
    }

    drawNose(ctx) {
        const {unit} = this;
        const {noseLength, noseWidth, noseSide} = this.features;
        const bottom = unit * (0.75 + noseLength);
        ctx.beginPath();
        ctx.moveTo(0, unit * 0.75);
        ctx.lineTo(-noseSide * unit * noseWidth * 0.6, bottom);
        ctx.lineTo(noseSide * unit * noseWidth * 0.4, bottom);
        ctx.stroke();
    }

    /** A straight mouth that shrinks and opens when the pointer gets too close. */
    drawMouth(ctx) {
        const {unit, surprise} = this;
        const half = unit * mix(this.features.mouthWidth, 0.34, surprise);
        const open = unit * mix(0, 0.36, surprise);
        ctx.translate(0, unit * 2.75);
        ctx.rotate(this.features.mouthTilt * (1 - surprise));
        ctx.beginPath();
        ctx.moveTo(-half, 0);
        ctx.bezierCurveTo(-half, -open * 1.33, half, -open * 1.33, half, 0);
        ctx.bezierCurveTo(half, open * 1.33, -half, open * 1.33, -half, 0);
        if (surprise > 0.05) {
            ctx.fillStyle = INK;
            ctx.fill();
        }
        ctx.stroke();
    }
}
