import {TAU, mix} from "../maths.js";

const WHITE = "#f2f7fb";
const FAINT = "#8fb3cf";
const YELLOW = "#ffd84a";
export const ANGLE = "#ff8a73";
export const LENGTH = "#8fe388";
const radians = (degrees) => (degrees * Math.PI) / 180;

/**
 * A robot arm seen from the side. Each joint is described by an angle (theta) and the length
 * of the piece after it (a). Those numbers are enough to find where every joint is.
 */
export class RobotArm {
    constructor(stage) {
        this.stage = stage;
        this.joints = [
            {theta: 45, a: 200},
            {theta: 90, a: 175},
            {theta: -120, a: 100},
        ];
        this.goals = this.joints.map((joint) => ({...joint}));
        /** The measure being explained: {joint, what: "theta" | "a"}. */
        this.explained = null;
        this.path = [];
        this.resize();
    }

    /** The arm is at most 600 units long. On its page, the table takes the right or the bottom of the screen. */
    resize() {
        const {width, height, isDemo} = this.stage;
        const beside = !isDemo && width > 900 ? 400 : 0;
        const below = !isDemo && !beside ? height * 0.5 : 0;
        const [w, h] = [width - beside, height - below];
        this.scale = Math.min(w / 780, h / (isDemo ? 560 : 610));
        this.baseX = w * (isDemo ? 0.45 : 0.42);
        this.baseY = h * (isDemo ? 0.84 : 0.8);
        this.path = [];
    }

    /** Asks the arm to go somewhere. It gets there little by little. */
    goTo(goals) {
        goals.forEach((goal, i) => Object.assign(this.goals[i], goal));
    }

    /** Puts one value in place at once, for the sliders. */
    set(i, what, value) {
        this.joints[i][what] = this.goals[i][what] = value;
    }

    demo(time) {
        this.goTo([
            {theta: 78 + 34 * Math.sin(time * 0.7), a: 200},
            {theta: 40 + 60 * Math.sin(time * 0.9 + 1), a: 175},
            {theta: -70 + 65 * Math.sin(time * 1.2 + 2), a: 110},
        ]);
    }

    update() {
        this.joints.forEach((joint, i) => {
            for (const what of ["theta", "a"]) joint[what] = mix(joint[what], this.goals[i][what], 0.09);
        });
        const tip = this.solve().at(-1);
        this.path.push([tip.x, tip.y]);
        if (this.path.length > 160) this.path.shift();
    }

    /** From the base to the tip: each joint turns by its angle, then goes forward by its length. */
    solve() {
        let [x, y, direction] = [0, 0, 0];
        return [
            {x, y, direction},
            ...this.joints.map(({theta, a}) => {
                direction += radians(theta);
                x += Math.cos(direction) * a;
                y -= Math.sin(direction) * a;
                return {x, y, direction};
            }),
        ];
    }

    get tip() {
        const {x, y} = this.solve().at(-1);
        return {x: Math.round(x), y: Math.round(-y)};
    }

    draw(ctx) {
        const points = this.solve();
        this.drawPaper(ctx);
        ctx.save();
        ctx.translate(this.baseX, this.baseY);
        ctx.scale(this.scale, this.scale);
        ctx.lineCap = ctx.lineJoin = "round";
        this.drawPath(ctx);
        this.drawBase(ctx);
        for (let i = 1; i < points.length; i++) this.drawPiece(ctx, points[i - 1], points[i], i);
        points.forEach((point, i) => this.drawJoint(ctx, point, i));
        if (this.explained) this.drawMeasure(ctx, points);
        ctx.restore();
    }

