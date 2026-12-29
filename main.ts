// 石头 1，剪刀 2，布 3。返回 0 平局、1 胜、2 负。
function 判定结果 (我方: number, 对手: number) {
    return (对手 - 我方 + 3) % 3
}
radio.onReceivedNumber(function (receivedNumber) {
    // 个位是手势，其余位是局号。只接受本局第一份有效手势。
    对方手势 = receivedNumber - 局号 * 10
    if (对方数据 == 0 && (对方手势 == 1 || 对方手势 == 2 || 对方手势 == 3)) {
        对方数据 = 对方手势
        尝试结算()
    }
})
input.onButtonPressed(Button.A, function () {
    出拳(1)
})
function 发送手势 () {
    radio.sendNumber(局号 * 10 + 自己数据)
    尝试结算()
}
function 开始对局 () {
    if (!(已开始) && !(倒计时中)) {
        倒计时中 = true
        basic.showNumber(3)
        basic.pause(1000)
        basic.showNumber(2)
        basic.pause(1000)
        basic.showNumber(1)
        basic.pause(1000)
        basic.clearScreen()
        倒计时中 = false
        已开始 = true
        if (自己数据 != 0) {
            发送手势()
        }
    }
}
function 出拳 (手势: number) {
    if (自己数据 == 0) {
        自己数据 = 手势
        if (已开始) {
            basic.clearScreen()
            发送手势()
        }
    } else if (已开始) {
        // 本局只锁定第一次选择。再次按键重发原手势并请求对方重发。
        radio.sendNumber(局号 * 10 + 自己数据)
        radio.sendValue("retry", 局号)
    } else if (!(倒计时中)) {
        radio.sendString("ANewMicrobit")
    }
}
input.onButtonPressed(Button.AB, function () {
    出拳(3)
})
radio.onReceivedString(function (receivedString) {
    if (receivedString == "ANewMicrobit") {
        if (已开始) {
            已开始 = false
            局号 = 0
            自己数据 = 0
            对方数据 = 0
            上次发送 = 0
        }
        radio.sendString("start")
        开始对局()
    } else if (receivedString == "start") {
        开始对局()
    }
})
input.onButtonPressed(Button.B, function () {
    出拳(2)
})
radio.onReceivedValue(function (name, value) {
    if (name == "retry" && 已开始) {
        if (value == 局号 && 自己数据 != 0) {
            radio.sendNumber(局号 * 10 + 自己数据)
        } else if (局号 > 0 && value == 局号 - 1) {
            radio.sendNumber(上次发送)
        }
    }
})
function 尝试结算 () {
    if (已开始 && 自己数据 != 0 && 对方数据 != 0) {
        结果 = 判定结果(自己数据, 对方数据)
        // 显示图标时可能收到新事件，先保存上一手并清空本局。
        上次发送 = 局号 * 10 + 自己数据
        局号 += 1
        自己数据 = 0
        对方数据 = 0
        if (结果 == 0) {
            basic.showIcon(IconNames.Meh)
        } else if (结果 == 1) {
            basic.showIcon(IconNames.Happy)
        } else {
            basic.showIcon(IconNames.Sad)
        }
    }
}
let 结果 = 0
let 上次发送 = 0
let 倒计时中 = false
let 已开始 = false
let 自己数据 = 0
let 对方数据 = 0
let 局号 = 0
let 对方手势 = 0
radio.setGroup(145)
radio.sendString("ANewMicrobit")
