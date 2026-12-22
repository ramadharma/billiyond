import { useLayoutEffect, useRef } from 'react';
import { CardContent } from '@/components/ui/card';
import { budgetDay, budgetWeek, money, shiftDay, today, weekStart } from './model.js';
import {
  badge,
  btn,
  cardActions,
  cardHead,
  cardList,
  collection,
  CountMoney,
  dateText,
  displayMoney,
  Dropdown,
  empty,
  heading,
  icon,
  keyValues,
  listRow,
  meter,
  Panel,
  table
} from './ui.jsx';
import { wheelTick } from './sound.js';

const short = (amount) => (amount % 1000 ? money(amount) : amount / 1000 + 'k');
const point = (degrees, radius) => {
  const angle = ((degrees - 90) * Math.PI) / 180;
  return `${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius).toFixed(2)}`;
};
const radius = 95.5;
const spinTime = 4000;
// An odd count keeps the middle of each segment, where the wheel stops, clear of pegs.
const pegsPerSegment = (count) => [15, 9, 5][count - 1] || (count < 7 ? 3 : 1);

function Wheel({ options, amount, turns, turning }) {
  const disc = useRef(null);
  const pointer = useRef(null);
  const angle = useRef(null);
  const size = 360 / options.length;
  const pegGap = size / pegsPerSegment(options.length);
  const landed = options.indexOf(amount);
  const target = landed < 0 ? null : turns * 360 - (landed + 0.5) * size;

  useLayoutEffect(() => {
    const from = angle.current ?? -size / 2;
    const place = (next, tilt = 0) => {
      angle.current = next;
      disc.current.style.transform = `rotate(${next}deg)`;
      pointer.current.style.transform = `rotate(${tilt}deg)`;
    };
    if (!turning || target == null) {
      place(target ?? from);
      return;
    }
    let frame;
    let tilt = 0;
    let peg = Math.floor(from / pegGap);
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, Math.max(0, now - start) / spinTime);
      const next = from + (target - from) * (1 - (1 - progress) ** 4);
      // Each peg pushes the pointer aside, then lets it fall back.
      const past = ((next % pegGap) + pegGap) % pegGap;
      tilt += ((past < 7 ? -3.2 * past : 0) - tilt) * 0.45;
      place(next, progress === 1 ? 0 : tilt);
      if (Math.floor(next / pegGap) !== peg) {
        peg = Math.floor(next / pegGap);
        wheelTick();
      }
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, turning, size, pegGap]);

  const done = landed >= 0 && !turning;
  return (
    <div className={`wheel${done ? ' wheel-done' : ''}`}>
      <svg viewBox="-104 -104 208 208" role="img" aria-label={'Wheel amounts: ' + options.map(short).join(', ')}>
        <defs>
          <radialGradient id="wheel-shade" gradientUnits="userSpaceOnUse" cx="0" cy="0" r={radius}>
            <stop offset=".72" stopOpacity="0" />
            <stop offset="1" stopOpacity=".16" />
          </radialGradient>
        </defs>
        <circle className="wheel-rim" r="101" />
        <circle className="wheel-base" r={radius} />
        <g ref={disc}>
          {options.map((option, index) => (
            <g
              key={option}
              className={`wheel-segment${done && index === landed ? ' wheel-winner' : ''}`}
              style={{ '--segment': `var(--wheel-${index + 1})` }}
            >
              {options.length === 1 ? (
                <circle r={radius} />
              ) : (
                <path
                  d={`M0 0L${point(index * size, radius)}A${radius} ${radius} 0 0 1 ${point((index + 1) * size, radius)}Z`}
                />
              )}
              <text transform={`rotate(${(index + 0.5) * size}) translate(0 -63)`}>{short(option)}</text>
            </g>
          ))}
          {Array.from({ length: Math.round(360 / pegGap) }, (_, index) => {
            const [cx, cy] = point(index * pegGap, 98.6).split(' ');
            return <circle key={index} className="wheel-peg" cx={cx} cy={cy} r="1.2" />;
          })}
        </g>
        <circle r={radius} fill="url(#wheel-shade)" pointerEvents="none" />
      </svg>
      <svg className="wheel-pointer" viewBox="0 0 28 36" aria-hidden="true">
        <g ref={pointer}>
          <path d="M6 2h16a4 4 0 0 1 3.7 5.5L16.8 31a3 3 0 0 1-5.6 0L2.3 7.5A4 4 0 0 1 6 2Z" />
        </g>
      </svg>
      {done ? (
        <span className="wheel-hub">{icon('heart', 24)}</span>
      ) : (
        btn('Spin', 'budget-spin', { classes: 'primary wheel-hub', data: { disabled: turning } })
      )}
    </div>
  );
}

