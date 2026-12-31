import { lazy, Suspense } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  active,
  balance,
  bills,
  currencies,
  daysInMonth,
  debtSummary,
  digits,
  find,
  goalSummary,
  major,
  monthName,
  position,
  projectSummary,
  shiftDay,
  shiftMonth,
  today,
  totalMoney
} from './model.js';
import { report, selectEntries } from './report.js';
import { budget, budgetCard } from './budget.jsx';
import { soundOn } from './sound.js';
import {
  badge,
  btn,
  cardActions,
  cardHead,
  cardList,
  collection,
  CountMoney,
  dateControl,
  dateText,
  displayMoney,
  Dropdown,
  empty,
  heading,
  icon,
  itemBtn,
  keyValues,
  link,
  linkTo,
  listRow,
  meter,
  money,
  paginator,
  Panel,
  selectControl,
  segmentControl,
  showTotal,
  statusTone,
  symbol,
  tabbar,
  table,
  titleCase,
  typeNames,
  walletGlyph,
  withEmpty
} from './ui.jsx';

export { budget };
const CashFlow = lazy(() => import('./cash-flow.jsx'));

const add = (label, action) => btn(label, action, { classes: 'primary', glyph: 'plus' });
const cardLink = (label, page) => (
  <a className="card-link" href={linkTo(page)} data-nav={page} aria-label={label}>
    {icon('arrow', 18)}
  </a>
);
const edit = (action, id) => itemBtn('Edit', action, id, 'edit');
const nameWith = (name, desc, glyph, tone) => (
  <div className="with-icon">
    {symbol(glyph, tone)}
    <div className="title-stack">
      <strong className="truncate" title={name}>
        {name}
      </strong>
      {desc ? (
        <div className="subtle truncate" title={desc}>
          {desc}
        </div>
      ) : (
        ''
      )}
    </div>
  </div>
);
const record = (name, glyph, description, right, content, actions) => (
  <Panel className="record">
    {cardHead(name, glyph, right)}
    <CardContent className="card-body record-body">
      {description && <p className="record-note">{description}</p>}
      {content}
    </CardContent>
    {cardActions(actions)}
  </Panel>
);
const noWallet = () => (
  <>
    {empty('Create a wallet first', 'A wallet holds the balance for your transactions.', 'wallet')}
    {cardActions(link('Open wallets', 'wallets'))}
  </>
);
const getChanged = (now, old) =>
  now?.total != null && old?.total > 0 && !now.partial && !old.partial
    ? Math.round(((now.total - old.total) / old.total) * 1000) / 10
    : null;
const changeLabel = (change, lowerIsGood = false) => {
  const tone = change === 0 ? 'neutral' : change < 0 === lowerIsGood ? 'green' : lowerIsGood ? 'red' : 'neutral';
  return badge((change > 0 ? '+' : change < 0 ? '−' : '') + Math.abs(change).toFixed(1) + '%', tone);
};
const metric = (label, glyph, value, currency) => (
  <Panel className="metric">
    {cardHead(label, glyph, undefined, 'h3')}
    <CardContent className="card-body metric-body">
      <strong className="metric-value">
        <CountMoney amount={value.total} currency={currency} />
        {value.partial && badge('Partial', 'blue')}
      </strong>
      <div className="metric-sub" />
    </CardContent>
  </Panel>
);
const positionStatus = (value, partial, stale) =>
  partial ? 'Partial' : stale ? 'Estimate' : value >= 100 ? 'Reached' : 'Active';
const signed = (number, currency) => (
  <span className={number > 0 ? 'positive' : number < 0 ? 'negative' : ''}>
    {number > 0 ? '+' : ''}
    {displayMoney(number, currency)}
  </span>
);
const tonedStatus = (state) => badge(state, statusTone(state), true);
const shortDate = (day) => dateText(day, { day: 'numeric', month: 'short' });
const priceAge = (date) => {
  const elapsed = Math.max(0, Math.floor((Date.now() - Date.parse(date)) / 3_600_000));
  if (!elapsed) return 'Less than an hour old';
  if (elapsed < 24) return elapsed + (elapsed === 1 ? ' hour old' : ' hours old');
  const days = Math.floor(elapsed / 24);
  return days + (days === 1 ? ' day old' : ' days old');
};

function monthField(s) {
  const firstEntry = s.entries.at(-1)?.date.slice(0, 7);
  const lastEntry = s.entries[0]?.date.slice(0, 7);
  const current = today().slice(0, 7);
  const latest = [current, lastEntry || current].sort().at(-1);
  const earliest = [firstEntry || current, shiftMonth(current, -11)].sort()[0];
  const items = [];
  for (let month = latest; month >= earliest; month = shiftMonth(month, -1))
    items.push([month, monthName(month, true)]);
  return (
    <Dropdown
      className="btn period"
      aria-label="Overview month"
      data-filter="month"
      leading={icon('calendar', 15)}
      items={items}
      value={s.month}
      onChange={(next) => s.setFilter('month', next)}
    />
  );
}

