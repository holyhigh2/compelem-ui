import { closest, get, isObject } from "myfx";

import { prop } from "compelem";
import { AriaElem } from "../../base/AriaElem";
import { Form } from "./Form";
import { FormItem } from "./FormItem";
/**
 * 表单控件基类
 * 提供控件与表单交互的通用接口
 * @attrs
 *  disabled {boolean} 是否禁用
 *  readonly {boolean} 是否只读
 *  plaintext {boolean} 是否显示明文
 *  round {boolean} 是否圆角
 *  appearance {string} 外观，default/subtle/subtle-invert/outlined/flat/pale/text
 *  size {string} 尺寸，lg, md, sm, xs
 *  name {string} 属性名词，匹配formModel的key，支持作用域链
 *  error {boolean} 校验失败态，由 FormItem 下发
 *  errorMessage {string} 校验失败文案，为空时显示 FormItem 的规则文案
 *  hint {string} 控件下方的辅助提示文案
 *  hideHint {boolean} 隐藏辅助提示
 *  color {string} 控件主色，任意合法CSS颜色或内置命名色 info/success/warning/error/text
 * 
 * @author holyhigh2
 */
export abstract class FormControl extends AriaElem {
  /** 表单关联：让宿主参与原生 <form> 的 FormData / requestSubmit / fieldset disabled */
  static formAssociated = true

  @prop plaintext = false;

  @prop error = false;
  @prop({ type: String }) errorMessage: string | undefined

  @prop({ type: String })
  hint!: string;
  @prop hideHint = false

  @prop({ type: String })
  name!: string;
  abstract value: any;

  /** 表单重置时使用的空值；数组/路径型控件应覆写为 null 或新的空数组。 */
  get emptyValue(): any {
    return '';
  }

  form!: Form;
  formItem!: FormItem;
  /** change 监听只挂一次：本组件会随 Overlay/Dialog 搬家而断开重连 */
  #changeListenerAttached = false;
  /** 首次连接时的值快照，供 formResetCallback 复位 */
  #defaults: { value: any; checked?: boolean } | undefined;

  /////////////////////////////////// FACE（表单关联）
  /** 参与原生表单提交的值；复合控件可覆写（如 checkbox 未选中时不提交） */
  get formValue(): any {
    return this.value;
  }

  propsReady(props: Record<string, any>): void {
    super.propsReady(props);
    this.#defaults ??= { value: this.value, checked: (this as any).checked };
    this.__syncFormValue();
  }

  updateProps(props: Record<string, any>, force = false) {
    super.updateProps(props, force);
    if ('value' in props || 'checked' in props) this.__syncFormValue();
  }

  /** 把当前值同步给 ElementInternals（未 opt-in FACE 时为 undefined，调用是安全的） */
  __syncFormValue(): void {
    const internals = this.internals;
    // 某些环境（如 jsdom）有 attachInternals 但没实现 setFormValue
    if (!internals || typeof internals.setFormValue !== 'function') return;
    this.__applyFormValue(internals, this.formValue);
  }

  __applyFormValue(internals: ElementInternals, value: any): void {
    if (value === undefined || value === null || value === '') {
      internals.setFormValue(null);
      return;
    }
    if (Array.isArray(value)) {
      const formData = new FormData();
      const name = this.name || '';
      for (const item of value) {
        if (item === undefined || item === null || item === '') continue;
        formData.append(name, this.__toFormDataValue(item));
      }
      internals.setFormValue(formData);
      return;
    }
    if (typeof value === 'boolean') {
      internals.setFormValue(value ? this.name || 'on' : null);
      return;
    }
    internals.setFormValue(this.__toFormDataValue(value));
  }

  /** setFormValue 只接受 File/string，Blob 需要补上文件名 */
  __toFormDataValue(value: any): string | File {
    if (value instanceof File) return value;
    if (value instanceof Blob) return new File([value], this.name || 'file');
    return String(value);
  }

