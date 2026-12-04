import { useEffect, useMemo, useRef, useState } from "react";
import TopNavigation from "../components/TopNavigation";
import UploadPanel from "../components/UploadPanel";
import DetectionPlayer from "../components/DetectionPlayer";
import OverviewCards from "../components/OverviewCards";
import CategoryBarChart from "../components/CategoryBarChart";
import CategoryPieChart from "../components/CategoryPieChart";
import TimelineLineChart from "../components/TimelineLineChart";
import VideoFilmstrip from "../components/VideoFilmstrip";
import { uploadVideo, startDetect, getProgress, getResults, mediaUrl } from "../api";
import {
  computeOverview,
  computeClassCounts,
  computeTimeline,
} from "../utils/statistics";

/**
 * 单页主界面：七个区域按参考图布局。
 * 状态机：idle → uploading → uploaded → analyzing → done / error
 */
export default function HomePage() {
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const [videoInfo, setVideoInfo] = useState(null); // 上传接口返回的元信息
  const [progress, setProgress] = useState(null); // 轮询到的进度
  const [result, setResult] = useState(null); // 检测结果JSON（统计的唯一数据源）
  const [currentTime, setCurrentTime] = useState(0);

  const pollRef = useRef(null); // 轮询定时器句柄（卸载时必须清理）

  // 组件卸载时清理轮询定时器，避免内存泄漏和后台继续请求
  useEffect(() => () => clearInterval(pollRef.current), []);

  /** 上传：选完文件立即执行 */
  const handlePickFile = async (file) => {
    setStatus("uploading");
    setMessage("");
    setResult(null);
    setProgress(null);
    try {
      const info = await uploadVideo(file);
      setVideoInfo(info);
      setStatus("uploaded");
    } catch (e) {
      setMessage(e.message);
      setStatus("error");
    }
  };

  /** 开始AI分析：启动任务 + 每秒轮询进度 */
  const handleStart = async () => {
    if (!videoInfo) return;
    setStatus("analyzing");
    setMessage("");
    setResult(null);
    setProgress(null);
    try {
      const { task_id } = await startDetect(videoInfo.video_id);

      pollRef.current = setInterval(async () => {
        try {
          const p = await getProgress(task_id);
          setProgress(p);
          if (p.status === "completed") {
            clearInterval(pollRef.current);
            const r = await getResults(task_id); // 拉取完整结果JSON
            setResult(r);
            setStatus("done");
          } else if (p.status === "failed") {
            clearInterval(pollRef.current);
            setMessage(p.error || "检测任务失败");
            setStatus("error");
          }
        } catch (e) {
          // 单次轮询网络失败：不立即放弃，下秒重试；连续失败大概率后端挂了
          setMessage(`轮询进度失败，正在重试：${e.message}`);
        }
      }, 1000);
    } catch (e) {
      setMessage(e.message);
      setStatus("error");
    }
  };

  /** 时间轴点击跳转：找到播放器的 video 元素设置 currentTime */
  const handleSeek = (t) => {
    const v = document.querySelector(".player-video");
    if (v) v.currentTime = t;
  };

  // 统计数据：由同一份 result 计算 → 指标卡/柱图/饼图/折线图数字必然一致
  const overview = useMemo(() => (result ? computeOverview(result) : null), [result]);
  const classCounts = useMemo(() => (result ? computeClassCounts(result) : null), [result]);
  const perSecond = useMemo(() => (result ? computeTimeline(result) : null), [result]);

  return (
    <div className="page" id="top">
      <TopNavigation />
      <main className="main-grid">
        {/* ===== 左栏：上传操作 + 视频播放器 ===== */}
        <section className="card left-panel" id="detect-area">
          <UploadPanel
            videoInfo={videoInfo}
            status={status}
            progress={progress}
            message={message}
            onPickFile={handlePickFile}
            onStart={handleStart}
          />
          <DetectionPlayer
            videoUrl={videoInfo ? mediaUrl(videoInfo.url) : ""}
            result={result}
            onTimeUpdate={setCurrentTime}
          />
        </section>

        {/* ===== 右栏：概览 + 柱/饼并排 + 折线图 ===== */}
        <section className="right-panel">
          <OverviewCards overview={overview} />
          <div className="mid-row">
            <CategoryBarChart counts={classCounts} />
            <CategoryPieChart counts={classCounts} />
          </div>
          <TimelineLineChart perSecond={perSecond} />
        </section>

        {/* ===== 底部时间轴：横跨整页 ===== */}
        <VideoFilmstrip
          videoUrl={videoInfo ? mediaUrl(videoInfo.url) : ""}
          currentTime={currentTime}
          duration={videoInfo?.duration ?? 0}
          onSeek={handleSeek}
        />
      </main>
    </div>
  );
}
