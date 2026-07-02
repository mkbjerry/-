// 四等水准测量类型定义

// 测站数据
export interface Station {
  id: number;
  // 后尺读数
  backUpper: number;      // 后尺上丝
  backLower: number;      // 后尺下丝
  backBlack: number;      // 后尺黑面读数
  backRed: number;        // 后尺红面读数
  // 前尺读数
  frontUpper: number;     // 前尺上丝
  frontLower: number;     // 前尺下丝
  frontBlack: number;     // 前尺黑面读数
  frontRed: number;       // 前尺红面读数
  // 计算值
  backDistance: number;   // 后视距
  frontDistance: number;  // 前视距
  distanceDiff: number;   // 视距差
  cumulativeDistance: number; // 累积视距差
  kBlackRed: number;      // K+黑-红
  heightDiff: number;     // 高差中数
  // 测点信息
  fromPoint: string;      // 起点
  toPoint: string;        // 终点
  direction: 'forward' | 'backward'; // 测向
}

// 测点
export interface Point {
  name: string;           // 点号
  elevation: number;      // 高程
  distance: number;       // 距上一点距离
  cumulativeDistance: number; // 累积距离
}

// 水准路线
export interface LevelingRoute {
  startPoint: Point;      // 起点
  targetPoints: Point[];  // 目标点数组
  endPoint: Point;        // 终点（闭合到起点）
  totalDistance: number;  // 总距离
}

// 测量记录
export interface MeasurementRecord {
  projectName: string;    // 工程名称
  contractor: string;     // 承包单位
  supervisor: string;     // 监理单位
  section: string;        // 施工标段
  instrumentNo: string;   // 仪器编号
  date: string;           // 测量日期
  weather: string;        // 天气
  recorder: string;       // 记录者
  inspector: string;      // 检查者
  stations: Station[];    // 测站数据
  points: Point[];        // 测点数据（含计算后高程）
  adjustment: AdjustmentResult; // 平差结果
}

// 平差结果
export interface AdjustmentResult {
  closureError: number;   // 闭合差
  allowableError: number; // 容许闭合差
  isQualified: boolean;   // 是否合格
  correctedStations: Station[]; // 平差后的测站
  adjustedPoints: Point[]; // 平差后的点
}

// 四等水准测量限差标准
export const LEVELING_LIMITS = {
  // 视距长度限制（米）
  maxSightDistance: 100,
  // 前后视距差限制（米）
  maxDistanceDiff: 5,
  // 累积视距差限制（米）
  maxCumulativeDiff: 10,
  // 黑红面读数差限制（毫米）
  maxReadingDiff: 3,
  // 黑红面高差之差限制（毫米）
  maxHeightDiff: 5,
  // 闭合差限制（毫米）- 平地: ±20√L，山地: ±6√n
  closureErrorFlat: (L: number) => 20 * Math.sqrt(L), // L为公里数
  closureErrorMountain: (n: number) => 6 * Math.sqrt(n), // n为测站数
};

// 水准尺常数 K值（通常黑面从0开始，红面从4687或4787开始）
export const ROD_CONSTANTS = {
  blackStart: 0,
  redStartA: 4687,  // 一对水准尺中的一根
  redStartB: 4787,  // 另一根
};
