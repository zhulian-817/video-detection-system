"""Pydantic 模型 = 接口的数据契约。

作用：
1. FastAPI 自动校验返回值结构（少字段/类型错会直接报错，而不是前端莫名崩溃）
2. 自动生成 Swagger 文档里的字段说明
"""
from typing import Optional

from pydantic import BaseModel, Field


class VideoInfo(BaseModel):
    """POST /videos 的返回结构——前端上传后立即拿到这些信息用于展示"""
    video_id: str = Field(..., description="视频唯一ID，后续启动检测用")
    filename: str = Field(..., description="原始文件名")
    fps: float = Field(..., description="帧率")
    width: int = Field(..., description="视频宽度(像素)")
    height: int = Field(..., description="视频高度(像素)")
    total_frames: int = Field(..., description="总帧数")
    duration: float = Field(..., description="时长(秒)")
    url: str = Field(..., description="视频播放地址，前端<video src>直接用")


# ===== 阶段2新增：检测任务相关契约 =====

class DetectRequest(BaseModel):
    """POST /detect 的请求体"""
    video_id: str = Field(..., description="已上传视频的ID（POST /videos 返回的 video_id）")


class DetectResponse(BaseModel):
    """POST /detect 的返回结构"""
    task_id: str = Field(..., description="检测任务ID，用于查询进度和结果")
    video_id: str = Field(..., description="对应的视频ID")
    status: str = Field(..., description="任务初始状态，固定为 queued")


class ProgressResponse(BaseModel):
    """GET /progress/{task_id} 的返回结构"""
    task_id: str
    status: str = Field(..., description="queued / running / completed / failed")
    progress: int = Field(..., ge=0, le=100, description="进度百分比 0~100 的整数")
    processed_frames: int = Field(..., description="已处理帧数")
    total_frames: int = Field(..., description="总帧数")
    error: Optional[str] = Field(None, description="失败原因，成功时为 null")
