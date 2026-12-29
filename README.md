# micro:bit 双人石头剪刀布

两台 micro:bit 需要安装同一版程序。每次开局锁定第一次出拳，两边都出拳后分别显示各自的结果。

## 运行

1. 打开 [MakeCode for micro:bit](https://makecode.microbit.org/)，选择「导入」→「导入 URL」，粘贴 `https://github.com/murazora/Rock-paper-scissors`。
2. 把程序下载到两台板子。先启动一台，再启动另一台，等两边完成 3、2、1 倒计时。
3. 选择手势。**A** 是石头，**B** 是剪刀，**A+B 同时按下**是布。
4. 笑脸表示赢，哭脸表示输，平嘴表示平局。显示结果后可以直接玩下一局。

如果一台板子没看到倒计时，在这台板子上先出拳，再按一次任意出拳键重试连接。等待方会保留第一次选择，已开局的一方需要在新倒计时后重新出拳。也可以重启其中一台，重连后未完成的对局会清空。

如果双方已经出拳却只有一边显示了结果，在仍等待的板子上再按一次任意出拳键。它会重发原手势并请求对方补发，不能借此改拳。

默认无线电组为 145，同组只放一对板子。多组同时玩时，在每一对的「当开机时」积木中设置各自的组号。消息用局号区分相邻对局，无法区分同组的第三台设备。

## 测试

在项目根目录用 Node.js 24 运行以下命令，不需要安装 npm 依赖。

```sh
node --test tests/radio.test.cjs
```

测试直接加载 `main.ts`，模拟按键、无线电和显示，覆盖 9 种出拳组合、6 种事件顺序、连续对局、开局回复丢失、重复握手、迟到的手势、重发及重启。它们不模拟无线电时序或实体按键抖动。

另有 `test.ts` 中的九组判定断言。在配置好 micro:bit 目标的 MakeCode CLI 中可运行 `pxt install`、`pxt test` 和 `pxt build --ignoreTests`。项目版本记录在 `pxt.json` 中。

## 实机复核

两台板子依次试 A 对 B、B 对 A、A+B 对 A+B，确认相反的胜负和一致的平局。连续出拳两局，再重启其中一台，检查倒计时和下一局是否恢复。

#### 元数据（用于搜索、渲染）

* for PXT/microbit
<script src="https://makecode.com/gh-pages-embed.js"></script><script>makeCodeRender("{{ site.makecode.home_url }}", "{{ site.github.owner_name }}/{{ site.github.repository_name }}");</script>
