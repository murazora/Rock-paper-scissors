// Run with Node.js 24: node --test tests/radio.test.cjs
const { test } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const vm = require("node:vm")
const { stripTypeScriptTypes } = require("node:module")

const main = fs.readFileSync(path.join(__dirname, "..", "main.ts"), "utf8")
const program = new vm.Script(stripTypeScriptTypes(main), { filename: "main.ts" })
const outcomes = [
    ["draw", "win", "loss"], // rock
    ["loss", "draw", "win"], // scissors
    ["win", "loss", "draw"]  // paper
]

// Every board has its own global state. Queue radio packets so tests control
// delivery, including delays, loss and duplicate packets.
function board() {
    const buttons = {}
    const receivers = {}
    const sent = []
    const results = []
    const countdown = []
    let group
    program.runInNewContext({
        Button: { A: 1, B: 2, AB: 3 },
        IconNames: { Happy: "win", Sad: "loss", Meh: "draw" },
        basic: {
            showIcon: icon => results.push(icon),
            showNumber: n => countdown.push(n),
            pause() {},
            clearScreen() {}
        },
        input: { onButtonPressed: (button, fn) => buttons[button] = fn },
        radio: {
            setGroup: g => group = g,
            onReceivedNumber: fn => receivers.number = fn,
            onReceivedString: fn => receivers.string = fn,
            onReceivedValue: fn => receivers.value = fn,
            sendNumber: n => sent.push(["number", n]),
            sendString: s => sent.push(["string", s]),
            sendValue: (s, n) => sent.push(["value", s, n])
        }
    })
    assert.equal(group, 145)
    assert.deepEqual(sent.shift(), ["string", "ANewMicrobit"])
    return {
        sent, results, countdown,
        press: hand => buttons[hand](),
        receive: (kind, ...args) => receivers[kind](...args),
        deliverTo(peer) {
            for (const packet of sent.splice(0)) peer.receive(...packet)
        }
    }
}

function pair() {
    const a = board()
    const b = board()
    // A's original hello was sent before B was powered on.
    a.receive("string", "ANewMicrobit")
    a.deliverTo(b)
    assert.deepEqual(a.countdown, [3, 2, 1])
    assert.deepEqual(b.countdown, [3, 2, 1])
    return [a, b]
}

test("all nine hands in all six press / receive / start orders", () => {
    for (const order of ["PRS", "PSR", "RPS", "RSP", "SPR", "SRP"]) {
        for (let mine = 1; mine <= 3; mine++) {
            for (let peer = 1; peer <= 3; peer++) {
                const b = board()
                for (const event of order) {
                    assert.deepEqual(b.results, [])
                    if (event === "P") b.press(mine)
                    if (event === "R") b.receive("number", peer)
                    if (event === "S") b.receive("string", "start")
                }
                assert.deepEqual(b.results, [outcomes[mine - 1][peer - 1]], order)
                assert.deepEqual(b.sent, [["number", mine]])
            }
        }
    }
})

test("both boards score nine consecutive rounds with opposite results", () => {
    const [a, b] = pair()
    for (let i = 0; i < 9; i++) {
        const mine = 1 + Math.floor(i / 3)
        const peer = 1 + i % 3
        a.press(mine)
        a.deliverTo(b)
        b.press(peer)
        b.deliverTo(a)
        assert.equal(a.results.length, i + 1)
        assert.equal(b.results.length, i + 1)
        assert.equal(a.results[i], outcomes[mine - 1][peer - 1])
        assert.equal(b.results[i], outcomes[peer - 1][mine - 1])
    }
})

test("invalid, duplicate and delayed packets cannot change a locked hand", () => {
    const b = board()
    b.receive("string", "start")
    for (const n of [-1, 0, 1.5, 4, 11]) b.receive("number", n)
    b.press(1)
    b.press(3)
    assert.deepEqual(b.results, [])
    b.receive("number", 2)
    b.receive("number", 2)
    b.receive("string", "start")
    b.press(3)
    assert.deepEqual(b.results, ["win"])
    b.receive("number", 11)
    assert.deepEqual(b.results, ["win", "win"])
    b.receive("number", 21)
    b.receive("number", 22)
    b.press(1)
    assert.deepEqual(b.results, ["win", "win", "draw"])
})

test("a retry recovers a lost hand without changing the result", () => {
    const [a, b] = pair()
    a.press(1)
    a.sent.length = 0 // drop A's hand
    b.press(2)
    b.deliverTo(a)
    assert.deepEqual(a.results, ["win"])
    assert.deepEqual(b.results, [])
    b.press(3) // retry the original scissors, not a new paper hand
    b.deliverTo(a)
    a.deliverTo(b)
    assert.deepEqual(b.results, ["loss"])
    assert.deepEqual(a.results, ["win"])
})

test("a peer reboot clears old hands and starts a fresh round", () => {
    const [a, b] = pair()
    a.press(1)
    b.press(2)
    b.deliverTo(a)
    a.deliverTo(b)
    a.press(2)
    a.sent.length = 0
    const rebooted = board()
    a.receive("string", "ANewMicrobit")
    a.deliverTo(rebooted)
    rebooted.press(3)
    rebooted.deliverTo(a)
    assert.deepEqual(a.results, ["win"])
    a.press(3)
    a.deliverTo(rebooted)
    assert.deepEqual(a.results, ["win", "draw"])
    assert.deepEqual(rebooted.results, ["draw"])
})

