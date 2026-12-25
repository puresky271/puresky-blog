---
title: 'Python 数值分析（其五）：两晚的《春日影》，MyGO!!!!! 与 Ave Mujica 的六场歌单'
description: '横滨两晚各有 19 首歌，17 首相同。把两张歌单并排放好，从《春日影》中间的那首《碧天伴走》开始，找找哪些歌换了位置，哪些歌还在一起。'
pubDate: 2026-12-17
category: technology
tags: ['MyGO!!!!!', 'Python', 'Pandas', '数据分析', '数据可视化']
series: 'python数值分析'
seriesOrder: 6
draft: true
subcategory: 'relearn-python'
---

为什么要演奏《春日影》？

这回我想问的是，**两次《春日影》中间，演奏了什么？**

:::photo

![横滨合同公演的舞台上，左侧是 Ave Mujica，右侧是 MyGO!!!!!。](/data/python-numerical/live/yokohama-2025.jpg)

2025 年 4 月，K Arena 横滨。[公演记录](https://prtimes.jp/main/html/rd/p/000008613.000014827.html)　©BanG Dream! Project　Photo ハタサトシ，関口佳代

:::

翻开 2025 年 4 月 26 日横滨第一晚的[正片曲目表](https://bang-dream.com/discographies/4093/)，从第 10 首开始往下看[^1]。表里的 CRYCHIC，正是后来拆分出 MyGO!!!!! 与 Ave Mujica 部分成员的前身乐队。

| 曲序 | 曲名 | 演出者 |
| ---: | :--- | :--- |
| 10 | 人間になりたいうた | CRYCHIC |
| 11 | 春日影 | CRYCHIC |
| 12 | 碧天伴走 | MyGO!!!!! |
| 13 | 春日影(MyGO!!!!! ver.) | MyGO!!!!! |
| 14 | 詩超絆 | MyGO!!!!! |

答案是《碧天伴走》。

第二天再翻到第 12 首，那个位置刚好变成了 CRYCHIC 的《春日影》。那《碧天伴走》呢？往前找两行，在第 10 首。再往后找，直到第 19 首《焚音打》，也没有第二次《春日影》了。

把这两页摊开看，有件事一直让我很好奇。明明扫一眼到处都是熟悉的歌名，顺着第一晚的顺序念到下一首，怎么老是猜不对？

## 一，先沿着线看一遍

我把两份目录照原样排在一起。在左边随便选连续两首，到右边找找，看看它们还挨不挨着，先后有没有反过来。两条都符合，就把这一对框起来。

<figure data-fig="1" style="margin:1.6rem 0;text-align:center">
<div style="overflow-x:auto" tabindex="0" role="group" aria-label="图 1，窄屏可左右滑动">
<svg viewBox="0 0 760 622" width="100%" role="img" aria-label="横滨两个夜晚的完整曲序。四组相邻歌曲顺序保留，第一晚最后两首在次晚移至第五和第六位。" style="display:block;min-width:660px;max-width:760px;width:100%;height:auto;margin:0 auto">
<g fill="var(--fg)" font-family="inherit" font-size="15">
<path d="M282 68 C378 68 382 68 478 68" stroke="var(--accent)" stroke-width="2.4"  fill="none"/>
<path d="M282 158 C378 158 382 278 478 278" stroke="var(--accent)" stroke-width="2.4"  fill="none"/>
<path d="M282 518 C378 518 382 458 478 458" stroke="var(--accent)" stroke-width="2.4"  fill="none"/>
<path d="M282 578 C378 578 382 188 478 188" stroke="var(--accent)" stroke-width="2.4" stroke-dasharray="7 4" fill="none"/>
<text x="20" y="25" fill="var(--accent)" font-weight="700" font-size="16">04.26　Petrichor</text>
<rect x="16" y="40" width="266" height="56" rx="8" fill="var(--accent-soft)" stroke="var(--accent)"/>
<rect x="16" y="130" width="266" height="56" rx="8" fill="var(--accent-soft)" stroke="var(--accent)"/>
<rect x="16" y="490" width="266" height="56" rx="8" fill="var(--accent-soft)" stroke="var(--accent)"/>
<rect x="16" y="550" width="266" height="56" rx="8" fill="var(--accent-soft)" stroke="var(--accent)"/>
<text x="26" y="58" font-size="13" fill="var(--fg-muted)">01</text><text x="56" y="58" font-size="14" fill="var(--fg)" font-weight="650">Here, the world!</text>
<text x="26" y="88" font-size="13" fill="var(--fg-muted)">02</text><text x="56" y="88" font-size="14" fill="var(--fg)" font-weight="650">Sweet Escape</text>
<text x="26" y="118" font-size="13" fill="var(--fg-muted)">03</text><text x="56" y="118" font-size="14" fill="var(--fg-muted)" font-weight="400">聿日箋秋</text>
<text x="26" y="148" font-size="13" fill="var(--fg-muted)">04</text><text x="56" y="148" font-size="14" fill="var(--fg)" font-weight="650">迷路日々</text>
<text x="26" y="178" font-size="13" fill="var(--fg-muted)">05</text><text x="56" y="178" font-size="14" fill="var(--fg)" font-weight="650">迷星叫</text>
<text x="26" y="208" font-size="13" fill="var(--fg-muted)">06</text><text x="56" y="208" font-size="14" fill="var(--fg-muted)" font-weight="400">壱雫空</text>
<text x="26" y="238" font-size="13" fill="var(--fg-muted)">07</text><text x="56" y="238" font-size="14" fill="var(--fg-muted)" font-weight="400">KiLLKiSS</text>
<text x="26" y="268" font-size="13" fill="var(--fg-muted)">08</text><text x="56" y="268" font-size="14" fill="var(--fg-muted)" font-weight="400">Georgette Me, Georgette You</text>
<text x="26" y="298" font-size="13" fill="var(--fg-muted)">09</text><text x="56" y="298" font-size="14" fill="var(--fg-muted)" font-weight="400">Ave Mujica</text>
<text x="26" y="328" font-size="13" fill="var(--fg-muted)">10</text><text x="56" y="328" font-size="14" fill="var(--fg-muted)" font-weight="400">人間になりたいうた</text>
<text x="26" y="358" font-size="13" fill="var(--fg-muted)">11</text><text x="56" y="358" font-size="14" fill="var(--fg-muted)" font-weight="400">春日影</text>
<text x="26" y="388" font-size="13" fill="var(--fg-muted)">12</text><text x="56" y="388" font-size="14" fill="var(--fg-muted)" font-weight="400">碧天伴走</text>
<text x="26" y="418" font-size="13" fill="var(--fg-muted)">13</text><text x="56" y="418" font-size="14" fill="var(--fg-muted)" font-weight="400">春日影(MyGO!!!!! ver.)</text>
<text x="26" y="448" font-size="13" fill="var(--fg-muted)">14</text><text x="56" y="448" font-size="14" fill="var(--fg-muted)" font-weight="400">詩超絆</text>
<text x="26" y="478" font-size="13" fill="var(--fg-muted)">15</text><text x="56" y="478" font-size="14" fill="var(--fg-muted)" font-weight="400">Imprisoned XII</text>
<text x="26" y="508" font-size="13" fill="var(--fg-muted)">16</text><text x="56" y="508" font-size="14" fill="var(--fg)" font-weight="650">Crucifix X</text>
<text x="26" y="538" font-size="13" fill="var(--fg-muted)">17</text><text x="56" y="538" font-size="14" fill="var(--fg)" font-weight="650">八芒星ダンス</text>
<text x="26" y="568" font-size="13" fill="var(--fg-muted)">18</text><text x="56" y="568" font-size="14" fill="var(--fg)" font-weight="650">顔</text>
<text x="26" y="598" font-size="13" fill="var(--fg-muted)">19</text><text x="56" y="598" font-size="14" fill="var(--fg)" font-weight="650">天球(そら)のMúsica</text>
<text x="482" y="25" fill="var(--accent)" font-weight="700" font-size="16">04.27　Geosmin</text>
<rect x="478" y="40" width="266" height="56" rx="8" fill="var(--accent-soft)" stroke="var(--accent)"/>
<rect x="478" y="250" width="266" height="56" rx="8" fill="var(--accent-soft)" stroke="var(--accent)"/>
<rect x="478" y="430" width="266" height="56" rx="8" fill="var(--accent-soft)" stroke="var(--accent)"/>
<rect x="478" y="160" width="266" height="56" rx="8" fill="var(--accent-soft)" stroke="var(--accent)"/>
<text x="488" y="58" font-size="13" fill="var(--fg-muted)">01</text><text x="518" y="58" font-size="14" fill="var(--fg)" font-weight="650">Here, the world!</text>
<text x="488" y="88" font-size="13" fill="var(--fg-muted)">02</text><text x="518" y="88" font-size="14" fill="var(--fg)" font-weight="650">Sweet Escape</text>
<text x="488" y="118" font-size="13" fill="var(--fg-muted)">03</text><text x="518" y="118" font-size="14" fill="var(--fg-muted)" font-weight="400">Imprisoned XII</text>
<text x="488" y="148" font-size="13" fill="var(--fg-muted)">04</text><text x="518" y="148" font-size="14" fill="var(--fg-muted)" font-weight="400">Ave Mujica</text>
<text x="488" y="178" font-size="13" fill="var(--fg-muted)">05</text><text x="518" y="178" font-size="14" fill="var(--fg)" font-weight="650">顔</text>
<text x="488" y="208" font-size="13" fill="var(--fg-muted)">06</text><text x="518" y="208" font-size="14" fill="var(--fg)" font-weight="650">天球(そら)のMúsica</text>
<text x="488" y="238" font-size="13" fill="var(--fg-muted)">07</text><text x="518" y="238" font-size="14" fill="var(--fg-muted)" font-weight="400">壱雫空</text>
<text x="488" y="268" font-size="13" fill="var(--fg-muted)">08</text><text x="518" y="268" font-size="14" fill="var(--fg)" font-weight="650">迷路日々</text>
<text x="488" y="298" font-size="13" fill="var(--fg-muted)">09</text><text x="518" y="298" font-size="14" fill="var(--fg)" font-weight="650">迷星叫</text>
<text x="488" y="328" font-size="13" fill="var(--fg-muted)">10</text><text x="518" y="328" font-size="14" fill="var(--fg-muted)" font-weight="400">碧天伴走</text>
<text x="488" y="358" font-size="13" fill="var(--fg-muted)">11</text><text x="518" y="358" font-size="14" fill="var(--fg-muted)" font-weight="400">人間になりたいうたⅡ</text>
<text x="488" y="388" font-size="13" fill="var(--fg-muted)">12</text><text x="518" y="388" font-size="14" fill="var(--fg-muted)" font-weight="400">春日影</text>
<text x="488" y="418" font-size="13" fill="var(--fg-muted)">13</text><text x="518" y="418" font-size="14" fill="var(--fg-muted)" font-weight="400">KiLLKiSS</text>
<text x="488" y="448" font-size="13" fill="var(--fg-muted)">14</text><text x="518" y="448" font-size="14" fill="var(--fg)" font-weight="650">Crucifix X</text>
<text x="488" y="478" font-size="13" fill="var(--fg-muted)">15</text><text x="518" y="478" font-size="14" fill="var(--fg)" font-weight="650">八芒星ダンス</text>
<text x="488" y="508" font-size="13" fill="var(--fg-muted)">16</text><text x="518" y="508" font-size="14" fill="var(--fg-muted)" font-weight="400">Georgette Me, Georgette You</text>
<text x="488" y="538" font-size="13" fill="var(--fg-muted)">17</text><text x="518" y="538" font-size="14" fill="var(--fg-muted)" font-weight="400">詩超絆</text>
<text x="488" y="568" font-size="13" fill="var(--fg-muted)">18</text><text x="518" y="568" font-size="14" fill="var(--fg-muted)" font-weight="400">聿日箋秋</text>
<text x="488" y="598" font-size="13" fill="var(--fg-muted)">19</text><text x="518" y="598" font-size="14" fill="var(--fg-muted)" font-weight="400">焚音打</text>
</g>
</svg>
</div>
<figcaption>图 1　两端的框各包住连续两首。虚线连着《顔》和《天球(そら)のMúsica》。</figcaption>
</figure>

第一条线特别短。横滨两晚（副标题分别为 Petrichor 与 Geosmin）都由同场登台的双人组合 sumimi 唱《Here, the world!》接《Sweet Escape》开场。

再看最下面那条虚线。第一晚《顔》结束，接下来就是《天球(そら)のMúsica》，然后曲目表就翻到底了。第二晚又一次从《顔》接到《天球》，这次后面还跟着整整 13 首。

光按“第几首”去对，这两首都挪了 13 位。可要是闭上眼睛，只问《顔》后面那首歌叫什么，你两天都能答对。

[其三](/posts/post-20261217-6/)里我们为了弄清楚爱音一天练了多久，先把同一天的几笔记录加在了一起。这次要是把同一天的两次《春日影》也合成一行，开头那个问题就答不上来了。

下面把这个小游戏写成 Python。可以[下载完整项目和四张原始表](/data/python-numerical/mygo-setlists.zip)，在解压目录里新建一个 `try_setlist.py`，把文中的 Python 代码按顺序放进去。只想看结果的话，压缩包里也保留了生成好的表和图。

## 二，给《春日影》编几个号

[前面学 Pandas 时](/posts/post-20261203/)，我们用过一张 MyGO!!!!! 与 Ave Mujica（圈内常合称“鸡狗”）十个人的设定表。把里面的 `ex_crychic` 一列拿出来，算一下两边各有几位原 CRYCHIC 成员。

```python
from clean import clean

members, shows, full, audit = clean()
print(members.groupby("band").ex_crychic.sum())
print(full.loc[full.work_id == "W11", ["show_id", "position", "title_id", "act"]])
```

MyGO!!!!! 这边是灯，爽世和立希。Ave Mujica 这边是祥子和睦。五个人在设定表里分成了两组。翻到演出记录，还能读到 CRYCHIC 自己的名字。于是我给演出者单独留了一列 `act`，直接照着主办方公布的记录填，成员表只用来交代这五个人的关系。

这张限定版封面很有意思。先数一下，第一排六格，第二排六格，最下面还有五格，加起来一共 17 格。

:::photo

![横滨两晚的 Blu-ray 限定版封面。上面两排各六格，最下面一排五格。](/data/python-numerical/live/petrichor-geosmin.jpg)

Petrichor 与 Geosmin 合收的[完全生产限定版](https://prtimes.jp/main/html/rd/p/000009074.000014827.html)　©BanG Dream! Project

:::

找找灯。第一排最右边是她，最下面一排最右边又是她。要是把每一格都当成一个人，光是灯就数了两次。可如果想把她在两个团里的经历都记下来，两次又都得留着。

回到开头那三行，《春日影》也碰到了同一个问题。我们给它编两套号。

| 第一晚的位置 | 版本编号 title_id | 作品编号 work_id | 演出者 |
| ---: | :--- | :--- | :--- |
| 11 | T11 | W11 | CRYCHIC |
| 12 | T12 | W12 | MyGO!!!!! |
| 13 | T13 | W11 | MyGO!!!!! |

这三个位置各占一行。想知道同一个版本出现了几晚，用 `title_id`。如果只是想问哪天能听到《春日影》，查 `W11` 就行。查完记得再按场次去重，不能因为一晚有两条，就把它算成两晚。

![横滨第一晚第 11 和 13 首是两种演绎，第二晚第 12 首为 CRYCHIC 版本。](/data/python-numerical/spring.png)

我只把这两个有明确依据的版本归到一起。《人間になりたいうた》和《人間になりたいうたⅡ》仍然分开。拿正则把所有括号都删掉也不太好，《天球(そら)のMúsica》那一对括号里放的可不是版本名。

## 三，两晚到底有多少首相同

```python
first = full.loc[full.show_id == "D1"].sort_values("position")
second = full.loc[full.show_id == "D2"].sort_values("position")

for key in ["title_id", "work_id"]:
    a, b = set(first[key]), set(second[key])
    print(key, len(a), len(b), len(a & b), len(a | b), len(a & b) / len(a | b))

only = set(first.title_id) ^ set(second.title_id)
print(full.loc[full.title_id.isin(only) & full.show_id.isin(["D1", "D2"]),
               ["show_id", "position", "title"]])
```

先按版本来数。两边都是 19 首，这两晚里第一晚独有《人間になりたいうた》和 MyGO!!!!! 版《春日影》，第二晚独有《人間になりたいうたⅡ》和《焚音打》。剩下的 17 首两边都有。

如果你拿着第一晚的歌单去听第二晚，能再听到其中 `17 / 19`，约 89.47%。现在把两张歌单合在一起，整理成一张不重复的列表，一共 `19 + 19 - 17 = 21` 首。其中两晚都演了的占 `17 / 21`，约 80.95%。这个比值就是 Jaccard 相似度[^2]。

再换成作品编号，第一晚两次《春日影》折成一个，第二晚本来就只有一个。共同的作品里原来已经有《春日影》，所以分子还是 17。分母少了一个，变成 `17 / 20 = 85%`。

**从 80.95% 到 85%，两张歌单一行都没动，动的是我们给歌编的号。**

## 四，17 首歌里，有几首没换位置

```python
wide = full.pivot(index="title_id", columns="show_id", values="position")
pair = wide[["D1", "D2"]].dropna().astype(int).sort_values("D1")
pair["shift"] = pair.D2 - pair.D1
print(pair)
print(pair["shift"].eq(0).sum(), pair["shift"].abs().median())
```

这里的 `dropna()` 前面为什么特地挑了两列？如果在整张宽表上直接删空值，后面上海和台北的歌单也会参与筛选，一下就只剩下六场都出现过的五首了。

![17 首共同曲目按第一晚顺序排列。开场两首同位，聿日箋秋从第 3 首推到第 18 首，顔与天球分别前移 13 位。](/data/python-numerical/moves.png)

[放大看完整曲序位移图](/data/python-numerical/moves.png)。图里的圆点是第一晚，菱形是第二晚。第一晚刚听完 sumimi，下一首就是《聿日箋秋》。第二晚要到倒数第二首才能再听到，`18 - 3 = +15`。这是两晚移动距离最远的一首。

17 首共有曲目里只有开头两首同位。把每一首移动的距离取绝对值再排好序，正中间第 9 个数是 4。正负号让我们知道提前了还是推后了，取绝对值才能回答一般挪了多远。

如果只挑 MyGO!!!!! 和 Ave Mujica 呢？

```python
from analyze import compare
from clean import BANDS

print(compare(first[first.act.isin(BANDS)], second[second.act.isin(BANDS)]))
```

每晚各剩 15 首，共有 14 首，并集 16 首，选曲相似度升到了 87.50%。可这 14 首里，**一首留在原位的都没有**。这里沿用当晚的真实序号，第一晚《聿日箋秋》依然是第 3 首。如果重新从 1 排起，问的就变成了它在两支主团的曲目里排第几。

## 五，回到刚才那个猜下一首的游戏

拿第一晚开头四首做个小实验。把第一行遮起来，再把剩下的歌名往上挪一格。

```python
songs = first.title.tolist()
for left, right in zip(songs[:3], songs[1:4]):
    print(left, "→", right)
```

```text
Here, the world! → Sweet Escape
Sweet Escape → 聿日箋秋
聿日箋秋 → 迷路日々
```

代码里用 `zip` 把一张列表和错开一位的自己配在一起。两边长度不一样，走到短的那边末尾就停，最后一首没有下一首，刚好不用管。完整程序还会顺手把这一对从第几首开始记下来。

```python
def links(frame):
    ids = frame.sort_values("position").title_id.tolist()
    return {(a, b): i for i, (a, b) in enumerate(zip(ids, ids[1:]), start=1)}

left, right = links(first), links(second)
shared = left.keys() & right.keys()
names = first.set_index("title_id").title
for edge in sorted(shared, key=left.get):
    x, y = edge
    print(left[edge], right[edge], names[x], "→", names[y])
```

两晚各有 18 次可以猜下一首的机会，跨两晚保留的只有开头画出来的 4 对。以第一晚为准，保留率是 `4 / 18`。如果也按刚才的 Jaccard 定义，先求出两边一共有 `18 + 18 - 4 = 32` 对不同的相邻组合，再算就是 `4 / 32 = 12.5%`。

有个挺容易踩的坑。能不能直接拿上一节那张 17 行的共有曲目表来配对？回到最开始，《碧天伴走》后面是 MyGO!!!!! 版《春日影》，然后才到《詩超絆》。你把第二晚没有的那一行过滤掉，第一晚就凭空多出了一次从《碧天伴走》直奔《詩超絆》的衔接。

所以这里要**先在各自完整的曲序里配对，再取交集**。这些衔接只表示目录中两首歌相邻。中间有没有说话，灯光有没有暗下来，光读曲目表看不出来。

## 六，把上海和台北也放进来

除了横滨这两晚，我还整理了[上海追加公演的两晚](https://bang-dream.com/discographies/4182/)，以及 2026 年 “moment / memory” 的[横滨场](https://bang-dream.com/discographies/4218/)和[台北场](https://bang-dream.com/discographies/4239/)。只取各自 Blu-ray 正片曲目目录，特典 CD 里的八音盒版另算，不放进这张表[^3]。

:::photo

![2026 年横滨场的十位演出者，身后的屏幕上写着 moment / memory。](/data/python-numerical/live/moment-memory.jpg)

2026 年 3 月 1 日，横滨。[“moment / memory” 公演记录](https://prtimes.jp/main/html/rd/p/000009331.000014827.html)　©BanG Dream! Project　Photo ハタサトシ，高田梓

:::

和开头那张照片一样，台上还是十个人。这回再翻曲目表，前 12 首从《Choir ‘S’ Choir》到《Symbol I : △》，全是 Ave Mujica。第 13 首《回層浮》开始，余下 12 首全交给了 MyGO!!!!!。把这两场也放进来以后，一晚的长度就从 19 首变成了 24 首，所以接下来先比选曲。

> [!NOTE]
> 核对到 2026 年 12 月 17 日。台北场已经在 4 月 11 日举行，Blu-ray 预定于 2027 年 1 月 27 日发行。这里用的是官网预告目录，图上加了星号。

![六场选曲相似度热力图。横滨和上海对应两晚分别为 100%，横滨两晚约 81%，跨年比较约 13%。](/data/python-numerical/matrix.png)

[其四](/posts/post-20261217-8/)最后问过，如果把一晚的歌倒着唱，热力图会变吗？先看这张图里每一格的含义。行和列各选一场，格子里填的是两个版本集合的 Jaccard 相似度，换算成百分比后四舍五入到整数。看到 100%，先别急着说连顺序都一样。把横滨第一晚的 19 首从最后一首倒着放回第一首，集合相似度还是 100%，刚才那 18 对相邻歌曲却会全部反过来。

```python
orders = full.sort_values("position").groupby("show_id").title_id.agg(tuple)
print(orders.nunique())
print(orders["D1"] == orders["SH1"], orders["D2"] == orders["SH2"])
print(orders["YK"] == orders["TP"])
```

把 `set` 换成按曲序排好的 `tuple`，这才核实了六场里有三种完整曲序，每种各占两场。还有五首在六场目录里都找得到，《迷星叫》，《壱雫空》，《KiLLKiSS》，《八芒星ダンス》和《顔》。

![40 个版本按覆盖范围分为三组。5 首覆盖全部，12 首覆盖三分之二，23 首覆盖三分之一。](/data/python-numerical/coverage.png)

图里蓝红两根柱子怎么永远一样长？挑《端程山》算一遍。横滨和台北的 “moment / memory” 各有一次，按场次是 `2 / 6`，合并完全相同的编排后是 `1 / 3`。每种曲序刚好都演了两次，分子分母同时乘以 2，当然一样。

把还在预告阶段的台北目录暂时拿掉，这首歌的场次覆盖率就变成 `1 / 5 = 20%`，三种编排依然都在，编排覆盖率还是 `1 / 3`。这个差距纯粹来自各套节目在样本里出现的次数。拿它去猜哪首更受欢迎，就走远了。

## 在本地重跑

解压[项目压缩包](/data/python-numerical/mygo-setlists.zip)后，在放着 `main.py` 的目录执行 `python -m pip install -r requirements.txt` 安装依赖。完整绘图需要能显示中日文的字体。只想算表格的话，运行 `python main.py --tables` 就行。

:::terminal powershell 目录复算
PS> python main.py
        table  input_rows  output_rows  not_applicable
bands_members          10           10               5
        shows           6            6               0
       tracks          40           40               0
    positions         124          124               0
编排数 3 两两比较 15
scope  d1  d2  common  union  jaccard same_position median_abs_shift
 全场版本  19  19      17     21 0.809524             2              4.0
 主团版本  15  15      14     16 0.875000             0              4.5
 全场作品  18  19      17     20 0.850000          <NA>             <NA>
coverage 最大覆盖率差（百分点） 0.0
released_only 最大覆盖率差（百分点） 13.33
 1 →  1   Here, the world! / Sweet Escape
 4 →  8   迷路日々 / 迷星叫
16 → 14   Crucifix X / 八芒星ダンス
18 →  5   顔 / 天球(そら)のMúsica
已导出 6 张单图与总览 PNG / PDF
表格 14 张，输出目录 output/
:::

`output/adjacent.csv` 里有每一对保留下来的歌和两晚的位置，`moves.csv` 里能找到各自的位移。最后留个很小的练习。试着在 `adjacent.csv` 中找出横滨第一晚和第二晚的四行，算一下第二个起点减去第一个起点。你能在不翻回开头的曲序对照图的情况下，认出哪一对从压轴跑到了开场后不久吗？

我现在再翻回那两页，反倒会先去找《碧天伴走》。第一晚它夹在两次《春日影》中间。第二晚它自己先到了第 10 首，隔着一首《人間になりたいうたⅡ》，才又等到《春日影》。

[^1]: 演出者分段见 Bushiroad 的[横滨公演记录](https://prtimes.jp/main/html/rd/p/000008613.000014827.html)和[上海追加公演记录](https://prtimes.jp/main/html/rd/p/000009005.000014827.html)。
[^2]: 集合相似度定义见 [Jaccard similarity coefficient](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.jaccard_score.html)。本文直接使用 Python 的集合运算。
[^3]: 四份目录和逐场来源保留在下载包的 `data/shows.csv` 中。`positions.csv` 保留每次出现的标题，`tracks.csv` 记录版本编号与作品编号。
