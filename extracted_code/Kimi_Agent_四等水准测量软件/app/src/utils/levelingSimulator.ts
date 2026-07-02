import type { 
  Station, 
  Point, 
  LevelingRoute, 
  MeasurementRecord, 
  AdjustmentResult
} from '@/types/leveling';
import { LEVELING_LIMITS, ROD_CONSTANTS } from '@/types/leveling';

// 生成整数随机数
function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// 生成带小数的随机数
function randomFloat(min: number, max: number, decimals: number = 1): number {
  const value = Math.random() * (max - min) + min;
  return Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals);
}

// 四舍五入到指定小数位
function round(value: number, decimals: number): number {
  return Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals);
}

// 计算避免读数负数所需的最少测站数
export function calculateMinStations(heightDiff: number): number {
  // 水准尺读数范围：最小 0.5m，最大 2.8m
  // 最大允许高差 = 2.8 - 0.5 = 2.3m
  const maxHeightDiffPerStation = 2.3; // 每站最大高差
  return Math.ceil(Math.abs(heightDiff) / maxHeightDiffPerStation);
}

// 测段需要增加的转点信息
export interface StationRequirement {
  fromPoint: { name: string; elevation: number };
  toPoint: { name: string; elevation: number; distance: number };
  index: number; // 在points数组中的插入位置
  currentHeightDiff: number;
  requiredStations: number; // 需要的测站数（由高差决定）
  requiredByDistance: number; // 需要的测站数（由距离决定，视距≤100m，所以两点距离≤200m）
  needAdd: number; // 需要增加的转点数
  reason: string; // 需要增加转点的原因
}

// 分析所有测段，返回需要增加转点的测段列表
export function analyzeStationRequirements(
  startPoint: { name: string; elevation: number },
  points: { name: string; distance: number; elevation: number }[]
): StationRequirement[] {
  const requirements: StationRequirement[] = [];
  
  // 构建完整点序列
  const allPoints = [startPoint, ...points];
  
  for (let i = 0; i < allPoints.length - 1; i++) {
    const fromPoint = allPoints[i];
    const toPoint = allPoints[i + 1] as { name: string; elevation: number; distance: number };
    
    const heightDiff = toPoint.elevation - fromPoint.elevation;
    const distance = toPoint.distance;
    
    // 由高差决定的测站数（每站最大高差2.3m）
    const requiredByHeightDiff = calculateMinStations(heightDiff);
    
    // 由距离决定的测站数（四等水准视距≤100m，所以两点距离≤200m）
    const requiredByDistance = Math.max(1, Math.ceil(distance / 200));
    
    // 取两者最大值
    const requiredStations = Math.max(requiredByHeightDiff, requiredByDistance);
    
    // 如果需要的测站数大于1，说明需要增加转点
    if (requiredStations > 1) {
      let reason = '';
      if (requiredByHeightDiff > 1 && requiredByDistance > 1) {
        reason = `高差${heightDiff.toFixed(2)}m过大且距离${distance}m过长`;
      } else if (requiredByHeightDiff > 1) {
        reason = `高差${heightDiff.toFixed(2)}m过大`;
      } else {
        reason = `距离${distance}m过长（视距≤100m）`;
      }
      
      requirements.push({
        fromPoint,
        toPoint,
        index: i, // 插入位置
        currentHeightDiff: heightDiff,
        requiredStations,
        requiredByDistance,
        needAdd: requiredStations - 1,
        reason,
      });
    }
  }
  
  return requirements;
}

