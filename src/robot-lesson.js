import {ANGLE, LENGTH} from "./sketches/RobotArm.js";

const REST = [
    {theta: 45, a: 200},
    {theta: 90, a: 175},
    {theta: -120, a: 100},
];

/** A step about one value of the table. The arm moves to `value` and back, to show what it changes. */
const show = (joint, what, value, text) => ({text, goals: REST, explained: {joint, what}, value});

const STEPS = [
    {text: "A robot arm with 3 joints, and its DH table.", goals: REST},
    show(0, "theta", 0, "θ₁ is the angle of the first joint."),
    show(1, "theta", 0, "θ₂ is the angle of the second joint, starting from the first part of the arm."),
    show(2, "theta", 0, "θ₃ is the angle of the third joint, starting from the second part."),
    show(0, "a", 100, "a₁ is the length of the first part."),
    show(1, "a", 100, "a₂ is the length of the second part."),
    show(2, "a", 200, "a₃ is the length of the third part."),
    {text: "α and d are only useful in 3D, so here they are equal to 0.", goals: REST, zeros: true},
    {
        text: "The position of the arm only depends on these values.",
        // The arm goes through these positions: θ₁, a₁, θ₂, a₂, θ₃, a₃.
        positions: [
            [90, 150, 120, 100, -90, 200],
            [100, 130, 26, 200, -75, 200],
            [45, 130, 90, 200, -120, 200],
            [45, 200, 90, 175, -120, 100],
        ],
    },
];
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/** Explains the table one value at a time. */
export class RobotLesson {
    constructor(arm, table) {
        this.arm = arm;
        this.table = table;
        this.at = 0;
        this.text = document.querySelector("#lesson-text");
        this.count = document.querySelector("#lesson-count");
        this.back = document.querySelector("#back");
        this.next = document.querySelector("#next");
        this.back.addEventListener("click", () => this.show(this.at - 1));
        this.next.addEventListener("click", () => this.show((this.at + 1) % STEPS.length));
        this.show(0);
    }

    async show(at) {
        const step = STEPS[(this.at = at)];
        this.text.textContent = step.text;
        this.count.textContent = `${at + 1} / ${STEPS.length}`;
        this.back.disabled = at === 0;
        this.next.textContent = at === STEPS.length - 1 ? "Restart" : "Next";
        this.arm.explained = step.explained ?? null;
        this.table.highlight(step.explained, step.zeros);
        if (step.goals) this.arm.goTo(step.goals);

        // The movement stops if another step is opened before the end.
        const isCurrent = () => this.at === at;
        if (step.explained) {
            const {joint, what} = step.explained;
            await pause(500);
            if (isCurrent()) this.arm.goals[joint][what] = step.value;
            await pause(1100);
            if (isCurrent()) this.arm.goTo(REST);
        }
        for (const [t1, a1, t2, a2, t3, a3] of step.positions ?? []) {
            if (!isCurrent()) return;
            this.arm.goTo([
                {theta: t1, a: a1},
                {theta: t2, a: a2},
                {theta: t3, a: a3},
            ]);
            await pause(900);
        }
    }
}

/** The DH table, with a slider for each value. */
export class RobotTable {
    constructor(arm, body) {
        this.arm = arm;
        this.cells = arm.joints.map((_, i) => {
            const row = body.insertRow();
            row.innerHTML = `<th scope="row">${i + 1}</th>`;
            const cells = {
                theta: this.addSlider(row, i, "theta", -180, 180, 1, ANGLE, `Angle of joint ${i + 1}`),
                a: this.addSlider(row, i, "a", 0, 200, 5, LENGTH, `Length after joint ${i + 1}`),
            };
            // α and d
            for (let k = 0; k < 2; k++) {
                const cell = row.insertCell();
                cell.className = "zero";
                cell.textContent = "0";
            }
            return cells;
        });
        this.zeros = [...body.querySelectorAll(".zero")];
        this.tip = document.querySelector("#tip");
        const refresh = () => {
            this.refresh();
            requestAnimationFrame(refresh);
        };
        refresh();
    }

    addSlider(row, i, what, min, max, step, colour, label) {
        const cell = row.insertCell();
        cell.style.setProperty("--colour", colour);
        cell.innerHTML = `<output></output><input type="range" min="${min}" max="${max}" step="${step}" aria-label="${label}">`;
        const [output, input] = cell.children;
        input.addEventListener("input", () => this.arm.set(i, what, Number(input.value)));
        return {cell, output, input};
    }

    /** The table follows the arm, also when the lesson moves it. */
    refresh() {
        this.cells.forEach((cells, i) => {
            for (const [what, {output, input}] of Object.entries(cells)) {
                const value = Math.round(this.arm.joints[i][what]);
                const text = what === "theta" ? `${value}°` : String(value);
                if (output.textContent === text) continue;
                output.textContent = text;
                if (document.activeElement !== input || !input.matches(":active")) input.value = value;
            }
        });
        const {x, y} = this.arm.tip;
        const text = `x ${x}, y ${y}`;
        if (this.tip.textContent !== text) this.tip.textContent = text;
    }

    highlight(explained, zeros = false) {
        this.cells.forEach((cells, i) => {
            for (const [what, {cell}] of Object.entries(cells))
                cell.classList.toggle("on", explained?.joint === i && explained.what === what);
        });
        for (const cell of this.zeros) cell.classList.toggle("on", zeros);
    }
}
