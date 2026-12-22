import { bind, classes, createRef, csscope, Csscope, emits, forEach, h, html, ifTrue, prop, show, state, tag, Template, watch } from "compelem";
import { isEmpty } from "myfx";

import { ControlBox } from "../../../base/ControlBox";
import { nodesToHTML } from "../../../utils/utils";
import { CheckCircle } from "../../../icons/defs/CheckCircle";
import { CloudUp } from "../../../icons/defs/CloudUp";
import { ExclamationCircle } from "../../../icons/defs/ExclamationCircle";
import { ExportFile } from "../../../icons/defs/ExportFile";
import { TrashCan } from "../../../icons/defs/TrashCan";
import { t } from "../../../locale";
import style from "./style.scss?tmpl";
import type { UploadFile, UploadStatus } from "./types";

export type { UploadFile, UploadStatus } from "./types";

let instanceSeq = 0;
let fileSeq = 0;

/** 生成不会与宿主已有条目冲突的本地标识。 */
function createFileId(): string {
  return `upload-file-${Date.now().toString(36)}-${++fileSeq}`;
}

/** 将字节数格式化为可读大小。 */
function formatSize(size: number): string {
  if (!Number.isFinite(size) || size <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const index = Math.min(Math.floor(Math.log(size) / Math.log(1024)), units.length - 1);
  const value = size / Math.pow(1024, index);
  return `${index === 0 ? value : Number(value.toFixed(2))} ${units[index]}`;
}

/** 将宿主传入的进度限制在 progressbar 的合法范围。 */
function normalizeProgress(progress: number): number {
  return Math.min(100, Math.max(0, Number.isFinite(progress) ? progress : 0));
}

/**
 * 文件上传选择器。组件只管理本地文件列表，不发起网络请求；
 * 宿主取得文件后自行上传，并通过 setFileStatus 回写状态。
 * @attrs
 *  value {UploadFile[]} 受控文件列表，默认 []
 *  accept {string} 允许的扩展名或 MIME 类型，逗号分隔，支持 image/*，默认空
 *  multiple {boolean} 是否允许选择多个文件，默认 true
 *  drag {boolean} 是否启用拖放区域，默认 true
 *  removable {boolean} 是否显示文件移除按钮，默认 true
 *  maxSize {number} 单文件最大字节数，小于等于 0 时不限制，默认 0
 *  maxCount {number} 文件最大数量，小于等于 0 时不限制，默认 0
 *  name {string} 表单模型字段名（继承 FormControl）
 *  disabled {boolean} 禁用选择、拖放和移除（继承 FormControl）
 *  readonly {boolean} 只读，禁止选择、拖放和移除（继承 FormControl）
 *  error {boolean} 校验错误态（继承 FormControl）
 *  errorMessage {string} 校验错误文案（继承 FormControl）
 *  hint {string} 辅助提示文案（继承 FormControl）
 *  hideHint {boolean} 隐藏辅助提示（继承 FormControl）
 *  label {string} 输入标签（继承 ControlBox）
 *  placeholder {string|string[]} 选择与拖放区域占位文案（继承 ControlBox）
 *  required {boolean} label 非空时显示必填标记（继承 ControlBox）
 *  clearable {boolean} 文件非空时显示清空按钮（继承 ControlBox）
 *  align {string} 内容水平对齐方式（继承 ControlBox）
 * @models
 *  value UploadFile[]，列表变更时触发 update:value
 * @events
 *  update:value({value}) 文件列表变更，payload 为新的 UploadFile[]
 *  change({files,value}) 文件列表变更，files 与 value 均为新的 UploadFile[]
 *  select({files,value}) 选择或拖放新增文件，files 为本次新增条目
 *  remove({file,value}) 移除单个文件
 *  clear({value}) 清空全部文件
 *  error({code,file,message}) 文件校验失败，code 为 accept/size/count/multiple
 * @slots
 *  trigger 自定义选择文件触发器
 *  item({file}) 自定义单个文件条目
 *  append 选择区域下方的追加内容
 * @methods
 *  setFileStatus(id,status,progress?,errorMessage?) 更新本地文件状态与进度
 *  removeFile(id) 移除指定文件，返回是否移除成功
 *  clear() 清空文件列表
 *  getFiles() 获取当前文件列表副本
 * @parts
 *  label 输入标签
 *  control 选择与拖放控制区
 *  input 原生文件输入框
 *  trigger 触发器容器
 *  dropzone 拖放区域
 *  list 文件列表
 *  item 文件条目
 *  item-default 默认文件条目内容
 *  item-custom 自定义文件条目内容
 *  name 文件名
 *  size 文件大小
 *  status 文件状态
 *  progress 上传进度条
 *  progress-value 上传进度填充
 *  remove 文件移除按钮
 *  clear 清空按钮
 *  message 辅助或错误提示
 *  append 追加内容容器
 * @author holyhigh2
 */
@emits('update:value', 'change', 'select', 'remove', 'clear', 'error')
@tag("ce-upload")
export class Upload extends ControlBox {
  /** 受控文件列表。 */
  @prop({ type: Array, model: true }) value: UploadFile[] = [];
  /** 允许的扩展名或 MIME 类型。 */
  @prop({ type: String }) accept = '';
  /** 是否允许选择多个文件。 */
  @prop multiple = true;
  /** 是否启用拖放区域。 */
  @prop drag = true;
  /** 是否允许移除文件。 */
  @prop removable = true;
  /** 单文件最大字节数，小于等于 0 时不限制。 */
  @prop({ type: Number }) maxSize = 0;
  /** 文件最大数量，小于等于 0 时不限制。 */
  @prop({ type: Number }) maxCount = 0;

  /** 渲染镜像：外部 value 与组件内部变更都归一为数组。 */
  @state __files: UploadFile[] = this.value;
  /** 拖放区域是否正在接收拖拽。 */
  @state dragging = false;

  readonly inputRef = createRef<HTMLInputElement>();
  readonly instanceId = ++instanceSeq;

  /** FACE：只提交带原始 File 的条目（服务端回填的条目没有 File，跳过） */
  get formValue(): any {
    return (this.value ?? []).map(f => f.file).filter(Boolean);
  }
  readonly inputId = `ce-upload-input-${this.instanceId}`;
  readonly messageId = `ce-upload-message-${this.instanceId}`;

  @csscope(Csscope.INNER)
  static get css() {
    return style;
  }

  //////////////////////////////////// watches
  @watch('value', { immediate: true })
  watchValue(value: UploadFile[] | '' | null | undefined) {
    this.__files = Array.isArray(value) ? value : [];
  }

  /** 表单 reset 使用新的空数组，避免复用可变默认值。 */
  override get emptyValue(): UploadFile[] {
    return [];
  }

  /** 在框架写入前归一空值，兼容 FormItem.reset() 的 value=''。 */
  override updateProps(props: Record<string, any>, force = false): void {
    const normalized = Object.prototype.hasOwnProperty.call(props, 'value') && !Array.isArray(props.value)
      ? { ...props, value: [] }
      : props;
    super.updateProps(normalized, force);
  }

  //////////////////////////////////// computed
  /** 原生 input 与拖放区域共用的可访问名称。 */
  get inputLabel(): string {
    const placeholder = Array.isArray(this.placeholder) ? this.placeholder[0] : this.placeholder;
    return this.ariaLabel || this.label || placeholder || t('upload.choose');
  }

  /** 选择与拖放区域使用的占位文案。 */
  get displayPlaceholder(): string {
    const placeholder = Array.isArray(this.placeholder) ? this.placeholder[0] : this.placeholder;
    return placeholder || '';
  }

  /** 拖放区域的主标题。 */
  get dropTitle(): string {
    return this.displayPlaceholder || t('upload.dropTitle');
  }

  /** 当前需要展示的辅助或错误文案。 */
  get messageText(): string {
    if (this.hideHint) return '';
    return this.error ? (this.errorMessage || this.hint || '') : (this.hint || '');
  }

  /** 只将适用于文件输入的 ARIA 属性透传，不覆盖原生 input 的隐式角色。 */
  get inputAriaAttrs(): Record<string, string | null> {
    return {
      'aria-label': this.inputLabel,
      'aria-describedby': this.messageText ? this.messageId : (this.ariaDescribedby || null),
      'aria-disabled': this.disabled || this.readonly ? 'true' : null,
      'aria-invalid': this.error ? 'true' : null,
      'aria-required': this.required ? 'true' : null,
      'aria-readonly': this.readonly ? 'true' : null,
      'aria-busy': this.ariaBusy || null,
    };
  }

  //////////////////////////////////// lifecycles
  render(): Template {
    return h`
      <div part="root" class="ce-upload" ${classes({
        'is-disabled': this.disabled,
        'is-readonly': this.readonly,
        'ce-upload-error': this.error,
        'has-dropzone': this.drag
      })}>
        ${ifTrue(!isEmpty(this.label), () => h`
          <label part="label" class="ce-upload-label" for="${this.inputId}">
            <b class="ce-upload-required" ${show(this.required)} aria-hidden="true">*</b>${this.label}
          </label>
        `)}
        <div part="control" class="ce-upload-control">
          <input
            part="input"
            ref="${this.inputRef}"
            id="${this.inputId}"
            class="ce-upload-input"
            type="file"
            accept="${this.accept}"
            ?multiple="${this.multiple}"
            ?disabled="${this.disabled}"
            ${bind(this.inputAriaAttrs)}
            @click="${this.onInputClick}"
            @change="${this.onInputChange}"
          />
          <div part="trigger" class="ce-upload-trigger" @click="${this.onTriggerClick}" ${show(!this.drag || !isEmpty(this.slots.trigger))}>
            <slot name="trigger"></slot>
            <ce-button
              part="trigger-button"
              class="ce-upload-trigger-button"
              size="${this.size}"
              ?disabled="${this.disabled || this.readonly}"
              ${show(isEmpty(this.slots.trigger))}
            >
              <ce-icon slot="prepend" .svg="${CloudUp}" aria-hidden="true"></ce-icon>
              ${this.displayPlaceholder || t('upload.choose')}
            </ce-button>
          </div>
          ${ifTrue(this.drag, () => h`
            <button
              part="dropzone"
              class="ce-upload-dropzone"
              type="button"
              ?disabled="${this.disabled || this.readonly}"
              ${classes({ 'is-dragging': this.dragging })}
              @click="${this.onTriggerClick}"
              @dragover="${this.onDragOver}"
              @dragleave="${this.onDragLeave}"
              @drop="${this.onDrop}"
            >
              <ce-icon class="ce-upload-dropzone-icon" .svg="${CloudUp}" aria-hidden="true"></ce-icon>
              <span class="ce-upload-dropzone-copy">
                <span class="ce-upload-dropzone-title">${this.dropTitle}</span>
                <span class="ce-upload-dropzone-hint">${t('upload.dropHint')}</span>
              </span>
            </button>
          `)}
          ${ifTrue(this.clearable && !isEmpty(this.__files) && !this.disabled && !this.readonly, () => h`
            <button part="clear" class="ce-upload-clear" type="button" aria-label="${t('upload.clearFiles')}" @click="${this.onClearClick}">
              <ce-icon .svg="${TrashCan}" aria-hidden="true"></ce-icon>
            </button>
          `)}
        </div>
        <ul part="list" class="ce-upload-list" aria-label="${this.inputLabel}">
          ${forEach(this.__files, (file: UploadFile) => String(file.id), (file: UploadFile) => h`
            <li
              part="item"
              class="ce-upload-item"
              data-file-id="${file.id}"
              ${classes({
                'is-uploading': file.status === 'uploading',
                'is-success': file.status === 'success',
                'is-error': file.status === 'error'
              })}
            >
              ${ifTrue(!this.slotHooks.item, () => h`
                <div part="item-default" class="ce-upload-item-default">
                  <ce-icon part="item-icon" class="ce-upload-item-icon" .svg="${this.fileIcon(file)}" aria-hidden="true"></ce-icon>
                  <div class="ce-upload-item-body">
                    <div class="ce-upload-item-main">
                      <span part="name" class="ce-upload-name" title="${file.name}">${file.name}</span>
                      <span part="size" class="ce-upload-size">${formatSize(file.size)}</span>
                    </div>
                    <div part="status" class="ce-upload-status" ${classes({ 'is-error': file.status === 'error' })}>
                      <span>${this.fileStatusText(file)}</span>
                      ${ifTrue(file.status === 'uploading', () => h`
                        <span class="ce-upload-progress-text">${normalizeProgress(file.progress ?? 0)}%</span>
                        <div
                          part="progress"
                          class="ce-upload-progress"
                          role="progressbar"
                          aria-label="${this.progressLabel(file)}"
                          aria-valuemin="0"
                          aria-valuemax="100"
                          aria-valuenow="${normalizeProgress(file.progress ?? 0)}"
                        >
                          <div part="progress-value" class="ce-upload-progress-value" style="width: ${normalizeProgress(file.progress ?? 0)}%"></div>
                        </div>
                      `)}
                    </div>
                  </div>
                </div>
              `)}
              ${ifTrue(!!this.slotHooks.item, () => h`
                <div part="item-custom" class="ce-upload-item-custom">${html(this.customItemHTML(file))}</div>
              `)}
              ${ifTrue(this.removable, () => h`
                <button
                  part="remove"
                  class="ce-upload-remove"
                  type="button"
                  aria-label="${t('upload.removeFile', { name: file.name })}"
                  ?disabled="${this.disabled || this.readonly}"
                  @click="${() => this.removeFile(file.id)}"
                >
                  <ce-icon .svg="${TrashCan}" aria-hidden="true"></ce-icon>
                </button>
              `)}
            </li>
          `)}
        </ul>
        <div part="message" id="${this.messageId}" class="ce-upload-message" ${classes({ 'is-error': this.error })} ${show(!isEmpty(this.messageText))}>
          ${this.messageText}
        </div>
        <div part="append" class="ce-upload-append"><slot name="append"></slot></div>
      </div>
    `;
  }

  //////////////////////////////////// methods
  /** 编译并序列化使用方的 item({file}) 插槽模板。 */
  customItemHTML(file: UploadFile): string {
    const fn = this.slotHooks.item
    return fn ? nodesToHTML(this.getSubViewNodes(fn, { file })) : ''
  }

  /** 获取进度条的可访问名称。 */
  progressLabel(file: UploadFile): string {
    return `${file.name} ${t('upload.progress')}`
  }

  /** 获取状态对应的静态图标。 */
  fileIcon(file: UploadFile) {
    switch (file.status) {
      case 'uploading': return CloudUp;
      case 'success': return CheckCircle;
      case 'error': return ExclamationCircle;
      default: return ExportFile;
    }
  }

  /** 获取状态对应的可读文本。 */
  fileStatusText(file: UploadFile): string {
    switch (file.status) {
      case 'uploading': return t('upload.uploading');
      case 'success': return t('upload.success');
      case 'error': return file.errorMessage || t('upload.error');
      default: return t('upload.selected');
    }
  }

  /** 列表主动变更的统一入口：先写 model，再显式发送模型与变更事件。 */
  private commitValue(value: UploadFile[]) {
    this.updateProps({ value });
    // watcher 在 flush 时执行；主动变更必须同步镜像，保证事件监听器内 getFiles()
    // 以及连续的 setFileStatus/removeFile 都读取最新列表。
    this.__files = value;
    this.emit('update:value', { value });
    this.emit('change', { files: value, value });
  }

  /** 解析 accept 为扩展名与 MIME 匹配规则。 */
  private acceptRules(): string[] {
    return this.accept.split(',').map(rule => rule.trim().toLowerCase()).filter(Boolean);
  }

  /** 同时按扩展名和 MIME 类型校验文件。 */
  private matchesAccept(file: File): boolean {
    const rules = this.acceptRules();
    if (isEmpty(rules)) return true;
    const name = file.name.toLowerCase();
    const mime = (file.type || '').toLowerCase();
    return rules.some(rule => {
      if (rule.startsWith('.')) return name.endsWith(rule);
      if (rule === '*/*') return true;
      if (rule.endsWith('/*')) return mime.startsWith(rule.slice(0, -1));
      return rule.includes('/') && mime === rule;
    });
  }

  /** 校验并追加一批原生文件；无合法文件时不改变值。 */
  private addFiles(files: File[]) {
    if (this.disabled || this.readonly || isEmpty(files)) return;

    const candidates = this.multiple ? files : files.slice(0, 1);
    if (!this.multiple) {
      files.slice(1).forEach(file => this.emit('error', {
        code: 'multiple', file: this.toUploadFile(file), message: t('upload.error.multiple')
      }));
    }

    const added: UploadFile[] = [];
    files = candidates;
    for (const file of files) {
      const entry = this.toUploadFile(file);
      if (!this.matchesAccept(file)) {
        this.emit('error', { code: 'accept', file: entry, message: t('upload.error.accept') });
        continue;
      }
      if (this.maxSize > 0 && file.size > this.maxSize) {
        this.emit('error', { code: 'size', file: entry, message: t('upload.error.size', { max: this.maxSize }) });
        continue;
      }
      const count = this.multiple ? this.__files.length + added.length : added.length
      if (this.maxCount > 0 && count >= this.maxCount) {
        this.emit('error', { code: 'count', file: entry, message: t('upload.error.count', { max: this.maxCount }) });
        continue;
      }
      added.push(entry);
    }

    if (isEmpty(added)) return;
    const value = this.multiple ? [...this.__files, ...added] : added;
    this.commitValue(value);
    this.emit('select', { files: added, value });
  }

  /** 将原生文件转换为不带网络状态的本地条目。 */
  private toUploadFile(file: File): UploadFile {
    return {
      id: createFileId(),
      name: file.name,
      size: file.size,
      type: file.type,
      file,
      status: 'selected'
    };
  }

  /** 原生 input change：读取文件后总是重置 input.value，允许再次选择同一文件。 */
  onInputChange(event: Event) {
    event.stopPropagation();
    // 原生事件在框架里走 renderRoot 委托，currentTarget 是 shadow root 而非
    // input 本身，读 currentTarget.files 恒为空 ⇒ 选完文件列表不更新。用 ref 取。
    const input = this.inputRef.current ?? (event.target as HTMLInputElement);
    try {
      if (this.disabled || this.readonly) return;
      this.addFiles(Array.from(input.files || []));
    } finally {
      input.value = '';
    }
  }

  /** 阻止只读或禁用状态的原生文件框通过键盘打开选择器。 */
  onInputClick(event: Event) {
    if (this.disabled || this.readonly) event.preventDefault()
  }

  /** 默认或自定义 trigger 共用原生文件选择器。 */
  onTriggerClick(event: Event) {
    if (this.disabled || this.readonly) {
      event.preventDefault();
      return;
    }
    this.inputRef.current?.click();
  }

  /** 允许放置，并给出复制反馈。 */
  onDragOver(event: DragEvent) {
    if (!this.drag) return;
    event.preventDefault();
    if (this.disabled || this.readonly) return;
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    this.dragging = true;
  }

  /** 离开拖放区域时移除反馈。 */
  onDragLeave(event: DragEvent) {
    if (!this.drag) return;
    event.preventDefault();
    const related = event.relatedTarget as Node | null;
    // 委托后 currentTarget 是 shadowRoot；用事件源判断 related 是否仍在拖放区内
    const zone = event.target as Node | null;
    if (related && zone && zone.contains(related)) return;
    this.dragging = false;
  }

  /** 拖放与原生选择共享校验、追加和事件链路。 */
  onDrop(event: DragEvent) {
    if (!this.drag) return;
    event.preventDefault();
    this.dragging = false;
    if (this.disabled || this.readonly) return;
    this.addFiles(Array.from(event.dataTransfer?.files || []));
  }

  /** 更新指定文件的状态；宿主网络回调可独立于 disabled/readonly 调用。 */
  setFileStatus(id: string, status: UploadStatus, progress?: number, errorMessage?: string): boolean {
    const index = this.__files.findIndex(file => file.id === id);
    if (index < 0) return false;
    const current = this.__files[index];
    const next: UploadFile = { ...current, status };
    if (progress !== undefined) next.progress = normalizeProgress(progress);
    if (errorMessage !== undefined) next.errorMessage = errorMessage;
    else if (status !== 'error') delete next.errorMessage;
    const value = this.__files.map((file, i) => i === index ? next : file);
    this.commitValue(value);
    return true;
  }

  /** 移除指定文件；禁用或只读时保持不变。 */
  removeFile(id: string): boolean {
    if (this.disabled || this.readonly) return false;
    const file = this.__files.find(item => item.id === id);
    if (!file) return false;
    const value = this.__files.filter(item => item.id !== id);
    this.commitValue(value);
    this.emit('remove', { file, value });
    return true;
  }

  /** 清空全部文件，并依次发送 update:value、change、clear。 */
  clear(): void {
    if (this.disabled || this.readonly) return
    const value: UploadFile[] = [];
    this.commitValue(value);
    this.emit('clear', { value });
  }

  /** 返回列表结构副本，避免宿主意外 push/splice 修改组件内部数组。 */
  getFiles(): UploadFile[] {
    return [...this.__files];
  }

  /** 继承 clearable 的点击入口。 */
  onClearClick(event: Event) {
    event.stopPropagation();
    this.clear();
  }
}
