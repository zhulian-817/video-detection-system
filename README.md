# 基于AI的视频目标检测与统计可视分析系统

计算机视觉课程作业。上传视频 → YOLOv8 逐帧检测 → 播放器叠加检测框 → 统计图表可视分析。

## 技术栈

| 层 | 技术 |
|---|---|
| 后端 | Python + FastAPI + OpenCV + Ultralytics YOLOv8n |
| 异步任务 | Python 原生 `threading.Thread`（无 Celery/Redis） |
| 前端 | Vite + React + ECharts + Canvas 2D |
| 模型 | `yolov8n.pt` 预训练权重（CPU 推理，无需训练，无需 GPU） |

检测六类目标：person / car / bus / truck / bicycle / motorcycle（均为 COCO 内置类别）。

## 环境要求

| 项目 | 要求 | 说明 |
|---|---|---|
| 操作系统 | Windows 10/11（Linux/macOS 同样可运行） | 开发实测环境为 Windows |
| Python | 3.10 及以上 | 开发实测为 3.13；需加入 PATH 或使用完整路径 |
| Node.js | 18 及以上 | 开发实测为 22；仅用于运行 Vite 前端开发服务器 |
| 显卡 | 无要求 | CPU 推理（Intel 核显实测可运行），无需 NVIDIA |
| 网络 | 首次安装需联网 | pip/npm 建议用国内镜像（见下方命令）；模型权重已随项目附带 `backend/yolov8n.pt` |

## 目录结构

```
video-detection-system/
├── backend/
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py              # FastAPI 入口：CORS、路由注册、静态目录
│   │   ├── config.py            # 全局配置（路径/大小限制/模型/置信度阈值）
│   │   ├── schemas.py           # Pydantic 数据契约
│   │   ├── api/
│   │   │   ├── videos.py        # POST /videos 上传
│   │   │   └── detection.py     # POST /detect、GET 进度/结果
│   │   └── services/
│   │       ├── video_service.py # 视频保存 + OpenCV 元信息解析
│   │       ├── detector.py      # YOLO 逐帧检测核心
│   │       └── task_manager.py  # 线程任务表 + 进度 + 原子落盘
│   └── storage/
│       ├── uploads/             # 上传视频（{video_id}.mp4）
│       └── results/             # 检测结果（{task_id}.json）
└── frontend/
    ├── src/
    │   ├── api/index.js         # 全部后端请求集中管理
    │   ├── utils/statistics.js  # 统计纯函数（所有图表共用一份数据）
    │   ├── components/          # 9个组件（导航/上传/播放器/指标卡/三图/时间轴）
    │   └── pages/HomePage.jsx   # 页面组装 + 上传/分析/轮询状态机
    └── ...
```

## 运行步骤

### 后端（首次需 1~2 分钟安装依赖）

```cmd
cd D:\video-detection-system\backend
python -m venv venv
venv\Scripts\pip install -i https://mirrors.cloud.tencent.com/pypi/simple -r requirements.txt
venv\Scripts\uvicorn app.main:app --reload --port 8000
```

> - 必须用国内镜像（腾讯云源实测可用，PyPI 直连会超时）
> - ultralytics 会自动安装 **CPU 版 PyTorch**（Intel 核显/无 NVIDIA 显卡即可运行）
> - YOLOv8n 权重 `yolov8n.pt`（约 6MB）已随项目附带在 `backend/` 下，无需下载；若缺失，首次检测时会自动下载

### 前端

```cmd
cd D:\video-detection-system\frontend
npm install --registry=https://registry.npmmirror.com
npm run dev
```

浏览器打开 **http://localhost:5173**。

> 若后端不在本机 8000 端口，启动前端前设置环境变量 `VITE_API_BASE=http://后端地址:端口`。

### 快速测试（示例视频）

仓库 `samples/street_traffic.mp4` 是一段 45 秒、720×1280、60fps 的街景素材（行人+车流密集），专为快速体验准备：启动前后端后，在前端页面直接上传这个文件即可看到完整效果（约 2700 帧全帧检测，CPU 约 2~3 分钟）。

`samples/demo_walkthrough.mp4` 是系统完整操作流程的屏幕演示（上传 → 分析 → 检测框叠加 → 统计图表），不想本地跑环境时可先看它了解效果。

## 接口说明（Swagger 文档：http://localhost:8000/docs）

| 方法 | 路径 | 功能 |
|---|---|---|
| POST | `/videos` | 上传视频，返回 video_id、fps、宽高、总帧数、时长、播放地址 |
| POST | `/detect` | 启动检测任务，立即返回 task_id（后台线程执行） |
| GET | `/detect/progress/{task_id}` | 轮询进度：status / progress / processed_frames |
| GET | `/detect/results/{task_id}` | 返回完整逐帧检测结果 JSON（未完成返回 409） |
| GET | `/media/{video_id}.mp4` | 播放已上传的原视频 |

### curl 示例

```cmd
curl -X POST http://localhost:8000/videos -F "file=@test.mp4"
curl -X POST http://localhost:8000/detect -H "Content-Type: application/json" -d "{\"video_id\":\"这里填video_id\"}"
curl http://localhost:8000/detect/progress/这里填task_id
curl http://localhost:8000/detect/results/这里填task_id
```

## 检测结果 JSON 契约

```json
{
  "video_id": "xxx", "video_info": {"fps": 60, "total_frames": 2699, "width": 720, "height": 1280, "duration": 45},
  "model": "yolov8n.pt", "conf_threshold": 0.25, "elapsed_seconds": 160.6,
  "frames": [{"frame_id": 0, "timestamp": 0.0,
      "detections": [{"class": "person", "conf": 0.92, "bbox": [120, 340, 210, 610]}]}]
}
```

## 核心设计（答辩要点）

1. **一份数据驱动全部展示**：检测结果 JSON 同时驱动 Canvas 检测框、四张指标卡、柱/饼/折线图——统计口径永远一致。
2. **Canvas 检测框零坐标换算**：canvas 内部分辨率 = 视频原始像素，CSS 上与 video 同尺寸同 `object-fit: contain`，bbox 原始坐标直接绘制，无任何换算 → 不存在比例/偏移问题。
3. **帧同步**：优先 `requestVideoFrameCallback`，不支持时降级 `requestAnimationFrame`；seek/暂停均重绘；当前帧无目标则清空画布。
4. **异步检测**：`threading.Thread(daemon=True)` + 内存任务表 + Lock；检测结果用"临时文件 + 原子替换"落盘，保证不会读到半截文件；进度完成前封顶 99%。
5. **统计口径**：计数 = 每帧检测框累加（帧级口径，非跨帧去重的"真实物体数"）；平均置信度 = 全部检测框算术平均。

## 已知局限与扩展方向

- **服务重启丢任务表**：running 中的任务状态在内存中，重启后丢失（结果 JSON 已落盘不受影响）。扩展：持久化任务表或引入任务队列。
- **检测全局串行**：多任务排队执行（保护 CPU），可扩展为进程池并行。
- **全帧检测**：`config.py` 中 `FRAME_STRIDE=1`，性能不足时可改为 2/3 抽帧（时间戳换算已兼容）。
- 大视频上传限制 200MB（`config.py` 可调）。
