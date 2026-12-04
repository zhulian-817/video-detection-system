"""POST /videos 视频上传接口

multipart/form-data 上传是 FastAPI 的经典用法：
UploadFile 拿到文件流 + 元信息，File(...) 表示该字段必填。
"""
from fastapi import APIRouter, File, HTTPException, UploadFile

from .. import schemas
from ..services import video_service

router = APIRouter(prefix="/videos", tags=["videos"])


@router.post("", response_model=schemas.VideoInfo, summary="上传视频")
async def upload_video(file: UploadFile = File(..., description="视频文件 mp4/avi/mov/mkv")):
    """
    上传视频 → 保存到 storage/uploads/ → 解析元信息并返回。
    """
    try:
        data = await file.read()  # 读入内存（课程作业的视频≤200MB，可接受）
        video_id, _ = video_service.save_upload(data, file.filename or "video.mp4")
        return video_service.get_info(video_id, file.filename)
    except ValueError as e:
        # 业务校验失败 → 400（客户端的锅），并给出人能看懂的原因
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        # 兜底 → 500，把原因带回去方便调试
        raise HTTPException(status_code=500, detail=f"服务器内部错误: {e}")
