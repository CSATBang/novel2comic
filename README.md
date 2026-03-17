# Novel2Comic: 小说转漫画分镜生成系统

**一个从零开始搭建的AI项目，教你如何让大模型理解小说，并生成漫画分镜图像。**

如果你和我一样，对“如何把大模型真正用到项目中”充满好奇，但不知道从何下手，那么这个项目就是为你准备的。它不是一个简单的API调用，而是一个完整的、从想法到落地的探索过程。我会详细记录每一步，包括踩过的坑，希望能帮你少走弯路。

在这里说一下，我没有整合一个统一的项目启动入口，而是把它分成了四个部分去制作的，这样方便大家可以利用自己擅长的技术栈分别去制作前端、后端，其中分别是**前端（1_React）、后端（2_Golang网关接口、3_Python调用LLM and SD模型后端接口）、4_SD Web UI**。

## 项目简介

这是一个将小说文本自动转换为漫画分镜的原型系统。（还有非常大的优化空间）
核心思路是：**让大模型做它擅长的事（理解剧情），输出结构化数据，然后通过模板生成图片提示词，最后交给Stable Diffusion画图。**

然后Stable Diffusion调用方式采用的是**Stable Diffusion WebUI Api**，SD启动器则是采用了B站UP**秋葉aaaki**制作的**【绘世】启动器**。
整合包作者：bilibili@秋葉aaaki https://space.bilibili.com/12566101

AI 绘画内核【Stable Diffusion WebUI】为开源项目

项目包含三个部分：

- **前端**：React + TypeScript，用于输入小说、展示分镜卡片
- **Go后端**：Gin框架，作为API网关，转发请求
- **Python服务**：FastAPI，调用本地LLM（Qwen）和Stable Diffusion WebUI

整个项目是**纯本地运行**，虽然包含了可以调用gemini Api，但也可以不需要云服务，适合学习和实验。

## 项目预览

这里我使用的测试小说文本是**诡秘之主的第一章**

![图1](./image/PixPin_2026-03-17_21-43-58.png)

![图2](./image/PixPin_2026-03-17_21-44-57.png)

![图3](./image/PixPin_2026-03-17_21-45-15.png)

## 功能特点

- 输入一段小说文本，自动拆分成多个分镜
- 每个分镜包含中文描述（description）和英文图像提示词（visualPrompt）
- 支持一键生成所有分镜的图片（需连接Stable Diffusion WebUI）
- 可在前端切换**本地模式**（调用Python服务）或**云端模式**（直接调用Gemini API，需API密钥）
- 通过结构化数据+模板的设计，即使小模型也能输出较高质量的提示词



## 系统架构

```text
[浏览器] <--> [前端 React (port 3000)]
                |
                v
          [Go后端 (port 8080)]  <--> [Python服务 (port 5000)]
                |                        |
                v                        v
         [Gemini API] (可选)      [Stable Diffusion WebUI (port 7860)]
```

- **前端**：用户界面，负责输入文本、展示结果。
- **Go后端**：主要起转发作用，可根据配置将请求转发给Python服务或直接调用Gemini API。
- **Python服务**：核心逻辑所在。加载本地LLM（Qwen）生成分镜，调用SD WebUI生成图片。
- **Stable Diffusion WebUI**：独立的图像生成服务，需要单独启动。

## 环境准备

### 必需软件

- **Node.js** 16+ (用于前端)
- **Go** 1.20+ (用于后端)
- **Python** 3.10+ (用于AI服务)
- **Git** (可选，用于克隆项目)

### 硬件要求

- **CPU**：至少4核（推荐）
- **内存**：8GB+（Python服务加载LLM需要）
- **GPU**：可选，有GPU可以加速LLM和SD，但CPU也能跑（只是慢）

​	**不过我的配置是拯救者Y70002021笔记本。**

​	具体的**CPU、内存、显卡**分别是：

- 11th Gen Intel(R) Core(TM) i7-11800H @ 2.30GHz (2.30 GHz)
- 16GB，3200MT/秒
- NVIDIA GeForce RTX 3050 Laptop GPU 4GB

### 模型文件

你需要下载两个模型（均为开源免费）：

其实这两个效果也不太好，但是我的硬件就只能支持这两个了，效果还行。是在

