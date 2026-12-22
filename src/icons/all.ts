/**
 * 全量图标注册入口
 *
 * 引入本模块会把内置的全部图标注册进注册表，使 <ce-icon svg="c-svg-xxx">
 * 之类的字符串引用开箱可用。代价是全部图标都会进入产物。
 *
 *   import 'compelem-ui/icons/all'
 *
 * @author holyhigh2
 */
import { IconMap } from "./icons";
import { registerIcons } from "./registry";

registerIcons(IconMap);
