"use client";
import { useRef, useEffect } from "react";
import * as ec from "echarts/core";
import { LineChart, BarChart, PieChart, HeatmapChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  VisualMapComponent,
  MarkLineComponent,
  AriaComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
ec.use([
  LineChart,
  BarChart,
  PieChart,
  HeatmapChart,
  GridComponent,
  TooltipComponent,
  VisualMapComponent,
  MarkLineComponent,
  AriaComponent,
  CanvasRenderer,
]);
export default function Chart({
  option,
  height = 240,
  label,
}: {
  option: ec.EChartsCoreOption;
  height?: number;
  label: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const chart = ec.init(el.current!);
    chart.setOption({
      aria: { enabled: true, description: label },
      animation: false,
      textStyle: { fontFamily: "Inter Variable", color: "#a1abb8" },
      tooltip: {
        trigger: "axis",
        confine: true,
        backgroundColor: "#161e26",
        borderColor: "#34404a",
        textStyle: { color: "#fff", fontSize: 12 },
      },
      grid: { top: 14, left: 60, right: 18, bottom: 36 },
      ...option,
    });
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(el.current!);
    return () => {
      ro.disconnect();
      chart.dispose();
    };
  }, [option, label]);
  return <div ref={el} style={{ height, width: "100%" }} />;
}
