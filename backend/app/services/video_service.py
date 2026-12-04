"""视频文件服务：保存上传文件 + 用 OpenCV 读取视频元信息

为什么单独放一层？
- api/ 只管 HTTP（收文件、抛异常、返JSON）
- services/ 放业务逻辑（存哪、怎么读）
- 分层后改存储方式（比如以后存OSS）不用动接口代码
"""
import uuid
from pathlib import Path

import cv2

from ..config import ALLOWED_EXT, MAX_UPLOAD_MB, UPLOAD_DIR


def save_upload(data: bytes, filename: str) -> tuple[str, Path]:
    """保存上传视频，返回 (video_id, 保存路径)。

    为什么不直接用原文件名保存？
    1. 重名文件会互相覆盖
    2. 用户文件名可能有中文/特殊字符/路径攻击(../../)
    所以：用 uuid 生成 video_id 作为主键，扩展名白名单校验后拼接。
    """
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXT:
        raise ValueError(f"不支持的格式 {ext or '(无扩展名)'}，仅支持: {sorted(ALLOWED_EXT)}")

    if len(data) > MAX_UPLOAD_MB * 1024 * 1024:
        raise ValueError(f"文件超过 {MAX_UPLOAD_MB}MB 限制")

    if not data:
        raise ValueError("空文件")

    video_id = uuid.uuid4().hex[:12]
    path = UPLOAD_DIR / f"{video_id}{ext}"
    path.write_bytes(data)
    return video_id, path


def find_path(video_id: str) -> Path:
    """按 video_id 找回视频文件路径（扩展名不确定，所以按 stem 匹配）"""
    for p in UPLOAD_DIR.iterdir():
        if p.stem == video_id:
            return p
    raise FileNotFoundError(f"视频 {video_id} 不存在")


def get_info(video_id: str, filename: str) -> dict:
    """用 cv2.VideoCapture 读取视频元信息。

    原理：VideoCapture 打开视频后会解析文件头，把 fps/帧数/尺寸
    存到内部属性里，用 CAP_PROP_* 常量逐个读出，最后必须 release()。
    """
    path = find_path(video_id)
    cap = cv2.VideoCapture(str(path))
    if not cap.isOpened():
        raise ValueError("无法打开视频文件，文件可能已损坏或编码不受支持")

    fps = cap.get(cv2.CAP_PROP_FPS)
    if not fps or fps <= 0:  # 个别视频文件头里fps缺失/为0，给个默认值
        fps = 25.0
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    cap.release()

    return {
        "video_id": video_id,
        "filename": filename,
        "fps": round(fps, 2),
        "width": width,
        "height": height,
        "total_frames": total_frames,
        "duration": round(total_frames / fps, 2) if total_frames else 0.0,
        "url": f"/media/{path.name}",
    }