    drawPaper(ctx) {
        const {width, height} = this.stage;
        ctx.fillStyle = "#1d5583";
        ctx.fillRect(0, 0, width, height);
        const gap = 50 * this.scale;
        for (const [every, alpha] of [
            [1, 0.09],
            [5, 0.2],
        ]) {
            ctx.strokeStyle = `rgb(255 255 255 / ${alpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            const step = gap * every;
            for (let x = this.baseX % step; x < width; x += step) {
                ctx.moveTo(Math.round(x) + 0.5, 0);
                ctx.lineTo(Math.round(x) + 0.5, height);
            }
            for (let y = this.baseY % step; y < height; y += step) {
                ctx.moveTo(0, Math.round(y) + 0.5);
                ctx.lineTo(width, Math.round(y) + 0.5);
            }
            ctx.stroke();
        }
    }

    drawPath(ctx) {
        ctx.strokeStyle = YELLOW;
        ctx.lineWidth = 2.5;
        for (let i = 1; i < this.path.length; i++) {
            ctx.globalAlpha = (i / this.path.length) * 0.75;
            ctx.beginPath();
            ctx.moveTo(...this.path[i - 1]);
            ctx.lineTo(...this.path[i]);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
    }

    drawBase(ctx) {
        ctx.fillStyle = "#1d5583";
        ctx.strokeStyle = WHITE;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-74, 62);
        ctx.lineTo(-44, 0);
        ctx.arc(0, 0, 44, Math.PI, 0);
        ctx.lineTo(74, 62);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // The ground, drawn with hatching like on a plan.
        ctx.beginPath();
        ctx.moveTo(-130, 62);
        ctx.lineTo(130, 62);
        ctx.stroke();
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = -120; x <= 130; x += 20) {
            ctx.moveTo(x, 66);
            ctx.lineTo(x - 14, 80);
        }
        ctx.stroke();
    }

    drawPiece(ctx, from, to, i) {
        const wide = 30 - i * 3;
        const [side, front] = [-Math.sin(to.direction) * wide, -Math.cos(to.direction) * wide];
        ctx.setLineDash([9, 10]);
        ctx.strokeStyle = FAINT;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x + Math.cos(to.direction) * 60, to.y - Math.sin(to.direction) * 60);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = "rgb(29 85 131 / 0.88)";
        ctx.strokeStyle = WHITE;
        ctx.lineWidth = 4;
        const angle = -to.direction;
        ctx.beginPath();
        ctx.arc(from.x, from.y, wide, angle + Math.PI / 2, angle - Math.PI / 2);
        ctx.lineTo(to.x + side, to.y + front);
        ctx.arc(to.x, to.y, wide, angle - Math.PI / 2, angle + Math.PI / 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }

    drawJoint(ctx, {x, y}, i) {
        ctx.fillStyle = i ? YELLOW : WHITE;
        ctx.beginPath();
        ctx.arc(x, y, 14, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#17466d";
        ctx.font = "700 14px Hanken, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(i || "0", x, y + 1);
    }

    /** Draws the angle or the length being explained, on the arm itself. */
    drawMeasure(ctx, points) {
        const {joint, what} = this.explained;
        const [from, to] = [points[joint], points[joint + 1]];
        ctx.font = "700 30px Hanken, sans-serif";
        ctx.lineWidth = 6;
        ctx.strokeStyle = ctx.fillStyle = what === "theta" ? ANGLE : LENGTH;
        ctx.beginPath();
        if (what === "theta") {
            const {theta} = this.joints[joint];
            ctx.arc(from.x, from.y, 78, -from.direction, -to.direction, theta > 0);
            ctx.stroke();
            const middle = from.direction + radians(theta) / 2;
            ctx.fillText(`θ${"₁₂₃"[joint]}`, from.x + Math.cos(middle) * 112, from.y - Math.sin(middle) * 112);
            return;
        }
        const [side, front] = [-Math.sin(to.direction), -Math.cos(to.direction)];
        const away = 50;
        ctx.moveTo(from.x + side * away, from.y + front * away);
        ctx.lineTo(to.x + side * away, to.y + front * away);
        ctx.stroke();
        ctx.fillText(`a${"₁₂₃"[joint]}`, (from.x + to.x) / 2 + side * 78, (from.y + to.y) / 2 + front * 78);
    }
}
