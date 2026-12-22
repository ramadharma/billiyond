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
  keyValues,
  listRow,
  meter,
  Panel,
  table
} from './ui.jsx';

const short = (amount) => (amount % 1000 ? money(amount) : amount / 1000 + 'k');
const tones = ['pink', 'amber', 'teal', 'indigo', 'coral', 'olive', 'cyan', 'plum'];
const point = (degrees, radius) => {
  const angle = ((degrees - 90) * Math.PI) / 180;
  return `${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius).toFixed(2)}`;
};

function Wheel({ options, amount, turns, turning }) {
  const size = 360 / options.length;
  const landed = options.indexOf(amount);
  const rotation = turns * 360 - (landed < 0 ? 0 : (landed + 0.5) * size);
  return (
    <div className="wheel">
      <svg viewBox="-100 -100 200 200" role="img" aria-label={'Wheel amounts: ' + options.map(short).join(', ')}>
        <g className={turning ? 'wheel-turning' : undefined} style={{ transform: `rotate(${rotation}deg)` }}>
          {options.map((option, index) => (
            <g key={option} className={`tone-${tones[index]}`}>
              {options.length === 1 ? (
                <circle r="96" />
              ) : (
                <path
                  d={`M0 0L${point(index * size, 96)}A96 96 0 ${size > 180 ? 1 : 0} 1 ${point((index + 1) * size, 96)}Z`}
                />
              )}
              <text transform={`rotate(${(index + 0.5) * size}) translate(0 -64)`}>{short(option)}</text>
            </g>
          ))}
        </g>
        <circle className="wheel-hub" r="13" />
      </svg>
      <span className="wheel-pointer" aria-hidden="true" />
    </div>
  );
}

const spinLabel = ({ options, available }) => (options.length || !available ? 'Spin' : 'Use ' + money(available));

function todayPanel(s) {
  const now = budgetDay(s.book);
  const spinning = Boolean(s.spin);
  const amount = s.spin ? s.spin.amount : now.spin;
  const left = now.spin - now.spent;
  const canSpin = now.spin == null && now.available > 0;
  let result;
  if (spinning) result = <p className="muted">Spinning…</p>;
  else if (now.spin != null)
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
  else result = <p className="muted">Spin before you go out. The result comes off this week’s budget.</p>;
  return (
    <Panel className="collection">
      {cardHead('Today', 'spin', dateText(today(), { weekday: 'short', day: 'numeric', month: 'short' }))}
      <CardContent className="card-body spin-body">
        {now.options.length > 0 && (amount == null || now.options.includes(amount)) && (
          <Wheel options={now.options} amount={amount} turns={s.spinTurns} turning={spinning} />
        )}
        <div className="spin-result">{result}</div>
      </CardContent>
      {now.spin != null && !spinning
        ? cardActions(btn('Undo spin', 'budget-unspin', { classes: 'small ghost' }))
        : cardActions(
            btn(spinLabel(now), 'budget-spin', {
              glyph: 'spin',
              classes: 'primary',
              data: { disabled: spinning || !canSpin }
            })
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
            ? table(entries, s.book)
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
