/** 上传文件的本地状态；网络传输由宿主自行管理。 */
export type UploadStatus = 'selected' | 'uploading' | 'success' | 'error'

/** 上传列表中的文件条目。 */
export interface UploadFile {
  /** 条目唯一标识 */
  id: string
  /** 文件名 */
  name: string
  /** 文件大小，单位为字节 */
  size: number
  /** 浏览器提供的 MIME 类型，未知时为空字符串 */
  type: string
  /** 原始文件对象，仅在选择或拖放后创建条目时携带 */
  file?: File
  /** 上传进度，取值范围为 0 到 100 */
  progress?: number
  /** 当前状态，未指定时按 selected 展示 */
  status?: UploadStatus
  /** 状态为 error 时的错误说明 */
  errorMessage?: string
}
