"""YOLOv8 检测服务：逐帧推理，输出结构化结果（阶段2核心）

设计要点：
- 模型全局只加载一次（加载耗时数秒，绝不能每个任务都重新 load）
- 类别过滤用 model.names（模型自带的真实映射表）反查类别ID，
  交给 YOLO 的 classes 参数过滤——绝不手写 COCO ID 映射，避免映射错误
- 无论成功失败，VideoCapture 在 finally 里必然 release()
- 返回 dict（遵循阶段0数据契约），落盘由调用方(task_manager)负责
"""
import threading
import time
from pathlib import Path
from typing import Callable, Optional

import cv2
from ultralytics import YOLO

from ..config import CONF_THRESHOLD, FRAME_STRIDE, MODEL_NAME, TARGET_CLASSES

_model = None
_model_lock = threading.Lock()  # 防止两个线程同时首次加载模型


def get_model() -> YOLO:
    """懒加载单例：第一次调用时才加载权重（首次会自动下载 yolov8n.pt）"""
    global _model
    if _model is None:
        with _model_lock:
            if _model is None:  # 双重检查：拿到锁后再确认一次
                try:
                    _model = YOLO(MODEL_NAME)
                except Exception as e:
                    raise RuntimeError(f"YOLO 模型加载失败（检查权重文件是否损坏）: {e}")
    return _model


def get_target_class_ids() -> list[int]:
    """用模型真实返回的 names 表反查6类目标的类别ID。

    names 形如 {0:'person', 1:'bicycle', 2:'car', 3:'motorcycle', 5:'bus', 7:'truck', ...}
    我们按"名称"匹配，拿到的 ID 一定与该模型一致，天然规避 COCO ID 映射错误。
    """
    names = get_model().names
    ids = sorted(i for i, name in names.items() if name in TARGET_CLASSES)
    missing = [c for c in TARGET_CLASSES if c not in names.values()]
    if missing:
        raise RuntimeError(f"模型不支持以下目标类别: {missing}")
    return ids


def detect_video(
    video_path: Path,
    video_id: str,
    on_progress: Optional[Callable[[int, int], None]] = None,
) -> dict:
    """逐帧检测整个视频。

    参数：
        video_path: 视频文件路径
        video_id: 视频ID（写入结果JSON，前端要用）
        on_progress: 进度回调 (已处理帧数, 总帧数)，每处理一帧调用一次
    返回：
        符合阶段0数据契约的 dict（elapsed_seconds 来自真实计时）
    """
    model = get_model()
    names = model.names
    target_ids = get_target_class_ids()

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise ValueError("无法打开/解码视频文件，文件可能已损坏或编码不受支持")
    try:
        # 读取视频元信息（fps 可能为 0 或负数，兜底为 25.0）
        fps = cap.get(cv2.CAP_PROP_FPS)
        if not fps or fps <= 0:
            fps = 25.0
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

        frames = []
        frame_id = 0          # 从0开始计数
        processed = 0          # 实际做了推理的帧数（frame_stride=1 时两者相同）
        start = time.time()

        while True:
            ok, frame = cap.read()
            if not ok:  # 视频读完（或解码失败）
                break

            if frame_id % FRAME_STRIDE == 0:
                # classes 参数：让 YOLO 推理时直接只保留6类，比全检后过滤更快
                results = model.predict(
                    frame, conf=CONF_THRESHOLD, classes=target_ids, verbose=False
                )
                detections = []
                for r in results:               # predict 返回列表（每帧一个结果）
                    for box in r.boxes:         # 该帧所有检测框
                        detections.append({
                            "class": names[int(box.cls)],          # 类别名（由模型映射表保证正确）
                            "conf": round(float(box.conf), 3),      # 置信度
                            # xyxy[0] = [x1,y1,x2,y2]，原始视频像素坐标，不做归一化
                            "bbox": [round(float(v), 1) for v in box.xyxy[0]],
                        })
                frames.append({
                    "frame_id": frame_id,
                    "timestamp": round(frame_id / fps, 3),  # 时间戳=帧序号/fps，fps已兜底不会为0
                    "detections": detections,               # 没检测到目标就是空数组
                })
                processed += 1
                if on_progress:
                    on_progress(frame_id + 1, total_frames)

            frame_id += 1
    finally:
        cap.release()  # 无论如何都释放视频资源

    if processed == 0:
        raise ValueError("视频没有读到任何帧，文件可能已损坏")

    return {
        "video_id": video_id,
        "video_info": {
            "fps": round(fps, 2),
            "total_frames": frame_id,                       # 实际读到的帧数
            "width": width,
            "height": height,
            "duration": round(frame_id / fps, 2),
        },
        "model": MODEL_NAME,
        "conf_threshold": CONF_THRESHOLD,
        "frame_stride": FRAME_STRIDE,
        "elapsed_seconds": round(time.time() - start, 1),  # 真实检测耗时
        "frames": frames,
    }
