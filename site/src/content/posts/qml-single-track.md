---
title: 'QML（其二）：从核心语法到第一个单曲播放器'
description: '把 Hello World 改成一个能打开本地音乐的播放器。用文件名认识属性，用播放按钮区分绑定和赋值，再拖一拖进度条，看看播放器和鼠标都想移动滑块时该听谁的。'
pubDate: 2026-12-17
category: technology
tags: ['QML', 'Qt', '前端']
series: '从零到一的全栈'
seriesOrder: 8
subcategory: 'frontend-tools'
draft: true
---

[其零](/posts/qml-qt-widgets-and-qt-quick/)里那个音量面板有个小小的遗憾。无论是 37% 还是 62%，我们都听不到声音。程序里甚至没有一首歌。

这次就从[上一篇](/posts/qml-first-project/)建好的 `HelloQml` 出发，把窗口里的 Hello World 换成一个单曲播放器。先看一下做完以后的样子。

![用 Qt 6.12.1 在 Windows 上运行的单曲播放器。打开了一段 1 分 36 秒的本地音频，播放到第 10 秒。](./images/qml-single-track/playing.jpg)

窗口里有两根滑块。右下角的音量滑块，手不碰它，它就停在 37%。上面那根进度条，哪怕把手从鼠标上拿开，它也会自己往前走。

等我伸手去拖进度条，播放器还在继续报时间。这时候，滑块该听谁的？

## 先让项目能播放声音

打开 `HelloQml` 的 `CMakeLists.txt`，找到下面两条命令，给它们各补上一个模块。保留原来的 `qt_add_executable` 和 `qt_add_qml_module` 等内容。

```cmake
find_package(Qt6 REQUIRED COMPONENTS Quick Multimedia)

target_link_libraries(appHelloQml
    PRIVATE Qt6::Quick Qt6::Multimedia
)
```