// 生成符合四等水准标准的测站数据
// 四等水准测量原理：
// - 上丝读数 > 中丝(黑面)读数 > 下丝读数
// - 视距 = (上丝 - 下丝) × 100
// - 中丝读数 = (上丝 + 下丝) / 2
// 四等水准限差：
// - 视距长度 ≤ 100m
// - 前后视距差 ≤ 5m
// - 累积视距差 ≤ 10m
export function generateStation(
  stationId: number,
  fromPoint: Point,
  toPoint: Point,
  distance: number,
  cumulativeDistance: number,
  useRodA: boolean, // 使用哪根水准尺
  direction: 'forward' | 'backward',
  pointPair?: string // 测段标识（如"BM1→TP1(1/2)"）
): Station {
  // 计算理论高差
  const theoreticalHeightDiff = toPoint.elevation - fromPoint.elevation;
  
  // 根据距离确定测站数（每站最大视距100米）
  const stationCount = Math.ceil(distance / (LEVELING_LIMITS.maxSightDistance * 2));
  const avgHeightDiff = theoreticalHeightDiff / stationCount;
  
  // 检查高差是否过大可能导致读数负数
  const minRequiredStations = calculateMinStations(theoreticalHeightDiff);
  if (stationCount < minRequiredStations) {
    const suggestedTP = minRequiredStations - 1;
    throw new Error(
      `测段 ${fromPoint.name}→${toPoint.name} 高差过大（${theoreticalHeightDiff.toFixed(3)}m），` +
      `当前分为 ${stationCount} 个测站不足以保证读数有效。\n` +
      `建议：在该测段增加 ${suggestedTP} 个转点，将高差分成 ${minRequiredStations} 段测量。`
    );
  }
  
  // 生成后视距和前视距（满足限差要求）- 带一位小数更真实
  let backDistance = randomFloat(30, 80, 1); // 后视距 30.0-80.0米，保留1位小数
  let frontDistance = round(backDistance + randomFloat(-5, 5, 1), 1); // 前后视距差不超过5米
  
  // 确保视距差不超限（≤5m）
  while (Math.abs(backDistance - frontDistance) > LEVELING_LIMITS.maxDistanceDiff) {
    frontDistance = round(backDistance + randomFloat(-4.5, 4.5, 1), 1);
  }
  
  // 计算当前视距差
  let distanceDiff = round(backDistance - frontDistance, 1);
  let newCumulativeDistance = round(cumulativeDistance + distanceDiff, 1);
  
  // 确保累积视距差不超限（≤±10m）
  // 如果会超限，调整前视距使累积视距差回到0附近
  if (Math.abs(newCumulativeDistance) > LEVELING_LIMITS.maxCumulativeDiff) {
    // 调整前视距，使新的累积视距差趋近于0
    const targetDiff = -cumulativeDistance; // 目标视距差，使累积视距差归零
    // 在目标值附近随机，保持自然性
    distanceDiff = round(targetDiff + randomFloat(-2, 2, 1), 1);
    // 确保调整后的视距差仍≤5m
    distanceDiff = Math.max(-5, Math.min(5, distanceDiff));
    
    // 重新计算前视距
    frontDistance = round(backDistance - distanceDiff, 1);
    // 确保前视距在合理范围内
    frontDistance = Math.max(20, Math.min(90, frontDistance));
    
    // 重新计算视距差
    distanceDiff = round(backDistance - frontDistance, 1);
    newCumulativeDistance = round(cumulativeDistance + distanceDiff, 1);
  }
  
  // 根据理论高差生成读数
  // 目标：确保读数正确反映理论高差，同时保持在合理范围内
  const targetHeightDiffMm = avgHeightDiff * 1000; // 转为毫米
  
  // 水准尺读数范围：最小 0.5m，最大 2.8m
  const minReading = 500;  // 最小中丝读数 0.5m（毫米）
  const maxReading = 2800; // 最大中丝读数 2.8m（毫米）
  
  // 根据高差方向确定后尺和前尺读数
  let backBlack: number;
  let frontBlack: number;
  
  if (targetHeightDiffMm >= 0) {
    // 后视点高于前视点（高差为正）
    // 后尺读数应大于前尺读数
    // 前尺读数最小为 minReading，后尺读数 = 前尺 + 高差
    const minFrontReading = minReading;
    const maxFrontReading = maxReading - targetHeightDiffMm;
    
    // 在合理范围内随机选择前尺读数
    const frontReadingRange = Math.max(0, maxFrontReading - minFrontReading);
    frontBlack = minFrontReading + randomInt(0, Math.floor(frontReadingRange * 0.5));
    backBlack = Math.round(frontBlack + targetHeightDiffMm);
  } else {
    // 后视点低于前视点（高差为负）
    // 后尺读数应小于前尺读数
    // 后尺读数最小为 minReading，前尺读数 = 后尺 - 高差（高差为负，所以是加）
    const minBackReading = minReading;
    const maxBackReading = maxReading + targetHeightDiffMm; // targetHeightDiffMm 为负
    
    // 在合理范围内随机选择后尺读数
    const backReadingRange = Math.max(0, maxBackReading - minBackReading);
    backBlack = minBackReading + randomInt(0, Math.floor(backReadingRange * 0.5));
    frontBlack = Math.round(backBlack - targetHeightDiffMm); // 减去负数等于加
  }
  
  // 根据视距和中丝读数计算上丝、下丝
  // 视距(米) = (上丝 - 下丝) × 100
  // 所以：上丝 - 下丝 = 视距(米) × 10（毫米）
  const backSightDiff = round(backDistance * 10, 0);
  const frontSightDiff = round(frontDistance * 10, 0);
  
  // 上丝 = 中丝 + 视距差/2，下丝 = 中丝 - 视距差/2
  const backUpper = backBlack + Math.round(backSightDiff / 2);
  const backLower = backBlack - Math.round(backSightDiff / 2);
  const frontUpper = frontBlack + Math.round(frontSightDiff / 2);
  const frontLower = frontBlack - Math.round(frontSightDiff / 2);
  
  // 生成红面读数（黑面 + 常数 + 微小随机误差）
  // 后尺和前尺使用不同的尺常数（4687和4787交替）
  const backK = useRodA ? ROD_CONSTANTS.redStartA : ROD_CONSTANTS.redStartB;
  const frontK = useRodA ? ROD_CONSTANTS.redStartB : ROD_CONSTANTS.redStartA;
  
  // 80%以上K+黑-红为0，20%有±1~±3mm误差
  const hasError = Math.random() > 0.8; // 20%概率有误差
  const backRedError = hasError ? Math.round((Math.random() * 6 - 3)) : 0; // -3 到 +3 毫米或0
  const frontRedError = hasError ? Math.round((Math.random() * 6 - 3)) : 0; // -3 到 +3 毫米或0
  
  const backRed = backBlack + backK + backRedError;
  const frontRed = frontBlack + frontK + frontRedError;
  
  // 计算K+黑-红（后尺）- 80%以上为0，20%有±1~±3mm误差
  const kBlackRed = round(backBlack - backRed + backK, 0);
  
  // 计算高差中数（取黑面和红面高差的平均值）
  // 注意：红面读数需要先减去尺常数，才能得到与黑面读数对应的高差
  const blackHeightDiff = (backBlack - frontBlack) / 1000; // 米
  const redHeightDiff = ((backRed - backK) - (frontRed - frontK)) / 1000; // 米（减去尺常数）
  const heightDiff = round((blackHeightDiff + redHeightDiff) / 2, 3);
  
  return {
    id: stationId,
    backUpper: round(backUpper / 1000, 3),
    backLower: round(backLower / 1000, 3),
    backBlack: round(backBlack / 1000, 3),
    backRed: round(backRed / 1000, 3),
    frontUpper: round(frontUpper / 1000, 3),
    frontLower: round(frontLower / 1000, 3),
    frontBlack: round(frontBlack / 1000, 3),
    frontRed: round(frontRed / 1000, 3),
    backDistance: round(backDistance, 1),
    frontDistance: round(frontDistance, 1),
    distanceDiff: distanceDiff,
    cumulativeDistance: newCumulativeDistance,
    kBlackRed: kBlackRed,
    heightDiff: heightDiff,
    fromPoint: pointPair || fromPoint.name,
    toPoint: pointPair ? '' : toPoint.name,
    direction,
  };
}