[huggingface (Hugging Face)](https://huggingface.co/huggingface)下载的模型。

1. **LLM模型**（用于理解小说）：推荐 [Qwen2.5-3B-Instruct-GGUF](https://huggingface.co/TheBloke/Qwen2.5-3B-Instruct-GGUF) 的 `q6_k` 版本。
   - 如果显存有限，也可用1.5B版本（但输出质量稍差）。
2. **Stable Diffusion模型**（用于画图）：推荐 [Counterfeit-V3.0](https://huggingface.co/gsdf/Counterfeit-V3.0)（动漫风格）。
   - 需要将模型文件放入SD WebUI的 `models/Stable-diffusion` 文件夹。

## 快速开始

### 1. 克隆项目

bash

```
git clone https://github.com/yourname/Novel2Comic.git
cd Novel2Comic
```



### 2. 前端设置

bash

```
cd frontend
npm install
# 如果需要，可以修改 vite.config.js 中的 API_KEY（用于云端模式，非必须）
npm run dev
```

访问 `http://localhost:3000` 查看前端。

### 3. Go后端设置

bash

```
cd ../go-backend
go mod tidy
go run main.go
```

后端默认运行在 `http://localhost:8080`。

### 4. Python服务设置

bash

```
cd ../python-service
# 创建虚拟环境（推荐）
python -m venv venv
# Windows激活
venv\Scripts\activate
# Linux/Mac激活
source venv/bin/activate

# 安装依赖
pip install -r requirements.txt
#这个requirements.txt里有很多是为了运行本地的SD模型，但是后面为了快速实现，就采用了调用SD webUI api的模式，然后很多用不到，可以问问ai快速筛选掉。
# 如果没有requirements.txt，手动安装：
pip install fastapi uvicorn llama-cpp-python json5 langdetect requests

# 修改模型路径
# 打开 services/llm_service.py，将 MODEL_PATH 改为你的大语言模型实际路径
# 例如：MODEL_PATH = "D:/models/qwen2.5-3b-instruct-q6_k.gguf"

# 启动服务
python main.py
```

Python服务运行在 `http://localhost:5000`。

### 5. 启动Stable Diffusion WebUI（可选，如果要用图像生成）

- 下载 [Stable Diffusion WebUI](https://github.com/AUTOMATIC1111/stable-diffusion-webui)

- 将下载的Counterfeit模型放入 `models/Stable-diffusion` 文件夹

- 启动时加上 `--api` 参数：

  bash

  ```
  python launch.py --api --listen
  ```

- **不过我推荐下载秋葉大佬的绘世启动器：**bilibili@秋葉aaaki https://space.bilibili.com/12566101

- 这样就可以不用启动时输入那个指令，一键启动会自带启动api参数的

- 确认WebUI运行在 `http://127.0.0.1:7860`

## 使用指南

1. 打开前端页面 `http://localhost:3000`
2. 在设置中切换到 **Local Backend**（绿色开关），输入后端地址（默认 `http://localhost:8080`）
3. 在文本框中粘贴一段小说（建议2000字以内，太长可能超出模型上下文，当然如果你的模型够强，那可以修改参数）
4. 点击 **Generate Storyboard**，稍等片刻，下方会出现分镜卡片
5. 点击卡片上的 **Generate Image**，会调用SD WebUI生成图片（如果SD未启动，会报错）
6. 也可点击 **Generate All Panels** 批量生成所有图片



## 常见问题（我遇到的）

### Q: Python服务启动时报错“Model path does not exist”

A: 检查 `llm_service.py` 中的 `MODEL_PATH` 是否指向正确的GGUF文件。路径可以是绝对路径，也可以是相对于 `python-service` 目录的相对路径。

### Q: 分镜生成后，visualPrompt里还有中文

A: 这是LLM输出没有完全遵循语言规则。可以尝试：

- 在 `prompts/storyboard_prompt.txt` 中强化规则，如“All non-zh fields MUST be English”
- 确保user prompt中的few-shot示例也是纯英文
- 如果还不行，考虑换成更大的模型（如7B）或调整 `temperature=0.1`

### Q: 生成图片时报错“Connection refused”

A: 说明Python服务无法连接到SD WebUI。检查：

- WebUI是否已启动并开启 `--api`
- `sd_webui_service.py` 中的 `WEBUI_URL` 是否正确（默认 `http://127.0.0.1:7860`）
- 网络是否通畅（可在Python服务所在机器用curl测试）

### Q: 图像质量很差

A: 可能原因：

- **模型不对**：WebUI中是否选择了Counterfeit等动漫模型？在界面下拉菜单切换。
- **提示词不佳**：检查visualPrompt是否过于简单或混杂中文。可调整 `prompt_utils.py` 中的风格词。
- **参数问题**：在 `sd_webui_service.py` 中调整steps（建议30）、cfg_scale（7-12）、采样器（DPM++ 2M Karras或Euler a）。
- **负面提示词**：添加 `negative_prompt: "nsfw, low quality, bad anatomy, ..."`

### Q: 长文本只生成了几个分镜，好像漏了很多情节

A: 可能分块策略太粗或模型输出被去重。可以：

- 在 `llm_service.py` 中调小 `max_paragraphs`（比如从3改为2），让更多块生成panel
- 查看控制台日志，确认每个块是否真的生成了panel
- 调整 `storyboard_prompt.txt` 中的“Generate 1 to 6 panels”为“Generate 3 to 6 panels”

### Q: 我想用云端Gemini API，怎么配置？

A: 在 `vite.config.js` 中设置 `VITE_API_KEY`，然后在界面切换到“Cloud Serverless”模式。注意Gemini API有配额和费用。



## 项目结构（简要）

```
Novel2Comic/
├── frontend/                # React前端
│   ├── src/
│   │   ├── App.tsx          # 主界面
│   │   ├── components/       # 分镜卡片等组件
│   │   └── services/         # API调用封装
│   └── package.json
├── go-backend/               # Go网关
│   ├── main.go
│   ├── api/                  # 路由处理
│   └── service/               # 调用Python服务
├── python-service/            # Python AI服务
│   ├── main.py                # FastAPI入口
│   ├── services/
│   │   ├── llm_service copy.py # 一开始用的是llama模型后面换qwen模型，可以不管，这是备份
│   │   ├── llm_service.py     # 调用LLM生成分镜
│   │   ├── sd_service.py     # 一开始想直接调用SD的模型，后面换了webui
│   │   └── sd_webui_service.py # 调用SD WebUI
│   ├── utils/
│   │   ├── image_utils.py     # 空文件，优化计划的拓展文件，可以删除
│   │   ├── text_utils.py      # 文本分块
│   │   └── prompt_utils.py    # 提示词模板
│   ├── prompts/
│   │   └── storyboard_prompt.txt # LLM系统提示词
│   └── models/                 # 存放下载的GGUF、SD模型
└── README.md
```

## 🤔我为什么要做这个项目？

一开始我只是好奇：大模型到底能不能帮我画漫画？
试了才发现，直接让它写提示词，结果一团糟——环境乱编，中英混杂。
后来才明白，得让模型先理解剧情，输出结构化的数据，我再自己拼提示词。
于是就有了这个“结构化+模板”的设计。
换了个3B模型后，输出一下子规范了，图片也像样了。

这个过程让我深刻体会到：

- 模型选型很重要，但怎么用更重要
- 提示词工程不是玄学，是实实在在需要反复试验的
- 把大模型落地到应用，需要合理的架构设计

希望这个项目能帮到同样好奇的你。如果有问题，欢迎提Issue或讨论。

## 当前限制与未来计划

本项目目前**尚处于原型阶段**，主要目标是验证从小说到漫画分镜的完整流程，因此在某些方面做了简化：

- **Go 后端暂未实现多线程/并发优化**
  当前 Go 服务仅作为简单的 API 网关，串行处理请求，适合个人或低并发场景。如果你打算部署到多人环境，建议在此基础上增加连接池、请求队列或负载均衡等机制。
- **Python AI 服务为单进程运行**
  LLM 推理和图像生成均为同步操作，可能成为性能瓶颈。未来可考虑引入异步任务队列（如 Celery）或模型服务化框架（如 Ray Serve）来提升吞吐量。
- **图像生成依赖外部 SD WebUI**
  目前通过调用本地 SD WebUI 的 API 生成图片，这种方式简单但增加了部署复杂度。后续可探索直接集成 diffusers 库，或将 SD 推理封装为独立服务。

### 后续可扩展的方向

- 为 Go 后端增加并发处理能力，支持多用户同时请求
- 添加 Redis 缓存，减少重复的分镜生成和图像计算
- 将 Python AI 服务拆分为独立微服务，支持横向扩展
- 引入用户认证与历史记录功能，打造完整的创作平台



**最后**：如果你按教程跑通了，别忘了给自己点个赞！🎉 如果有改进建议，也欢迎告诉我。