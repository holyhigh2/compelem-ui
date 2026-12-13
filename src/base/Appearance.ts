import { CompElem, prop, watch } from "compelem";
import { isNumeric, kebabCase } from "myfx";
import { IBordered } from "../interfaces/IBordered";
import { IColorable } from "../interfaces/IColorable";
import { ILoadable } from "../interfaces/ILoadable";
import { ColorHelper } from "../utils/color";
import { AppearanceSize, AppearanceSpace } from "../constants";
import { CONFIG_KEY, EMPTY_CONFIG } from "../config";

export const CONTROL_SIZE_TOKENS: Record<AppearanceSize, { font: string; height: string }> = {
    [AppearanceSize.XS]: { font: "var(--ce-font-xs)", height: "var(--ce-control-h-xs)" },
    [AppearanceSize.SM]: { font: "var(--ce-font-sm)", height: "var(--ce-control-h-sm)" },
    [AppearanceSize.MD]: { font: "var(--ce-font-md)", height: "var(--ce-control-h-md)" },
    [AppearanceSize.LG]: { font: "var(--ce-font-lg)", height: "var(--ce-control-h-lg)" },
    [AppearanceSize.XL]: { font: "var(--ce-font-xl)", height: "var(--ce-control-h-xl)" },
};

// 尺寸/间距词汇表已迁至 src/constants.ts（单一来源）；此处保留兼容导出，旧导入路径不变。
export { AppearanceSize, AppearanceSpace };

/**
 * 外观层：两个空的绝对定位层，供 `appearance.scss` 用 `::part(__underlay)` /
 * `::part(__overlay)` 做 hover / active 的着色与透明度过渡。
 *
 * 单点维护：子类在 render() 里写 `${html(APPEARANCE_LAYER)}`。改样式只动
 * `appearance.scss`（本来就是全仓单点）；改 markup / 新增 part 只动这一行。
 */
export const APPEARANCE_LAYER =
    '<div class="ce-appearance-underlay" part="__underlay"></div>' +
    '<div class="ce-appearance-overlay" part="__overlay"></div>';

/**
 * 外观基类提供组件外观基础属性
 * space —— 通过三种空间尺寸定义组件垂直方向的高度
 * size —— 定义不同尺寸的字体、边距
 */

/**
 * 默认外观类型
 * 可通过 [_appearance="xxx"]样式扩展其他外观
 */
export enum AppearanceType {
    //默认仅显示文字（鼠标悬浮后显示高透明度背景，同字体色）(激活时显示高透明度背景，优先使用--active-color，fallback使用--color)
    Subtle = 'subtle',
    //与Subtle相反
    SubtleInvert = 'subtle-invert',
    //无背景色，显示字体色边框（鼠标悬浮后显示高透明度背景，同字体色）(激活时显示高透明度背景，优先使用--active-color，fallback使用--color)
    Outlined = 'outlined',
    //深色背景，字体色为白色（鼠标悬浮后显示高透明度前景，白色）(激活时颜色变更，优先使用--active-color，fallback使用--color)
    Flat = 'flat',
    //高透明度背景，同字体色（鼠标悬浮后叠加显示高透明度前景，同字体色）(激活时颜色变更，优先使用--active-color，fallback使用--color)
    Pale = 'pale',
    //无背景色，整体不透明度60%（鼠标悬浮后不透明度为100%）(激活时显示高透明度背景，优先使用--active-color，fallback使用--color)
    Text = 'text',
    //无背景
    Default = 'default'
}

/**
 * 外观基类
 * 为多数可见组件提供外观参数及统一样式
 * 使用focus方式时，请确保元素可聚焦 
 * @author holyhigh2
 */
export class AppearanceElem extends CompElem implements ILoadable, IColorable, IBordered {
    @prop({ type: String })
    activeColor!: string;
    @prop space: string = AppearanceSpace.Default
    /**
     * 只读状态
     */
    @prop readonly: boolean = false;
    /**
     * 禁用状态
     */
    @prop disabled: boolean = false;
    /**
     * 加载中，用于显示加载状态
     */
    @prop loading: boolean = false;
    /**
     * 在不同组件中可能会表示字体/背景/边框等颜色，支持内置命名色如 'primary/success/...'，或其他合法CSS颜色格式
     * 会在组件host中产生 --color 变量
     */
    @prop({ type: String })
    color!: string;
    //尺寸，用于控制显示样式
    @prop({ type: [String] }) size: string = AppearanceSize.MD;
    /**
     * number 阴影程度px
     * string 命名程度 xs/sm/md/lg/xl
     */
    @prop({ type: [String] }) shadow: string = AppearanceSize.SM;
    //当该属性有效时，shadow会作为源样式，shadow2则作为hover、focus的目标样式
    @prop({ type: [String] })
    shadow2!: string;
    /**
     * number 边框宽度px
     * string 命名程度 xs/sm/md/lg/xl
     */
    @prop({ type: [String] }) border: string = AppearanceSize.SM;
    //同上
    @prop({ type: [String] })
    border2!: string;
    /**
     * number 圆角程度px
     * string 命名程度 xs/sm/md/lg/xl/pill/circle
     */
    @prop({ type: [String] }) round: string = AppearanceSize.MD;
    //同上
    @prop({ type: [String] })
    round2!: string;
    /**
     * boolean 开启/关闭阴影效果，默认always
     * string 显示方式，hover 鼠标浮动后显示 / focus 获得焦点时显示 / both hover及focus / always 始终显示(相当于true)
     */
    @prop({ type: [Boolean, String] }) shadowed: boolean | string = false;
    /**
     * boolean 开启/关闭边框显示，默认always
     * string 显示方式，hover 鼠标浮动后显示 / focus 获得焦点时显示 / both hover及focus / always 始终显示(相当于true)
     */
    @prop({ type: [Boolean, String] }) bordered: boolean | string = false;
    /**
     * boolean 开启/关闭边框圆角，默认always
     * string 显示方式，hover 鼠标浮动后显示 / focus 获得焦点时显示 / both hover及focus / always 始终显示(相当于true)
     */
    @prop({ type: [Boolean, String] }) rounded: boolean | string = false;
    //size
    @prop({ type: [Number, String] })
    width!: string | number;
    @prop({ type: [Number, String] })
    maxWidth!: string | number;
    @prop({ type: [Number, String] })
    minWidth!: string | number;
    @prop({ type: [Number, String] })
    height!: string | number;
    @prop({ type: [Number, String] })
    maxHeight!: string | number;
    @prop({ type: [Number, String] })
    minHeight!: string | number;
    //外观风格 
    @prop({ type: String }) appearance: string = AppearanceType.Default;