const spinLabel = ({ options, available }) => (options.length ? 'Spin' : 'Use ' + money(available));

function todayPanel(s) {
  const now = budgetDay(s.book);
  const spinning = Boolean(s.spin);
  const amount = s.spin ? s.spin.amount : now.spin;
  const left = now.spin - now.spent;
  let result;
  if (now.spin != null && !spinning)
    result = (
      <>
        <p className="muted">Today’s limit</p>
        <strong className="balance-value">{displayMoney(now.spin, 'IDR')}</strong>
        <p className={left < 0 ? 'negative' : 'muted'}>
          {left < 0 ? money(-left) + ' over today’s limit' : money(left) + ' left today'}
        </p>
      </>
    );
  else if (!now.available) result = <p className="muted">This week’s budget is used up. It resets on Monday.</p>;
  else if (!now.options.length)
    result = <p className="muted">The rest of this week’s budget is smaller than any wheel amount.</p>;
  else
    result = (
      <>
        <p className="muted">Left this week</p>
        <strong className="balance-value">{displayMoney(now.week.remaining, 'IDR')}</strong>
        <p className="muted">{spinning ? 'Spinning…' : 'Spin for today’s limit'}</p>
      </>
    );
  return (
    <Panel className="collection">
      {cardHead(
        'Today · ' + dateText(today(), { weekday: 'short', day: 'numeric', month: 'short' }),
        'spin',
        now.spin != null && !spinning && btn('Undo spin', 'budget-unspin', { classes: 'small' })
      )}
      <CardContent className="card-body spin-body">
        {now.options.length > 0 && (amount == null || now.options.includes(amount)) && (
          <Wheel options={now.options} amount={amount} turns={s.spinTurns} turning={spinning} />
        )}
        <div className="spin-result">{result}</div>
      </CardContent>
      {now.spin == null && now.available > 0 && !now.options.length &&
        cardActions(
          btn(spinLabel(now), 'budget-spin', { classes: 'primary', data: { disabled: spinning } })
        )}
    </Panel>
  );
}

const range = (start) =>
  dateText(start, { day: 'numeric', month: 'short' }) + ' – ' + dateText(shiftDay(start, 6));

function weekPicker(s, selected) {
  const current = weekStart(today());
  const dates = [
    ...s.book.spins.filter((spin) => !spin.cancelled).map((spin) => spin.id),
    ...s.book.transactions.filter((entry) => entry.budget).map((entry) => entry.date),
    selected
  ].map(weekStart);
  const earliest = [current, ...dates].sort()[0];
  const items = [];
  for (let week = [current, ...dates].sort().at(-1); week >= earliest; week = shiftDay(week, -7))
    items.push([week, week === current ? 'This week' : range(week)]);
  return (
    <Dropdown
      aria-label="Budget week"
      data-filter="budgetWeek"
      items={items}
      value={selected}
      onChange={(next) => s.setFilter('budgetWeek', next)}
    />
  );
}

const percentUsed = ({ limit }, remaining) => Math.max(0, Math.round(((limit - remaining) / limit) * 100));
const weekText = (week) => (week.remaining < 0 ? 'over budget this week' : 'left this week');

