import React, { useEffect, useRef } from 'react';
import {
  createChart,
  AreaSeries,
  LineSeries,
  ColorType,
  LineStyle,
  type IChartApi,
  type ISeriesApi,
  type Time,
} from 'lightweight-charts';
import type { GoldPoint } from '../data/gold_price';

interface GoldChartProps {
  points: GoldPoint[];
  currency: 'VND' | 'USD';
  /** true: trục thời gian theo giờ (Hôm nay); false: theo ngày */
  intraday: boolean;
  height?: number;
}

/** Lệch múi giờ địa phương (giây) — lightweight-charts luôn hiển thị theo UTC */
const TZ_SHIFT = -new Date().getTimezoneOffset() * 60;

/**
 * Biểu đồ giá vàng siêu nhẹ (~45KB, vẽ Canvas):
 * - Vùng vàng kim = giá mua vào; đường hồng nét đứt = giá bán ra.
 * - Chart chỉ tạo 1 lần, khi có dữ liệu mới chỉ gọi setData → không tốn CPU vẽ lại DOM.
 */
const GoldChart: React.FC<GoldChartProps> = ({ points, currency, intraday, height = 320 }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const buyRef = useRef<ISeriesApi<'Area'> | null>(null);
  const sellRef = useRef<ISeriesApi<'Line'> | null>(null);

  // Tạo chart một lần khi mount, huỷ khi unmount (giải phóng canvas + ResizeObserver)
  useEffect(() => {
    if (!boxRef.current) return;
    const chart = createChart(boxRef.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: '#94a3b8',
        fontFamily: 'inherit',
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: 'rgba(51,65,85,0.25)' },
        horzLines: { color: 'rgba(51,65,85,0.35)' },
      },
      rightPriceScale: { borderColor: 'rgba(71,85,105,0.5)' },
      timeScale: { borderColor: 'rgba(71,85,105,0.5)' },
      crosshair: {
        vertLine: { color: 'rgba(251,191,36,0.4)', labelBackgroundColor: '#b45309' },
        horzLine: { color: 'rgba(251,191,36,0.4)', labelBackgroundColor: '#b45309' },
      },
      handleScroll: false,
      handleScale: false,
    });
    buyRef.current = chart.addSeries(AreaSeries, {
      lineColor: '#fbbf24',
      topColor: 'rgba(251,191,36,0.35)',
      bottomColor: 'rgba(251,191,36,0.02)',
      lineWidth: 2,
      title: 'Mua',
    });
    sellRef.current = chart.addSeries(LineSeries, {
      color: '#fb7185',
      lineWidth: 2,
      lineStyle: LineStyle.Dashed,
      title: 'Bán',
    });
    chartRef.current = chart;
    return () => {
      chart.remove();
      chartRef.current = null;
      buyRef.current = null;
      sellRef.current = null;
    };
  }, []);

  // Cập nhật định dạng giá + trục thời gian khi đổi loại vàng / khung thời gian
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.applyOptions({
      localization: {
        locale: 'vi-VN',
        // VND hiển thị theo triệu đồng/lượng cho gọn; USD giữ nguyên
        priceFormatter: (p: number) =>
          currency === 'USD'
            ? p.toLocaleString('vi-VN', { maximumFractionDigits: 1 })
            : `${(p / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} tr`,
      },
      timeScale: { timeVisible: intraday, secondsVisible: false },
    });
  }, [currency, intraday]);

  // Đổ dữ liệu
  useEffect(() => {
    const buy = buyRef.current;
    const sell = sellRef.current;
    if (!buy || !sell) return;
    const toTime = (t: string | number): Time =>
      (typeof t === 'number' ? t + TZ_SHIFT : t) as Time;
    buy.setData(points.map((p) => ({ time: toTime(p.time), value: p.buy })));
    // XAU/USD không có giá bán → ẩn đường bán
    const sells = points.filter((p) => p.sell > 0);
    sell.setData(sells.map((p) => ({ time: toTime(p.time), value: p.sell })));
    chartRef.current?.timeScale().fitContent();
  }, [points]);

  return <div ref={boxRef} style={{ height }} className="w-full" />;
};

export default GoldChart;
