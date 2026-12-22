/**
 * 内置图标库聚合入口
 *
 * 具名导出全部图标工厂与 IconMap；加载本入口会注册全部内置图标。
 * 组件内部与按需场景应直接引入 ./defs/<Name>，避免带入全量图标。
 *
 * @author holyhigh2
 */
import type { IconFactory } from "./registry";

import { Compelem } from "./defs/Compelem";
import { Close } from "./defs/Close";
import { CloseLine } from "./defs/CloseLine";
import { Check } from "./defs/Check";
import { CheckCircle } from "./defs/CheckCircle";
import { CheckCircleDuo } from "./defs/CheckCircleDuo";
import { CheckCircleFill } from "./defs/CheckCircleFill";
import { CheckSquareSolid } from "./defs/CheckSquareSolid";
import { ChevronUp } from "./defs/ChevronUp";
import { ChevronDown } from "./defs/ChevronDown";
import { ChevronLeft } from "./defs/ChevronLeft";
import { ChevronRight } from "./defs/ChevronRight";
import { ExpandVertical } from "./defs/ExpandVertical";
import { Loading } from "./defs/Loading";
import { Info } from "./defs/Info";
import { ExclamationCircle } from "./defs/ExclamationCircle";
import { ExclamationCircleDuo } from "./defs/ExclamationCircleDuo";
import { ExclamationCircleFill } from "./defs/ExclamationCircleFill";
import { ExclamationTri } from "./defs/ExclamationTri";
import { ExclamationTriDuo } from "./defs/ExclamationTriDuo";
import { ExclamationTriFill } from "./defs/ExclamationTriFill";
import { TimesCircle } from "./defs/TimesCircle";
import { Times } from "./defs/Times";
import { TimesCircleDuo } from "./defs/TimesCircleDuo";
import { InfoFill } from "./defs/InfoFill";
import { TimesCircleFill } from "./defs/TimesCircleFill";
import { Pencil } from "./defs/Pencil";
import { Date } from "./defs/Date";
import { Search } from "./defs/Search";
import { Question } from "./defs/Question";
import { QuestionDuo } from "./defs/QuestionDuo";
import { QuestionFill } from "./defs/QuestionFill";
import { Move } from "./defs/Move";
import { Drag } from "./defs/Drag";
import { CaretUp } from "./defs/CaretUp";
import { CaretDown } from "./defs/CaretDown";
import { CaretLeft } from "./defs/CaretLeft";
import { CaretRight } from "./defs/CaretRight";
import { MoveIn } from "./defs/MoveIn";
import { AvatarDefault } from "./defs/AvatarDefault";
import { Gears } from "./defs/Gears";
import { Gear } from "./defs/Gear";
import { Nut } from "./defs/Nut";
import { Protocol } from "./defs/Protocol";
import { Collection } from "./defs/Collection";
import { Branch } from "./defs/Branch";
import { Home } from "./defs/Home";
import { Signout } from "./defs/Signout";
import { CloudUpDuo } from "./defs/CloudUpDuo";
import { CloudUp } from "./defs/CloudUp";
import { CloudDownDuo } from "./defs/CloudDownDuo";
import { CloudDown } from "./defs/CloudDown";
import { Burger } from "./defs/Burger";
import { ExportFile } from "./defs/ExportFile";
import { DataBoolean } from "./defs/DataBoolean";
import { TrashCan } from "./defs/TrashCan";
import { Plus } from "./defs/Plus";
import { Hash } from "./defs/Hash";
import { Retry } from "./defs/Retry";
import { LockClosed } from "./defs/LockClosed";
import { LockOpened } from "./defs/LockOpened";
import { Link } from "./defs/Link";
import { FilterList } from "./defs/FilterList";
import { FilterListLight } from "./defs/FilterListLight";
import { Filter } from "./defs/Filter";
import { TrendDown } from "./defs/TrendDown";
import { TrendUp } from "./defs/TrendUp";
import { TrendLineUp } from "./defs/TrendLineUp";
import { TrendLineDown } from "./defs/TrendLineDown";
import { EyeClosed } from "./defs/EyeClosed";
import { EyeOpened } from "./defs/EyeOpened";
import { Play } from "./defs/Play";
import { Pin } from "./defs/Pin";
import { PinFill } from "./defs/PinFill";
import { StatsColumn } from "./defs/StatsColumn";
import { SortDown } from "./defs/SortDown";
import { SortUp } from "./defs/SortUp";
import { Sort } from "./defs/Sort";
import { Swap } from "./defs/Swap";
import { ArrowUp } from "./defs/ArrowUp";
import { ArrowDown } from "./defs/ArrowDown";
import { ArrowUpSolid } from "./defs/ArrowUpSolid";
import { ArrowDownSolid } from "./defs/ArrowDownSolid";
import { ExpandDiagonal } from "./defs/ExpandDiagonal";
import { ShrinkDiagonal } from "./defs/ShrinkDiagonal";
import { Expand } from "./defs/Expand";
import { Shrink } from "./defs/Shrink";
import { OpenInWindow } from "./defs/OpenInWindow";
import { OpenNewWindow } from "./defs/OpenNewWindow";
import { WindowMin } from "./defs/WindowMin";
import { WindowMax } from "./defs/WindowMax";
import { Enlarge } from "./defs/Enlarge";
import { Reduce } from "./defs/Reduce";
import { EllipsisH } from "./defs/EllipsisH";
import { EllipsisV } from "./defs/EllipsisV";
import { SectionDivider } from "./defs/SectionDivider";
import { Group } from "./defs/Group";
import { RowHeight } from "./defs/RowHeight";
import { RowHeightL } from "./defs/RowHeightL";
import { RowHeightM } from "./defs/RowHeightM";
import { RowHeightS } from "./defs/RowHeightS";
import { DragVertical } from "./defs/DragVertical";
import { DragHorizontal } from "./defs/DragHorizontal";
import { Clock } from "./defs/Clock";
import { Calendar } from "./defs/Calendar";
import { BrushBroad } from "./defs/BrushBroad";
import { FillColor } from "./defs/FillColor";
import { AdjustH } from "./defs/AdjustH";
import { Sparkles } from "./defs/Sparkles";
import { AlignJustify } from "./defs/AlignJustify";
import { AlignLeftBlock } from "./defs/AlignLeftBlock";
import { AlignCenterBlock } from "./defs/AlignCenterBlock";
import { AlignRightBlock } from "./defs/AlignRightBlock";
import { AlignCenter } from "./defs/AlignCenter";
import { SidePeek } from "./defs/SidePeek";
import { ListUl } from "./defs/ListUl";
import { CopySelect } from "./defs/CopySelect";
import { CopySelectFill } from "./defs/CopySelectFill";
import { Paste } from "./defs/Paste";
import { SelectAllDuo } from "./defs/SelectAllDuo";
import { Select } from "./defs/Select";
import { DeleteRow } from "./defs/DeleteRow";
import { BlankRow } from "./defs/BlankRow";
import { ClearContent } from "./defs/ClearContent";
import { Database } from "./defs/Database";
import { Dataset } from "./defs/Dataset";
import { DatasetLinked } from "./defs/DatasetLinked";
import { Magnet } from "./defs/Magnet";
import { ZoomIn } from "./defs/ZoomIn";
import { ZoomOut } from "./defs/ZoomOut";
import { Rotate } from "./defs/Rotate";
import { Text } from "./defs/Text";

