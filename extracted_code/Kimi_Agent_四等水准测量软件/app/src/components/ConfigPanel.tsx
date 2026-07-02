import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus, Trash2, Play, Download, Upload, FileSpreadsheet, ArrowLeftRight, ArrowRight, AlertCircle, Wand2, RotateCcw, Zap } from 'lucide-react';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { toast } from 'sonner';
import { analyzeStationRequirements, type StationRequirement } from '@/utils/levelingSimulator';

interface PointConfig {
  name: string;
  distance: number;
  elevation: number;
  isAutoAdded?: boolean; // 标记是否为自动添加的转点
}

interface ProjectConfig {
  projectName: string;
  contractor: string;
  supervisor: string;
  section: string;
  instrumentNo: string;
  date: string;
  weather: string;
  recorder: string;
  inspector: string;
}

// 默认状态
const DEFAULT_PROJECT: ProjectConfig = {
  projectName: '某工程四等水准测量',
  contractor: '',
  supervisor: '',
  section: '',
  instrumentNo: '',
  date: new Date().toISOString().split('T')[0],
  weather: '晴',
  recorder: '',
  inspector: '',
};

const DEFAULT_START_POINT = {
  name: 'BM1',
  elevation: 100.000,
};

const DEFAULT_POINTS: PointConfig[] = [
  { name: 'TP1', distance: 200, elevation: 101.500 },
  { name: 'TP2', distance: 250, elevation: 99.800 },
  { name: 'BM1', distance: 180, elevation: 100.000 },
];

interface ConfigPanelProps {
  onGenerate: (config: {
    project: ProjectConfig;
    startPoint: { name: string; elevation: number };
    points: PointConfig[];
    includeReturn: boolean;
  }, onError?: (error: Error) => void) => void;
}

