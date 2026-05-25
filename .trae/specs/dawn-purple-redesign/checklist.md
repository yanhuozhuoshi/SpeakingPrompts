# Dawn Purple 视觉改造 检查清单

## 设计令牌
- [x] CSS 变量 `--dp-primary` 为 `#7B61FF`
- [x] CSS 变量 `--dp-primary-hover` 为 `#6A52F5`
- [x] CSS 变量 `--dp-primary-light` 为 `#F3EEFF`
- [x] 圆角系统完整：12px / 14px / 16px / 20px / 28px
- [x] 阴影系统：默认 `rgba(123,97,255,0.06)`、Hover `rgba(123,97,255,0.12)`
- [x] 动效统一 `0.25s cubic-bezier(0.4, 0, 0.2, 1)`
- [x] 页面背景 `#FAF8F5`

## H1 题目 Hero
- [x] 毛玻璃渐变背景 + `backdrop-filter: blur(20px)`
- [x] 圆角 28px
- [x] 底部金色下划线，hover 拉长
- [x] 文字颜色为柔和的深紫灰（非纯黑）
- [x] 无纯黑 `#000` 出现

## H2 分区标题
- [x] 移除旧渐变 Pill 样式
- [x] 图标容器使用 `#F3EEFF` 背景 + 12px 圆角
- [x] 文字颜色 `#595168`
- [x] 四个分区标题统一风格

## Blockquote 内容卡片
- [x] 毛玻璃背景 `rgba(255,255,255,0.78)` + `backdrop-filter: blur(20px)`
- [x] 顶部 4px 色彩条（非左侧竖条）
- [x] 四色分区色彩正确：关键词蓝、60秒回答绿、追问琥珀、追问回答紫
- [x] 圆角 20px
- [x] 无 ✦ 角标装饰
- [x] 内边距 `20px 24px`（左右对称）
- [x] 默认阴影轻盈扩散型
- [x] Hover 微微上浮 `translateY(-1px)` + 阴影增强

## 暗色模式
- [x] 卡片背景 `rgba(30,28,40,0.78)`
- [x] 卡片边框 `rgba(255,255,255,0.08)`
- [x] 文字颜色为柔和的浅紫灰
- [x] Hero 渐变暗色适配

## 模态框
- [x] 提交按钮使用 `#7B61FF` / Hover `#6A52F5`
- [x] 圆角 14px
- [x] 输入框圆角 16px
- [x] Focus 光晕为 Dawn Purple 色调

## 禁止项
- [x] 无纯黑 `#000`
- [x] 无高饱和霓虹色
- [x] 无锐利直角（最小圆角 12px）
- [x] 无黑色厚重阴影
- [x] 无弹跳动效

## 构建
- [x] `npm run build` 成功
- [x] `styles.css` 正常输出
