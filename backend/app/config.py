"""全局配置：路径与常量集中管理，避免魔法数字散落在代码里"""
from pathlib import Path

# backend/ 根目录（config.py 位于 app/ 下，向上两级）
BASE_DIR = Path(__file__).resolve().parent.parent

# 存储目录：原视频 + 阶段2的检测结果JSON
UPLOAD_DIR = BASE_DIR / "storage" / "uploads"
RESULT_DIR = BASE_DIR / "storage" / "results"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
RESULT_DIR.mkdir(parents=True, exist_ok=True)

# 上传限制
MAX_UPLOAD_MB = 200
ALLOWED_EXT = {".mp4", ".avi", ".mov", ".mkv"}

# CORS：前端开发服务器地址（Vite默认5173端口）
# 课程作业直接放行所有来源；生产环境应写具体域名
CORS_ORIGINS = ["*"]

# ===== YOLOv8 检测配置（阶段2新增）=====
MODEL_NAME = "yolov8n.pt"   # nano版权重：CPU可跑；首次使用自动下载
CONF_THRESHOLD = 0.25      # 置信度阈值：低于此值的检测框丢弃（可在本文件调整）
FRAME_STRIDE = 1            # 抽帧间隔：1=逐帧检测；CPU太慢可改成2或3
TARGET_CLASSES = ["person", "car", "bus", "truck", "bicycle", "motorcycle"]