export {
  Compelem,
  Close,
  CloseLine,
  Check,
  CheckCircle,
  CheckCircleDuo,
  CheckCircleFill,
  CheckSquareSolid,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExpandVertical,
  Loading,
  Info,
  ExclamationCircle,
  ExclamationCircleDuo,
  ExclamationCircleFill,
  ExclamationTri,
  ExclamationTriDuo,
  ExclamationTriFill,
  TimesCircle,
  Times,
  TimesCircleDuo,
  InfoFill,
  TimesCircleFill,
  Pencil,
  Date,
  Search,
  Question,
  QuestionDuo,
  QuestionFill,
  Move,
  Drag,
  CaretUp,
  CaretDown,
  CaretLeft,
  CaretRight,
  MoveIn,
  AvatarDefault,
  Gears,
  Gear,
  Nut,
  Protocol,
  Collection,
  Branch,
  Home,
  Signout,
  CloudUpDuo,
  CloudUp,
  CloudDownDuo,
  CloudDown,
  Burger,
  ExportFile,
  DataBoolean,
  TrashCan,
  Plus,
  Hash,
  Retry,
  LockClosed,
  LockOpened,
  Link,
  FilterList,
  FilterListLight,
  Filter,
  TrendDown,
  TrendUp,
  TrendLineUp,
  TrendLineDown,
  EyeClosed,
  EyeOpened,
  Play,
  Pin,
  PinFill,
  StatsColumn,
  SortDown,
  SortUp,
  Sort,
  Swap,
  ArrowUp,
  ArrowDown,
  ArrowUpSolid,
  ArrowDownSolid,
  ExpandDiagonal,
  ShrinkDiagonal,
  Expand,
  Shrink,
  OpenInWindow,
  OpenNewWindow,
  WindowMin,
  WindowMax,
  Enlarge,
  Reduce,
  EllipsisH,
  EllipsisV,
  SectionDivider,
  Group,
  RowHeight,
  RowHeightL,
  RowHeightM,
  RowHeightS,
  DragVertical,
  DragHorizontal,
  Clock,
  Calendar,
  BrushBroad,
  FillColor,
  AdjustH,
  Sparkles,
  AlignJustify,
  AlignLeftBlock,
  AlignCenterBlock,
  AlignRightBlock,
  AlignCenter,
  SidePeek,
  ListUl,
  CopySelect,
  CopySelectFill,
  Paste,
  SelectAllDuo,
  Select,
  DeleteRow,
  BlankRow,
  ClearContent,
  Database,
  Dataset,
  DatasetLinked,
  Magnet,
  ZoomIn,
  ZoomOut,
  Rotate,
  Text
};