  formDisabledCallback(disabled: boolean): void {
    this.updateProps({ disabled });
  }

  formResetCallback(): void {
    const defaults = this.#defaults;
    if (!defaults) return;
    this.updateProps({ value: defaults.value, checked: defaults.checked });
  }

  formStateRestoreCallback(state: any): void {
    this.updateProps({ value: state });
  }

  /////////////////////////////////// watches

  connectedCallback(): void {
    super.connectedCallback();

    let parentFormControl = closest(this.parentComponent!, (node) => node instanceof FormControl, "parentComponent")
    if (parentFormControl) {
      return;
    }
    // Overlay/Dialog 会把内容搬出原父链再重连，此时 closest 解析不到 form/formItem。
    // 首次解析成功后即固定，重连不再覆盖（否则模型同步与校验会静默失效）。
    if (this.form || this.formItem) {
      return;
    }

    this.form = closest(this.parentComponent!, (node) => node instanceof Form, "parentComponent")!
    this.formItem = closest(this.parentComponent!, (node) => node instanceof FormItem, "parentComponent")!
    if (this.formItem) {
      this.formItem.control = this;
      if (this.form && isObject(this.form.formModel)) {
        const modelKey = this.name || get(this.formItem, 'prop', '');
        if (modelKey) {
          this.updateProps({ value: get(this.form.formModel, modelKey) });
        }
      }
    }
    if (!this.#changeListenerAttached) {
      this.#changeListenerAttached = true;
      let that = this;
      //监控change
      this.addEventListener('change', (e: Event) => {
        let control = e.target as FormControl;
        // 用户交互路径：把最终值同步给原生表单（checkbox/radio 等不一定走 updateProps）
        control.__syncFormValue?.();
        if (that.form) {
          that.form._setChange(control.name || get(control.formItem, 'prop'), control.value, e)
        }
      })
    }
  }
  mounted(): void {
  }

  /**
   * 桥接：compelem 的 emit 默认走 wrapper 模板事件系统，DOM 层 addEventListener
   * 收不到组件事件。FormControl 内部机制（FormItem 校验触发、Form model 同步）
   * 依赖 DOM change 事件，故在 emit('change') 时同步派发一次 DOM change。
   * focus/blur 同理，Overlay 等组件需要通过 DOM 事件监听触发元素的焦点变化。
   *
   * 桥接事件**不带 detail**：它与原生 input 的 change 一样只表示"发生了变化"，
   * 消费方用 `if (e.detail)` 区分组件事件与桥接/原生事件。载荷只走组件事件通道。
   */
  emit(evName: string, arg?: Record<string, any>, event?: Event) {
    // FACE：change 走最终状态；update:value 直接采用事件载荷（Slider 等只发 update:value）
    if (evName === 'change' || evName === 'update:value') {
      this.__syncFormValueFromEmit(evName, arg)
    }
    // 带 emit-native 时 super.emit 已经派发同名原生 CustomEvent（带 detail），
    // 再桥接一次会让 DOM 层收到两遍 change/focus/blur（表单校验会跑两次）
    if (!this.hasAttribute('emit-native') && (evName === 'change' || evName === 'focus' || evName === 'blur')) {
      this.dispatchEvent(new CustomEvent(evName, { bubbles: true, composed: false }))
    }
    super.emit(evName, arg, event);
  }

  __syncFormValueFromEmit(evName: string, arg?: Record<string, any>): void {
    const internals = this.internals;
    if (!internals || typeof internals.setFormValue !== 'function') return;
    if (evName === 'update:value' && arg && 'value' in arg) {
      this.__applyFormValue(internals, arg.value);
    } else {
      this.__syncFormValue();
    }
  }

  //////////////////////////////////// methods
  //变更显示状态：默认实现为设置同名 prop（disabled/readonly/plaintext），
  //控件如需自定义视觉行为可覆写
  changeDisplay(stateName: string, enabled: boolean): void {
    (this as any)[stateName] = enabled;
  }
}