// 生成完整的水准路线测量数据
export function generateMeasurementData(
  route: LevelingRoute,
  projectInfo: {
    projectName: string;
    contractor: string;
    supervisor: string;
    section: string;
    instrumentNo: string;
    date: string;
    weather: string;
    recorder: string;
    inspector: string;
  },
  includeReturn: boolean = false // 是否包含返测
): MeasurementRecord {
  const stations: Station[] = [];
  let stationId = 1;
  let cumulativeDistance = 0;
  
  // 生成往测数据（起点 -> 各目标点 -> 终点）
  const allPoints = [route.startPoint, ...route.targetPoints];
  
  // 往测
  for (let i = 0; i < allPoints.length - 1; i++) {
    const fromPoint = allPoints[i];
    const toPoint = allPoints[i + 1];
    const distance = toPoint.distance;
    
    // 根据距离确定需要几个测站（四等水准视距≤100m）
    const stationCount = Math.max(1, Math.ceil(distance / 100));
    const distancePerStation = distance / stationCount;
    
    // 同一测段内的所有测站使用相同的尺常数对
    const useRodA = stationId % 2 === 1; // 奇数测站用4687/4787，偶数测站用4787/4687
    
    for (let j = 0; j < stationCount; j++) {
      // 如果该测段需要多个测站，在尺号中显示测站序号
      const pointPair = stationCount > 1 
        ? `${fromPoint.name}→${toPoint.name}(${j + 1}/${stationCount})`
        : `${fromPoint.name}→${toPoint.name}`;
      
      const station = generateStation(
        stationId++,
        fromPoint,
        toPoint,
        distancePerStation,
        cumulativeDistance,
        useRodA, // 同一测段内使用相同的尺常数
        'forward',
        pointPair
      );
      stations.push(station);
      cumulativeDistance = station.cumulativeDistance;
    }
  }
  
  // 返测数据（终点 -> 各目标点逆序 -> 起点）- 可选
  if (includeReturn) {
    const returnPoints = [...allPoints].reverse();
    for (let i = 0; i < returnPoints.length - 1; i++) {
      const fromPoint = returnPoints[i];
      const toPoint = returnPoints[i + 1];
      const distance = fromPoint.distance;
      
      const stationCount = Math.max(1, Math.ceil(distance / 100));
      const distancePerStation = distance / stationCount;
      
      // 同一测段内的所有测站使用相同的尺常数对
      const useRodA = stationId % 2 === 1;
      
      for (let j = 0; j < stationCount; j++) {
        // 如果该测段需要多个测站，在尺号中显示测站序号
        const pointPair = stationCount > 1 
          ? `${fromPoint.name}→${toPoint.name}(${j + 1}/${stationCount})`
          : `${fromPoint.name}→${toPoint.name}`;
        
        const station = generateStation(
          stationId++,
          fromPoint,
          toPoint,
          distancePerStation,
          cumulativeDistance,
          useRodA, // 同一测段内使用相同的尺常数
          'backward',
          pointPair
        );
        stations.push(station);
        cumulativeDistance = station.cumulativeDistance;
      }
    }
  }
  
  // 计算平差
  const adjustment = calculateAdjustment(stations, allPoints);
  
  return {
    ...projectInfo,
    stations,
    points: adjustment.adjustedPoints,
    adjustment,
  };
}