test("a missed startup message can be retried without losing the first hand", () => {
    const a = board()
    const b = board()
    a.press(1)
    a.press(2) // ask for a new handshake
    a.deliverTo(b)
    b.deliverTo(a)
    a.deliverTo(b)
    b.press(2)
    b.deliverTo(a)
    assert.deepEqual(a.results, ["win"])
    assert.deepEqual(b.results, ["loss"])
})

test("a retry after both hands were lost finishes the round once on both boards", () => {
    const [a, b] = pair()
    a.press(1)
    b.press(3)
    a.sent.length = b.sent.length = 0
    a.press(2)
    a.deliverTo(b)
    b.deliverTo(a)
    assert.deepEqual(a.results, ["loss"])
    assert.deepEqual(b.results, ["win"])
    assert.deepEqual(a.sent, [])
    assert.deepEqual(b.sent, [])
})

test("a lost start cannot turn a cached hand into a result after reconnecting", () => {
    for (let mine = 1; mine <= 3; mine++) {
        for (let old = 1; old <= 3; old++) {
            for (let fresh = 1; fresh <= 3; fresh++) {
                const a = board()
                const b = board()
                b.receive("string", "ANewMicrobit")
                b.sent.shift() // drop the initial start reply
                b.press(old)
                b.deliverTo(a)
                a.press(mine)
                a.press(mine % 3 + 1) // retry without changing the locked hand
                a.deliverTo(b)
                b.deliverTo(a)
                a.deliverTo(b)
                assert.deepEqual([a.results, b.results], [[], []])
                b.press(fresh)
                b.deliverTo(a)
                assert.deepEqual(a.results, [outcomes[mine - 1][fresh - 1]])
                assert.deepEqual(b.results, [outcomes[fresh - 1][mine - 1]])
            }
        }
    }
})

test("repeated handshakes neither unlock the fresh hand nor restart the countdown", () => {
    const a = board()
    const b = board()
    b.receive("string", "ANewMicrobit")
    const oldStart = b.sent.shift()
    b.press(2)
    const oldHand = b.sent[0]
    b.deliverTo(a)
    a.press(1)
    a.press(3)
    const request = a.sent[0]
    a.receive(...oldStart)
    a.receive(...oldHand)
    assert.deepEqual(a.countdown, [])
    a.deliverTo(b)
    const reply = b.sent.shift() // lose the first recovery reply too
    a.receive(...oldHand)
    b.press(3)
    b.deliverTo(a) // current hand arrives before the new reply
    a.press(2)
    a.deliverTo(b)
    b.deliverTo(a)
    a.receive(...reply)
    a.receive(...oldHand)
    a.deliverTo(b)
    assert.deepEqual([a.results, b.results], [["loss"], ["win"]])
    for (let i = 0; i < 3; i++) {
        a.press(2)
        b.receive(...request)
        a.receive(...reply)
        a.deliverTo(b)
        b.press(3)
        b.deliverTo(a)
        assert.equal(a.results[i + 1], "win")
        assert.equal(b.results[i + 1], "loss")
    }
    assert.deepEqual(a.countdown, [3, 2, 1])
    assert.deepEqual(b.countdown, [3, 2, 1, 3, 2, 1])
    assert.equal(a.results.length, 4)
    assert.equal(b.results.length, 4)
})

test("delayed hands and retry requests from before a reboot stay in the old round", () => {
    const [a, b] = pair()
    a.press(2)
    b.press(1)
    const fromA = a.sent.shift()
    const fromB = b.sent.shift()
    const rebooted = board()
    a.receive("string", "ANewMicrobit")
    rebooted.receive(...fromA)
    a.deliverTo(rebooted)
    rebooted.deliverTo(a)
    a.deliverTo(rebooted) // finish the handshake before replaying old packets
    a.receive(...fromB)
    rebooted.receive(...fromA)
    a.receive("value", "retry", 0)
    assert.deepEqual(a.sent, [])
    rebooted.press(3)
    rebooted.deliverTo(a)
    assert.deepEqual([a.results, rebooted.results], [[], []])
    a.press(1)
    a.deliverTo(rebooted)
    assert.deepEqual([a.results, rebooted.results], [["loss"], ["win"]])
})

test("a duplicate boot announcement cannot interrupt an active game", () => {
    const [a, b] = pair()
    a.press(1)
    a.receive("string", "ANewMicrobit")
    a.deliverTo(b)
    b.press(2)
    b.deliverTo(a)
    assert.deepEqual([a.results, b.results], [["win"], ["loss"]])
    assert.deepEqual([a.countdown, b.countdown], [[3, 2, 1], [3, 2, 1]])
})

test("both boards can retry a missing startup at the same time", () => {
    const a = board()
    const b = board()
    a.press(1)
    b.press(3)
    a.press(2)
    b.press(2)
    a.deliverTo(b)
    b.deliverTo(a)
    a.deliverTo(b)
    b.deliverTo(a)
    assert.deepEqual([a.results, b.results], [["loss"], ["win"]])
    assert.deepEqual([a.countdown, b.countdown], [[3, 2, 1], [3, 2, 1]])
})

test("a lost reboot confirmation can be retried with the same hand", () => {
    const [a] = pair()
    const rebooted = board()
    a.receive("string", "ANewMicrobit")
    a.deliverTo(rebooted)
    rebooted.sent.length = 0 // lost confirmation
    rebooted.press(2)
    rebooted.deliverTo(a)
    rebooted.press(3)
    rebooted.deliverTo(a)
    a.press(1)
    a.deliverTo(rebooted)
    assert.deepEqual([a.results, rebooted.results], [["win"], ["loss"]])
})
