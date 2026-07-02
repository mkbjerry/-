import type { MeasurementRecord, Station } from '@/types/leveling';
import { Button } from '@/components/ui/button';
import { Download, FileSpreadsheet } from 'lucide-react';
import { exportToExcel } from '@/utils/excelExport';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface RecordTableProps {
  record: MeasurementRecord;
}

export function RecordTable({ record }: RecordTableProps) {
  const handleExport = () => {
    exportToExcel(record);
  };

  // 渲染单个测站的3行数据
  const renderStationRows = (station: Station, index: number) => {
    const isEven = index % 2 === 0;
    const bgClass = isEven ? 'bg-white' : 'bg-slate-50';
    
    // 测站编号显示尺号（如BM1→TP1）
    const stationLabel = station.fromPoint && station.toPoint 
      ? `${station.fromPoint}→${station.toPoint}`
      : `${station.fromPoint}`;
    
    return (
      <tbody key={station.id} className={bgClass}>
        {/* 第一行：上丝读数 + 黑面读数（用毫米显示） */}
        <tr className="border-b border-gray-300">
          <td 
            rowSpan={3} 
            className="border border-gray-400 px-2 py-1 text-center text-sm"
            style={{ width: '80px' }}
          >
            {stationLabel}
          </td>
          <td className="border border-gray-400 px-2 py-1 text-center text-sm" style={{ width: '60px' }}>
            {Math.round(station.backUpper * 1000)}
          </td>
          <td className="border border-gray-400 px-2 py-1 text-center text-sm" style={{ width: '60px' }}>
            {Math.round(station.backLower * 1000)}
          </td>
          <td className="border border-gray-400 px-2 py-1 text-center text-sm" style={{ width: '60px' }}>
            {Math.round(station.frontUpper * 1000)}
          </td>
          <td className="border border-gray-400 px-2 py-1 text-center text-sm" style={{ width: '60px' }}>
            {Math.round(station.frontLower * 1000)}
          </td>
          <td className="border border-gray-400 px-2 py-1 text-center text-sm" style={{ width: '50px' }} rowSpan={3}>
            {station.direction === 'forward' ? '往测' : '返测'}
          </td>
          <td className="border border-gray-400 px-2 py-1 text-center text-sm" style={{ width: '60px' }} rowSpan={3}>
            {station.id}
          </td>
          <td className="border border-gray-400 px-2 py-1 text-center text-sm" style={{ width: '60px' }}>
            {Math.round(station.backBlack * 1000)}
          </td>
          <td className="border border-gray-400 px-2 py-1 text-center text-sm" style={{ width: '60px' }}>
            {Math.round(station.backRed * 1000)}
          </td>
          <td className="border border-gray-400 px-2 py-1 text-center text-sm" style={{ width: '60px' }}>
            {Math.round(station.frontBlack * 1000)}
          </td>
          <td className="border border-gray-400 px-2 py-1 text-center text-sm" style={{ width: '60px' }}>
            {Math.round(station.frontRed * 1000)}
          </td>
          <td className="border border-gray-400 px-2 py-1 text-center text-sm" style={{ width: '50px' }} rowSpan={3}>
            {formatNumber(station.kBlackRed, 1)}
          </td>
          <td className="border border-gray-400 px-2 py-1 text-center text-sm" style={{ width: '60px' }} rowSpan={3}>
            {formatNumber(station.heightDiff, 3)}
          </td>
          <td className="border border-gray-400 px-2 py-1 text-center text-sm" style={{ width: '50px' }} rowSpan={3}>
            {formatNumber((station.backDistance + station.frontDistance) / 1000, 3)}
          </td>
          <td className="border border-gray-400 px-2 py-1 text-center text-sm" style={{ width: '80px' }} rowSpan={3}>
            {station.backDistance <= LEVELING_LIMITS.maxSightDistance ? '合格' : '超限'}
          </td>
        </tr>
        {/* 第二行：视距信息（用米显示） */}
        <tr className="border-b border-gray-300">
          <td className="border border-gray-400 px-2 py-1 text-center text-sm" colSpan={2}>
            {formatNumber(station.backDistance, 1)}
          </td>
          <td className="border border-gray-400 px-2 py-1 text-center text-sm" colSpan={2}>
            {formatNumber(station.frontDistance, 1)}
          </td>
          <td className="border border-gray-400 px-2 py-1 text-center text-sm" colSpan={4}>
            视距差: {formatNumber(station.distanceDiff, 1)} | Σd: {formatNumber(station.cumulativeDistance, 1)}
          </td>
        </tr>
        {/* 第三行：空行分隔 */}
        <tr className="border-b-2 border-gray-500">
          <td className="border border-gray-400 px-2 py-1 text-center text-xs text-muted-foreground" colSpan={4}>
            后视距 / 前视距
          </td>
          <td className="border border-gray-400 px-2 py-1 text-center text-xs text-muted-foreground" colSpan={4}>
            黑面 / 红面读数
          </td>
        </tr>
      </tbody>
    );
  };

  return (
    <div className="space-y-4">
      {/* 表头信息 */}
      <div className="flex justify-between items-start mb-4">
        <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm">
          <div><span className="font-medium">承包单位：</span>{record.contractor || '____________'}</div>
          <div><span className="font-medium">施工标段：</span>{record.section || '____________'}</div>
          <div><span className="font-medium">监理单位：</span>{record.supervisor || '____________'}</div>
          <div><span className="font-medium">编号：</span>{record.instrumentNo || '____________'}</div>
        </div>
        <div className="text-sm">
          第 1 页 共 1 页
        </div>
      </div>

      {/* 测量记录表 */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse border-2 border-gray-600">
          <thead>
            <tr>
              <th colSpan={15} className="border-2 border-gray-600 px-4 py-2 text-center text-xl font-bold">
                四等水准测量记录表
              </th>
            </tr>
            <tr className="bg-gray-100">
              <th rowSpan={3} className="border border-gray-400 px-2 py-1 text-sm font-medium" style={{ width: '80px' }}>
                尺号
              </th>
              <th colSpan={4} className="border border-gray-400 px-2 py-1 text-sm font-medium">
                水准尺读数
              </th>
              <th rowSpan={3} className="border border-gray-400 px-2 py-1 text-sm font-medium" style={{ width: '50px' }}>
                方向
              </th>
              <th rowSpan={3} className="border border-gray-400 px-2 py-1 text-sm font-medium" style={{ width: '60px' }}>
                测站<br/>编号
              </th>
              <th colSpan={4} className="border border-gray-400 px-2 py-1 text-sm font-medium">
                标尺读数
              </th>
              <th rowSpan={3} className="border border-gray-400 px-2 py-1 text-sm font-medium" style={{ width: '50px' }}>
                K+黑-红
              </th>
              <th rowSpan={3} className="border border-gray-400 px-2 py-1 text-sm font-medium" style={{ width: '60px' }}>
                高差中数
              </th>
              <th rowSpan={3} className="border border-gray-400 px-2 py-1 text-sm font-medium" style={{ width: '50px' }}>
                距离<br/>(km)
              </th>
              <th rowSpan={3} className="border border-gray-400 px-2 py-1 text-sm font-medium" style={{ width: '80px' }}>
                备注
              </th>
            </tr>
            <tr className="bg-gray-100">
              <th colSpan={2} className="border border-gray-400 px-2 py-1 text-xs" style={{ width: '120px' }}>后尺</th>
              <th colSpan={2} className="border border-gray-400 px-2 py-1 text-xs" style={{ width: '120px' }}>前尺</th>
              <th colSpan={2} className="border border-gray-400 px-2 py-1 text-xs" style={{ width: '120px' }}>后尺</th>
              <th colSpan={2} className="border border-gray-400 px-2 py-1 text-xs" style={{ width: '120px' }}>前尺</th>
            </tr>
            <tr className="bg-gray-100">
              <th className="border border-gray-400 px-2 py-1 text-xs" style={{ width: '60px' }}>上丝</th>
              <th className="border border-gray-400 px-2 py-1 text-xs" style={{ width: '60px' }}>下丝</th>
              <th className="border border-gray-400 px-2 py-1 text-xs" style={{ width: '60px' }}>上丝</th>
              <th className="border border-gray-400 px-2 py-1 text-xs" style={{ width: '60px' }}>下丝</th>
              <th className="border border-gray-400 px-2 py-1 text-xs" style={{ width: '60px' }}>黑面</th>
              <th className="border border-gray-400 px-2 py-1 text-xs" style={{ width: '60px' }}>红面</th>
              <th className="border border-gray-400 px-2 py-1 text-xs" style={{ width: '60px' }}>黑面</th>
              <th className="border border-gray-400 px-2 py-1 text-xs" style={{ width: '60px' }}>红面</th>
            </tr>
          </thead>
          {record.stations.map((station, index) => renderStationRows(station, index))}
        </table>
      </div>

      {/* 导出按钮 */}
      <div className="flex justify-end gap-2">
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline">
              <FileSpreadsheet className="w-4 h-4 mr-2" />
              查看平差结果
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>水准测量平差结果</DialogTitle>
            </DialogHeader>
            <AdjustmentResultView record={record} />
          </DialogContent>
        </Dialog>
        <Button onClick={handleExport}>
          <Download className="w-4 h-4 mr-2" />
          导出Excel
        </Button>
      </div>
    </div>
  );
}

// 平差结果展示组件
function AdjustmentResultView({ record }: { record: MeasurementRecord }) {
  const { adjustment } = record;
  
  return (
    <div className="space-y-6">
      {/* 闭合差信息 */}
      <div className="bg-slate-50 p-4 rounded-lg">
        <h3 className="font-medium mb-3">闭合差检验</h3>
        <div className="grid grid-cols-3 gap-4 text-sm">
          <div>
            <span className="text-muted-foreground">实测闭合差：</span>
            <span className="font-medium">{(adjustment.closureError * 1000).toFixed(1)} mm</span>
          </div>
          <div>
            <span className="text-muted-foreground">容许闭合差：</span>
            <span className="font-medium">{(adjustment.allowableError * 1000).toFixed(1)} mm</span>
          </div>
          <div>
            <span className="text-muted-foreground">结果：</span>
            <span className={`font-medium ${adjustment.isQualified ? 'text-green-600' : 'text-red-600'}`}>
              {adjustment.isQualified ? '合格' : '不合格'}
            </span>
          </div>
        </div>
      </div>

      {/* 测站平差 */}
      <div>
        <h3 className="font-medium mb-3">测站平差数据</h3>
        <table className="w-full border-collapse border border-gray-300 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="border border-gray-300 px-2 py-1">测站</th>
              <th className="border border-gray-300 px-2 py-1">起点→终点</th>
              <th className="border border-gray-300 px-2 py-1">实测高差(m)</th>
              <th className="border border-gray-300 px-2 py-1">改正数(mm)</th>
              <th className="border border-gray-300 px-2 py-1">平差后高差(m)</th>
            </tr>
          </thead>
          <tbody>
            {adjustment.correctedStations.map((station, index) => {
              const originalStation = record.stations[index];
              const correction = (station.heightDiff - originalStation.heightDiff) * 1000;
              return (
                <tr key={station.id}>
                  <td className="border border-gray-300 px-2 py-1 text-center">{station.id}</td>
                  <td className="border border-gray-300 px-2 py-1 text-center">{station.fromPoint}→{station.toPoint}</td>
                  <td className="border border-gray-300 px-2 py-1 text-center">{originalStation.heightDiff.toFixed(3)}</td>
                  <td className="border border-gray-300 px-2 py-1 text-center">{correction.toFixed(1)}</td>
                  <td className="border border-gray-300 px-2 py-1 text-center font-medium">{station.heightDiff.toFixed(3)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 测点高程成果 */}
      <div>
        <h3 className="font-medium mb-3">测点高程成果</h3>
        <table className="w-full border-collapse border border-gray-300 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="border border-gray-300 px-2 py-1">点号</th>
              <th className="border border-gray-300 px-2 py-1">距离(m)</th>
              <th className="border border-gray-300 px-2 py-1">实测高程(m)</th>
              <th className="border border-gray-300 px-2 py-1">改正数(mm)</th>
              <th className="border border-gray-300 px-2 py-1">平差后高程(m)</th>
            </tr>
          </thead>
          <tbody>
            {record.points.map((point, index) => {
              const adjustedPoint = adjustment.adjustedPoints[index];
              const correction = (adjustedPoint.elevation - point.elevation) * 1000;
              return (
                <tr key={point.name}>
                  <td className="border border-gray-300 px-2 py-1 text-center font-medium">{point.name}</td>
                  <td className="border border-gray-300 px-2 py-1 text-center">{point.cumulativeDistance.toFixed(1)}</td>
                  <td className="border border-gray-300 px-2 py-1 text-center">{point.elevation.toFixed(3)}</td>
                  <td className="border border-gray-300 px-2 py-1 text-center">{correction.toFixed(1)}</td>
                  <td className="border border-gray-300 px-2 py-1 text-center font-medium">{adjustedPoint.elevation.toFixed(3)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// 格式化数字
function formatNumber(value: number, decimals: number): string {
  if (value === undefined || value === null) return '';
  return value.toFixed(decimals);
}

// 导入限差标准
import { LEVELING_LIMITS } from '@/types/leveling';
