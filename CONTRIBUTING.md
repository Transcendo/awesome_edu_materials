# 怎么参与

## 不写代码也能帮忙

- **上课试一次。** 告诉我们哪一页学生没听懂、哪句话说得不对、教室电脑有没有卡。请不要写学生姓名，也不要上传学生的照片。
- **指出错误。** 说清是哪节课、哪一页，最好带上依据。
- **试一张家长卡。** 照着和孩子聊一次、做一次，告诉我们哪句话问不下去，哪个小实验没做成。
- **推荐一个好资源。** 要讲得准，能免费用上主要功能，不拿孩子做生意，而且你自己真的用过。
- **许愿一节课。** 说说哪个知识点学生最容易想错，他们通常怎么想。

都写在 [Issues](https://github.com/Transcendo/awesome_edu_materials/issues) 里就行。

## 做一节新课

第一次做，或者打算让 AI 帮忙，先看[用 AI 做一节课](docs/用AI做一节课.md)。

1. 先把 `lessons/moon-phases/` 从头玩一遍，再读[课件标准](docs/课件标准.md)。
2. 新建 `lessons/<英文名>/`，照着样板写 `lesson.json`、`model.js`、`lesson.js`、`test.mjs`，再写 `sheet.mjs`（学习单和教案）和 `family.json`（家长卡和孩子的挑战，写法见 `tools/pages.mjs` 开头）。把英文名加进 `site/plan.json`。
3. 构建和检查：

```bash
npm run build
```

```bash
npm test
```

```bash
npm run check
```

```bash
node tools/sheet.mjs <英文名> && node tools/card.mjs <英文名>
```

```bash
npm run pages
```

`check` 会用本机的 Chrome 打开课件，在六种屏幕上逐页检查：字有没有溢出、按钮点不点得到、任务能不能完成、有没有报错、有没有联网。

想看画面时：

```bash
node tools/shot.mjs moon-phases 1,2,3 phone
```

图会存到 `.shots/`。

## 给一节课加英文版

英文版和中文版是同一份代码，只多一张对照表 `lessons/<英文名>/en.txt`：「< 中文」下面跟「> 英文」。写好以后运行：

```bash
node tools/en.mjs <英文名>
```

缺哪一句、哪一句中文已经改了，它都会列出来。成品在 `en/<英文名>/index.html`。检查时写 `node tools/check.mjs en/<英文名>`。英文比中文长，优先把句子改短，不要缩小字号。

## 提交以后会发生什么

每个 PR 都会自动检查：规律对不对得上，构建出来的文件有没有一起提交。合并到 `main` 以后，网站会自动更新，几分钟就能看到。

## 合并前会看什么

- 事实有没有出处，规律有没有测试。
- 学生是自己弄出证据的，还是只在看动画。
- 有没有搬教材的课文、插图、例题，有没有画地图国界，有没有用来路不明的图片和字体。
- 用 AI 帮忙没问题，但请自己从头玩过一遍，并说明哪些部分是 AI 写的。

提交代码按 MIT 许可，提交内容按 CC BY 4.0 许可。
