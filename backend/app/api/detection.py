"""检测接口：POST /detect、GET /detect/progress/{task_id}、GET /detect/results/{task_id}

不做 /stats 接口——统计由前端读取检测结果JSON后自行计算（阶段0已定）。
"""
import json

from fastapi import APIRouter, HTTPException

from .. import schemas
from ..services import task_manager, video_service

router = APIRouter(tags=["detection"])


@router.post("/detect", response_model=schemas.DetectResponse, summary="启动YOLO检测任务")
def start_detection(req: schemas.DetectRequest):
    """启动后台检测，立刻返回 task_id（异步模式，请求不会等到检测结束）"""
    # 先做参数校验，再查资源（否则空ID会错误地走到"视频不存在"分支）
    if not req.video_id or not req.video_id.strip():
        raise HTTPException(status_code=400, detail="video_id 不能为空")
    try:
        video_service.find_path(req.video_id)  # 再确认视频存在
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail=f"视频 {req.video_id} 不存在，请先上传")

    task_id = task_manager.create_task(req.video_id)
    return {"task_id": task_id, "video_id": req.video_id, "status": "queued"}


@router.get("/detect/progress/{task_id}", response_model=schemas.ProgressResponse, summary="查询检测进度")
def get_progress(task_id: str):
    """前端每秒轮询一次这个接口，渲染进度条"""
    task = task_manager.get_progress(task_id)
    if not task:
        raise HTTPException(status_code=404, detail=f"任务 {task_id} 不存在")
    return task


@router.get("/detect/results/{task_id}", summary="获取检测结果JSON")
def get_results(task_id: str):
    """任务完成后返回完整检测结果（落盘文件原样读出）"""
    task = task_manager.get_progress(task_id)

    if not task:
        # 服务重启后内存任务表会丢，但结果文件还在——补一条路径
        p = task_manager.result_path(task_id)
        if p:
            return json.loads(p.read_text(encoding="utf-8"))
        raise HTTPException(status_code=404, detail=f"任务 {task_id} 不存在")

    if task["status"] == "failed":
        raise HTTPException(status_code=409, detail=f"检测任务失败: {task['error']}")
    if task["status"] != "completed":
        # queued / running 都算"结果未就绪"，用 409 Conflict
        raise HTTPException(
            status_code=409,
            detail=f"结果尚未就绪，当前状态: {task['status']}，进度 {task['progress']}%",
        )

    p = task_manager.result_path(task_id)
    if not p:
        raise HTTPException(status_code=500, detail="结果文件丢失（状态为completed但JSON不存在）")
    return json.loads(p.read_text(encoding="utf-8"))