function dayRow(day) {
  const count = day.entries.length;
  const details = [
    day.spin == null ? 'No spin' : 'Spin ' + money(day.spin),
    count + (count === 1 ? ' transaction' : ' transactions')
  ].join(' · ');
  const left = day.spin == null ? null : day.spin - day.spent;
  return listRow(
    <div className="title-stack">
      <strong>{dateText(day.date, { weekday: 'short', day: 'numeric', month: 'short' })}</strong>
      <div className="subtle">{details}</div>
    </div>,
    <>
      {left > 0 && badge(money(left) + ' left', 'green')}
      {left < 0 && badge(money(-left) + ' over', 'red')}
      {displayMoney(day.spent, 'IDR')}
    </>
  );
}

export function budget(s) {
  const selected = s.budgetWeek || weekStart(today());
  const isCurrent = selected === weekStart(today());
  const week = budgetWeek(s.book, selected);
  // Unused spins are free again once a week ends, so a past week only compares spending.
  const balance = isCurrent ? week.remaining : week.limit - week.spent;
  const days = week.days.filter((day) => day.spin != null || day.entries.length);
  const entries = days.flatMap((day) => day.entries).reverse();
  return (
    <>
      {heading(
        'Date budget',
        'Spin for a daily limit and see what you spend together.',
        btn('Edit budget', 'budget-edit', { glyph: 'edit' })
      )}
      <div className="dashboard-grid budget-grid">
        {todayPanel(s)}
        <Panel className="collection">
          {cardHead('Week', 'calendar', weekPicker(s, selected))}
          <CardContent className="card-body record-body">
            <div>
              <div className="record-main">
                <CountMoney amount={Math.abs(balance)} currency="IDR" />
              </div>
              <p className={balance < 0 ? 'negative' : 'muted'}>
                {isCurrent ? weekText(week) : balance < 0 ? 'over budget' : 'left to save'}
              </p>
            </div>
            {meter(percentUsed(week, balance), 'Weekly budget used')}
            {keyValues([
              ['Weekly budget', displayMoney(week.limit, 'IDR')],
              ['Spin limits', displayMoney(week.spun, 'IDR')],
              ['Spent', displayMoney(week.spent, 'IDR')],
              ...(isCurrent ? [['Left to save', displayMoney(week.savings, 'IDR')]] : [])
            ])}
            {isCurrent && (
              <p className="subtle">
                Left to save is the weekly budget minus spending so far. It is final after Sunday.
              </p>
            )}
          </CardContent>
        </Panel>
      </div>
      <div className="dashboard-grid">
        {collection(
          'Budget transactions',
          entries.length
            ? table(entries, s.book, { tagged: false })
            : empty('No budget transactions', 'Turn on Date budget when you add an expense.', 'transactions'),
          { glyph: 'transactions' }
        )}
        {collection(
          'Daily breakdown',
          days.length
            ? cardList(days.map(dayRow).reverse(), ['Day', 'Spent'])
            : empty('No activity this week', 'Spins and spending will appear here by day.', 'calendar'),
          { glyph: 'reports' }
        )}
      </div>
    </>
  );
}

export function budgetCard(s, link) {
  const now = budgetDay(s.book);
  const { week } = now;
  const left = now.spin - now.spent;
  return (
    <Panel className="collection budget-card">
      {cardHead('Date budget', 'heart', link)}
      <CardContent className="card-body budget-summary">
        <div className="budget-week">
          <p>
            <strong className="record-main">{displayMoney(Math.abs(week.remaining), 'IDR')}</strong>{' '}
            <span className={week.remaining < 0 ? 'negative' : 'muted'}>{weekText(week)}</span>
          </p>
          {meter(percentUsed(week, week.remaining), 'Weekly budget used')}
        </div>
        {now.spin != null ? (
          <div className="budget-today">
            <span className="muted">Today’s limit</span>
            <strong>{displayMoney(now.spin, 'IDR')}</strong>
            {left < 0 ? badge(money(-left) + ' over', 'red') : badge(money(left) + ' left', 'green')}
          </div>
        ) : now.available > 0 ? (
          btn(spinLabel(now), 'budget-spin', { glyph: 'spin', classes: 'primary' })
        ) : (
          badge('Resets on Monday')
        )}
      </CardContent>
    </Panel>
  );
}
