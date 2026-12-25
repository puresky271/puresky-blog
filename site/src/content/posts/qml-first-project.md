---
title: 'QML（其一）：准备开发环境，跑通第一个 Qt Quick 项目'
description: '在 Windows 上用 Qt Creator 新建一个 Qt 6 项目，看看按下 Ctrl+R 以后，CMakeLists.txt，main.cpp 和 Main.qml 是怎样配合的。再跑一个用 qmake 构建的项目，弄清楚 .pro 文件里的路径为什么要和 C++ 对得上。'
pubDate: 2026-12-17
category: technology
tags: ['QML', 'Qt', '前端']
series: '从零到一的全栈'
seriesOrder: 7
subcategory: 'frontend-tools'
draft: true
---

[上一篇](/posts/qml-qt-widgets-and-qt-quick/)里，我们在终端敲了一句 `qml Main.qml`，音量面板就弹了出来。那次是谁帮我们打开了文件，创建了窗口？这次让 Qt Creator 生成一份可以编译成 exe 的工程，顺着程序的入口找下去。

建好项目以后，打开 `main.cpp`，会发现一行挺奇怪的代码。

```cpp
engine.loadFromModule("HelloQml", "Main");
```

左边的项目树里明明有个 `Main.qml`，这里为什么连扩展名都省了？我试着把 `Main` 的首字母改成小写，编译照样通过，窗口却打不开了。

先把环境搭好。等我们手里也有一份能运行的工程，再回来试这一个字母。

## 准备 Windows 开发环境

### 安装时该选哪些组件

写这篇时，我的电脑上已经装好了 Qt。下面从组件选择说起，实机截图从 Qt Creator 里检查环境这一步开始。

