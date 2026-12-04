/**
 * API 模块：所有后端请求集中在这里，组件不直接写 fetch。
 * 后端地址可用环境变量 VITE_API_BASE 覆盖，默认本机8000端口。
 */
const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8000";

/** 把后端返回的相对地址(/media/xxx.mp4)拼成完整可访问地址 */
export function mediaUrl(path) {
  if (!path) return "";
  return path.startsWith("http") ? path : API_BASE + path;
}

/** 统一处理非2xx响应：取出FastAPI的detail字段作为错误信息 */
async function request(url, options) {
  const resp = await fetch(url, options);
  if (!resp.ok) {
    let detail = `请求失败 (HTTP ${resp.status})`;
    try {
      const body = await resp.json();
      if (body.detail) detail = body.detail;
    } catch { /* 响应体不是JSON，用默认信息 */ }
    throw new Error(detail);
  }
  return resp.json();
}

/** 上传视频：multipart/form-data */
export function uploadVideo(file) {
  const form = new FormData();
  form.append("file", file);
  return request(`${API_BASE}/videos`, { method: "POST", body: form });
}

/** 启动检测任务，返回 {task_id, video_id, status} */
export function startDetect(videoId) {
  return request(`${API_BASE}/detect`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ video_id: videoId }),
  });
}

/** 查询进度：{task_id, status, progress, processed_frames, total_frames, error} */
export function getProgress(taskId) {
  return request(`${API_BASE}/detect/progress/${taskId}`);
}

/** 获取完整检测结果JSON */
export function getResults(taskId) {
  return request(`${API_BASE}/detect/results/${taskId}`);
}