function goalItem(goal, s) {
  const g = goalSummary(goal, s.book, s.entries, s.rates);
  const state = positionStatus(g.percent, g.partial, g.stale);
  return (
    <li className="goal-block">
      <div className="goal-head">
        {nameWith(goal.name, '', 'goals')}
        <span className="goal-percent">{g.percent}%</span>
      </div>
      {meter(g.percent, goal.name)}
      <div className="goal-amounts">
        <span>
          <strong>{displayMoney(g.total, g.wallet.currency)}</strong> / {money(goal.target, g.wallet.currency, true)}
        </span>
        {['Partial', 'Estimate'].includes(state) ? (
          tonedStatus(state)
        ) : goal.due ? (
          <span>{shortDate(goal.due)}</span>
        ) : (
          ''
        )}
      </div>
    </li>
  );
}

function billRow(bill, book, onDashboard = false) {
  const { subscription: sub, payment, status, date } = bill;
  const w = find(book.wallets, payment?.wallet || sub.wallet);
  const data = { 'data-id': sub.id, 'data-due': date };
  const action = payment ? 'Edit payment' : onDashboard && status === 'Upcoming' ? '' : 'Confirm payment';
  return listRow(
    nameWith(sub.name, shortDate(date) + ' · ' + w.name, 'subscriptions'),
    <>
      {tonedStatus(status)}
      {displayMoney(payment?.amount ?? sub.amount, w.currency)}
      {action && (onDashboard ? (
        <Button type="button" variant="outline" size="xs" data-action="bill-payment" {...data}>
          {action}
        </Button>
      ) : btn(action, 'bill-payment', { classes: 'small', data }))}
    </>
  );
}