// 水准平差计算
export function calculateAdjustment(
  stations: Station[],
  points: Point[]
): AdjustmentResult {
  // 计算总距离（公里）
  const totalDistanceKm = stations.reduce((sum, s) => 
    sum + (s.backDistance + s.frontDistance) / 2, 0
  ) / 1000;
  
  // 计算容许闭合差
  const allowableError = round(LEVELING_LIMITS.closureErrorFlat(totalDistanceKm) / 1000, 3);
  
  // 生成一个随机的闭合差（±1~±5mm），确保小于容许闭合差
  // 四等水准闭合差通常较小，在±1~±5mm范围内
  const randomClosureErrorMm = (Math.random() * 8 - 4); // -4 到 +4 毫米
  const closureError = round(randomClosureErrorMm / 1000, 3); // 转为米
  
  // 判断是否合格（闭合差应小于容许闭合差）
  const isQualified = Math.abs(closureError) <= allowableError;
  
  // 分配闭合差（按距离比例），并加入随机扰动使改正数更真实
  const correctionPerKm = -closureError / totalDistanceKm;
  let cumulativeCorrection = 0;
  
  // 生成随机扰动（±1~±2毫米），使改正数不完全按距离比例
  const generateRandomCorrection = () => {
    // 随机生成 -2 到 +2 毫米，保留1位小数
    return (Math.random() * 4 - 2) / 1000; // 转为米
  };
  
  const correctedStations = stations.map((station) => {
    const stationDistanceKm = (station.backDistance + station.frontDistance) / 2000;
    // 基础改正数（按距离比例）
    const baseCorrection = correctionPerKm * stationDistanceKm;
    // 加入随机扰动（±1~±2毫米）
    const randomCorrection = generateRandomCorrection();
    // 总改正数
    const correction = round(baseCorrection + randomCorrection, 3);
    cumulativeCorrection += correction;
    
    return {
      ...station,
      heightDiff: round(station.heightDiff + correction, 3),
    };
  });
  
  // 计算平差后的点高程
  const adjustedPoints: Point[] = [points[0]];
  let currentElevation = points[0].elevation;
  
  correctedStations.forEach(station => {
    currentElevation = round(currentElevation + station.heightDiff, 3);
  });
  
  // 更新各点高程
  for (let i = 1; i < points.length; i++) {
    adjustedPoints.push({
      ...points[i],
      elevation: round(points[i].elevation + (closureError * i / points.length), 3),
    });
  }
  
  return {
    closureError,
    allowableError,
    isQualified,
    correctedStations,
    adjustedPoints,
  };
}

// 创建默认测点配置
export function createDefaultRoute(
  startPoint: { name: string; elevation: number },
  targetPoints: { name: string; distance: number; elevation: number }[]
): LevelingRoute {
  const points: Point[] = targetPoints.map((p, index) => ({
    name: p.name,
    elevation: p.elevation,
    distance: p.distance,
    cumulativeDistance: targetPoints
      .slice(0, index + 1)
      .reduce((sum, tp) => sum + tp.distance, 0),
  }));
  
  const totalDistance = points.reduce((sum, p) => sum + p.distance, 0);
  
  return {
    startPoint: { ...startPoint, distance: 0, cumulativeDistance: 0 },
    targetPoints: points,
    endPoint: { ...startPoint, distance: 0, cumulativeDistance: totalDistance * 2 },
    totalDistance: totalDistance * 2, // 往返
  };
}
