/**
 * video-canvas 生成平台的默认地址。
 *
 * 走构建期环境变量 `VITE_VIDEO_CANVAS_URL`（.env，仓库根目录），因为平台地址随
 * 部署走、不随用户走：同一份安装包在不同环境里要指向不同站点。用户仍然可以在
 * 连接对话框里改，改过的值由 Sidecar 记进 config，优先级高于这里。
 *
 * 为什么在 renderer 读：这个值只用来预填输入框。真正的连接 / 发现 / 拿 token
 * 都在 Sidecar，Sidecar 用用户填的那个地址，不读 env。
 */
export function defaultVideoCanvasUrl(): string {
  return import.meta.env.VITE_VIDEO_CANVAS_URL?.trim() ?? '';
}