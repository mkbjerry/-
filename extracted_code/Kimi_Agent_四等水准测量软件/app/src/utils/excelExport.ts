import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import type { MeasurementRecord } from '@/types/leveling';

// 将测量记录导出为Excel
export function exportToExcel(
  record: MeasurementRecord,
  filename?: string
): void {
  // 创建工作簿
  const wb = XLSX.utils.book_new();
  
  // 1. 创建记录表工作表
  const recordSheet = createRecordSheet(record);
  XLSX.utils.book_append_sheet(wb, recordSheet, '测量记录表');
  
  // 2. 创建平差结果工作表
  const adjustmentSheet = createAdjustmentSheet(record);
  XLSX.utils.book_append_sheet(wb, adjustmentSheet, '平差结果');
  
  // 3. 创建测点信息工作表
  const pointSheet = createPointSheet(record);
  XLSX.utils.book_append_sheet(wb, pointSheet, '测点信息');
  
  // 生成文件名
  const defaultFilename = `${record.projectName || '四等水准测量'}_${record.date || new Date().toISOString().split('T')[0]}.xlsx`;
  
  // 导出文件
  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbout], { type: 'application/octet-stream' });
  saveAs(blob, filename || defaultFilename);
}

// 创建测量记录表（按照标准格式）
function createRecordSheet(record: MeasurementRecord): XLSX.WorkSheet {
  const data: any[][] = [];
  
  // 标题
  data.push(['四等水准测量记录表']);
  
  // 表头信息
  data.push(['承包单位：', record.contractor || '', '', '', '施工标段：', record.section || '', '', '', '', '', '', '']);
  data.push(['监理单位：', record.supervisor || '', '', '', '编号：', record.instrumentNo || '', '', '', '第 1 页 共 1 页', '', '', '']);
  
  // 空行
  data.push([]);
  
  // 表头 - 按照标准格式
  data.push([
    '测站\n编号',
    '后尺',
    '',
    '前尺',
    '',
    '尺号',
    '标尺读数',
    '',
    '',
    '',
    'K+黑-红',
    '距离\n(km)',
    '高差中数'
  ]);
  
  data.push([
    '',
    '上丝',
    '',
    '上丝',
    '',
    '',
    '黑面',
    '红面',
    '黑面',
    '红面',
    '',
    '',
    ''
  ]);
  
  data.push([
    '',
    '下丝',
    '',
    '下丝',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    ''
  ]);
  
  data.push([
    '',
    '后视距',
    '',
    '前视距',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    ''
  ]);
  
  data.push([
    '',
    '视距差',
    '',
    'Σd',
    '',
    '',
    '黑面',
    '红面',
    '',
    '',
    '',
    '',
    ''
  ]);
  
  // 计算累计视距差
  let cumulativeDistanceDiff = 0;
  
  // 测站数据 - 每站4行
  record.stations.forEach((station, stationIndex) => {
    // 计算视距（根据上下丝读数）
    const backSightDiff = (station.backUpper - station.backLower) * 100; // 视距 = (上丝-下丝)*100
    const frontSightDiff = (station.frontUpper - station.frontLower) * 100;
    
    // 计算视距差
    const distanceDiff = backSightDiff - frontSightDiff;
    cumulativeDistanceDiff += distanceDiff;
    
    // 尺号交替：奇数测站4687，偶数测站4787
    const backRod = (stationIndex % 2 === 0) ? 4687 : 4787;
    const frontRod = (stationIndex % 2 === 0) ? 4787 : 4687;
    
    // 测站编号：后尺点号→前尺点号
    const stationLabel = `${station.fromPoint}→${station.toPoint}`;
    
    // 距离 = (后视距 + 前视距) / 1000
    const distance = (backSightDiff + frontSightDiff) / 1000;
    
    // 第1行：上丝读数 + 黑面读数
    data.push([
      stationLabel,  // A列：测站编号（后尺点号→前尺点号）
      Math.round(station.backUpper * 1000),   // B列：后尺上丝（mm）
      '',  // C列：空（与B合并）
      Math.round(station.frontUpper * 1000),  // D列：前尺上丝（mm）
      '',  // E列：空（与D合并）
      backRod,  // F列：尺号（4687或4787）
      Math.round(station.backBlack * 1000),   // G列：后尺黑面（mm）
      Math.round(station.backRed * 1000),     // H列：后尺红面（mm）
      Math.round(station.frontBlack * 1000),  // I列：前尺黑面（mm）
      Math.round(station.frontRed * 1000),    // J列：前尺红面（mm）
      Math.round(station.kBlackRed),          // K列：K+黑-红
      '',  // L列：空
      ''   // M列：空
    ]);
    
    // 第2行：下丝读数
    data.push([
      '',  // A列：空
      Math.round(station.backLower * 1000),   // B列：后尺下丝（mm）
      '',  // C列：空（与B合并）
      Math.round(station.frontLower * 1000),  // D列：前尺下丝（mm）
      '',  // E列：空（与D合并）
      frontRod,  // F列：尺号（与第一行交替）
      '',  // G列：空
      '',  // H列：空
      '',  // I列：空
      '',  // J列：空
      '',  // K列：空
      '',  // L列：空
      ''   // M列：空
    ]);
    
    // 第3行：视距 + 距离
    data.push([
      '',  // A列：空
      formatNumber(backSightDiff, 1),   // B列：后视距
      '',  // C列：空（与B合并）
      formatNumber(frontSightDiff, 1),  // D列：前视距
      '',  // E列：空（与D合并）
      backRod - frontRod,  // F列：尺号差（4687-4787=-100或4787-4687=100）
      '',  // G列：空
      '',  // H列：空
      '',  // I列：空
      '',  // J列：空
      formatNumber(distance, 3),  // L列：距离（km）
      ''   // M列：空
    ]);
    
    // 第4行：视距差 + Σd + 前尺黑面红面 + 高差中数
    data.push([
      '',  // A列：空
      formatNumber(distanceDiff, 1),           // B列：视距差
      '',  // C列：空（与B合并）
      formatNumber(cumulativeDistanceDiff, 1), // D列：累计视距差Σd
      '',  // E列：空（与D合并）
      '',  // F列：空
      Math.round(station.frontBlack * 1000),   // G列：前尺黑面（从I10移到G11）
      Math.round(station.frontRed * 1000),     // H列：前尺红面（从J10移到H11）
      '',  // I列：空
      '',  // J列：空
      '',  // K列：空
      formatNumber(station.heightDiff, 3)      // L列：高差中数（m）
    ]);
  });
  
  // 创建工作表
  const ws = XLSX.utils.aoa_to_sheet(data);
  
  // 设置列宽
  ws['!cols'] = [
    { wch: 14 },  // A: 测站编号
    { wch: 10 },  // B: 后尺上丝/下丝/视距/视距差
    { wch: 0 },   // C: 与B合并
    { wch: 10 },  // D: 前尺上丝/下丝/视距/Σd
    { wch: 0 },   // E: 与D合并
    { wch: 8 },   // F: 尺号/尺号差
    { wch: 10 },  // G: 后尺黑面/前尺黑面
    { wch: 10 },  // H: 后尺红面/前尺红面
    { wch: 10 },  // I: 前尺黑面（移到G11）
    { wch: 10 },  // J: 前尺红面（移到H11）
    { wch: 10 },  // K: K+黑-红
    { wch: 10 },  // L: 距离
    { wch: 10 },  // M: 高差中数
  ];
  
  // 合并单元格
  const merges = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 12 } }, // 标题行
  ];
  
  // 为每个测站的4行数据添加合并
  // 表头占7行（0-6），每个测站占4行
  // 第n个测站在：7 + n*4
  record.stations.forEach((_, index) => {
    const baseRow = 7 + index * 4;
    // 第一行（上丝行）：B和C合并，D和E合并
    merges.push({ s: { r: baseRow, c: 1 }, e: { r: baseRow, c: 2 } });
    merges.push({ s: { r: baseRow, c: 3 }, e: { r: baseRow, c: 4 } });
    // 第二行（下丝行）：B和C合并，D和E合并
    merges.push({ s: { r: baseRow + 1, c: 1 }, e: { r: baseRow + 1, c: 2 } });
    merges.push({ s: { r: baseRow + 1, c: 3 }, e: { r: baseRow + 1, c: 4 } });
    // 第三行（视距行）：B和C合并，D和E合并
    merges.push({ s: { r: baseRow + 2, c: 1 }, e: { r: baseRow + 2, c: 2 } });
    merges.push({ s: { r: baseRow + 2, c: 3 }, e: { r: baseRow + 2, c: 4 } });
    // 第四行（视距差行）：B和C合并，D和E合并
    merges.push({ s: { r: baseRow + 3, c: 1 }, e: { r: baseRow + 3, c: 2 } });
    merges.push({ s: { r: baseRow + 3, c: 3 }, e: { r: baseRow + 3, c: 4 } });
  });
  
  ws['!merges'] = merges;
  
  return ws;
}

