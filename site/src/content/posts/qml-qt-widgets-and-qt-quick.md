---
title: 'QML（其零）：Qt Widgets，QML 和 Qt Quick 是什么关系？'
description: '写一个播放器的静音按钮，为什么有人用 C++ 写 QPushButton，有人用 QML 写 Button？从同一个音量面板看两套界面怎样更新，再翻一翻 Qt 的版本记录和 Kdenlive 的时间线源码，看看今天的桌面应用怎样选用它们。'
pubDate: 2026-12-17
category: technology
subcategory: frontend-tools
tags: ['QML', 'Qt', '前端']
series: '从零到一的全栈'
seriesOrder: 6
draft: true
---

假设我们要用 Qt 写一个音乐播放器。打开 Qt Creator，新建项目，能看到 **Qt Widgets Application** 和 **Qt Quick Application** 两个选项。

再去搜教程，常见的问法却是“学 Widgets 还是学 QML？”

那么，刚才那个 Qt Quick 去哪儿了？

## 先认清这几个名字

**Qt Widgets 和 Qt Quick 是 Qt 提供的两套界面开发框架。QML 是一门声明式语言，写 Qt Quick 界面时经常用到它。**[^ui]

把同一个音量面板写两遍，先看看两边会用到哪些东西。

| 用途 | Qt Widgets | Qt Quick |
| --- | --- | --- |
| 按钮 | `QPushButton` | `Button` |
| 滑块 | `QSlider` | `Slider` |
| 纵向排列 | `QVBoxLayout` | `Column` |
| 界面文件 | C++ 或 `.ui` | `.qml` |

左边的控件既可以用 C++ 创建，也可以在 Qt Widgets Designer 里摆好位置，保存成 `.ui` 文件。

右边还有一层很容易漏掉。Qt Quick 提供了 `Item`，`Rectangle`，`Text` 这些基本类型，也负责处理输入和动画。下面要用的 `Button` 和 `Slider` 来自建立在它上面的 **Qt Quick Controls** 控件库。[^controls]

至于文档里的 **Qt Qml**，它是 Qt 中提供 QML 引擎和基础类型的模块。光用这个模块就能写一段 QML，连窗口都不用开。

