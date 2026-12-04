import { useEffect, useRef, useState } from "react";
import { formatTime } from "../utils/statistics";

/**
 * 视频分析时间轴（区域⑦，横跨整页）：
 * - 用一个隐藏 video 元素 + canvas，按时间抽样截取真实视频帧做缩略图
 * - 点击缩略图 → 播放器跳转到对应时间
 * - 蓝色竖线随 currentTime 移动；缩略图生成失败时降级为时间刻度占位
 */
export default function VideoFilmstrip({ videoUrl, currentTime, duration, onSeek }) {
  const [thumbs, setThumbs] = useState([]); // [{t, url}] 按时间升序
  const stripRef = useRef(null);

  useEffect(() => {
    setThumbs([]);
    if (!videoUrl || !duration) return;

    let cancelled = false;
    const v = document.createElement("video");
    // 跨域取帧必须声明CORS模式，否则canvas被污染、toDataURL抛SecurityError
    v.crossOrigin = "anonymous";
    v.src = videoUrl;
    v.muted = true;
    v.preload = "auto";
    // 缩略图数量：短视频6张，长视频最多14张（每3秒1张左右）
    const N = Math.max(6, Math.min(14, Math.round(duration / 3)));
    const times = Array.from({ length: N }, (_, i) => (duration * (i + 0.5)) / N);
    const c = document.createElement("canvas");
    const out = [];

    const captureAll = async () => {
      const tw = 152;
      c.width = tw;
      c.height = Math.max(1, Math.round((tw * v.videoHeight) / v.videoWidth)) || 86;
      const ctx = c.getContext("2d");
      for (const t of times) {
        if (cancelled) return;
        try {
          // seek到目标时间并等待画面就绪
          await new Promise((resolve, reject) => {
            const timer = setTimeout(() => { cleanup(); reject(new Error("seek超时")); }, 5000);
            const onSeeked = () => { cleanup(); resolve(); };
            const cleanup = () => {
              clearTimeout(timer);
              v.removeEventListener("seeked", onSeeked);
            };
            v.addEventListener("seeked", onSeeked);
            v.currentTime = t;
          });
          if (cancelled) return;
          ctx.drawImage(v, 0, 0, c.width, c.height);
          out.push({ t, url: c.toDataURL("image/jpeg", 0.55) });
          setThumbs([...out]); // 逐张显示，体验更好
        } catch {
          // 单张失败：用时间占位块，不让整个时间轴崩溃
          out.push({ t, url: "" });
          setThumbs([...out]);
        }
      }
    };

    v.addEventListener("loadeddata", captureAll, { once: true });
    // 兜底：loadeddata一直不触发（如编码问题）则显示占位刻度
    const fallback = setTimeout(() => {
      if (!cancelled && out.length === 0) {
        setThumbs(times.map((t) => ({ t, url: "" })));
      }
    }, 8000);

    return () => {
      cancelled = true;
      clearTimeout(fallback);
      v.src = "";
    };
  }, [videoUrl, duration]);

  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="card filmstrip-card" id="detect-bottom">
      <div className="filmstrip-head">
        <div className="filmstrip-title">
          <span className="title-icon">🎬</span>视频分析时间轴
        </div>
        <div className="filmstrip-meta">
          {formatTime(currentTime)} / {formatTime(duration)}
          {duration > 0 && <span className="filmstrip-frames"> · 共 {Math.round(duration)} 秒</span>}
        </div>
      </div>
      <div className="filmstrip-strip" ref={stripRef}>
        <button
          className="filmstrip-play"
          title="播放/暂停"
          onClick={() => onSeek(currentTime >= duration - 0.2 ? 0 : currentTime)}
        >
          ▶
        </button>
        <div className="thumb-band">
          {thumbs.map((th, i) => (
            <div
              key={i}
              className={`thumb ${Math.floor(currentTime) === Math.floor(th.t) ? "active" : ""}`}
              onClick={() => onSeek(th.t)}
              title={`跳转到 ${formatTime(th.t)}`}
            >
              {th.url ? (
                <img src={th.url} alt={`第${Math.round(th.t)}秒`} draggable={false} />
              ) : (
                <div className="thumb-fallback">{formatTime(th.t)}</div>
              )}
              <span className="thumb-time">{formatTime(th.t)}</span>
            </div>
          ))}
          {thumbs.length === 0 && (
            <div className="thumb-band-empty">上传视频后这里将显示视频时间轴缩略图</div>
          )}
          {/* 当前播放位置：蓝色竖线随时间移动 */}
          {duration > 0 && thumbs.length > 0 && (
            <div className="playhead" style={{ left: `${pct}%` }} />
          )}
        </div>
      </div>
    </div>
  );
}
