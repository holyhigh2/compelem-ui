import { prop } from "compelem";
import { isBlank, isNumber } from "myfx";

import { ControlBox } from "../../../base/ControlBox";
/**
 * 输入框基类，提供input常用参数
 *
 * @author holyhigh2
 */
export abstract class BaseInput extends ControlBox {
  //////////////////////////////////// props
  @prop({ type: [Number, String] }) maxlength: string | number = NaN;
  @prop({ type: [Number, String] }) minlength: string | number = NaN;
  @prop({ type: [Number, String] }) max: string | number = NaN;
  @prop({ type: [Number, String] }) min: string | number = NaN;

  protected get __maxlengthAttr(): string | number | null {
    return isBlank(this.maxlength) || (isNumber(this.maxlength) && isNaN(this.maxlength)) ? null : this.maxlength;
  }
  protected get __minlengthAttr(): string | number | null {
    return isBlank(this.minlength) || (isNumber(this.minlength) && isNaN(this.minlength)) ? null : this.minlength;
  }
  /**
   * 原生 `min` / `max` 的属性值。
   *
   * 这两个 prop 一直存在，但 Input 没把它透传到原生元素（只有 ce-input-number 用了）——
   * 日期区间控件需要它来约束可选范围（`type="date"` 时原生日期面板会禁用越界日）。
   * 默认 `NaN` 表示"没配"，返回 null 让模板不输出该属性。
   */
  protected get __maxAttr(): string | number | null {
    return isBlank(this.max) || (isNumber(this.max) && isNaN(this.max)) ? null : this.max;
  }
  protected get __minAttr(): string | number | null {
    return isBlank(this.min) || (isNumber(this.min) && isNaN(this.min)) ? null : this.min;
  }
}
