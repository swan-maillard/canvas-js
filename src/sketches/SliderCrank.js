import {TAU} from "../maths.js";

const INK = "#1f2a33";
const RED = "#d8432b";
const BLUE = "#2c5d8f";
const YELLOW = "#e9b32a";
const CRANK = 200;
const BAR = 150;
const SMALL_CRANK = 100;

/** Two slider-cranks. The second one is attached to the slider of the first one. */
export class SliderCrank {
    constructor(stage) {
        this.stage = stage;
        this.angle = 0.9;
        this.smallAngle = 0.4;
        this.speed = 1;
        this.resize();
        this.solve();
    }

    /** The whole mechanism always fits: it needs 1440 units in width. */
    resize() {
        const {width, height} = this.stage;
        this.upright = height > width * 1.3; // on a phone, it stands up
        const [long, short] = this.upright ? [height * 0.66, width] : [width, height];
        this.scale = Math.min(long / 1440, short / 620);
        const start = -225 * this.scale;
        this.originX = width / 2 + (this.upright ? 0 : start);
        this.originY = height / 2 + (this.upright ? start : 0);
    }

    update() {
        this.angle += 0.0075 * this.speed;
        this.smallAngle += 0.026 * this.speed;
        this.solve();
    }

    /** Where every joint is. The two rods have the same length, so the slider is always at twice the cosine. */
    solve() {
        const {angle, smallAngle} = this;
        this.elbow = {x: CRANK * Math.cos(angle), y: -CRANK * Math.sin(angle)};
        this.slider = {x: 2 * CRANK * Math.cos(angle), y: 0};
        this.barEnd = {x: this.slider.x + BAR, y: 0};
        this.smallElbow = {
            x: this.barEnd.x + SMALL_CRANK * Math.cos(smallAngle),
            y: -SMALL_CRANK * Math.sin(smallAngle),
        };
        this.smallSlider = {x: this.barEnd.x + 2 * SMALL_CRANK * Math.cos(smallAngle), y: 0};
        this.tip = {x: this.smallSlider.x + BAR, y: 0};
    }

    draw(ctx) {
        const {width, height} = this.stage;
        ctx.fillStyle = "#e4e9eb";
        ctx.fillRect(0, 0, width, height);
        ctx.save();
        ctx.translate(this.originX, this.originY);
        if (this.upright) ctx.rotate(Math.PI / 2);
        ctx.scale(this.scale, this.scale);
        ctx.lineCap = ctx.lineJoin = "round";
        this.drawRail(ctx);
        const {elbow, slider, barEnd, smallElbow, smallSlider, tip} = this;
        this.drawBlock(ctx, slider);
        this.drawRod(ctx, slider, barEnd, YELLOW, 40);
        this.drawBlock(ctx, smallSlider);
        this.drawRod(ctx, smallSlider, tip, YELLOW, 30);
        this.drawRod(ctx, elbow, slider, BLUE, 40);
        this.drawRod(ctx, smallElbow, smallSlider, BLUE, 30);
        this.drawRod(ctx, {x: 0, y: 0}, elbow, RED, 48);
        this.drawRod(ctx, barEnd, smallElbow, RED, 34);
        this.drawPivot(ctx);
        ctx.restore();
    }

    drawRail(ctx) {
        ctx.strokeStyle = "#b4bec3";
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(-450, 0);
        ctx.lineTo(900, 0);
        ctx.stroke();
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let x = -450; x <= 900; x += 50) {
            ctx.moveTo(x, 34);
            ctx.lineTo(x, x % 100 ? 40 : 48);
        }
        ctx.stroke();
    }

    drawRod(ctx, from, to, colour, width) {
        const line = (w, style, dy = 0) => {
            ctx.strokeStyle = style;
            ctx.lineWidth = w;
            ctx.beginPath();
            ctx.moveTo(from.x, from.y + dy);
            ctx.lineTo(to.x, to.y + dy);
            ctx.stroke();
        };
        line(width, "rgb(31 42 51 / 0.14)", 9);
        line(width, colour);
        line(width * 0.24, "rgb(255 255 255 / 0.28)");
        for (const {x, y} of [from, to]) {
            ctx.fillStyle = "#f7f9fa";
            ctx.beginPath();
            ctx.arc(x, y, width * 0.29, 0, TAU);
            ctx.fill();
            ctx.fillStyle = INK;
            ctx.beginPath();
            ctx.arc(x, y, width * 0.15, 0, TAU);
            ctx.fill();
        }
    }

    drawBlock(ctx, {x, y}) {
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.roundRect(x - 44, y - 32, 88, 64, 8);
        ctx.fill();
    }

    /** The only joint that is fixed to the ground. */
    drawPivot(ctx) {
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(0, 0, 30, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#f7f9fa";
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, TAU);
        ctx.fill();
    }
}