    //外观是否启用hover交互
    @prop({ type: Boolean }) hoverable = false;

    /** 全局配置（ce-config-provider），惰性解析，无提供者时为 EMPTY_CONFIG */
    #config = this.inject(CONFIG_KEY, EMPTY_CONFIG);

    /////////////////////////////////// lifecycle
    propsReady(props: Record<string, any>): void {
        super.propsReady(props);
        const cfg = this.#config.value;
        if (!cfg) return;
        // 提供者只作为默认值：显式传了不同的 size / 打开的 disabled 则不覆盖。
        // 注意框架初始化会把默认值反射成属性，不能用 hasAttribute 判断"是否显式设置"。
        if (cfg.size && props.size === AppearanceSize.MD) this.updateProps({ size: cfg.size });
        if (cfg.disabled && !props.disabled) this.updateProps({ disabled: true });
    }

    /////////////////////////////////// watches
    @watch("size", { immediate: true })
    __watchControlSize(nv: string) {
        const tokens = CONTROL_SIZE_TOKENS[nv as AppearanceSize] || CONTROL_SIZE_TOKENS[AppearanceSize.MD]
        this.style.setProperty('--ce-control-font-size', tokens.font)
        this.style.setProperty('--ce-control-height', tokens.height)
    }

    /**
     * 禁用衰减。
     *
     * 为什么不写在 `base/appearance.scss`：那张表的 `:host(...)` 规则并不保证进入
     * 组件的宿主样式表（实测 ce-button / ce-input 运行时都缺 `[appearance][disabled]`），
     * 而且 `opacity: var(--ce-disabled-opacity)` 在变量解析不到时会回落成初始值 1，
     * 表现成「禁用与正常一模一样」，且没有任何报错。
     *
     * 内联写在宿主上：所有 AppearanceElem 子类一次生效，不受宿主样式表合并影响；
     * 需要不同衰减程度的组件改 `--ce-disabled-opacity` 即可，不要另写 opacity。
     */
    @watch("disabled", { immediate: true })
    __watchDisabled(nv: boolean) {
        this.style.opacity = nv ? "var(--ce-disabled-opacity, 0.25)" : ""
        this.style.cursor = nv ? "not-allowed" : ""
    }
    @watch(["width", 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight'], { immediate: true })
    __watchWidth(nv: any, ov: any, sourceName: string) {
        let v = isNumeric(nv) ? nv + 'px' : nv;
        this.style.setProperty(kebabCase(sourceName), v);
    }

    static RoundSize: string[] = ['pill', 'circle']
    @watch(["shadow", 'round', 'border'], { immediate: true })
    __watchSRB(nv: any, ov: any, sourceName: string) {
        let v = nv
        if (Object.values(AppearanceSize).includes(nv) || AppearanceElem.RoundSize.includes(nv)) {
            v = sourceName === 'round' && nv === AppearanceSize.MD
                ? `var(--ce-role-radius, var(--ce-round-md))`
                : `var(--ce-${sourceName}-${nv})`
        }
        this.style.setProperty(`--${sourceName}-size`, v);
    }
    @watch(["shadow2", 'round2', 'border2'], { immediate: true })
    __watchSRB2(nv: any, ov: any, sourceName: string) {
        let v = nv
        let name = sourceName.replace(/2$/, '')
        if (!!v) {
            if (Object.values(AppearanceSize).includes(nv) || AppearanceElem.RoundSize.includes(nv)) {
                v = `var(--ce-${name}-${nv})`
            }
            this.style.setProperty(`--${name}-size2`, v);
        }
    }
    @watch("color", { immediate: true })
    __watchColor(nv: any, ov: any) {
        if (nv === ov && nv === undefined) return
        ColorHelper.setColor(nv, this.style, `--color`)
    }
    @watch("activeColor", { immediate: true })
    __watchActiveColor(nv: any, ov: any, sourceName: string) {
        ColorHelper.setColor(nv, this.style, '--active-color')
    }
    get renderEl() {
        return this.renderRoot
    }
}