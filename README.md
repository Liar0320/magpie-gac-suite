# GAC Suite for Magpie

用一个 GAC API Key 接入 Codex、Claude 和 Gemini（Codex / Claude 支持远端模型动态刷新，Gemini 使用内置静态模型列表）。

## 安装

```sh
magpie plugin add 'github:Liar0320/magpie-gac-suite#v0.1.2'
magpie plugin login gac-suite
magpie provider gac-suite
```

也可以在 Magpie UI 中点击 **Plugins → Add**，填入 `github:Liar0320/magpie-gac-suite#v0.1.2`。

登录时输入一次自己的 GAC API Key 即可；模型名格式为 `gac-suite/<模型名>`。远端 Codex/Claude 新增或下线模型时，在 Magpie 中执行 `magpie provider refresh gac-suite`（或 UI 点 **Fetch models**）即可同步。
