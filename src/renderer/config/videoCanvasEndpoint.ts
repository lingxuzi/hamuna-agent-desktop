/**
 * video-canvas 生成平台的默认地址。
 *
 * 走构建期环境变量 `VITE_VIDEO_CANVAS_URL`（.env，仓库根目录），因为平台地址随
 * 部署走、不随用户走：同一份安装包在不同环境里要指向不同站点。
 *
 * **这个值不进界面。** 平台地址是部署事实 —— 用户既改不了它（`.env` 被 git 忽略，
 * 构建时写死进包），也不需要知道它。界面上唯一的动作是「连接并授权」。所以这里
 * 读它只有两个用途：
 *  1. 非空 → 主按钮直接拿它发起连接（`vc.connect(defaultVideoCanvasUrl())`）；
 *  2. 为空 → 界面回退成让用户手填地址（本地开发 / 自建环境）。
 *
 * 真正的连接 / 发现 / 拿 token 都在 Sidecar；Sidecar 用收到的那个地址，不读 env。
 */
export function defaultVideoCanvasUrl(): string {
  return import.meta.env.VITE_VIDEO_CANVAS_URL?.trim() ?? '';
}
