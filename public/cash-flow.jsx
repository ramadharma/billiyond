import { useEffect, useRef, useState } from 'react';
import { Area, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { daysInMonth, exchange } from './model.js';
import { dateText, displayMoney, empty, money } from './ui.jsx';

export default function CashFlow({ entries, currency, month, rates, phone }) {
  const chart = useRef(null);
  const [inView, setInView] = useState(false);
  const hasCashFlow = entries.some((e) => ['income', 'expense', 'dividend'].includes(e.type));

  useEffect(() => {
    if (!hasCashFlow || inView) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setInView(true);
      observer.disconnect();
    });
    observer.observe(chart.current);
    return () => observer.disconnect();
  }, [hasCashFlow, inView]);

  if (!hasCashFlow)
    return empty(
      'No cash flow yet',
      'Income and expenses for this month will appear here.',
      'investments',
      '',
      'chart-empty'
    );
  const points = new Map();
  const count = daysInMonth(month);
  for (const entry of entries) {
    const amount = exchange(entry.amount, entry.currency, currency, rates, entry.date).value;
    if (amount == null) continue;
    const day = Number(entry.date.slice(8));
    const row = points.get(day) || [0, 0];
    row[entry.type === 'expense' ? 1 : 0] += amount;
    points.set(day, row);
  }
  const curve = [[0], [0]];
  for (let day = 1; day <= count; day++) {
    curve.forEach((line, i) => line.push(line.at(-1) + (points.get(day)?.[i] || 0)));
  }
  const maxValue = Math.max(...curve[0], ...curve[1]);
  const multiple = 10 ** Math.floor(Math.log10(Math.max(maxValue / 4, 1)));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * multiple).find((value) => value * 4 >= maxValue);
  const high = step * 4;
  const data = curve[0].map((income, day) => ({ day, income, expenses: curve[1][day] }));
  const shortMonth = dateText(month + '-01', { month: 'short' });
  const ticks = phone ? [1, 10, 20, count] : [1, 5, 10, 15, 20, 25, count];
  const label =
    'Cumulative income ' +
    money(curve[0].at(-1), currency) +
    '; cumulative expenses ' +
    money(curve[1].at(-1), currency);
  return (
    <ChartContainer
      ref={chart}
      data-in-view={inView || undefined}
      config={cashFlowConfig}
      className="cash-flow-chart"
      role="group"
      aria-label={label}
    >
      <ComposedChart data={data} margin={{ top: 12, right: 16, bottom: 4, left: 0 }} accessibilityLayer>
        <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="2 4" />
        <YAxis
          width={phone ? 56 : 68}
          domain={[0, high]}
          ticks={[0, step, step * 2, step * 3, high]}
          axisLine={false}
          tickLine={false}
          tickFormatter={(value) => money(value, currency, true)}
          fontSize={11}
        />
        <XAxis
          type="number"
          dataKey="day"
          domain={[0, count]}
          ticks={ticks}
          minTickGap={phone ? 4 : 8}
          axisLine={false}
          tickLine={false}
          tickFormatter={(day) => day + ' ' + shortMonth}
          fontSize={11}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              labelFormatter={(_, items) => items[0]?.payload.day + ' ' + shortMonth}
              formatter={(value, name) => (
                <div className="flex w-full justify-between gap-4">
                  <span>{cashFlowConfig[name].label}</span>
                  {displayMoney(value, currency)}
                </div>
              )}
            />
          }
        />
        <Area
          type="linear"
          dataKey="income"
          stroke="var(--color-income)"
          fill="var(--color-income)"
          fillOpacity={0.08}
          strokeWidth={2}
          className="chart-series"
          isAnimationActive={false}
        />
        <Line
          type="linear"
          dataKey="expenses"
          stroke="var(--color-expenses)"
          strokeDasharray="4 4"
          strokeWidth={2}
          className="chart-series"
          dot={false}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ChartContainer>
  );
}

const cashFlowConfig = {
  income: { label: 'Income', color: 'var(--chart-1)' },
  expenses: { label: 'Expenses', color: 'var(--chart-4)' }
};
