# 订单助手 · iPhone 离线 PWA

订单助手可通过 iPhone Safari 添加到主屏幕；HTML、CSS、JavaScript、图标由 Service Worker 缓存，首轮联网打开并完成缓存后，后续可离线启动和处理本机订单。

## iPhone 安装

1. iPhone 上用 **Safari** 打开 GitHub Pages HTTPS 地址。
2. 首次打开保持联网，等待页面显示完成；进入「设置」一次，让离线资源缓存完成。
3. 点 Safari「分享」→「添加到主屏幕」→「添加」。从主屏幕图标启动订单助手。
4. 离线验收：首次缓存后开启飞行模式，从主屏幕启动，测试计算、报价和订单读写。

网页更新后，在线重新打开一次即可更新资源缓存。不要清除 Safari 中此站点的网站数据；订单数据保存在设备本机浏览器存储中。

## 文件导入 / 导出（iPhone）

- **历史订单 Excel：**在「订单 → 历史订单」选择订单并导出；会调用 iOS 分享面板，选择「存储到文件」并保存到「我的 iPhone」或 iCloud Drive。
- **历史订单备份 JSON：**「设置 → 数据备份 → 立即备份」，从系统分享面板存到「文件」。现有备份逻辑只含已提交的历史订单；待提交订单需要先提交或另行记录。
- **恢复历史订单：**「设置 → 数据备份 → 恢复备份」，从 iOS 文件选择器中选 JSON 文件。
- **价格配置：**可在「设置 → 价格配置」导出 JSON；导入时在文件选择器选配置 JSON。
- 首次导出、恢复必须在线完成 Service Worker 缓存后的站点操作；离线状态下，已缓存的页面仍可生成、读取本机文件。

## 数据与托管

- 本仓库公开，仅静态托管网页文件。订单与客户数据保存在 iPhone 的本地浏览器存储，不提交到 GitHub，也不发送到服务器。
- GitHub Pages 使用 HTTPS，供 Safari 安装 PWA 与启用 Service Worker。网页本身不调用业务后端。
- 从 Android 转到 iPhone 时，需把 Android 导出的订单备份与价格配置文件通过 AirDrop、iCloud Drive 或「文件」传到 iPhone，再在 PWA 中恢复。

## 本地检查

```sh
node scripts/validate-pwa.mjs
node --check www/sw.js
python3 -m http.server 8000 --directory www
```

Service Worker 需要 HTTPS 或 localhost 环境。
