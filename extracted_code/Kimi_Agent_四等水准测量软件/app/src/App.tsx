import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ConfigPanel } from '@/components/ConfigPanel';
import { RecordTable } from '@/components/RecordTable';
import type { MeasurementRecord } from '@/types/leveling';
import { generateMeasurementData, createDefaultRoute } from '@/utils/levelingSimulator';
import { Toaster } from '@/components/ui/sonner';
import { toast } from 'sonner';
import { FileText, Settings, Calculator } from 'lucide-react';

function App() {
  const [record, setRecord] = useState<MeasurementRecord | null>(null);
  const [activeTab, setActiveTab] = useState('config');

  const handleGenerate = (config: {
    project: {
      projectName: string;
      contractor: string;
      supervisor: string;
      section: string;
      instrumentNo: string;
      date: string;
      weather: string;
      recorder: string;
      inspector: string;
    };
    startPoint: { name: string; elevation: number };
    points: { name: string; distance: number; elevation: number }[];
    includeReturn: boolean;
  }, onError?: (error: Error) => void) => {
    try {
      // 创建水准路线
      const route = createDefaultRoute(config.startPoint, config.points);
      
      // 生成测量数据
      const measurementRecord = generateMeasurementData(route, config.project, config.includeReturn);
      
      setRecord(measurementRecord);
      setActiveTab('record');
      
      const modeText = config.includeReturn ? '往返测' : '单程';
      toast.success('测量数据生成成功', {
        description: `${modeText}模式：共生成 ${measurementRecord.stations.length} 个测站的数据`,
      });
    } catch (error) {
      const err = error instanceof Error ? error : new Error('未知错误');
      if (onError) {
        onError(err);
      } else {
        toast.error('生成失败', {
          description: err.message,
        });
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* 头部 */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
                <Calculator className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">四等水准测量模拟系统</h1>
                <p className="text-sm text-slate-500">自动生成测量记录表 | 水准平差计算 | Excel导出</p>
              </div>
            </div>
            <div className="text-sm text-slate-500">
              符合《工程测量标准》GB 50026-2020
            </div>
          </div>
        </div>
      </header>

      {/* 主内容 */}
      <main className="max-w-7xl mx-auto px-4 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="config" className="flex items-center gap-2">
              <Settings className="w-4 h-4" />
              参数配置
            </TabsTrigger>
            <TabsTrigger value="record" className="flex items-center gap-2" disabled={!record}>
              <FileText className="w-4 h-4" />
              测量记录表
            </TabsTrigger>
          </TabsList>

          <TabsContent value="config" className="space-y-6">
            <ConfigPanel onGenerate={handleGenerate} />
          </TabsContent>

          <TabsContent value="record" className="space-y-6">
            {record && <RecordTable record={record} />}
          </TabsContent>
        </Tabs>
      </main>

      {/* 底部 */}
      <footer className="bg-white border-t border-slate-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="text-center text-sm text-slate-500">
            <p>四等水准测量模拟系统 | 自动生成符合规范的测量数据</p>
            <p className="mt-1">限差标准：视距≤100m | 前后视距差≤5m | 累积视距差≤10m | 闭合差≤±20√L mm</p>
          </div>
        </div>
      </footer>

      <Toaster />
    </div>
  );
}

export default App;
