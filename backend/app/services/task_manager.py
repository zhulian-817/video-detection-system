"""后台任务管理：threading.Thread + 内存字典（明确不使用 Celery/Redis/RQ）

为什么这样够用（答辩点）：
- 课程作业是单用户、单进程场景，任务状态放内存字典完全可靠
- Celery/Redis 是为"多机部署、每秒成千任务"准备的，引入只会增加
  安装失败风险和运维负担

已知局限（会写入README）：服务重启后内存任务表丢失；
但结果JSON已落盘，已完成的任务重新上传即可恢复使用。

线程安全：
- 任务字典的所有读写都持锁
- 检测全局串行执行（一把大锁）：多任务同时点"开始分析"就排队，
  避免多个YOLO推理线程并发把学生电脑的内存/CPU打爆
"""
import json
import os
import threading
import traceback
import uuid
from pathlib import Path
from typing import Optional

from ..config import RESULT_DIR
from ..services import detector, video_service

# 内存任务表：{task_id: {task_id, video_id, status, progress, ...}}
_tasks: dict[str, dict] = {}
_lock = threading.Lock()          # 保护 _tasks 的读写
_detect_lock = threading.Lock()   # 全局检测锁：同一时间只跑一个检测（其余排队）


def create_task(video_id: str) -> str:
    """创建检测任务并立刻返回。task_id 独立生成，与 video_id 分开管理。

    同一个视频可以创建多个检测任务（task_id 各不相同），
    结果文件按 task_id 命名，互不覆盖。
    """
    task_id = "task_" + uuid.uuid4().hex[:12]
    with _lock:
        _tasks[task_id] = {
            "task_id": task_id,
            "video_id": video_id,
            "status": "queued",       # 排队中（可能等别的任务检测完）
            "progress": 0,
            "processed_frames": 0,
            "total_frames": 0,
            "error": None,
        }
    threading.Thread(target=_run, args=(task_id, video_id), daemon=True).start()
    return task_id


def _update(task_id: str, **fields):
    """持锁更新任务字段（小助手，避免到处 with lock）"""
    with _lock:
        _tasks[task_id].update(fields)


def _run(task_id: str, video_id: str):
    """线程体：真正干活的函数。任何异常都不能让任务卡死在 running。"""
    try:
        path = video_service.find_path(video_id)  # 视频不存在 → failed
    except FileNotFoundError as e:
        _update(task_id, status="failed", error=str(e))
        return

    with _detect_lock:  # 排队等锁：拿不到就安静等着，状态保持 queued
        _update(task_id, status="running")

        def on_progress(done: int, total: int):
            progress = int(done / total * 100) if total else 0
            # 完成前进度封顶99，等结果写盘成功才置100——
            # 避免"进度100但results还是409"的自相矛盾状态
            progress = min(progress, 99)
            _update(task_id, processed_frames=done, total_frames=total, progress=progress)

        try:
            result = detector.detect_video(path, video_id, on_progress)
            # 原子落盘：先写临时文件，再一次性替换——
            # 保证读结果的接口永远不会读到写了一半的文件
            out_path = RESULT_DIR / f"{task_id}.json"
            tmp_path = out_path.with_suffix(".json.tmp")
            tmp_path.write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")
            os.replace(tmp_path, out_path)  # Windows 上 os.replace 支持原子替换
            _update(task_id, status="completed", progress=100)
        except Exception as e:
            # 记录人能看懂的错误 + 完整堆栈（写日志方便排查）
            traceback.print_exc()
            _update(task_id, status="failed", error=f"{type(e).__name__}: {e}")


def get_progress(task_id: str) -> Optional[dict]:
    """查询任务状态；任务不存在返回 None（由API层转成404）"""
    with _lock:
        task = _tasks.get(task_id)
        return dict(task) if task else None


def result_path(task_id: str) -> Optional[Path]:
    """检测结果JSON的落盘路径（存在才返回）"""
    p = RESULT_DIR / f"{task_id}.json"
    return p if p.exists() else None