export function ConfigPanel({ onGenerate }: ConfigPanelProps) {
  const [project, setProject] = useState<ProjectConfig>(DEFAULT_PROJECT);

  const [startPoint, setStartPoint] = useState(DEFAULT_START_POINT);

  const [points, setPoints] = useState<PointConfig[]>(DEFAULT_POINTS);

  const [includeReturn, setIncludeReturn] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [errorPointIndex, setErrorPointIndex] = useState<number | null>(null);
  const [stationRequirements, setStationRequirements] = useState<StationRequirement[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // 分析所有测段，检查是否需要增加转点
  const analyzeAllStations = () => {
    const requirements = analyzeStationRequirements(startPoint, points);
    setStationRequirements(requirements);
    
    if (requirements.length === 0) {
      toast.success('检查完成', {
        description: '所有测段高差合理，无需增加转点',
      });
    } else {
      const totalNeedAdd = requirements.reduce((sum, r) => sum + r.needAdd, 0);
      toast.info('需要增加转点', {
        description: `共 ${requirements.length} 个测段需要增加转点，总计需增加 ${totalNeedAdd} 个转点`,
      });
    }
  };

  // 一键增加所有需要的转点
  const addAllRequiredStations = () => {
    if (stationRequirements.length === 0) {
      toast.info('无需增加转点', {
        description: '所有测段符合四等水准规范，可以直接生成数据',
      });
      return;
    }

    let newPoints = [...points];
    let addedCount = 0;
    
    // 按索引从大到小排序，这样插入时不会影响前面的索引
    const sortedRequirements = [...stationRequirements].sort((a, b) => b.index - a.index);
    
    sortedRequirements.forEach((req) => {
      const { fromPoint, toPoint, index, requiredStations } = req;
      
      // 计算每个分段的高差和距离
      const totalHeightDiff = toPoint.elevation - fromPoint.elevation;
      const segmentHeightDiff = totalHeightDiff / requiredStations;
      const segmentDistance = toPoint.distance / requiredStations;
      
      // 生成转点并插入
      const newTurningPoints: PointConfig[] = [];
      for (let i = 1; i < requiredStations; i++) {
        const tpNumber = newPoints.filter(p => p.name.startsWith('TP')).length + i + addedCount;
        const newTp: PointConfig = {
          name: `TP${tpNumber}`,
          distance: Math.round(segmentDistance * 10) / 10,
          elevation: Math.round((fromPoint.elevation + segmentHeightDiff * i) * 1000) / 1000,
          isAutoAdded: true,
        };
        newTurningPoints.push(newTp);
      }
      
      // 在指定位置插入新转点
      const insertPosition = index === 0 ? 0 : index;
      newPoints.splice(insertPosition, 0, ...newTurningPoints);
      
      // 更新后续点的距离（最后一个分段点）
      const lastNewTpIndex = insertPosition + newTurningPoints.length - 1;
      if (lastNewTpIndex + 1 < newPoints.length) {
        newPoints[lastNewTpIndex + 1].distance = Math.round(segmentDistance * 10) / 10;
      }
      
      addedCount += newTurningPoints.length;
    });
    
    setPoints(newPoints);
    setStationRequirements([]);
    
    toast.success('转点添加完成', {
      description: `已成功添加 ${addedCount} 个转点，现在可以生成测量数据了`,
    });
  };

  // 清空所有数据，恢复到默认状态
  const resetToDefault = () => {
    setProject(DEFAULT_PROJECT);
    setStartPoint(DEFAULT_START_POINT);
    setPoints(DEFAULT_POINTS);
    setIncludeReturn(false);
    setGenerationError(null);
    setErrorPointIndex(null);
    toast.success('已清空数据', {
      description: '所有配置已恢复到默认状态',
    });
  };

  // 导出当前点配置
  const exportPoints = () => {
    const exportData = [
      ['测点数据导出'],
      [`导出时间：${new Date().toLocaleString()}`],
      [`起点：${startPoint.name}，高程：${startPoint.elevation}m`],
      [''],
      ['序号', '点号', '距上点距离(m)', '设计高程(m)', '备注'],
      ...points.map((point, index) => {
        const isLast = index === points.length - 1;
        const note = point.isAutoAdded 
          ? '自动添加转点' 
          : (isLast && point.name === startPoint.name ? '闭合点' : `转点${index + 1}`);
        return [index + 1, point.name, point.distance, point.elevation, note];
      }),
    ];

    const ws = XLSX.utils.aoa_to_sheet(exportData);
    
    // 设置列宽
    ws['!cols'] = [
      { wch: 8 },   // 序号
      { wch: 12 },  // 点号
      { wch: 18 },  // 距上点距离
      { wch: 15 },  // 设计高程
      { wch: 30 },  // 备注
    ];

    // 合并标题行
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 4 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 4 } },
      { s: { r: 2, c: 0 }, e: { r: 2, c: 4 } },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '测点数据');
    
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([wbout], { type: 'application/octet-stream' });
    saveAs(blob, `四等水准测点数据_${new Date().toISOString().split('T')[0]}.xlsx`);
    
    toast.success('导出成功', {
      description: `已导出 ${points.length} 个测点的配置数据`,
    });
  };

  const addPoint = () => {
    const newIndex = points.length;
    setPoints([
      ...points,
      {
        name: `TP${newIndex}`,
        distance: 200,
        elevation: 100.000,
      },
    ]);
  };

  const removePoint = (index: number) => {
    if (points.length > 1) {
      setPoints(points.filter((_, i) => i !== index));
    }
  };

  const updatePoint = (index: number, field: keyof PointConfig, value: string | number) => {
    const newPoints = [...points];
    newPoints[index] = { ...newPoints[index], [field]: value };
    setPoints(newPoints);
  };

  const handleGenerate = () => {
    setGenerationError(null);
    setErrorPointIndex(null);
    
    onGenerate(
      {
        project,
        startPoint,
        points,
        includeReturn,
      },
      (error) => {
        // 解析错误信息，提取测段信息
        const match = error.message.match(/测段\s+(\w+)→(\w+)/);
        if (match) {
          const fromPointName = match[1];
          const toPointName = match[2];
          
          // 查找该测段在points中的索引
          let index = -1;
          if (fromPointName === startPoint.name) {
            // 从起点到第一个点
            index = 0;
          } else {
            // 在中间某段
            for (let i = 0; i < points.length - 1; i++) {
              if (points[i].name === fromPointName && points[i + 1].name === toPointName) {
                index = i + 1;
                break;
              }
            }
          }
          
          setErrorPointIndex(index);
        }
        setGenerationError(error.message);
      }
    );
  };

  // 自动在高差过大的测段中间插入转点
  const autoAddTurningPoint = () => {
    if (errorPointIndex === null) return;
    
    const newPoints = [...points];
    let insertIndex: number;
    let fromPoint: { name: string; elevation: number };
    let toPoint: { name: string; elevation: number; distance: number };
    
    if (errorPointIndex === 0) {
      // 在起点和第一个点之间插入
      insertIndex = 0;
      fromPoint = startPoint;
      toPoint = points[0];
    } else {
      // 在中间某段插入
      insertIndex = errorPointIndex;
      fromPoint = points[errorPointIndex - 1];
      toPoint = points[errorPointIndex];
    }
    
    // 计算中间点的高程（线性插值）
    const midElevation = Math.round(((fromPoint.elevation + toPoint.elevation) / 2) * 1000) / 1000;
    const midDistance = Math.round((toPoint.distance / 2) * 10) / 10;
    
    // 生成新的转点名称
    const tpNumber = newPoints.filter(p => p.name.startsWith('TP')).length + 1;
    const newTpName = `TP${tpNumber}`;
    
    // 插入新转点（标记为自动添加）
    const newTp: PointConfig = {
      name: newTpName,
      distance: midDistance,
      elevation: midElevation,
      isAutoAdded: true,
    };
    
    newPoints.splice(insertIndex, 0, newTp);
    
    // 更新后续点的距离
    if (insertIndex < newPoints.length) {
      newPoints[insertIndex + 1].distance = Math.round((toPoint.distance - midDistance) * 10) / 10;
    }
    
    setPoints(newPoints);
    setGenerationError(null);
    setErrorPointIndex(null);
    
    toast.success('已自动添加转点', {
      description: `在 ${fromPoint.name} 和 ${toPoint.name} 之间添加了 ${newTpName}（高程 ${midElevation}m）`,
    });
  };

  // 下载导入模板
  const downloadTemplate = () => {
    const templateData = [
      ['测点数据导入模板'],
      ['说明：请按照以下格式填写测点数据，然后导入'],
      [''],
      ['序号', '点号', '距上点距离(m)', '设计高程(m)', '备注'],
      [1, 'TP1', 200, 101.500, '转点1'],
      [2, 'TP2', 250, 99.800, '转点2'],
      [3, 'BM1', 180, 100.000, '闭合点（与起点高程相同）'],
    ];

    const ws = XLSX.utils.aoa_to_sheet(templateData);
    
    // 设置列宽
    ws['!cols'] = [
      { wch: 8 },   // 序号
      { wch: 12 },  // 点号
      { wch: 18 },  // 距上点距离
      { wch: 15 },  // 设计高程
      { wch: 30 },  // 备注
    ];

    // 合并标题行
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 4 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 4 } },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '测点数据模板');
    
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([wbout], { type: 'application/octet-stream' });
    saveAs(blob, '四等水准测点数据导入模板.xlsx');
    
    toast.success('模板下载成功', {
      description: '请按照模板格式填写数据后导入',
    });
  };

  // 处理文件导入
  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        
        // 读取第一个工作表
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

        // 解析数据（从第5行开始，因为前面是标题和表头）
        const importedPoints: PointConfig[] = [];
        
        for (let i = 4; i < jsonData.length; i++) {
          const row = jsonData[i];
          if (!row || row.length < 4) continue;

          const name = String(row[1] || '').trim();
          const distance = parseFloat(String(row[2] || '0'));
          const elevation = parseFloat(String(row[3] || '0'));

          if (name && !isNaN(distance) && !isNaN(elevation)) {
            importedPoints.push({
              name,
              distance,
              elevation,
            });
          }
        }

        if (importedPoints.length === 0) {
          toast.error('导入失败', {
            description: '未找到有效的测点数据，请检查文件格式',
          });
          return;
        }

        setPoints(importedPoints);
        
        // 如果第一个点存在，尝试更新起点信息
        if (importedPoints.length > 0) {
          const lastPoint = importedPoints[importedPoints.length - 1];
          if (lastPoint.name === startPoint.name) {
            setStartPoint(prev => ({ ...prev, elevation: lastPoint.elevation }));
          }
        }

        toast.success('导入成功', {
          description: `成功导入 ${importedPoints.length} 个测点`,
        });
      } catch (error) {
        toast.error('导入失败', {
          description: '请检查文件格式是否正确',
        });
      }
    };
    reader.readAsArrayBuffer(file);
    
    // 清空input值，允许重复导入同一文件
    event.target.value = '';
  };

  // 触发文件选择
  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="space-y-6">
      {/* 项目信息 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">项目信息</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>工程名称</Label>
            <Input
              value={project.projectName}
              onChange={(e) => setProject({ ...project, projectName: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>测量日期</Label>
            <Input
              type="date"
              value={project.date}
              onChange={(e) => setProject({ ...project, date: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>承包单位</Label>
            <Input
              value={project.contractor}
              onChange={(e) => setProject({ ...project, contractor: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>监理单位</Label>
            <Input
              value={project.supervisor}
              onChange={(e) => setProject({ ...project, supervisor: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>施工标段</Label>
            <Input
              value={project.section}
              onChange={(e) => setProject({ ...project, section: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>仪器编号</Label>
            <Input
              value={project.instrumentNo}
              onChange={(e) => setProject({ ...project, instrumentNo: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>天气</Label>
            <Input
              value={project.weather}
              onChange={(e) => setProject({ ...project, weather: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>记录者</Label>
            <Input
              value={project.recorder}
              onChange={(e) => setProject({ ...project, recorder: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>检查者</Label>
            <Input
              value={project.inspector}
              onChange={(e) => setProject({ ...project, inspector: e.target.value })}
            />
          </div>
        </CardContent>
      </Card>

      {/* 起点设置 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">起点设置</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>起点名称</Label>
            <Input
              value={startPoint.name}
              onChange={(e) => setStartPoint({ ...startPoint, name: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>起点高程(m)</Label>
            <Input
              type="number"
              step="0.001"
              value={startPoint.elevation}
              onChange={(e) => setStartPoint({ ...startPoint, elevation: parseFloat(e.target.value) })}
            />
          </div>
        </CardContent>
      </Card>

      {/* 测点设置 */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">测点设置（闭合路线）</CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={downloadTemplate}>
              <Download className="w-4 h-4 mr-1" />
              下载模板
            </Button>
            <Button variant="outline" size="sm" onClick={triggerFileInput}>
              <Upload className="w-4 h-4 mr-1" />
              导入数据
            </Button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileImport}
              accept=".xlsx,.xls"
              style={{ display: 'none' }}
            />
            <Button variant="outline" size="sm" onClick={exportPoints}>
              <Download className="w-4 h-4 mr-1" />
              导出当前点
            </Button>
            <Button variant="outline" size="sm" onClick={addPoint}>
              <Plus className="w-4 h-4 mr-1" />
              添加测点
            </Button>
            <Button variant="outline" size="sm" onClick={resetToDefault}>
              <RotateCcw className="w-4 h-4 mr-1" />
              清空
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* 导入提示 */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-700">
            <div className="flex items-start gap-2">
              <FileSpreadsheet className="w-5 h-5 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium">批量导入测点数据</p>
                <p className="mt-1 text-blue-600">
                  1. 点击"下载模板"获取Excel模板文件<br/>
                  2. 按照模板格式填写测点数据（点号、距离、高程）<br/>
                  3. 点击"导入数据"选择填写好的Excel文件
                </p>
              </div>
            </div>
          </div>

          {/* 一键检查/增加测站 */}
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={analyzeAllStations}
              className="flex-1"
            >
              <Zap className="w-4 h-4 mr-2" />
              检查测站需求
            </Button>
            {stationRequirements.length > 0 && (
              <Button 
                variant="default" 
                size="sm" 
                onClick={addAllRequiredStations}
                className="flex-1 bg-orange-500 hover:bg-orange-600"
              >
                <Plus className="w-4 h-4 mr-2" />
                一键增加 {stationRequirements.reduce((sum, r) => sum + r.needAdd, 0)} 个转点
              </Button>
            )}
          </div>

          {/* 显示需要增加转点的测段 */}
          {stationRequirements.length > 0 && (
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 text-sm">
              <p className="font-medium text-orange-800 mb-2">以下测段需要增加转点：</p>
              <div className="space-y-1">
                {stationRequirements.map((req, idx) => (
                  <div key={idx} className="flex justify-between text-orange-700">
                    <span>{req.fromPoint.name} → {req.toPoint.name}</span>
                    <span>{req.reason}，需增加 {req.needAdd} 个转点</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-12 gap-2 text-sm font-medium text-muted-foreground">
            <div className="col-span-1">序号</div>
            <div className="col-span-3">点号</div>
            <div className="col-span-3">距上点距离(m)</div>
            <div className="col-span-3">设计高程(m)</div>
            <div className="col-span-2">操作</div>
          </div>
          {points.map((point, index) => (
            <div 
              key={index} 
              className={`grid grid-cols-12 gap-2 items-center p-2 rounded ${
                point.isAutoAdded ? 'bg-orange-100 border border-orange-200' : ''
              }`}
            >
              <div className="col-span-1 text-sm">{index + 1}</div>
              <div className="col-span-3">
                <Input
                  value={point.name}
                  onChange={(e) => updatePoint(index, 'name', e.target.value)}
                  placeholder="点号"
                  className={point.isAutoAdded ? 'bg-orange-50' : ''}
                />
              </div>
              <div className="col-span-3">
                <Input
                  type="number"
                  value={point.distance}
                  onChange={(e) => updatePoint(index, 'distance', parseFloat(e.target.value) || 0)}
                  placeholder="距离"
                  className={point.isAutoAdded ? 'bg-orange-50' : ''}
                />
              </div>
              <div className="col-span-3">
                <Input
                  type="number"
                  step="0.001"
                  value={point.elevation}
                  onChange={(e) => updatePoint(index, 'elevation', parseFloat(e.target.value) || 0)}
                  placeholder="高程"
                  className={point.isAutoAdded ? 'bg-orange-50' : ''}
                />
              </div>
              <div className="col-span-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removePoint(index)}
                  disabled={points.length <= 1}
                >
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
          <p className="text-sm text-muted-foreground">
            提示：最后一个点的高程应与起点相同，形成闭合路线
          </p>
        </CardContent>
      </Card>

      {/* 测量模式选择 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">测量模式</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <button
              onClick={() => setIncludeReturn(false)}
              className={`flex-1 flex items-center justify-center gap-2 p-4 rounded-lg border-2 transition-all ${
                !includeReturn
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <ArrowRight className="w-5 h-5" />
              <div className="text-left">
                <div className="font-medium">单程测量</div>
                <div className="text-sm text-muted-foreground">仅往测：BM1→TP1→TP2→BM1</div>
              </div>
            </button>
            <button
              onClick={() => setIncludeReturn(true)}
              className={`flex-1 flex items-center justify-center gap-2 p-4 rounded-lg border-2 transition-all ${
                includeReturn
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <ArrowLeftRight className="w-5 h-5" />
              <div className="text-left">
                <div className="font-medium">往返测量</div>
                <div className="text-sm text-muted-foreground">往测+返测：BM1→TP1→TP2→BM1→TP2→TP1→BM1</div>
              </div>
            </button>
          </div>
        </CardContent>
      </Card>

      {/* 错误提示和自动修复 */}
      {generationError && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="pt-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="font-medium text-red-800">生成失败</p>
                <p className="text-sm text-red-700 mt-1 whitespace-pre-line">{generationError}</p>
                {errorPointIndex !== null && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="mt-3 border-red-300 text-red-700 hover:bg-red-100"
                    onClick={autoAddTurningPoint}
                  >
                    <Wand2 className="w-4 h-4 mr-2" />
                    自动增加转点
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 生成按钮 */}
      <Button className="w-full" size="lg" onClick={handleGenerate}>
        <Play className="w-5 h-5 mr-2" />
        生成测量数据
      </Button>
    </div>
  );
}