// 创建平差结果工作表
function createAdjustmentSheet(record: MeasurementRecord): XLSX.WorkSheet {
  const data: any[][] = [];
  
  data.push(['水准测量平差结果']);
  data.push([]);
  
  // 闭合差信息
  data.push(['闭合差信息']);
  data.push(['实测闭合差(mm)', Math.round(record.adjustment.closureError * 1000)]);
  data.push(['容许闭合差(mm)', Math.round(record.adjustment.allowableError * 1000)]);
  data.push(['是否合格', record.adjustment.isQualified ? '合格' : '不合格']);
  data.push([]);
  
  // 测站平差数据
  data.push(['测站平差数据']);
  data.push([
    '测站编号',
    '起点',
    '终点',
    '实测高差(mm)',
    '改正数(mm)',
    '平差后高差(mm)',
    '后视距(m)',
    '前视距(m)'
  ]);
  
  record.adjustment.correctedStations.forEach((station, index) => {
    const originalStation = record.stations[index];
    const correction = (station.heightDiff - originalStation.heightDiff) * 1000;
    
    data.push([
      station.id,
      station.fromPoint,
      station.toPoint,
      Math.round(originalStation.heightDiff * 1000),
      Math.round(correction),
      Math.round(station.heightDiff * 1000),
      station.backDistance,
      station.frontDistance,
    ]);
  });
  
  data.push([]);
  
  // 测点高程成果
  data.push(['测点高程成果']);
  data.push(['点号', '距离(m)', '实测高程(m)', '改正数(mm)', '平差后高程(m)']);
  
  record.points.forEach((point, index) => {
    const adjustedPoint = record.adjustment.adjustedPoints[index];
    const correction = (adjustedPoint.elevation - point.elevation) * 1000;
    
    data.push([
      point.name,
      point.cumulativeDistance,
      point.elevation,
      Math.round(correction),
      adjustedPoint.elevation,
    ]);
  });
  
  const ws = XLSX.utils.aoa_to_sheet(data);
  
  ws['!cols'] = [
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 15 },
    { wch: 15 },
    { wch: 15 },
    { wch: 12 },
    { wch: 12 },
  ];
  
  return ws;
}

// 创建测点信息工作表
function createPointSheet(record: MeasurementRecord): XLSX.WorkSheet {
  const data: any[][] = [];
  
  data.push(['测点信息表']);
  data.push([]);
  
  // 项目信息
  data.push(['项目信息']);
  data.push(['工程名称', record.projectName]);
  data.push(['测量日期', record.date]);
  data.push(['天气', record.weather]);
  data.push(['记录者', record.recorder]);
  data.push(['检查者', record.inspector]);
  data.push([]);
  
  // 测点列表
  data.push(['测点列表']);
  data.push(['点号', '高程(m)', '距上点距离(m)', '累积距离(m)']);
  
  record.points.forEach(point => {
    data.push([
      point.name,
      point.elevation,
      point.distance,
      point.cumulativeDistance,
    ]);
  });
  
  const ws = XLSX.utils.aoa_to_sheet(data);
  
  ws['!cols'] = [
    { wch: 15 },
    { wch: 15 },
    { wch: 18 },
    { wch: 18 },
  ];
  
  return ws;
}

// 格式化数字
function formatNumber(value: number, decimals: number): string {
  if (value === undefined || value === null) return '';
  return value.toFixed(decimals);
}
