/**
 * 上传卡片（左栏顶部区域①）：
 * 文件选择 → 上传 → 开始分析，带完整状态反馈。
 * 状态机由 HomePage 管理，这里只做展示和触发。
 */
export default function UploadPanel({
  videoInfo,
  status,       // idle | uploading | uploaded | analyzing | done | error
  progress,     // {status, progress, processed_frames, total_frames, error}
  message,
  onPickFile,   // (file) => void  选择文件后立即上传
  onStart,      // () => void     开始AI分析
}) {
  const inputId = "file-input";
  const canStart = status === "uploaded" || status === "done" || status === "error";

  const statusText = {
    idle: "尚未选择视频，请上传后开始 AI 分析",
    uploading: "正在上传视频…",
    uploaded: `上传成功：${videoInfo?.filename ?? ""}（${videoInfo?.total_frames ?? 0} 帧，${videoInfo?.duration ?? 0} 秒）`,
    analyzing: "AI 正在分析，请稍候…",
    done: "分析完成，可播放视频查看检测框",
    error: message || "操作失败",
  }[status] ?? "";

  return (
    <div className="upload-panel">
      <div className="upload-left">
        <div className="upload-icon">🎬</div>
        <div>
          <div className="card-title">视频上传与分析</div>
          <div className="upload-desc">
            支持常见视频格式（MP4、AVI、MOV等），使用 AI 模型进行目标检测与统计分析
          </div>
        </div>
      </div>
      <div className="upload-right">
        {/* 隐藏的file input：选完立即上传 */}
        <input
          id={inputId}
          type="file"
          accept=".mp4,.avi,.mov,.mkv,video/mp4,video/x-msvideo,video/quicktime"
          style={{ display: "none" }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onPickFile(f);
            e.target.value = ""; // 允许重复选择同一个文件
          }}
        />
        <button
          className="btn btn-outline"
          disabled={status === "uploading" || status === "analyzing"}
          onClick={() => document.getElementById(inputId).click()}
        >
          {status === "uploading" ? "正在上传…" : "上传视频"}
        </button>
        <button
          className="btn btn-primary"
          disabled={!canStart || status === "analyzing"}
          onClick={onStart}
        >
          开始分析
        </button>
        <div className={`upload-status ${status === "error" ? "err" : ""}`}>
          {statusText}
        </div>
        {status === "analyzing" && progress && (
          <div className="progress-wrap">
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${progress.progress}%` }} />
            </div>
            <span className="progress-num">
              {progress.progress}%（{progress.processed_frames}/{progress.total_frames} 帧）
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
