# GAC Suite for Magpie

用一个 GAC API Key 接入 Codex、Claude 和 Gemini。先确保你的 GitHub 账号有此私有仓库的读取权限。

```sh
git clone --branch v0.1.0 https://github.com/Liar0320/magpie-gac-suite.git
cd magpie-gac-suite
magpie plugin add .
magpie plugin login gac-suite
magpie provider gac-suite
```

在 Magpie 提示时输入自己的 GAC API Key。模型名格式为 `gac-suite/<模型名>`。Magpie 从克隆目录加载插件，请保留该目录。