export const IconMap: Record<string, IconFactory> = {
  Compelem, AdjustH, Sparkles, Dataset, DatasetLinked, Database,
  SidePeek, ListUl, Magnet, Text,
  AlignLeftBlock, AlignCenterBlock, AlignRightBlock, AlignJustify, AlignCenter,
  Close, CloseLine,
  ChevronUp, ChevronDown, ChevronLeft, ChevronRight, ExpandVertical,
  Loading,
  Check, CheckCircle, CheckCircleDuo, CheckCircleFill, CheckSquareSolid,
  Times, TimesCircle, TimesCircleDuo, TimesCircleFill,
  ExclamationCircle, ExclamationCircleDuo, ExclamationCircleFill, ExclamationTri, ExclamationTriDuo, ExclamationTriFill,
  Info, InfoFill,
  ArrowUp, ArrowDown, ArrowUpSolid, ArrowDownSolid,
  CaretUp, CaretDown, CaretLeft, CaretRight,
  Search, Date, Question, QuestionDuo, QuestionFill, Move, Drag, MoveIn,
  AvatarDefault,
  Gears, Gear, Nut,
  Protocol, Collection, Branch, Home, Link,
  Signout, CloudUp, CloudDown, CloudUpDuo, CloudDownDuo, Burger, ExportFile, DataBoolean,
  TrashCan, Plus, Hash, Retry,
  LockClosed, LockOpened,
  Filter, FilterList, FilterListLight,
  TrendDown, TrendUp, TrendLineDown, TrendLineUp,
  EyeClosed, EyeOpened, Play,
  Pin, PinFill, StatsColumn,
  SortDown, SortUp, Sort, Swap,
  SectionDivider, Group,
  RowHeight, RowHeightL, RowHeightM, RowHeightS,
  DragVertical, DragHorizontal, Clock, Calendar,
  Pencil, Enlarge, Reduce, ZoomIn, ZoomOut, Rotate,
  ExpandDiagonal, ShrinkDiagonal, Expand, Shrink,
  OpenInWindow, OpenNewWindow, WindowMax, WindowMin,
  EllipsisH, EllipsisV, BrushBroad, FillColor,
  CopySelect, CopySelectFill, Paste, SelectAllDuo, Select
}