`Multimedia` 对应 [Qt Multimedia](https://doc.qt.io/qt-6/qtmultimedia-index.html)。如果重新配置时 CMake 提示找不到 `Qt6Multimedia`，打开 Maintenance Tool，检查当前 Kit 使用的那一版 Qt 下是否安装了 Qt Multimedia。

`main.cpp` 不用动。它仍然加载 `HelloQml` 模块里的 `Main`，变化都在 `Main.qml` 里面。

下面先用一个小窗口试试语法，再把播放器逐块拆开来读。想一边读一边操作，可以先把文末的[完整代码](#完整的-mainqml)替换进 `Main.qml`，按 `Ctrl+R` 运行。手边准备一首本地音乐就可以。为了方便核对时间，截图里用了一段专门生成的 96 秒 WAV 文件。

## 一个按钮里能读出多少 QML 语法

先把 `Main.qml` 写成下面这样。这段可以单独运行。

```qml
import QtQuick
import QtQuick.Controls.Basic

ApplicationWindow {
    id: root
    width: 360
    height: 180
    visible: true

    property int count: 0
    readonly property string message: "点了 " + root.count + " 次"

    Button {
        anchors.centerIn: parent
        text: root.message
        onClicked: root.count += 1
    }
}
```

### import，类型和对象

`import QtQuick` 引入 Qt Quick 的类型，`import QtQuick.Controls.Basic` 引入使用 Basic 风格的控件。读到 `ApplicationWindow { ... }` 时，就创建了一个应用窗口对象。大括号里面又有一个 `Button { ... }`，窗口里便有了一个按钮。

把 `Button` 换成小写的 `button` 会怎么样？回忆一下上一篇的 `Main`。QML 里对象类型的名字以大写字母开头。这里的 `Button` 是类型，下面要说的 `root` 则指向某一个已经创建的对象。[^syntax]

### id 和属性

`id: root` 给窗口起了一个名字，方便在这份组件里引用它。`root` 是我们自己取的标识符，不用加引号。写 `root.count` 就能读到这个窗口上的计数。

`width` 和 `visible` 是窗口本来就有的属性，直接写值就行。计数是我们自己需要的，就用 `property` 声明一个新属性。

```qml
property int count: 0
```

从左往右读，声明属性，类型是整数，名字叫 `count`，初始值为 0。写播放器时还会遇到 `bool` 表示真假，`real` 表示实数，`string` 表示字符串，`url` 保存文件或网络资源的地址。

`message` 前面还有个 `readonly`，意思是使用它的地方只能读。点完按钮，它照样会从“点了 0 次”变成“点了 1 次”。**只读的属性也可以随它依赖的值变化。**

### 冒号后面有时是关系，有时是动作

这两行乍一看很像。

```qml
text: root.message
onClicked: root.count += 1
```

第一行给 `text` 建立了属性绑定。第二行响应按钮的 `clicked` 信号，每点一下就执行一次 JavaScript。点完以后，`count` 变了，`message` 跟着变，按钮上的 `text` 也随之更新。[^signals]

试着把第二行换成下面这段，连点两次。

```qml
onClicked: {
    root.count += 1
    if (root.count === 1)
        text = "第一次点击"
    console.log(root.count, root.message)
}
```

第二次点击时，打开 Qt Creator 的“应用程序输出”，会看到计数已经到了 2，`message` 也算出了“点了 2 次”。按钮却停在了“第一次点击”。

原因就在那句 `text = "第一次点击"`。用 JavaScript 给 `text` 直接赋了一个字符串，原来指向 `root.message` 的绑定就被移除了。把这句删掉，重新运行，数字又会跟着走。

记住这个小实验，等会儿我们要让播放按钮自己在“播放”和“暂停”之间切换。

## 打开一首本地音乐

![程序刚打开时，播放按钮和进度条都还不能操作。右上角的“打开音乐”是第一步。](./images/qml-single-track/empty.jpg)

播放器多用了三个模块。`QtQuick.Dialogs` 提供文件对话框，`QtMultimedia` 负责媒体播放，`QtQuick.Layouts` 负责排列窗口里的控件。

### 从文件对话框拿到 URL

```qml
FileDialog {
    id: picker
    title: "打开本地音乐"
    nameFilters: ["音频文件 (*.mp3 *.wav *.flac *.m4a *.ogg)", "所有文件 (*)"]
    onAccepted: {
        player.stop()
        player.source = selectedFile
    }
}
```

`nameFilters` 后面的方括号里有两个字符串，对应文件选择窗口里的两种筛选方式。它只决定列表里显示哪些文件，至于某份文件能不能解码，还得交给播放器试一试。

右上角按钮的处理代码只有一句 `onClicked: picker.open()`。点下去打开对话框，选好文件并确认，才会触发 `accepted` 信号。[FileDialog](https://doc.qt.io/qt-6/qml-qtquick-dialogs-filedialog.html) 已经把文件地址放在了 `selectedFile` 里，可以直接赋给播放器的 `source`。

为什么没有在打开对话框之前就调用 `stop()`？假如听到一半想换首歌，打开文件夹找了一圈，又点了取消，刚才那首歌还应该接着唱。

### 文件名里的空格去哪儿了

我选中的文件叫 `午后练习 01.wav`。播放器需要完整地址，窗口里只想显示最后一段。我们把这两个需求分开。

```qml
readonly property bool hasSong: player.source.toString() !== ""
readonly property string fileName: decodeURIComponent(
    player.source.toString().split("/").pop())
```

`toString()` 把 URL 转成字符串，`split("/")` 按斜杠拆开，`pop()` 取出最后一段。最后调用 `decodeURIComponent`，把 `%20` 这样的转义还原成空格。真正交给播放器的 `source` 始终保留原来的 URL。

![选中文件后，窗口显示“午后练习 01.wav”和总时长 1:36。此时按钮已经可以点击，播放位置仍在 0:00。](./images/qml-single-track/ready.jpg)

注意这里分了两步。确认文件后只装入这首歌，点“播放”才开始听。这样打开一首新歌之前，还可以先调低音量。

## 让播放按钮跟着歌曲变化

```qml
MediaPlayer {
    id: player
    audioOutput: AudioOutput {
        volume: volumeSlider.value
        muted: muteButton.checked
    }
}
```

`MediaPlayer` 负责装入媒体，播放，暂停和跳转。`AudioOutput` 负责音频输出。这两个对象和 `Button` 一样用大括号创建，运行起来却不会各自在窗口里占一块地方。这里连 `audioOutput` 的属性值本身也是一个对象。

打开音乐以后，播放器随时可能自己停下来。最常见的情况就是一首歌播完了。假如只有点击按钮的时候才修改按钮上的字，那么歌都唱完了，窗口里还会留着“暂停”。

可以直接读 [MediaPlayer](https://doc.qt.io/qt-6/qml-qtmultimedia-mediaplayer.html) 的 `playing` 属性。

```qml
Button {
    text: player.playing ? "暂停" : "播放"
    enabled: root.hasSong && !root.failed
    onClicked: player.playing ? player.pause() : player.play()
}
```

条件表达式 `条件 ? A : B` 在这里出现了两次。第一处给出**此刻该显示的文字**，第二处决定**点击时调用哪个方法**。等歌曲自然播完，`playing` 变成 `false`，第一行就会让按钮重新显示“播放”。

至于当前到底是没选歌，正在等待播放，按了暂停，还是已经播完，单看一个 `false` 分不出来。完整代码里的状态文字还会读 `playbackState` 和 `mediaStatus`。我特意打开了一份损坏的 WAV 文件来试，进入 `InvalidMedia` 状态以后，界面会显示错误信息，仍然可以重新选歌。

## 两根滑块，谁来改它们的值

### 音量只要读滑块的位置

音量滑块的默认范围刚好是 0 到 1。设定 `value: 0.37` 和 `stepSize: 0.01`，让 `AudioOutput.volume` 绑定这个值。旁边的标签把它乘以 100，再四舍五入成整数。

```qml
Label {
    text: Math.round(volumeSlider.value * 100) + "%"
}
```

要静音时，给另一个按钮加上 `checkable: true`。它每被点击一次，`checked` 就在真假之间切换。前面已经写了 `muted: muteButton.checked`，所以这里完全不用碰音量滑块。

![暂停在 1:03，把音量从 37% 调到 62%。按钮显示“取消静音”，说明目前仍处于静音状态。](./images/qml-single-track/paused.jpg)

到这里，[其零里的那个实验](/posts/qml-qt-widgets-and-qt-quick/#一个静音按钮两套界面)就可以在真正的播放器里重做一遍。按下静音，调高音量，取消静音，滑块会留在刚刚调好的位置。

这里的 62% 表示传给 [AudioOutput](https://doc.qt.io/qt-6/qml-qtmultimedia-audiooutput.html) 的线性音量值是 0.62。它和人耳感受到的响度不成正比。初次试音时可以先调小一些。

### 进度条同时接收两边的消息

进度条有点麻烦。播放器会自己往前走，人又可以把它拖回去。先弄清楚这几个名字，尤其是两个 `position`。

| 属性 | 暂停在 1:03 |
| --- | --- |
| `player.duration` | 96000 毫秒 |
| `player.position` | 63000 毫秒 |
| `progress.value` | 63000 |
| `progress.position` | 0.65625 |

播放器用毫秒记录总时长 `duration` 和当前时间 `position`。我们把进度条的起点设为 0，终点设为歌曲总时长，它的 `value` 也就可以直接用毫秒表示。滑块的 `position` 则始终在 0 到 1 之间。把 63000 除以 96000，得到的 0.65625 就是手柄走过的比例。

如果播放器每报一次时间，我们就把时间写到滑块里，那么拖动到一半的时候，手柄很可能又被拉回原来的位置。所以先在 `MediaPlayer` 里加一段判断。

```qml
onPositionChanged: {
    if (!progress.pressed)
        progress.value = player.position
}
```

手松开时，让播放器告诉滑块该走到哪儿。手按住时，这个处理器暂时让开。反过来，用户拖动进度条时，由 [Slider](https://doc.qt.io/qt-6/qml-qtquick-controls-slider.html) 告诉播放器应该跳到哪里。

```qml
Slider {
    id: progress
    Layout.fillWidth: true
    enabled: player.seekable && player.duration > 0
    to: Math.max(1, player.duration)
    stepSize: 1000
    onMoved: player.position = Math.round(value)
}
```

这里用 `onMoved` 有个很具体的理由。刚才在 `onPositionChanged` 里写入 `progress.value`，也会引起数值变化。要是把跳转写进 `onValueChanged`，歌曲正常播放时，程序有可能一边报告进度，一边又要求播放器跳到刚刚报告的位置。

`moved` 表示用户通过拖动或按键等方式移动了滑块。程序把时间填进去，不会触发这个信号。这个版本在拖动过程中就请求跳转，`stepSize: 1000` 让我们可以按秒调节。

刚打开文件时，总时长还没读出来。`Math.max(1, player.duration)` 给了滑块一个临时上限，等媒体支持跳转且时长大于零时，`enabled` 才会变成 `true`。

### 把 63000 写成 1:03

进度条左右两边都要显示时间，可以在窗口对象里写一个函数。

```qml
function clock(ms: int): string {
    const seconds = Math.floor(ms / 1000)
    return Math.floor(seconds / 60) + ":"
        + String(seconds % 60).padStart(2, "0")
}
```

`ms: int` 写明参数类型，右括号后面的 `: string` 写明返回值类型。函数体里依然可以用 JavaScript。63000 毫秒除以 1000 得到 63 秒，整分钟是 1，余下 3 秒补成两位就是 03。

左边的标签写 `text: root.clock(progress.value)`，右边写 `text: root.clock(player.duration)`。同一个函数，交给它的属性不同，显示出来的时间也就不同。

## 把控件排进窗口

回头看第一张图，先沿着竖直方向读。第一行是文件名和打开按钮，下面是状态文字，再下面是进度，最后一行才是播放和音量控制。这四部分交给 `ColumnLayout`。一行里面要横着放好几个控件，再用 `RowLayout`。

在最外层的布局上写 `anchors.fill: parent` 和 `anchors.margins: 24`，告诉它离窗口内容区的四条边各留 24。进度条本身写 `Layout.fillWidth: true`，让左右两个时间标签先拿走需要的宽度，剩下的空间留给进度条。

最下面那一行还有个看不见的控件。

```qml
Item { Layout.fillWidth: true }
```

试着删掉这一行，再把窗口拉宽。原来隔在播放键和静音键之间的空白，就不再由这个空的 `Item` 单独占着了。

[Qt Quick Layouts](https://doc.qt.io/qt-6/qtquicklayouts-overview.html) 有一条很实用的规则。布局负责安排直接子项的位置和尺寸。已经交给 `RowLayout` 排列的滑块，就用 `Layout.preferredWidth` 或 `Layout.fillWidth` 向布局表达需要，别再给同一个滑块加一套左右锚点（`anchors.left` 与 `anchors.right`）。

## 完整的 Main.qml

保留前面修改过的 `CMakeLists.txt` 和上一篇的 `main.cpp`，把下面的内容完整复制到 `Main.qml`。这里也包括截图用的配色，长文件名中间省略（`elide`）和打开失败时的提示。

```qml
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import QtQuick.Dialogs
import QtMultimedia

ApplicationWindow {
    id: root
    width: 520
    height: 256
    minimumWidth: 400
    minimumHeight: 240
    visible: true
    title: "单曲播放器"
    color: "#f6f9ff"
    palette.highlight: "#2865cf"
    palette.windowText: "#19334f"
    palette.button: "#e3edff"
    palette.buttonText: "#19334f"
    palette.dark: "#2865cf"
    palette.brightText: "white"
    palette.window: "white"
    palette.mid: "#94b8ef"
    palette.midlight: "#dae6f7"
    font.pixelSize: 15

    readonly property bool hasSong: player.source.toString() !== ""
    readonly property bool failed: player.mediaStatus === MediaPlayer.InvalidMedia
    readonly property string fileName: decodeURIComponent(
        player.source.toString().split("/").pop())

    function clock(ms: int): string {
        const seconds = Math.floor(ms / 1000)
        return Math.floor(seconds / 60) + ":"
            + String(seconds % 60).padStart(2, "0")
    }

    FileDialog {
        id: picker
        title: "打开本地音乐"
        nameFilters: ["音频文件 (*.mp3 *.wav *.flac *.m4a *.ogg)", "所有文件 (*)"]
        onAccepted: {
            player.stop()
            player.source = selectedFile
        }
    }

    MediaPlayer {
        id: player
        audioOutput: AudioOutput {
            volume: volumeSlider.value
            muted: muteButton.checked
        }
        onPositionChanged: {
            if (!progress.pressed)
                progress.value = player.position
        }
    }

    ColumnLayout {
        anchors.fill: parent
        anchors.margins: 24
        spacing: 12

        RowLayout {
            Layout.fillWidth: true
            Label {
                Layout.fillWidth: true
                text: root.hasSong ? root.fileName : "选择一首本地音乐"
                font.pixelSize: 21
                font.bold: true
                elide: Text.ElideMiddle
            }
            Button {
                text: "打开音乐"
                onClicked: picker.open()
            }
        }

        Label {
            Layout.fillWidth: true
            color: root.failed ? "#a32921" : "#496788"
            text: {
                if (root.failed) return player.errorString || "无法播放这个文件"
                if (!root.hasSong) return "还没有打开文件"
                if (player.mediaStatus === MediaPlayer.EndOfMedia) return "播放结束"
                if (player.playing) return "正在播放"
                if (player.playbackState === MediaPlayer.PausedState) return "已暂停"
                return "准备播放"
            }
            elide: Text.ElideRight
        }

        RowLayout {
            Label { text: root.clock(progress.value) }
            Slider {
                id: progress
                Layout.fillWidth: true
                enabled: player.seekable && player.duration > 0
                to: Math.max(1, player.duration)
                stepSize: 1000
                onMoved: player.position = Math.round(value)
            }
            Label { text: root.clock(player.duration) }
        }

        RowLayout {
            spacing: 8
            Button {
                text: player.playing ? "暂停" : "播放"
                highlighted: enabled
                opacity: enabled ? 1 : 0.5
                enabled: root.hasSong && !root.failed
                onClicked: player.playing ? player.pause() : player.play()
            }
            Item { Layout.fillWidth: true }
            Button {
                id: muteButton
                checkable: true
                text: checked ? "取消静音" : "静音"
            }
            Slider {
                id: volumeSlider
                Layout.preferredWidth: 128
                value: 0.37
                stepSize: 0.01
            }
            Label {
                Layout.preferredWidth: 44
                horizontalAlignment: Text.AlignRight
                text: Math.round(volumeSlider.value * 100) + "%"
            }
        }
    }
}
```

第一次运行，可以先试三件事。

1. 放一首歌，中途打开文件对话框再取消。看看原来那首歌有没有继续走。
2. 暂停，把进度拖到一分钟，再点播放。看看声音是不是从新的位置开始。
3. 等一首歌自然播完，全程不要碰播放按钮。看看它最后显示的是“播放”还是“暂停”。

第三项我很喜欢。我们只给按钮写了一个条件表达式，歌曲结束时，按钮却能在没有被点击的情况下自己变回来。这就是前面那个计数实验里，一句赋值不小心弄丢的东西。

[^syntax]: [QML 基本语法](https://doc.qt.io/qt-6/qtqml-syntax-basics.html)和[对象属性](https://doc.qt.io/qt-6/qtqml-syntax-objectattributes.html)介绍了对象声明，标识符，属性和方法。

[^signals]: [信号与处理器](https://doc.qt.io/qt-6/qtqml-syntax-signals.html)和[属性绑定](https://doc.qt.io/qt-6/qtqml-syntax-propertybinding.html)分别讲解事件发生时执行的代码和随依赖变化而更新的表达式。