第一次安装，可以从 [Qt 官方的安装入口](https://doc.qt.io/qt-6/get-and-install-qt.html)下载 Qt Online Installer。运行安装器，按提示登录 Qt 账号，在安装方式里选择面向桌面开发的 `Qt <版本号> for desktop development`。想跟本文用同一套编译器，可以进入 `Custom Installation`，按下面这张表核对组件。已经装过 Qt 的话，用安装目录里的 `MaintenanceTool.exe` 增补缺少的组件就好。[^install]

| 组件 | 本机版本 | 用在什么地方 |
| --- | --- | --- |
| Qt Creator | 21.0.0 | 新建工程，编辑代码，查看编译输出 |
| Qt 桌面开发库 | 6.12.1 MinGW 64-bit | 提供 Qt Quick 等模块 |
| MinGW-w64 | GCC 15.1.0 | Windows 下的 GCC 工具链，编译和链接 C++ 程序 |
| CMake | 3.30.5 | 读取工程配置，生成构建规则 |

这里有两个容易漏掉的地方。

**装完 Qt Creator，还要有桌面版 Qt。** 如果安装器里只选了开发工具，编辑器照样能打开，到了新建项目选择构建套件那一步，却可能找不到合适的 Qt 版本。

**Qt 库和编译器要配套。** 在 Qt 版本下面选了 MinGW 64-bit，就在开发工具里确认有对应的 64 位 MinGW 工具链。已经在用 MSVC（Visual Studio 自带的微软 C++ 编译器）的读者，也可以选对应的 MSVC 版 Qt。本文后面的截图按 MinGW 来看。

### 到 Qt Creator 里检查 Kit

打开 Qt Creator，点左侧的“首选项”，选择“构建套件(Kit)”，再点上方列表里的桌面套件。

![本机的桌面套件是 Desktop Qt 6.12.1 MinGW 64-bit。选中它以后，下方能看到编译器，调试器，Qt 版本和 CMake Tool。](./images/qml-first-project/environment.jpg)

可以把一个 [Kit](https://doc.qt.io/qtcreator/creator-targets.html) 理解成一份配好的开发环境。同一台电脑可以装几套 Qt，建项目时选一个 Kit，Qt Creator 就知道用哪一份 Qt，调用哪个编译器，程序又要在哪里运行。

图里有几个黄色的感叹号。仔细看看，它们在下面几行 Python 套件旁边。这次要用的是第一行 `Desktop Qt 6.12.1 MinGW 64-bit`。先看这一行有没有问题。

## 新建一个 Qt Quick 项目

### 选模板，给项目起名

按 `Ctrl+Shift+N`，或者从“文件”菜单打开 `New Project`。左边选 `Application (Qt)`，中间选第一项 **Qt Quick Application**。

![同一页有两个 Qt Quick 模板。这次选第一项，下面带有 compat 的模板留给需要用 qmake 等构建方式的项目。](./images/qml-first-project/template.jpg)

新建项目和新建文件的快捷键只差一个 Shift。如果按了 `Ctrl+N`，看到的是单个文件的模板，回到“文件”菜单重新选一次就好。[^wizard]

项目名填 `HelloQml`。创建路径选一个自己方便找到的目录，向导会在下面另建一个同名文件夹。比如父目录选 `D:\QtLab`，最后得到的就是 `D:\QtLab\HelloQml`。

![名称栏只填 HelloQml。截图中的创建路径是我存放这次实验的父目录，换成自己的目录即可。](./images/qml-first-project/location.jpg)

建议第一遍连大小写也照着写。等会儿会在两个文件里遇到这个名字。

### 选最低版本和构建套件

进到 `Define Project Details`，我保留了向导给出的最低版本 **Qt 6.10**。这次没有从 Figma 导入设计稿，也用不着虚拟键盘，两项都不勾选。

![Minimum required Qt version 选 6.10。这里决定的是项目对 Qt 版本的最低要求。](./images/qml-first-project/details.jpg)

下一页勾选 **Desktop Qt 6.12.1 MinGW 64-bit**，保留 `Debug`，用它完成第一次编译。

![本次实际使用 Qt 6.12.1 构建。展开详情以后，可以看到 Debug 和 Release 等配置各有自己的构建目录。](./images/qml-first-project/kit.jpg)

上一页的 6.10 和这一页的 6.12.1 管着两件事。前者写进工程配置，规定这个项目至少需要哪个版本的 Qt。后者是这次真正拿来编译的 Qt。假如你装的是 Qt 6.8，前一页也要选一个不高于 6.8 的版本，向导生成的代码可能会略有不同。

如果列表是空的，可以暂时取消勾选 `Hide unsuitable kits`，看一眼哪些套件被过滤了。比如刚才把最低版本选高了，就退回上一步调整。取消隐藏本身并不能让旧版本满足要求。

### 点完成之前先认一下文件

这个练习不需要放进已有项目，也不用创建 Git 仓库，我在汇总页的版本控制一栏选了“无”。

![向导列出的文件里有 CMakeLists.txt，Main.qml 和 main.cpp。本机还生成了一个 importedcontent 目录下的说明文件。](./images/qml-first-project/summary.jpg)

点“完成”，等 Qt Creator 配置好工程。左边的项目树里会多出 `appHelloQml` 和 `Source Files`。如果用资源管理器打开项目目录，却找不到叫 `Source Files` 的文件夹，也很正常。这里展示的是按构建目标整理过的项目树。

## 按下 Ctrl+R，怎样才算跑通了

先别急着改代码。直接按 `Ctrl+R`，或者点左下角的绿色运行三角。第一次构建时，点底部的“编译输出”，往最后几行看。

![左边是项目树，右边是 Main.qml，底部的编译输出里依次出现 Linking CXX executable appHelloQml.exe 和 Built target appHelloQml。](./images/qml-first-project/build.jpg)

我这里最后有两行。

```text
[100%] Linking CXX executable appHelloQml.exe
[100%] Built target appHelloQml
```

这说明可执行文件已经生成。程序启动以后，QML 引擎还得成功创建根对象，我们才能看到窗口。

![第一次启动的 Hello World。左半边显示文字，右下角有一个 Light mode 按钮。](./images/qml-first-project/running.jpg)

我会再做两个小动作。

1. 点一下右下角的 `Light mode`。面板变亮，按钮上的文字变成 `Dark mode`。如果启动时已经是浅色，切换的方向正好相反。
2. 抓住窗口的右边框往左拖。拖到足够窄，左右两块区域会突然变成上下排列。

![点击按钮后把窗口拖窄。同一个程序里，Hello World 挪到了上半部分，按钮留在下半部分。](./images/qml-first-project/narrow.jpg)

能编译，能弹出窗口，点击有反应，拖动时布局也跟着变，接下来就有了一份可以放心拿来做实验的工程。这里验证的是本机开发环境。要把程序拷到另一台没有装 Qt 的电脑上运行，还需要单独处理部署。

## 三个文件怎样找到彼此

回到刚才的项目树。把名字相近的几项写在一起，先分清它们各自指什么。

| 名字 | 在本项目里代表什么 |
| --- | --- |
| `HelloQml` | 工程名，也被向导用作 QML 模块的 URI（导入标识路径） |
| `appHelloQml` | 要构建的可执行目标 |
| `main.cpp` | 定义 C++ 入口函数 `main()` 的源文件 |
| `Main.qml` | 定义 QML 类型 `Main` 的文件 |

### CMakeLists.txt 决定把什么编进程序

双击 `CMakeLists.txt`。下面节选了本机生成的文件，省去了应用打包属性和安装规则，阅读时可以先跳过它们。

```cmake
cmake_minimum_required(VERSION 3.16)
project(HelloQml VERSION 0.1 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD_REQUIRED ON)

find_package(Qt6 REQUIRED COMPONENTS Quick)
qt_standard_project_setup(REQUIRES 6.10)

qt_add_executable(appHelloQml
    main.cpp
)

qt_add_qml_module(appHelloQml
    URI HelloQml
    QML_FILES
        Main.qml
)

target_link_libraries(appHelloQml
    PRIVATE Qt6::Quick
)
```

开头接连出现了好几个版本号。`3.16` 是这份工程要求的最低 CMake 版本，`0.1` 是我们自己这个小程序的版本，`6.10` 才是刚才在向导里选的最低 Qt 版本。

`find_package` 请 CMake 找到 Qt 6 的 Quick 组件。接下来的 [qt_standard_project_setup](https://doc.qt.io/qt-6/qt-standard-project-setup.html) 设置 Qt 工程常用的默认选项。写上 `REQUIRES 6.10`，也就采用了截至 Qt 6.10 引入的 Qt CMake 策略的新行为。

往下读的时候，盯住反复出现的 `appHelloQml`。

- `qt_add_executable` 定义了这个可执行目标，列出要编译的 `main.cpp`。
- `qt_add_qml_module` 给同一个目标添加了一个叫 `HelloQml` 的 QML 模块，把 `Main.qml` 列入模块。
- `target_link_libraries` 让这个目标链接 `Qt6::Quick`。这里的 `PRIVATE` 表示这项链接依赖供目标自己使用。

还记得编译输出里的 `appHelloQml.exe` 吗？它的名字在第一条命令里就定下来了。至于窗口标题上的 `Hello World`，在这里一处也找不到。

### main.cpp 从哪里启动

现在打开 `main.cpp`。这是向导生成的完整内容。

```cpp
#include <QGuiApplication>
#include <QQmlApplicationEngine>

int main(int argc, char *argv[])
{
    QGuiApplication app(argc, argv);

    QQmlApplicationEngine engine;
    QObject::connect(
        &engine,
        &QQmlApplicationEngine::objectCreationFailed,
        &app,
        []() { QCoreApplication::exit(-1); },
        Qt::QueuedConnection);
    engine.loadFromModule("HelloQml", "Main");

    return QGuiApplication::exec();
}
```

暂时跳过中间的 `connect`，顺着剩下的四行往下读。

`QGuiApplication app(argc, argv)` 创建了图形应用对象，接收命令行参数。它负责应用和窗口系统之间的交互。此时屏幕上还没有我们的窗口。

`QQmlApplicationEngine engine` 创建 QML 应用引擎。接着，`engine.loadFromModule("HelloQml", "Main")` 让引擎到 `HelloQml` 模块里寻找并实例化 `Main` 类型。两个字符串分别对应刚才的 `URI HelloQml` 和 `Main.qml` 定义的类型。[^engine]

最后程序进入 `QGuiApplication::exec()`。如果写过命令行程序，大概会习惯于让 `main` 执行完就返回。可我们点按钮，拖动窗口，往往发生在窗口出现好几秒以后。`exec()` 启动的事件循环会在这段时间里持续分发事件，直到程序退出。

### Main.qml 里的哪几行改变了布局

在 `Main.qml` 里搜索 `Hello World`，会得到两处匹配。一处是 `ApplicationWindow` 的 `title`，另一处是 `Label` 的 `text`。前者用 `qsTr` 标记了可翻译文本，显示在系统标题栏上，后者是窗口里面那行很大的字。

再看看文件开头。这里截取了窗口和布局的主要属性，省略了颜色和两个子区域的实现。

```qml
import QtQuick
import QtQuick.Layouts
import QtQuick.Controls.Basic

ApplicationWindow {
    id: window
    width: 640
    height: 480
    minimumWidth: 200
    minimumHeight: 250
    visible: true
    title: qsTr("Hello World")

    GridLayout {
        id: grid
        columns: width < 400 ? 1 : 2
        rowSpacing: 0
        columnSpacing: 0
        anchors.fill: parent
        // 这里还有两个 Rectangle，分别放文字和按钮
    }
}
```

`QtQuick` 提供了矩形等基本类型，`QtQuick.Layouts` 提供了 [GridLayout](https://doc.qt.io/qt-6/qml-qtquick-layouts-gridlayout.html)，`QtQuick.Controls.Basic` 提供 Basic 风格的窗口和控件。根对象是 `ApplicationWindow`，`visible: true` 让这个窗口显示出来。

让刚才那两张截图看起来很不一样的，正是 `columns: width < 400 ? 1 : 2`。

这里读的是 `GridLayout` 自己的宽度。`anchors.fill: parent` 让布局铺满父项，拖动窗口时它的宽度也就跟着变。宽度为 400 时仍然排两列，缩到 399 时就只剩一列，第二个矩形自然排到了下一行。

再往下搜 `onClicked`，可以找到按钮的处理代码。

```qml
onClicked: window.lightMode = !window.lightMode
```

窗口的 `lightMode` 最初绑定到系统配色。点击时取反并赋值，就用手动选择的值替换了最初的绑定。两个矩形的颜色和按钮文字仍然绑定着 `lightMode`，所以会一起更新。[^binding]

### 试着把 Main 写成 main

现在可以回答开头的问题了。构建以后，在 `build` 目录下搜索 `qmldir`，找到第一行是 `module HelloQml` 的那份。本机生成的文件里有这几行。

```text
module HelloQml
typeinfo appHelloQml.qmltypes
prefer :/qt/qml/HelloQml/
Main 254.0 Main.qml
```

最后一行的两端就是我们要找的对应关系。左边是类型名 `Main`，右边是文件名 `Main.qml`。中间的数字由工具生成，做这个实验时不用改它。[^module]

我另外复制了一份工程，只改了 `main.cpp` 里的一行。

```cpp
engine.loadFromModule("HelloQml", "main");
```

重新构建，最后仍然显示 `[100%] Built target appHelloQml`。运行时却得到下面两行输出。

```text
QQmlApplicationEngine failed to load component
<Unknown File>: Module "HelloQml" contains no type named "main"
```

C++ 编译器看到的依然是两个合法的字符串。等 QML 引擎按名字找类型时，第二个字符串才出了问题。即使是在文件名通常不区分大小写的 Windows 上，`Main` 和 `main` 也是两个不同的类型名。

现在再看刚才跳过的 `connect`。创建根对象失败时，引擎会发出 `objectCreationFailed` 信号。这里用 `Qt::QueuedConnection` 把退出操作排进事件队列，等事件循环开始处理它，就会调用 `QCoreApplication::exit(-1)`。这次实测的退出码正好是 `-1`。

如果跟着做了这个实验，把第二个参数改回 `"Main"`，重新运行。生成的 `qmldir` 留给构建工具去维护。

## 换成 qmake，.pro 文件里写什么

qmake 是 Qt 早期默认的构建工具，不少旧教程和存量项目里没有 `CMakeLists.txt`，倒是能找到一个与项目同名的 `.pro` 文件。在 Qt Creator 的新建向导里，需要使用 qmake 时可以选前面提到的 `Qt Quick Application (compat)`。

这里单独建一个 `HelloPro` 目录，放入下面三个文件。这样可以更清楚地看到一份能跑起来的 qmake 工程需要写些什么。它跟前面的 `HelloQml` 并排放着，两个项目可以分别打开。

### HelloPro.pro

```text
TEMPLATE = app
TARGET = HelloPro
QT += quick
CONFIG += c++17

SOURCES += main.cpp
resources.files = main.qml
resources.prefix = /$${TARGET}
RESOURCES += resources
```

`TEMPLATE = app` 表示生成应用程序，`TARGET` 指定目标名，`QT += quick` 加入 Qt Quick 模块，`CONFIG += c++17` 选择 C++17。`SOURCES` 列出 C++ 源文件。[^pro]

最后三行需要连起来读。`resources.files` 选中磁盘上的 `main.qml`，`resources.prefix` 给它加一层资源路径前缀。`$${TARGET}` 会展开为前面指定的 `HelloPro`。`RESOURCES += resources` 把这组资源加入构建。

### main.cpp

```cpp
#include <QGuiApplication>
#include <QQmlApplicationEngine>
#include <QUrl>

int main(int argc, char *argv[])
{
    QGuiApplication app(argc, argv);
    QQmlApplicationEngine engine;
    engine.load(QUrl(QStringLiteral("qrc:/HelloPro/main.qml")));
    if (engine.rootObjects().isEmpty())
        return 1;
    return app.exec();
}
```

这次传给 `engine.load` 的是一条完整的资源地址。`qrc:/` 表示从 Qt 资源系统读取，后面跟着 `HelloPro` 和 `main.qml`。如果没有成功创建根对象，这个小程序就返回 1。

### main.qml

```qml
import QtQuick
import QtQuick.Controls.Basic

ApplicationWindow {
    width: 400
    height: 240
    visible: true
    title: "HelloPro · qmake"

    Button {
        anchors.centerIn: parent
        property int count: 0
        text: "已点击 " + count + " 次"
        onClicked: count += 1
    }
}
```

把三个文件保存在同一目录，用 Qt Creator 的“打开项目”选择 `HelloPro.pro`，选中刚才用过的桌面 Kit，点击 `Configure Project`。如果同时打开了两个工程，看一眼左下角的运行目标，确认是 `HelloPro`，再按 `Ctrl+R`。

![上方是 HelloPro.pro 的全部内容。下方编译输出里能看到 qrc_qmake_resources.cpp 和生成的 HelloPro.exe。](./images/qml-first-project/pro-build.jpg)

窗口出现后，按钮上写着“已点击 0 次”。点一下，计数就变成了 1。

![在同一台电脑上用 qmake 构建并运行 HelloPro。按钮上的数字已经随点击更新。](./images/qml-first-project/pro-running.jpg)

在这个工程的构建目录里再搜一下 `.qrc`，就能看到 qmake 生成的资源清单。下面把本机的长路径缩短了。

```xml
<qresource prefix="/HelloPro">
    <file alias="main.qml">.../HelloPro/main.qml</file>
</qresource>
```

把 `prefix` 和 `alias` 接起来，正好得到刚才 C++ 里写的 `qrc:/HelloPro/main.qml`。如果只把 `TARGET` 改成 `Player`，这里的前缀也会跟着变成 `/Player`，写死在 C++ 里的地址却还停在原处。

## 下次打开一份陌生工程

先找项目入口。看到 `CMakeLists.txt`，就从里面找可执行目标和 QML 模块。看到 `.pro`，就去看 `SOURCES` 和 `RESOURCES`。然后打开 `main.cpp`，看看引擎接到的究竟是什么。

| 这次的工程 | 引擎收到什么 | 从哪儿核对 |
| --- | --- | --- |
| HelloQml | 模块名和类型名 | `URI`，`QML_FILES` 和生成的 `qmldir` |
| HelloPro | 资源地址 | 资源前缀和文件别名 |

这两种加载方式并不和构建工具一一绑定。CMake 工程也能按资源地址加载 QML。以后读到 `main.qml` 或 `Main.qml`，先看引擎是按文件路径还是按类型查找，就知道应该去哪里核对名字了。

[^install]: [Qt 在线安装器的操作步骤](https://doc.qt.io/qt-6/qt-online-installation.html)和 [Qt 6.12 支持的 Windows 编译器](https://doc.qt.io/qt-6.12/windows.html)。

[^wizard]: [Qt Creator 新建 Qt Quick 项目](https://doc.qt.io/qtcreator/quick-projects.html)和[默认快捷键](https://doc.qt.io/qtcreator/creator-keyboard-shortcuts.html)。不同版本向导的选项和示例界面可能不同。

[^engine]: [QQmlApplicationEngine](https://doc.qt.io/qt-6/qqmlapplicationengine.html) 的 `loadFromModule` 从 Qt 6.5 开始提供。应用事件循环见 [QGuiApplication](https://doc.qt.io/qt-6/qguiapplication.html)。

[^binding]: [QML 属性绑定](https://doc.qt.io/qt-6/qtqml-syntax-propertybinding.html)中有一节专门讨论 JavaScript 赋值如何移除原有绑定。

[^module]: [用 CMake 构建 QML 应用](https://doc.qt.io/qt-6/cmake-build-qml-application.html)和 [qt_add_qml_module](https://doc.qt.io/qt-6/qt-add-qml-module.html) 介绍了模块注册，资源路径和 `qmldir` 的生成。

[^pro]: [qmake 项目文件](https://doc.qt.io/qt-6/qmake-project-files.html)列出了常用变量。[Qt 资源系统](https://doc.qt.io/qt-6/resources.html)展示了直接在 `.pro` 中声明资源的写法。