function spendingAllocation(categories, currency, partial) {
  const known = categories.filter((item) => item.total > 0);
  const segments = known.slice(0, 4);
  if (known.length > 4) {
    segments.splice(3, 1, {
      category: { name: 'Other categories', tone: 'neutral' },
      total: known.slice(3).reduce((sum, item) => sum + item.total, 0)
    });
  }
  if (!segments.length) {
    return (
      <div className="allocation">
        <h3>Spending by category</h3>
        <p className="subtle allocation-empty">
          {partial ? 'Amounts unavailable in ' + currency : 'No expenses in this period'}
        </p>
      </div>
    );
  }
  const total = segments.reduce((sum, item) => sum + item.total, 0);
  return (
    <div className="allocation">
      <h3>Spending by category {partial ? badge('Partial', 'blue') : ''}</h3>
      <div className="allocation-bar" aria-hidden="true">
        {segments.map(({ category, total: amount }) => (
          <span
            key={category.id || 'other-categories'}
            className={`tone-${category.tone}`}
            style={{ flex: (amount / total) * 100 }}
            title={category.name + ' · ' + money(amount, currency)}
          ></span>
        ))}
      </div>
      <div className="allocation-legend">
        {segments.map(({ category, total: amount }) => (
          <div key={category.id || 'other-categories'} className={`tone-${category.tone}`}>
            <i className="dot" aria-hidden="true"></i>
            <span className="truncate" title={category.name}>
              {category.name}
            </span>
            <strong>{displayMoney(amount, currency, true)}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
export function overview(s) {
  const { book, entries, rates, month } = s;
  const cur = book.settings.currency;
  const previous = shiftMonth(month, -1);
  const current = report(book, { start: month + '-01', end: month + '-' + daysInMonth(month) }, rates);
  const before = report(book, { start: previous + '-01', end: previous + '-' + daysInMonth(previous) }, rates);
  const investments = current.valuation.filter((p) => p.quantity !== '0');
  const withBalances = book.wallets.map((w) => ({
    ...w,
    amount: balance(w, entries),
    open: investments.some((p) => p.asset.wallet === w.id)
  }));
  const cashWallets = withBalances.filter((w) => w.amount || (!w.archived && w.kind !== 'Investment'));
  const cash = totalMoney(cashWallets, cur, rates);
  const visibleWallets = [
    ...cashWallets,
    ...withBalances.filter((w) => !cashWallets.includes(w) && (!w.archived || w.open))
  ];
  const projects = active(book.projects);
  const investmentTotal = totalMoney(
    [
      ...investments.map((p) => ({ amount: p.value, currency: p.asset.currency })),
      ...projects.map((p) => ({ amount: p.value, currency: p.currency }))
    ],
    cur,
    rates
  );
  const outstanding = (type) =>
    totalMoney(
      book.debts
        .filter((d) => d.kind === type)
        .map((d) => ({ amount: debtSummary(d).remaining, currency: d.currency })),
      cur,
      rates
    );
  const goals = active(book.goals).slice(0, 2);
  const upcoming = bills(book).filter((bill) => !bill.payment);
  const cashMoves = current.entries
    .filter((e) => ['income', 'expense', 'dividend'].includes(e.type))
    .map((e) => ({ ...e, currency: find(book.wallets, e.wallet).currency }));
  const compareName = dateText(previous + '-01', { month: 'short' });
  const periodSummary = (value, last, lowerIsGood) => {
    const delta = getChanged(value, last);
    return value.partial ? (
      badge('Partial conversion', 'blue')
    ) : delta == null ? (
      <small>Recorded this period</small>
    ) : (
      <>
        {changeLabel(delta, lowerIsGood)}
        <small>vs {compareName}</small>
      </>
    );
  };
  const listWallets = visibleWallets
    .slice(0, 5)
    .map((w) =>
      listRow(
        nameWith(
          w.name,
          [w.provider !== w.name ? w.provider : '', w.kind, w.archived ? 'Archived' : ''].filter(Boolean).join(' · '),
          walletGlyph(w)
        ),
        displayMoney(w.amount, w.currency)
      )
    );
  const positions = [
    listRow(
      <a className="text-link" data-nav="investments" href="/investments">
        {nameWith('Investment value', '', 'investments')}
      </a>,
      showTotal(investmentTotal, cur)
    ),
    listRow(
      <a className="text-link" data-nav="debts" href="/debts">
        {nameWith('I owe', '', 'debts')}
      </a>,
      showTotal(outstanding('owed'), cur)
    ),
    listRow(
      <a className="text-link" data-nav="debts" href="/debts">
        {nameWith('Owed to me', '', 'saving')}
      </a>,
      showTotal(outstanding('lent'), cur)
    )
  ];
  const setup = book.wallets.length ? (
    ''
  ) : (
    <Alert className="report-note">
      <AlertDescription>
        Start with a wallet to keep your balance and transactions in sync. {link('Set up a wallet', 'wallets')}
      </AlertDescription>
    </Alert>
  );
  const summaryMetric = (label, glyph, figure, note) => (
    <div>
      <dt className="mini-label">
        {icon(glyph, 14)}
        {label}
      </dt>
      <dd className="mini-amount">
        <strong><CountMoney amount={figure.total} currency={cur} compact={s.phone} /></strong>
      </dd>
      <dd className="metric-sub">{note}</dd>
    </div>
  );
  return (
    <>
      {heading(
        'Overview',
        'Balances, spending, and savings across your wallets.',
        <>
          {monthField(s)}
          {add('Add transaction', 'transaction-new')}
        </>
      )}
      {setup}
      <Panel className="balance-panel" aria-label="Balance and cash flow">
        <div className="balance-main">
          <div>
            <h2 className="balance-label">{icon('wallet', 16)} Cash balance</h2>
            <strong className="balance-value">
              <CountMoney amount={cash.total} currency={cur} compact={Math.abs(major(cash.total || 0, cur)) >= 100_000_000} />
            </strong>
            <div className="balance-meta">
              {badge(cur)}
              {cash.partial ? (
                badge('Partial conversion', 'blue')
              ) : (
                <span>
                  Across {cashWallets.length} {cashWallets.length === 1 ? 'wallet' : 'wallets'}
                </span>
              )}
            </div>
          </div>
          {spendingAllocation(current.categories, cur, current.expense.partial)}
        </div>
        <dl className="balance-metrics">
          {summaryMetric('Income', 'income', current.income, periodSummary(current.income, before.income, false))}
          {summaryMetric(
            'Expenses',
            'expense',
            current.expense,
            periodSummary(current.expense, before.expense, true)
          )}
          {summaryMetric(
            'Net cash flow',
            'layers',
            current.net,
            current.net.partial ? badge('Partial conversion', 'blue') : <small>{monthName(month, true)}</small>
          )}
        </dl>
      </Panel>
      {book.wallets.length > 0 && budgetCard(s, cardLink('View date budget', 'budget'))}
      <div className="dashboard-grid">
        <Panel className="chart-card">
          {cardHead(
            'Cash flow',
            'layers',
            <div className="chart-legend">
              <span>
                <i className="chart-swatch income"></i>Income
              </span>
              <span>
                <i className="chart-swatch expense"></i>Expenses
              </span>
            </div>
          )}
          <CardContent className="card-body chart-body">
            <Suspense
              fallback={
                <div className="cash-flow-loading" role="status">
                  Loading cash flow…
                </div>
              }
            >
              <CashFlow key={month + cur} entries={cashMoves} currency={cur} month={month} rates={rates} phone={s.phone} />
            </Suspense>
          </CardContent>
        </Panel>
        {collection(
          'Wallets',
          listWallets.length
            ? cardList(listWallets, ['Wallet', 'Balance'])
            : empty('No cash balances', 'Add a wallet to track its balance.', 'wallet'),
          {
            glyph: 'wallet',
            action: cardLink('View wallets', 'wallets'),
            footer: listWallets.length > 0 && (
              <CardFooter className="card-foot">
                {visibleWallets.length > 5
                  ? 'Showing 5 of ' + visibleWallets.length + ' wallets'
                  : 'Balances in original currency'}
              </CardFooter>
            )
          }
        )}
      </div>
      <div className="dashboard-grid">
        {collection('Recent transactions', table(entries.slice(0, 5), book, { compact: true }), {
          glyph: 'transactions', action: cardLink('View recent transactions', 'transactions')
        })}
        {collection(
          'Savings goals',
          goals.length
            ? cardList(goals.map((g) => goalItem(g, s)))
            : empty('No active goals', 'Link a wallet to a savings target.', 'goals'),
          { glyph: 'goals', action: cardLink('View goals', 'goals') }
        )}
      </div>
      <div className="dashboard-grid">
        {collection(
          'Upcoming bills',
          upcoming.length
            ? cardList(upcoming.slice(0, 5).map((bill) => billRow(bill, book, true)))
            : empty('You’re up to date', 'There are no bills due in the next 7 days.', 'calendar'),
          { glyph: 'subscriptions', action: cardLink('View subscriptions', 'subscriptions'), className: 'upcoming-bills' }
        )}
        {collection('Investments and debts', cardList(positions), { glyph: 'investments' })}
      </div>
    </>
  );
}

export function transactions(s) {
  const { book, tx } = s;
  const list = selectEntries(s.entries, tx);
  const size = 12;
  const page = Math.min(s.page, Math.max(0, Math.ceil(list.length / size) - 1));
  const filterCount = [tx.kind, tx.wallet, tx.category, tx.start, tx.end].filter(Boolean).length;
  const kinds = [
    ['', 'All'],
    ['income', 'Income'],
    ['expense', 'Expenses'],
    ['transfer', 'Transfers']
  ];
  return (
    <>
      {heading(
        'Transactions',
        'Review and manage activity across your wallets.',
        add('Add transaction', 'transaction-new')
      )}
      <div className="table-toolbar">
        {segmentControl(kinds, tx.kind, 'tx-kind', 'Transaction types')}
        <div className="toolbar-actions">
          <label className="search">
            {icon('search')}
            <span className="sr-only">Search transactions</span>
            <Input type="search" placeholder="Search transactions" data-filter="query" defaultValue={tx.query} />
          </label>
          <Button
            className="btn filter-trigger"
            variant="outline"
            type="button"
            data-action="tx-filters"
            aria-controls="tx-filter-panel"
            aria-expanded={s.txFiltersOpen}
          >
            {icon('filter', 16)}Filters{filterCount > 0 && <span className="filter-count">{filterCount}</span>}
            <span className="filter-chevron">{icon('chevron', 14)}</span>
          </Button>
        </div>
      </div>
      <Panel className="filter-panel" id="tx-filter-panel" hidden={!s.txFiltersOpen}>
        <div className="filter-fields">
          {selectControl('Type', 'kind', [['', 'All types'], ...Object.entries(typeNames)], tx.kind, s.setFilter)}
          {selectControl(
            'Wallet',
            'wallet',
            [['', 'All wallets'], ...book.wallets.map((w) => [w.id, w.name])],
            tx.wallet,
            s.setFilter
          )}
          {selectControl(
            'Category',
            'category',
            [['', 'All categories'], ...book.categories.map((c) => [c.id, c.name])],
            tx.category,
            s.setFilter
          )}
          {dateControl('From', 'start', tx.start, s.setFilter)}
          {dateControl('To', 'end', tx.end, s.setFilter)}
        </div>
        {filterCount > 0 && cardActions(btn('Reset filters', 'tx-reset', { classes: 'small ghost' }))}
      </Panel>
      {collection(
        'Transaction history',
        list.length
          ? table(list.slice(page * size, (page + 1) * size), book, { editable: true })
          : book.wallets.length
            ? empty('No matching transactions', 'Try a different search or clear a filter.', 'transactions')
            : noWallet(),
        { glyph: 'transactions' }
      )}
      {list.length > size ? (
        paginator(list.length, page, size)
      ) : (
        <div className="pager">
          <span className="subtle">
            {list.length} {list.length === 1 ? 'transaction' : 'transactions'}
          </span>
        </div>
      )}
    </>
  );
}

export function wallets(s) {
  const { book, entries } = s;
  const archived = s.tabs.wallets === 'Archived';
  const visible = book.wallets.filter((w) => Boolean(w.archived) === archived);
  return (
    <>
      {heading('Wallets', 'Keep each pocket in its original currency.', add('Add wallet', 'wallet-new'))}
      <div className="controls">{tabbar(['Active', 'Archived'], s.tabs.wallets, 'wallets')}</div>
      <section className="details-grid cols-3">
        {withEmpty(
          visible.map((w) => {
            const amount = balance(w, entries);
            return record(
              w.name,
              walletGlyph(w),
              [w.provider, w.kind].filter(Boolean).join(' · '),
              null,
              <>
                <div className="record-main"><CountMoney amount={amount} currency={w.currency} /></div>
                {keyValues([
                  ['Currency', w.currency],
                  ['Opening date', dateText(w.date)],
                  ['Opening balance', displayMoney(w.opening, w.currency)]
                ])}
              </>,
              itemBtn('Manage wallet', 'wallet-details', w.id)
            );
          }),
          empty(
            archived ? 'No archived wallets' : 'No wallets yet',
            archived ? '' : 'Create a wallet for each bank account, pocket or cash balance.',
            'wallet'
          )
        )}
      </section>
    </>
  );
}

export function goals(s) {
  const { book, entries, rates } = s;
  const closed = s.tabs.goals === 'Closed';
  return (
    <>
      {heading('Goals', 'Follow savings progress by pocket.', add('Add goal', 'goal-new'))}
      <div className="controls">{tabbar(['Active', 'Closed'], s.tabs.goals, 'goals')}</div>
      <section className="details-grid">
        {withEmpty(
          book.goals
            .filter((g) => Boolean(g.closed) === closed)
            .map((goal) => {
              const g = goalSummary(goal, book, entries, rates);
              const state = goal.closed ? 'Closed' : positionStatus(g.percent, g.partial, g.stale);
              return record(
                goal.name,
                'goals',
                g.wallet.name,
                tonedStatus(state),
                <>
                  <div className="goal-head">
                    <span className="record-main"><CountMoney amount={g.total} currency={g.wallet.currency} /></span>
                    <strong className="goal-percent">{g.percent}%</strong>
                  </div>
                  {meter(g.percent, goal.name)}
                  {keyValues([
                    ['Target', displayMoney(goal.target, g.wallet.currency)],
                    ['Target date', dateText(goal.due)],
                    ...(g.date ? [['Valuation as of', dateText(g.date)]] : []),
                    ...(g.stale && g.partial ? [['Price age', 'Some prices are stale']] : [])
                  ])}
                </>,
                <>
                  {itemBtn('View goal', 'goal-details', goal.id)}
                  {!goal.closed && edit('goal-edit', goal.id)}
                  {!goal.closed && itemBtn('Close goal', 'goal-close', goal.id)}
                </>
              );
            }),
          empty(
            closed ? 'No closed goals' : 'No active goals',
            closed ? '' : 'Choose a wallet and set a savings target.',
            'goals'
          )
        )}
      </section>
    </>
  );
}

export function debts(s) {
  const { book } = s;
  const kind = s.tabs.debts === 'I owe' ? 'owed' : 'lent';
  return (
    <>
      {heading(
        'Debts & receivables',
        'Track principal and record each repayment.',
        add('Add debt or receivable', 'debt-new')
      )}
      <div className="controls">{tabbar(['I owe', 'Owed to me'], s.tabs.debts, 'debts')}</div>
      <section className="details-grid">
        {withEmpty(
          book.debts
            .filter((d) => d.kind === kind)
            .map((debt) => {
              const { paid, remaining } = debtSummary(debt);
              const progress = Math.floor((paid / debt.amount) * 100);
              const state = !remaining ? 'Settled' : debt.due && debt.due < today() ? 'Overdue' : 'Active';
              return record(
                debt.name,
                'debts',
                debt.existing ? 'Opening debt record' : find(book.wallets, debt.wallet).name,
                tonedStatus(state),
                <>
                  <div className="goal-head">
                    <span className="record-main"><CountMoney amount={remaining} currency={debt.currency} /></span>
                    <span className="subtle">Remaining principal</span>
                  </div>
                  {meter(progress, 'Principal repaid')}
                  {keyValues([
                    ['Original principal', displayMoney(debt.amount, debt.currency)],
                    ['Paid principal', displayMoney(paid, debt.currency)],
                    ['Due date', dateText(debt.due)]
                  ])}
                </>,
                <>
                  {itemBtn('View details', 'debt-details', debt.id)}
                  {remaining ? itemBtn('Record payment', 'debt-payment', debt.id, 'plus') : ''}
                  {itemBtn('Delete', 'debt-delete', debt.id)}
                </>
              );
            }),
          empty('Nothing to track here', 'Add a debt or receivable to track principal and payments.', 'debts')
        )}
      </section>
    </>
  );
}

export function investments(s) {
  const { book, rates } = s;
  const holdings = s.tabs.investments === 'Holdings';
  const history = s.tabs.investments === 'History';
  const positions = book.assets.map((a) => ({ asset: a, ...position(a, book.prices) }));
  const values = positions
    .filter((p) => p.quantity !== '0')
    .map((p) => ({ amount: p.value, currency: p.asset.currency }));
  const invested = totalMoney(values, book.settings.currency, rates);
  const actions = holdings ? (
    <>
      {btn('Refresh BTC price', 'btc', { glyph: 'clock' })}
      {add('Add position', 'asset-new')}
    </>
  ) : history ? (
    ''
  ) : (
    add('Add project', 'project-new')
  );
  const section = holdings ? (
    <section className="details-grid">
      {withEmpty(
        positions.map((p) => {
          const a = p.asset;
          const price = p.price
            ? `${money(Number(p.price.price) * 10 ** digits(a.currency), a.currency)} · ${dateText(p.price.date, a.type === 'btc' ? { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' } : undefined)} · ${p.price.source}${a.type === 'btc' ? ' · ' + priceAge(p.price.date) : ''}`
            : 'Price unavailable';
          return record(
            a.name,
            'investments',
            a.symbol + ' · ' + find(book.wallets, a.wallet).name,
            p.quantity === '0'
              ? badge('Sold')
              : badge(a.type === 'btc' ? 'Bitcoin' : a.type === 'stock' ? 'IDX stock' : 'Fund'),
            <>
              <div className="record-main"><CountMoney amount={p.value} currency={a.currency} /></div>
              {keyValues([
                ['Units held', p.quantity],
                ['Open cost', displayMoney(p.cost, a.currency)],
                [
                  'Open P/L',
                  <>
                    {signed(p.profit, a.currency)}
                    {p.profitPct == null ? '' : ' (' + p.profitPct.toFixed(2) + '%)'}
                  </>
                ],
                [
                  'Realized P/L',
                  <>
                    {signed(p.realized, a.currency)}
                    {p.realizedPct == null ? '' : ' (' + p.realizedPct.toFixed(2) + '%)'}
                  </>
                ],
                ['Net sale proceeds', displayMoney(p.proceeds, a.currency)],
                ['Latest price', price]
              ])}
            </>,
            <>
              {itemBtn('View position', 'asset-details', a.id)}
              {a.type === 'btc' ? '' : itemBtn('Set price', 'price-edit', a.id)}
              {itemBtn('Record trade', 'asset-trade', a.id, 'plus')}
            </>
          );
        }),
        empty('No positions yet', 'Add stocks, Bitcoin or a fund held in an investment wallet.', 'investments')
      )}
    </section>
  ) : history ? (
    collection(
      'Investment activity',
      table(
        s.entries.filter((e) =>
          ['dividend', 'asset purchase', 'asset sale', 'project contribution', 'project payout'].includes(e.type)
        ),
        book
      )
    )
  ) : (
    <section className="details-grid">
      {withEmpty(
        book.projects.map((p) => {
          const d = projectSummary(p);
          return record(
            p.name,
            'briefcase',
            p.closed ? 'Closed ' + shortDate(p.closed) : 'Personal project',
            tonedStatus(p.closed ? 'Closed' : 'Active'),
            <>
              <div className="goal-head">
                <span className="record-main">
                  {p.closed ? signed(d.profit, p.currency) : displayMoney(d.remaining, p.currency)}
                </span>
                <span className="subtle">{p.closed ? 'Final P/L' : 'Capital remaining'}</span>
              </div>
              {keyValues([
                ['Contributed', displayMoney(d.capital, p.currency)],
                ['Principal returned', displayMoney(d.principal, p.currency)],
                ['Earnings received', displayMoney(d.earnings, p.currency)],
                [
                  'Manual valuation',
                  <>
                    {displayMoney(p.value, p.currency)}
                    {p.valueDate ? ' · ' + shortDate(p.valueDate) : ''}
                  </>
                ],
                p.closed
                  ? ['Final return', ((d.profit / d.capital) * 100).toFixed(2) + '%']
                  : ['Estimated return', p.estimate ? p.estimate + '%' : '–'],
                ['Expected return date', dateText(p.expected)]
              ])}
            </>,
            <>
              {itemBtn('View project', 'project-details', p.id)}
              {p.closed ? '' : itemBtn('Record payout', 'project-payout', p.id, 'plus')}
            </>
          );
        }),
        empty('No projects yet', 'Track personal capital contributions and returns.', 'investments')
      )}
    </section>
  );
  return (
    <>
      {heading('Investments', 'Track holdings, prices and project returns.', actions)}
      <div className="controls">{tabbar(['Holdings', 'Projects', 'History'], s.tabs.investments, 'investments')}</div>
      {holdings && positions.length ? (
        <div className="report-note">
          Holdings value <strong>{showTotal(invested, book.settings.currency)}</strong>
        </div>
      ) : (
        ''
      )}
      {section}
    </>
  );
}

export function subscriptions(s) {
  const { book } = s;
  const selected = s.tabs.subscriptions;
  const isManage = selected === 'Manage';
  const data = bills(book, shiftDay(today(), 365))
    .filter((bill) => (selected === 'Paid' ? bill.payment : !bill.payment))
    .sort((a, b) =>
      selected === 'Paid' ? b.payment.date.localeCompare(a.payment.date) : a.date.localeCompare(b.date)
    );
  const pageSize = 10;
  const page = Math.min(s.page, Math.max(0, Math.ceil(data.length / pageSize) - 1));
  return (
    <>
      {heading(
        'Subscriptions',
        'See what’s due and record recurring payments.',
        add('Add subscription', 'subscription-new')
      )}
      <div className="controls">{tabbar(['Bills', 'Paid', 'Manage'], selected, 'subscriptions')}</div>
      {isManage ? (
        <section className="details-grid">
          {withEmpty(
            book.subscriptions.map((sub) => {
              const w = find(book.wallets, sub.wallet);
              return record(
                sub.name,
                'subscriptions',
                titleCase(sub.cadence) + ' · ' + w.name,
                tonedStatus(sub.ended ? 'Closed' : 'Active'),
                <>
                  <div className="record-main"><CountMoney amount={sub.amount} currency={w.currency} /></div>
                  {keyValues([
                    ['First bill', dateText(sub.date)],
                    ['Category', find(book.categories, sub.category)?.name]
                  ])}
                </>,
                <>
                  {!sub.ended && edit('subscription-edit', sub.id)}
                  {!sub.ended && itemBtn('Deactivate', 'subscription-close', sub.id)}
                  {itemBtn('Delete', 'subscription-delete', sub.id)}
                </>
              );
            }),
            empty('No subscriptions yet', 'Add a recurring bill to track its due dates.', 'calendar')
          )}
        </section>
      ) : (
        <>
          {collection(
            selected === 'Paid' ? 'Payment history' : 'Upcoming and overdue',
            data.length
              ? cardList(data.slice(page * pageSize, (page + 1) * pageSize).map((bill) => billRow(bill, book)))
              : empty(
                  selected === 'Paid' ? 'No paid bills' : 'No bills to show',
                  selected === 'Paid'
                    ? 'Confirmed payments will appear here.'
                    : 'Add a subscription to see its billing schedule.',
                  'subscriptions'
                ),
            { glyph: 'subscriptions' }
          )}
          {paginator(data.length, page, pageSize)}
        </>
      )}
    </>
  );
}

export function reports(s) {
  const { book, filters } = s;
  const currency = book.settings.currency;
  const invalid = filters.start && filters.end && filters.start > filters.end;
  const data = report(book, filters, s.rates);
  const size = 12;
  const page = Math.min(s.page, Math.max(0, Math.ceil(data.entries.length / size) - 1));
  const valuationRows = [
    ...data.valuation
      .filter((p) => !filters.wallet || p.asset.wallet === filters.wallet)
      .map((p) =>
        listRow(
          nameWith(
            p.asset.name,
            p.price ? dateText(p.price.date) + ' · ' + p.price.source : 'Price unavailable',
            'investments'
          ),
          displayMoney(p.value, p.asset.currency)
        )
      ),
    ...book.projects
      .filter((p) => !p.closed && (!filters.wallet || p.wallet === filters.wallet))
      .map((p) =>
        listRow(
          nameWith(p.name, p.valueDate ? dateText(p.valueDate) + ' · Manual' : 'Valuation unavailable', 'briefcase'),
          displayMoney(p.value, p.currency)
        )
      )
  ];
  return (
    <>
      {heading(
        'Reports',
        'Review cash flow and balances for a selected period.',
        btn('Export Excel', 'export', { glyph: 'download', classes: 'primary', data: { disabled: invalid } })
      )}
      <div className="controls filters">
        {dateControl('From', 'start', filters.start, s.setFilter)}
        {dateControl('To', 'end', filters.end, s.setFilter)}
        {selectControl(
          'Wallet',
          'wallet',
          [['', 'All wallets'], ...book.wallets.map((w) => [w.id, w.name])],
          filters.wallet,
          s.setFilter
        )}
        {selectControl(
          'Category',
          'category',
          [['', 'All categories'], ...book.categories.map((c) => [c.id, c.name])],
          filters.category,
          s.setFilter
        )}
      </div>
      {invalid ? (
        <Alert variant="destructive" className="form-error">
          <AlertDescription>Choose an end date on or after the start date.</AlertDescription>
        </Alert>
      ) : (
        <>
          {data.income.partial || data.expense.partial || data.cash.partial ? (
            <Alert className="report-note">
              <AlertDescription>
                Some exchange rates are unavailable. Original amounts are shown in the details.
              </AlertDescription>
            </Alert>
          ) : (
            ''
          )}
          <section className="stats" aria-label="Cash flow totals">
            {metric('Income', 'income', data.income, currency)}
            {metric('Expenses', 'expense', data.expense, currency)}
            {metric('Net cash flow', 'layers', data.net, currency)}
          </section>
          <div className="dashboard-grid">
            {collection(
              'Spending by category',
              data.categories.length
                ? cardList(
                    data.categories.map((item) =>
                      listRow(
                        nameWith(item.category.name, '', item.category.icon || 'bag', item.category.tone),
                        showTotal(item, currency)
                      )
                    ),
                    ['Category', 'Amount']
                  )
                : empty('No expenses in this period', 'Choose a wider date range to see more activity.', 'reports'),
              { glyph: 'expense' }
            )}
            {collection(
              'Cash balance',
              data.wallets.length
                ? cardList(
                    data.wallets.map((w) =>
                      listRow(nameWith(w.name, '', walletGlyph(w)), displayMoney(w.balance, w.currency))
                    ),
                    ['Wallet', 'Balance']
                  )
                : empty('No wallets in this period', '', 'wallet'),
              { glyph: 'wallet', action: showTotal(data.cash, currency), description: 'As of ' + dateText(data.asOf) }
            )}
          </div>
          {valuationRows.length
            ? collection('Latest valuations', cardList(valuationRows, ['Position', 'Value']), {
                glyph: 'investments',
                description: 'Valuations use the latest recorded price for each position',
                className: 'section-gap'
              })
            : ''}
          {collection('Period activity', table(data.entries.slice(page * size, (page + 1) * size), book), {
            glyph: 'transactions',
            description: 'Cash flow and other wallet movements',
            className: 'section-gap'
          })}
          {paginator(data.entries.length, page, size)}
        </>
      )}
    </>
  );
}

export function settings(s) {
  const selected = s.tabs.settings;
  const { book } = s;
  const theme = document.documentElement.dataset.theme || 'light';
  return (
    <>
      {heading(
        'Settings',
        'Manage preferences and transaction categories.',
        selected === 'Categories' ? add('Add category', 'category-new') : ''
      )}
      <div className="controls">{tabbar(['Preferences', 'Categories'], selected, 'settings')}</div>
      {selected === 'Preferences' ? (
        collection(
          'Preferences',
          cardList([
            listRow(
              nameWith('Display currency', 'Used for converted totals and reports.', 'layers'),
              <Dropdown
                aria-label="Display currency"
                data-filter="currency"
                data-id="preferences"
                items={currencies}
                value={book.settings.currency}
                onChange={(next) => s.setFilter('currency', next)}
              />
            ),
            listRow(
              nameWith('Appearance', 'Saved on this device.', 'settings'),
              <Dropdown
                aria-label="Appearance"
                data-filter="theme"
                items={[
                  ['light', 'Light'],
                  ['dark', 'Dark']
                ]}
                value={theme}
                onChange={(next) => s.setFilter('theme', next)}
              />
            ),
            listRow(
              nameWith('Sound', 'Soft taps for buttons and the wheel. Saved on this device.', 'sound'),
              <Switch aria-label="Sound" checked={soundOn()} onCheckedChange={(on) => s.setFilter('sound', on)} />
            ),
            listRow(nameWith('Time zone', 'Used for transactions, reports and due dates.', 'clock'), 'Asia/Jakarta'),
            listRow(
              nameWith('Session', 'End access on this device.', 'lock'),
              btn('Lock Billiyond', 'lock', { glyph: 'lock' })
            ),
            listRow(
              nameWith('Ledger data', 'Clear your ledger and restore default categories.', 'wallet'),
              btn('Reset data', 'book-reset', { classes: 'danger' })
            )
          ]),
          { glyph: 'settings' }
        )
      ) : (
        <div className="details-grid">
          {['income', 'expense'].map((kind) => {
            const categories = book.categories.filter((c) => c.type === kind);
            return collection(
              kind === 'income' ? 'Income categories' : 'Expense categories',
              categories.length
                ? cardList(
                    categories.map((c) =>
                      listRow(
                        nameWith(c.name, c.archived ? 'Archived' : '', c.icon || kind, c.tone),
                        itemBtn('Manage', 'category-details', c.id)
                      )
                    )
                  )
                : empty('No categories yet', '', kind),
              { glyph: kind, key: kind }
            );
          })}
        </div>
      )}
    </>
  );
}
