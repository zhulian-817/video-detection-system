"""FastAPI 应用入口

启动：uvicorn app.main:app --reload --port 8000
访问 Swagger 文档：http://localhost:8000/docs
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .api import detection, videos
from .config import CORS_ORIGINS, UPLOAD_DIR

app = FastAPI(
    title="视频目标检测与统计系统",
    description="基于 YOLOv8 的视频目标检测与统计可视分析系统（课程项目）",
    version="0.1.0",
)

# CORS：前端(5173端口)跨域访问后端(8000端口)必须放行，否则浏览器直接拦截请求
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册路由
app.include_router(videos.router)
app.include_router(detection.router)  # 阶段2：/detect 相关三个接口


# 静态文件：把上传目录挂到 /media 下
# 这样前端 <video src="http://localhost:8000/media/xxx.mp4"> 就能播放
app.mount("/media", StaticFiles(directory=str(UPLOAD_DIR)), name="media")


@app.get("/", tags=["system"], summary="健康检查")
def root():
    """确认服务是否活着"""
    return {"status": "ok", "service": "video-detection-system"}