选了 Qt Quick，C++ 还能接着用吗？当然可以。比如播放器用 C++ 读取歌曲列表，用 QML 描述每一行怎样显示歌名和时长。要是播放器还需要一个特殊的频谱图，也能在 C++ 里继承 [QQuickItem](https://doc.qt.io/qt-6/qquickitem.html)，把它做成 QML 可以使用的类型。

## 一个静音按钮，两套界面

假设音量原来是 37%，按下静音，声音就没了。如果这时把滑块拖到 62%，再取消静音，应该听到多大的声音？

我们给这个小面板定一条规矩，静音期间照样可以调节音量。于是屏幕上需要同时显示两个数。

| 操作 | 设定 | 静音 | 输出 |
| --- | ---: | :---: | ---: |
| 打开面板 | 37% | 否 | 37% |
| 按下静音 | 37% | 是 | 0% |
| 拖到 62% | 62% | 是 | 0% |
| 取消静音 | 62% | 否 | 62% |

如果按下静音时把滑块推回零，原来的 37% 就丢了。要是事先把 37% 存起来，取消静音时原样写回去，又会抹掉刚才调好的 62%。

其实只需要保留**当前的音量设定**和**是否静音**。输出随时都可以算出来。

下面只做界面，不播放音频。这里的百分比方便我们观察数值变化。真正接入 Qt Multimedia 时，`AudioOutput` 也分开提供 `volume` 和 `muted` 两个属性，其中 `volume` 使用 0 到 1 的线性刻度。[^audio]

### Qt Widgets 里，谁负责更新界面

在一个已经链接 `Qt6::Widgets` 的项目里，把下面的代码放进 `main.cpp` 就可以了。

```cpp
#include <QApplication>
#include <QLabel>
#include <QPushButton>
#include <QSlider>
#include <QVBoxLayout>

int main(int argc, char *argv[])
{
    QApplication app(argc, argv);
    QWidget window;
    QVBoxLayout layout(&window);
    QLabel status;
    QSlider level(Qt::Horizontal);
    QPushButton mute;

    level.setRange(0, 100);
    level.setValue(37);
    mute.setCheckable(true);
    layout.addWidget(&status);
    layout.addWidget(&level);
    layout.addWidget(&mute);

    auto refresh = [&] {
        const int volume = level.value();
        const bool muted = mute.isChecked();
        const int output = muted ? 0 : volume;
        status.setText(QStringLiteral("设定 %1%    输出 %2%")
                       .arg(volume).arg(output));
        mute.setText(muted ? "取消静音" : "静音");
    };

    QObject::connect(&level, &QSlider::valueChanged, &window, refresh);
    QObject::connect(&mute, &QPushButton::toggled, &window, refresh);
    refresh();

    window.resize(260, 140);
    window.show();
    return app.exec();
}
```

![Qt Widgets 版音量面板。打开时滑块停在 37%，输出也是 37%。](./images/qml-qt-widgets-and-qt-quick/widgets-initial.png)

先看代码末尾的两行 `connect`。滑块的数值变了，会发出 `valueChanged` 信号。静音按钮的选中状态改变时，会发出 `toggled` 信号。我们把这两个信号都接到了同一个函数 `refresh` 上。

这个函数读一遍滑块和按钮，再把算好的结果写进标签里。最后单独调用的那次 `refresh()` 也不能漏。把初始音量设为 37 的时候，信号还没接上，屏幕上连第一行字都没有。

### 只写 QML，先把窗口拿掉

把刚才那条计算规则单独存成 `VolumeState.qml`。

```qml
import QtQml

QtObject {
    required property int volume
    required property bool muted
    readonly property int output: muted ? 0 : volume
}
```

第一行只导入了 `QtQml`。`QtObject` 是一个没有可视外观的对象。两个 `required` 要求使用它的人给出音量和静音状态，`readonly` 表示外面只能读这个输出值。[^qtobject]

最值得留意的是 `output` 后面的冒号。右边的 `muted ? 0 : volume` 是一条 JavaScript 表达式，看起来和 C++ 里那行几乎一样。在这里它建立了一个**属性绑定**。QML 引擎会跟踪求值时读到的属性，在依赖变化时重新求值。[^binding]

为了看看这行表达式能做什么，在同一目录里再建一个 `Probe.qml`。

```qml
import QtQml

VolumeState {
    volume: 37
    muted: false

    Component.onCompleted: {
        console.log(output)
        muted = true
        console.log(output)
        volume = 62
        console.log(output)
        muted = false
        console.log(output)
        Qt.quit()
    }
}
```

文件名 `VolumeState.qml` 的首字母大写，同目录里的 `Probe.qml` 就能把 `VolumeState` 当作一个类型来用。在装有 Qt 6 的开发环境里，用随 Qt 提供的 `qml` 工具运行它。`-a core` 让它在没有图形界面的情况下运行。下面在 PowerShell 里多设了一个环境变量，让 Qt 把日志打到终端。[^runtime]

:::terminal powershell 无窗口运行 VolumeState
PS> $env:QT_FORCE_STDERR_LOGGING = '1'
PS> qml -a core Probe.qml 2>&1
qml: 37
qml: 0
qml: 0
qml: 62
:::

第三个数很有意思。静音期间，条件表达式只走 `0` 这个分支，根本用不着读 `volume`。等 `muted` 变回 `false`，表达式再去读 `volume`，拿到的已经是 62 了。

到这里，我们写了两个 `.qml` 文件，跑完了四步操作，一次 `QtQuick` 都没有导入。

### 加上 Qt Quick，把滑块和按钮装回来

再把下面的 `Main.qml` 和 `VolumeState.qml` 放在一起，运行 `qml Main.qml`。

```qml
import QtQuick
import QtQuick.Controls

ApplicationWindow {
    visible: true
    width: 260
    height: 140

    VolumeState {
        id: sound
        volume: Math.round(level.value)
        muted: mute.checked
    }

    Column {
        anchors.centerIn: parent
        spacing: 8

        Label {
            text: "设定 " + sound.volume + "%    输出 " + sound.output + "%"
        }
        Slider {
            id: level
            from: 0
            to: 100
            stepSize: 1
            value: 37
        }
        Button {
            id: mute
            width: level.width
            checkable: true
            text: checked ? "取消静音" : "静音"
        }
    }
}
```

![Qt Quick 版音量面板。保持静音，把滑块拖到 62%，此时输出仍为 0%。](./images/qml-qt-widgets-and-qt-quick/quick-moved.png)

`import QtQuick` 带来了负责纵向排列的 `Column`，`import QtQuick.Controls` 带来了应用窗口和里面的几个控件。刚才独立跑过的 `VolumeState` 原封不动地用上了。

现在点一下“取消静音”。哪一行负责把输出从 0% 改成 62%？

`checkable: true` 让按钮每次被点击时都切换自己的 `checked` 状态。`sound.muted` 绑定着它，`sound.output` 又依赖 `sound.muted`，最后 `Label.text` 把两个数字显示出来。按钮上的文字也读了同一个 `checked`。[^button]

如果再加一个小喇叭图标，希望静音时把它变淡，给图标写上 `opacity: sound.muted ? 0.35 : 1` 就够了。回头看 Widgets 那一版，我会把设置图标透明度的代码放进 `refresh` 里。

这就是这里说的“声明式”。写 `refresh` 的时候，我要列出状态变化后该更新哪些控件。写绑定的时候，我在每个控件旁边写下它和状态的关系。QML 也能响应信号，前面的 `Component.onCompleted` 就是一个例子。

## Qt 的界面开发是怎样演变的

### 先有控件，后来才有 Qt Widgets 模块

Qt 在 1995 年发布了第一个公开版本。到了 1996 年的 Qt 1.0，已经可以在 X11（早期类 Unix 系统的窗口系统）和 Windows 上开发图形界面。当时一个很实际的需求，就是让同一套程序在不同系统里都能弹出窗口，摆好按钮，接收键盘和鼠标的输入。[^origin]

在这套做法里，`QWidget` 是个很重要的基类。一个按钮，一个滑块，装着两者的窗口，都可以沿着继承关系找到它。布局负责分配空间，控件响应事件，标准控件的外观很大程度上交给 `QStyle` 绘制。要自己画一条音量刻度，可以重写控件的 `paintEvent`，用 `QPainter` 把刻度线画上去。

有意思的是，如果去翻 Qt 4 的老教程，创建窗口的第一行经常写着 `#include <QtGui>`。当时 `QWidget` 这一家还在 QtGui 里。直到 2012 年的 Qt 5.0，它们才被单独拆进 Qt Widgets 模块。[^widgets]

所以按控件的历史算，Widgets 要早得多。可要是去翻发行记录，找“引入 Qt Quick”和“拆出 Qt Widgets 模块”这两件事，反倒是前一件发生得更早。

### 2010 年，Qt 4.7 引入 Qt Quick

2010 年 2 月，Qt 团队在介绍移动世界大会上的新工具时，举过一个很有时代感的例子。设计师在 Flash 或 PowerPoint 里做了一份能动的原型，交给程序员，接下来还得在应用里再做一遍。[^mwc]

就拿音量面板来说，设计师希望它从播放器底部滑出来，松手以后再慢慢收回去。光看一张静态的界面图，程序员很难猜到“慢慢”是多慢。要是位置，持续时间和缓动曲线都写进组件，双方就能对着同一份可以运行的界面改。

当年 9 月发布的 Qt 4.7 引入了 Qt Quick。翻开那一版的说明书，会发现当时的 Qt Quick 是一个范围很大的名字，涵盖了 QML 语言，提供引擎的 QtDeclarative 库和配套的开发工具。早期的引擎会把 QML 描述的界面转成 `QGraphicsScene` 里的图形项，底下用的还是 Qt 已有的 Graphics View 框架。[^qt47]

今天翻文档，语言和引擎归在 Qt Qml 下面，可视类型和场景渲染另有 Qt Quick 一章。新旧文档里同样写着“Qt Quick”，指代的范围其实变过。

### 2012 年，Qt Quick 2 换了绘制方式

一首歌的播放进度每隔一会儿就要往前挪一点。再给它加上滚动的歌词和淡入淡出的封面，屏幕上就会有好几处东西同时在动。

Qt 5.0 带来的 Qt Quick 2 给界面准备了一张专门用于绘制的**场景图**。它把要画的几何形状，纹理和变换等信息组织成节点，渲染器能看到整个场景，也就有机会把适合一起画的内容合并提交给 GPU。最初这套渲染器依赖 OpenGL 或 OpenGL ES。[^scene]

从 2020 年的 Qt 6.0 开始，Qt Quick 的默认渲染路径又加了一层渲染硬件接口（Rendering Hardware Interface，简称 RHI）。它把绘制命令转交给不同平台的图形接口，例如 Direct3D，Metal，Vulkan 或 OpenGL。写音量面板的人，仍然在写 `Slider` 和 `Button`。[^rhi]

### Quick 2 与 Controls 2 并非同步升级

第一次翻旧代码，可能会读到这样的文件头。

```qml
import QtQuick 2.15
import QtQuick.Controls 1.4
```

这两行在装有第一代控件库的 Qt 5.15 环境里可以同时出现。第一行的 2 是 Qt Quick 模块的主版本，第二行的 1 是控件库的主版本。

2013 年，Qt 5.1 带来了第一代 Qt Quick Controls，重点放在桌面应用。后来团队为内存和处理能力更有限的设备重新实现了控件库，2016 年随 Qt 5.7 正式推出 Qt Quick Controls 2。[^controls-history]

到了 Qt 6，第一代 Controls 被移除，第二代沿用 **Qt Quick Controls** 这个名字。现在再看到旧教程导入 `QtQuick.Controls 1.x`，其中的控件接口需要对照迁移文档检查。光把版本号删掉，老代码未必就能跑。[^port]

## 今天的 Qt 社区怎样选

到了 2026 年 12 月，再看“Qt Widgets 过时了吗”这个问题，我想把它拆开来问。Qt 团队还在给它加功能吗？新项目会怎么选？一个已经写了很多年的桌面软件，想用 Qt Quick，得把整个窗口重写一遍吗？

### Qt 还在给两套界面加什么

[Qt 6.10 的更新记录](https://doc.qt.io/qt-6/whatsnew610.html)里，Widgets 的布局可以分别限制水平和竖直方向的尺寸，几种桌面风格也增加了高对比度支持。

[Qt 6.12 LTS（长期支持版）的发布说明](https://www.qt.io/blog/qt-6.12-released)里，QML 引擎加入了热重载支持，开发时可以在运行的应用里预览修改。同一份说明还介绍了实验阶段的 StyleKit，尝试用同一份基于 QML 的样式定义，同时调整 Widgets 和 Qt Quick 控件的外观。

社区里也有人直接从控件做起。如果想给上面的音量面板换个样子，可以读一读开源组件库 [FluentUI](https://github.com/zhuzichu520/FluentUI/blob/main/README_zh_CN.md) 的 [FluSlider.qml](https://github.com/zhuzichu520/FluentUI/blob/main/src/Qt6/imports/FluentUI/Controls/FluSlider.qml#L1-L50)。它把 `QtQuick.Templates` 导入为 `T`，在 `T.Slider` 上重新定义了滑块手柄和背景。拖动时手柄该画在哪儿，读的还是滑块自己的 `visualPosition`。

### KDE 给新项目的建议和老项目的代码

[KDE 的人机界面指南](https://develop.kde.org/hig/kde_app_design/)给新应用的建议相当明确，优先考虑 Qt Quick 和 Kirigami。[Kirigami](https://develop.kde.org/docs/getting-started/kirigami/) 在 Qt Quick Controls 之上提供了更高层的组件，同一个应用可以根据屏幕大小调整页面布局。指南同时拿 KDevelop 举例，说明 Widgets 在复杂桌面工具里的用处。

再看视频剪辑软件 **Kdenlive**。拖动时间线上一段素材的时候，用的是哪一套界面？可以顺着 26.08.1 版的三个文件找下去。

1. [timelinewidget.h](https://github.com/KDE/kdenlive/blob/v26.08.1/src/timeline2/view/timelinewidget.h#L19) 里，`TimelineWidget` 继承了 `QQuickWidget`。看到最后那个 Widget，大概已经猜到它能放进普通的控件布局里。
2. [timelinewidget.cpp](https://github.com/KDE/kdenlive/blob/v26.08.1/src/timeline2/view/timelinewidget.cpp#L180) 里，`loadFromModule` 加载了 `org.kde.kdenlive` 模块里的 `Timeline`。
3. 打开 [Timeline.qml](https://github.com/KDE/kdenlive/blob/v26.08.1/src/timeline2/view/qml/Timeline.qml#L13-L44)，开头就是熟悉的 `import QtQuick` 和 `import QtQuick.Controls`。再往下，`dragInProgress` 这个布尔属性把好几种拖动状态合在了一起。

刚才用一行表达式算出音量输出的办法，到了剪辑软件里，又用来判断用户是不是正在拖东西了。

混用也有代价。比起直接用 `QQuickWindow`，[QQuickWidget](https://doc.qt.io/qt-6/qquickwidget.html) 至少多一次离屏渲染（先画到中间纹理再合成回主窗口），还会禁用独立的线程化渲染循环。如果最想放进去的恰好是一条不停滚动的时间线，就要在目标机器上实际拖一拖，看看帧时间。

### 那么，用哪一套的人更多

[Qt 论坛里有一场关于 Widgets 和 QML 的讨论](https://forum.qt.io/topic/164395/widgets-vs.-qml-choose-a-side-and-prepare-to-lose-friends/17)。有人想知道两边各占多少，Qt 工程师 Axel Spoerl 在回复里提醒了一个容易忽略的问题。一个填了“使用 C++”的开发者，可能只写后端，也可能正在给 QML 界面提供数据。

就拿 Kdenlive 来说，同一个功能已经同时用到了 C++，QML，Widgets 和 Qt Quick。语言使用率换算不出两套界面的市场份额。能从这些资料里确定的是，Widgets 仍在更新，KDE 推荐新应用优先考虑 Qt Quick，也有项目在一个窗口里同时用着两套技术。

对手头的项目，我更愿意先挑出最难做的那一屏。

要做一个音乐库的标签编辑器，我会先拿 `QTableView` 试试选中多行，批量改歌手名和用键盘连续编辑。要做播放器正在播放的那一页，歌词跟着音乐滚动，封面随着窗口收起而缩小，我会先用 Qt Quick 把这几个动作写出来。两边都可以共用 C++ 里的歌曲数据。[^model]

回到开头那个静音按钮。以后再有人问“学 Widgets 还是学 QML”，我想先把 `VolumeState.qml` 拿出来。这里面没有按钮，没有滑块，只有三个属性。最后那一行，已经足够让我们开始学 QML 了。

[^ui]: Qt 把两套界面技术并列在 [User Interfaces](https://doc.qt.io/qt-6/topics-ui.html) 里，语言和框架的关系见 [Qt Languages](https://doc.qt.io/qt-6/qtlanguages.html)。

[^controls]: 可以对照 [Qt Quick 的基本可视类型](https://doc.qt.io/qt-6/qtquick-usecase-visual.html) 和 [Qt Quick Controls 的控件列表](https://doc.qt.io/qt-6/qtquickcontrols-index.html)。

[^audio]: [AudioOutput 的属性说明](https://doc.qt.io/qt-6/qml-qtmultimedia-audiooutput.html)也讲到了线性音量和人耳感知的响度之间的区别。

[^qtobject]: [Qt Qml 提供的类型](https://doc.qt.io/qt-6/qtqml-qmlmodule.html)里有几个非可视对象。`required` 和 `readonly` 的用法见 [QML Object Attributes](https://doc.qt.io/qt-6/qtqml-syntax-objectattributes.html)。

[^binding]: [Property Binding](https://doc.qt.io/qt-6/qtqml-syntax-propertybinding.html) 介绍了绑定怎样跟踪依赖，也解释了给已绑定的属性直接赋值会发生什么。

[^runtime]: [用 QML 文件定义类型](https://doc.qt.io/qt-6/qtqml-documents-definetypes.html)和 [qml 命令行工具](https://doc.qt.io/qt-6/qtqml-tooling-qml.html)。音量面板的代码在 Windows 上用 Qt 6.12.1 验证，截图采用 Fusion 风格，控件外观会随环境变化。

[^button]: 两边的可选中按钮分别见 [QAbstractButton](https://doc.qt.io/qt-6/qabstractbutton.html) 和 [AbstractButton](https://doc.qt.io/qt-6/qml-qtquick-controls-abstractbutton.html)。

[^origin]: [Qt History](https://wiki.qt.io/Qt_History) 记录了 Qt 的早期版本和支持的平台。

[^widgets]: 对照 [Qt 4.7 的窗口示例](https://doc.qt.io/Archives/qt-4.7/tutorials-widgets-toplevel.html)，[Qt 5.0 Beta 的模块拆分说明](https://wiki.qt.io/Qt-5-Beta)和今天的 [Qt Widgets 文档](https://doc.qt.io/qt-6/qtwidgets-index.html)。

[^mwc]: 2010 年 2 月的 [Meet Qt Quick at Mobile World Congress](https://www.qt.io/blog/2010/02/15/meet-qt-quick) 介绍了当时设计师和开发者怎样合作。

[^qt47]: [Qt 4.7 的新特性](https://doc.qt.io/Archives/qt-4.7/qt4-7-intro.html)列出了早期的三部分，工具支持随后在 Qt Creator 2.1 中补齐。各版日期见 [Qt 版本记录](https://wiki.qt.io/Qt_version_history)。

[^scene]: [Qt 团队对 Graphics View 和 Qt Quick 2 的回顾](https://www.qt.io/blog/2017/01/19/should-you-be-using-qgraphicsview)和 [Qt Quick Scene Graph](https://doc.qt.io/qt-6/qtquick-visualcanvas-scenegraph.html)。

[^rhi]: [Qt 6.0 的发布说明](https://www.qt.io/blog/qt-6.0-released)和[默认场景图渲染器的 RHI 说明](https://doc.qt.io/qt-6/qtquick-visualcanvas-scenegraph-renderer.html)。

[^controls-history]: [Qt 5.1 的新模块](https://wiki.qt.io/New_Features_in_Qt_5.1)和 [Qt 5.7 的发布说明](https://www.qt.io/blog/2016/06/16/qt-5-7-released)分别记录了两代控件库的设计目标。

[^port]: [Qt Quick Controls 版本对照表](https://doc.qt.io/qt-6/qtquickcontrols-versioning.html)和 [Qt 6 控件迁移说明](https://doc.qt.io/qt-6/qtquickcontrols-changes-qt6.html)。

[^model]: [QAbstractItemModel](https://doc.qt.io/qt-6/qabstractitemmodel.html) 可以为两套视图提供数据，Qt 还有一个[把 C++ 模型接进 Qt Quick 的例子](https://doc.qt.io/qt-6/qtquick-modelviewsdata-cppmodels.html)。
