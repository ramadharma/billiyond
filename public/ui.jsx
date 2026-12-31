import { cloneElement, Fragment, useLayoutEffect, useRef, useState } from 'react';
import { TZDate } from 'react-day-picker';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  Brain,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Coffee,
  CreditCard,
  Download,
  Ellipsis,
  FerrisWheel,
  FileChartColumn,
  Filter,
  HandHeart,
  Heart,
  Info,
  Landmark,
  Layers,
  LayoutGrid,
  LockKeyhole,
  Menu,
  Moon,
  Paperclip,
  PawPrint,
  Pencil,
  PiggyBank,
  Plane,
  Plus,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Share2,
  Target,
  TrendingUp,
  Volume2,
  Wallet,
  X,
  Zap
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle
} from '@/components/ui/card';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Item, ItemActions, ItemContent } from '@/components/ui/item';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { dateText, find, incomingTypes, money, today } from './model.js';

export { dateText, money };
export const titleCase = (value) => (value ? value[0].toUpperCase() + value.slice(1) : '');
export const typeNames = {
  expense: 'Expense',
  income: 'Income',
  transfer: 'Transfer',
  dividend: 'Dividend',
  'debt received': 'Debt received',
  'loan given': 'Loan given',
  'debt repayment': 'Debt repayment',
  'loan repayment': 'Loan repayment',
  'asset purchase': 'Asset purchase',
  'asset sale': 'Asset sale',
  'project contribution': 'Capital contribution',
  'project payout': 'Project payout'
};
export const pages = {
  overview: ['Overview', 'overview'],
  transactions: ['Transactions', 'transactions'],
  wallets: ['Wallets', 'wallet'],
  goals: ['Goals', 'goals'],
  investments: ['Investments', 'investments'],
  debts: ['Debts & receivables', 'debts'],
  subscriptions: ['Subscriptions', 'subscriptions'],
  budget: ['Date budget', 'heart'],
  reports: ['Reports', 'reports'],
  settings: ['Settings', 'settings']
};
export const linkTo = (page) => (page === 'overview' ? '/' : '/' + page);

const icons = {
  overview: LayoutGrid,
  transactions: ArrowLeftRight,
  wallet: Wallet,
  goals: Target,
  investments: TrendingUp,
  debts: Scale,
  subscriptions: CalendarDays,
  reports: FileChartColumn,
  settings: Settings,
  sun: Sun,
  sound: Volume2,
  moon: Moon,
  lock: LockKeyhole,
  chevron: ChevronDown,
  right: ChevronRight,
  left: ChevronLeft,
  plus: Plus,
  close: X,
  menu: Menu,
  calendar: CalendarDays,
  income: ArrowDownLeft,
  expense: ArrowUpRight,
  arrow: ArrowRight,
  layers: Layers,
  bank: Landmark,
  saving: PiggyBank,
  card: CreditCard,
  search: Search,
  filter: Filter,
  download: Download,
  share: Share2,
  more: Ellipsis,
  coffee: Coffee,
  briefcase: BriefcaseBusiness,
  bag: ShoppingBag,
  brain: Brain,
  paw: PawPrint,
  alms: HandHeart,
  heart: Heart,
  spin: FerrisWheel,
  bolt: Zap,
  check: Check,
  attachment: Paperclip,
  plane: Plane,
  shield: ShieldCheck,
  clock: Clock3,
  edit: Pencil,
  info: Info,
  cash: Banknote,
  done: BadgeCheck
};

export function icon(name, size = 16) {
  const Icon = icons[name] || Wallet;
  return (
    <Icon
      aria-hidden="true"
      size={size}
      strokeWidth={1.65}
      className={['left', 'right', 'arrow'].includes(name) ? 'icon-directional' : undefined}
    />
  );
}

export function btn(text, action, { glyph, classes = '', data, label } = {}) {
  const tokens = classes.split(' ');
  const variant = tokens.includes('primary')
    ? 'default'
    : tokens.includes('danger')
      ? 'destructive'
      : tokens.includes('ghost')
        ? 'ghost'
        : 'outline';
  const size = tokens.includes('square') ? 'icon' : tokens.includes('small') ? 'sm' : 'default';
  return (
    <Button
      type="button"
      className={`btn ${classes}`}
      variant={variant}
      size={size}
      data-action={action}
      aria-label={label}
      title={label}
      {...data}
    >
      {glyph && icon(glyph)}
      {text}
    </Button>
  );
}

export const link = (text, page, glyph = 'arrow', classes = 'small') => (
  <Button asChild variant="outline" size={classes.includes('small') ? 'sm' : 'default'} className={`btn ${classes}`}>
    <a href={linkTo(page)} data-nav={page}>
      {text}
      {glyph && icon(glyph, 14)}
    </a>
  </Button>
);
export const itemBtn = (text, action, id, glyph) =>
  btn(text, action, { glyph, classes: 'small', data: { 'data-id': id } });
export const symbol = (glyph, tone = 'neutral') => (
  <span className={`tile-icon tone-${tone}`} aria-hidden="true">
    {icon(glyph)}
  </span>
);
export const badge = (text, tone = 'neutral', dot = false, variant = '') => (
  <Badge
    variant={variant === 'outline' ? 'outline' : 'secondary'}
    className={`badge tone-${tone}`}
    title={variant === 'outline' ? text : undefined}
  >
    {dot && <i className="dot" aria-hidden="true" />}
    {text}
  </Badge>
);
export const labelWithIcon = (label, glyph) => (
  <span className="heading-icon">
    {icon(glyph)}
    {label}
  </span>
);
export const displayMoney = (amount, currency, compact = false) => (
  <bdi className="amount" title={money(amount, currency)}>
    {money(amount, currency, compact)}
  </bdi>
);
export function CountMoney({ amount, currency, compact = false }) {
  const [displayed, setDisplayed] = useState(amount);
  const previous = useRef({ amount: 0, currency });

  useLayoutEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
    const from = previous.current.currency === currency ? (previous.current.amount ?? 0) : 0;
    let frame;
    const finish = () => {
      cancelAnimationFrame(frame);
      previous.current = { amount, currency };
      setDisplayed(amount);
    };

    if (!motion.matches || !Number.isFinite(amount) || from === amount) {
      finish();
      return;
    }

    setDisplayed(from);
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / 480);
      if (progress === 1 || !motion.matches) {
        finish();
        return;
      }
      const next = Math.round(from + (amount - from) * (1 - (1 - progress) ** 3));
      previous.current = { amount: next, currency };
      setDisplayed(next);
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [amount, currency]);

  if (displayed === amount) return displayMoney(amount, currency, compact);

  const final = money(amount, currency, compact);
  return (
    <bdi className="amount counting-amount" title={money(amount, currency)}>
      <span>{final}</span>
      <span aria-hidden="true">{money(amount == null ? amount : displayed, currency, compact)}</span>
    </bdi>
  );
}

export const showTotal = (entry, currency, compact) => (
  <>
    {displayMoney(entry.total, currency, compact)}
    {entry.partial && badge('Partial', 'blue')}
  </>
);
export const heading = (title, subtitle, actions) => (
  <header className="heading">
    <div>
      <h1>{title}</h1>
      {subtitle && <p className="muted">{subtitle}</p>}
    </div>
    {actions && <div className="actions">{actions}</div>}
  </header>
);

export function Panel({ className = '', ...props }) {
  return <Card className={`card gap-0 p-0 ring-0 ${className}`} {...props} />;
}

export function cardHead(title, glyph, action, Heading = 'h2') {
  return (
    <CardHeader className="card-head">
      <div className="card-title">
        <CardTitle>
          <Heading className="card-heading">{icon(glyph, 16)}<span>{title}</span></Heading>
        </CardTitle>
      </div>
      {action && <CardAction className="card-action self-auto">{action}</CardAction>}
    </CardHeader>
  );
}

export const cardActions = (buttons) =>
  buttons ? <CardFooter className="card-foot card-actions actions">{buttons}</CardFooter> : null;
export const collection = (title, content, { action, description, className = '', footer, glyph = 'layers', heading, key } = {}) => (
  <Panel className={`collection ${className}`} key={key}>
    {cardHead(title, glyph, action, heading)}
    <CardContent className="card-body">
      {description && <p className="card-note">{description}</p>}
      {content}
    </CardContent>
    {footer}
  </Panel>
);
const keyed = (rows) => rows.map((row, index) => cloneElement(row, { key: row.key ?? index }));
export const withEmpty = (items, fallback) => (items.length ? keyed(items) : fallback);
export const cardList = (rows, labels = []) => (
  <CardContent className="list-block p-0">
    {labels.length > 0 && (
      <div className="row-labels" aria-hidden="true">
        <span>{labels[0]}</span>
        <span>{labels[1]}</span>
      </div>
    )}
    <ul className="card-list" role="list">
      {keyed(rows)}
    </ul>
  </CardContent>
);
export const listRow = (leading, trailing) => (
  <Item asChild className="list-row rounded-none border-0">
    <li>
      <ItemContent className="row-leading">{leading}</ItemContent>
      <ItemActions className="row-trailing">{trailing}</ItemActions>
    </li>
  </Item>
);
export const empty = (title, hint, glyph = 'wallet', action, cls = '') => (
  <Empty className={`empty ${cls}`}>
    <EmptyHeader>
      <EmptyMedia>{icon(glyph, 19)}</EmptyMedia>
      <EmptyTitle>{title}</EmptyTitle>
      {hint && <EmptyDescription>{hint}</EmptyDescription>}
    </EmptyHeader>
    {action && <EmptyContent>{action}</EmptyContent>}
  </Empty>
);
// The bar has 60 ticks. Sizes are percentages of its width, and SVG keeps every tick equally wide.
const meterTicks = 60;
const meterGap = 0.5;
const meterStep = (100 + meterGap) / meterTicks;
export function meter(value, label) {
  const percent = Math.max(0, Math.min(100, value));
  // Any progress shows a tick, and the bar only fills up at 100%.
  const filled =
    percent > 0 && percent < 100
      ? Math.max(1, Math.min(meterTicks - 1, Math.round((percent / 100) * meterTicks)))
      : (percent / 100) * meterTicks;
  return (
    <div
      className="meter"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={`${value}%`}
    >
      <svg width="100%" height="100%" aria-hidden="true">
        {Array.from({ length: filled }, (_, index) => (
          <rect
            className="meter-tick"
            style={{ '--tick': index }}
            key={index}
            x={`${index * meterStep}%`}
            width={`${meterStep - meterGap}%`}
            height="100%"
            rx="2"
          />
        ))}
        {filled < meterTicks && (
          <rect
            className="meter-rest"
            x={`${filled * meterStep}%`}
            width={`${100 - filled * meterStep}%`}
            height="100%"
            rx="2"
          />
        )}
      </svg>
    </div>
  );
}
export const keyValues = (entries, layout = '') => (
  <dl className={`key-values ${layout}`}>
    {entries.map(([term, value]) => (
      <div key={term}>
        <dt>{term}</dt>
        <dd>{value ?? '–'}</dd>
      </div>
    ))}
  </dl>
);
export const statusTone = (state) =>
  ({
    Overdue: 'red',
    Due: 'red',
    Paid: 'green',
    Active: 'green',
    Settled: 'green',
    Reached: 'green',
    Partial: 'blue',
    Estimate: 'blue'
  })[state] || 'neutral';
export const walletGlyph = (wallet) =>
  wallet?.kind === 'Investment'
    ? 'investments'
    : wallet?.kind === 'Savings'
      ? 'saving'
      : wallet?.provider === 'GoPay'
        ? 'card'
        : 'bank';
export const walletItems = (book, selected, predicate = () => true) =>
  book.wallets
    .filter((w) => (!w.archived && predicate(w)) || w.id === selected)
    .map((w) => [w.id, w.name + ' · ' + w.currency + (w.archived ? ' (archived)' : '')]);
export const categoryItems = (book, type = '', selected = '') =>
  book.categories
    .filter((c) => (!c.archived && (!type || type === c.type)) || c.id === selected)
    .map((c) => [c.id, c.name + (c.archived ? ' (archived)' : '')]);
export function Dropdown({ items, value, name, disabled, required, onChange, leading, ...triggerProps }) {
  const choices = items.map((item) => (Array.isArray(item) ? item : [item, item]));
  const selected = choices.find(([key]) => key === value) ?? choices[0];
  // Filter options include an empty value. Named fields keep their raw values for FormData.
  const encode = (key) => (name ? key : `:${key}`);
  const selection = selected ? encode(selected[0]) : '';

  return (
    <Select
      {...(name ? { defaultValue: selection } : { value: selection })}
      name={name}
      disabled={disabled}
      required={required}
      onValueChange={onChange && ((next) => onChange(name ? next : next.slice(1)))}
    >
      <SelectTrigger data-select-name={name} {...triggerProps}>
        {leading}
        <SelectValue placeholder="No available options" />
      </SelectTrigger>
      <SelectContent position="popper" align="start" collisionPadding={8} className="z-[60] motion-reduce:animate-none">
        {choices.map(([key, label]) => (
          <SelectItem value={encode(key)} key={key}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export const selectControl = (label, key, items, value, setFilter) => (
  <label className="filter-field">
    <span className="subtle">{label}</span>
    <Dropdown
      data-filter={key}
      items={items}
      value={value}
      className="w-full"
      onChange={(next) => setFilter(key, next)}
    />
  </label>
);
const calendarZone = 'Asia/Jakarta';
const calendarDate = (iso) => {
  const [year, month, day] = iso.split('-').map(Number);
  return new TZDate(year, month - 1, day, calendarZone);
};
const firstDate = calendarDate('2000-01-01');
const lastDate = calendarDate('2099-12-31');

function CalendarDropdown({ options = [], value, onChange, disabled, 'aria-label': label }) {
  return (
    <Dropdown
      aria-label={label}
      disabled={disabled}
      className="date-navigation"
      items={options.filter((item) => !item.disabled).map((item) => [String(item.value), item.label])}
      value={String(value)}
      onChange={(next) => onChange({ target: { value: next } })}
    />
  );
}

export function DatePicker({ id, label, value, name, required = false, readOnly = false, onChange, filter }) {
  const [open, setOpen] = useState(false);
  const [local, setLocal] = useState(value);
  const activeDate = (name ? local : value) || '';
  const selected = activeDate ? calendarDate(activeDate) : undefined;
  const choose = (next) => {
    if (name) setLocal(next);
    onChange?.(next);
    setOpen(false);
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen} modal>
        <PopoverTrigger asChild>
          <Button
            id={id}
            variant="outline"
            type="button"
            className="date-trigger"
            aria-label={label}
            aria-describedby={activeDate ? `${id}-value` : undefined}
            data-filter={filter}
            disabled={readOnly}
          >
            {icon('calendar', 15)}
            <span id={`${id}-value`} className={activeDate ? '' : 'subtle'}>
              {activeDate ? dateText(activeDate) : 'Pick a date'}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          collisionPadding={8}
          aria-label={`${label} calendar`}
          className="date-popover z-[55] w-auto motion-reduce:animate-none"
        >
          <Calendar
            mode="single"
            required={required}
            selected={selected}
            defaultMonth={selected}
            timeZone={calendarZone}
            startMonth={firstDate}
            endMonth={lastDate}
            disabled={[{ before: firstDate }, { after: lastDate }]}
            captionLayout="dropdown"
            components={{ MonthsDropdown: CalendarDropdown, YearsDropdown: CalendarDropdown }}
            className="[--cell-size:--spacing(8)]"
            onSelect={(day) => choose(day ? new TZDate(day, calendarZone).toISOString().slice(0, 10) : '')}
          />
          <div className="flex items-center justify-between gap-2 border-t px-2 pt-2">
            <Button variant="ghost" size="sm" type="button" onClick={() => choose(today())}>
              Today
            </Button>
            {!required && activeDate && (
              <Button variant="ghost" size="sm" type="button" onClick={() => choose('')}>
                Clear
              </Button>
            )}
          </div>
        </PopoverContent>
      </Popover>
      {name && <input type="hidden" name={name} value={activeDate} data-required-date={required ? id : undefined} />}
    </>
  );
}

export const dateControl = (label, key, value, setFilter) => (
  <label className="filter-field" htmlFor={`filter-${key}`}>
    <span className="subtle">{label}</span>
    <DatePicker
      id={`filter-${key}`}
      label={label}
      filter={key}
      value={value}
      onChange={(next) => setFilter(key, next)}
    />
  </label>
);

export function segmentControl(items, selected, action, label, tab) {
  return (
    <ToggleGroup type="single" value={selected || '__all'} className="tabbar" aria-label={label}>
      {items.map(([value, text]) => (
        <ToggleGroupItem key={value} value={value || '__all'} data-action={action} data-tab={tab} data-value={value}>
          {text}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

export const tabbar = (items, selected, tab) =>
  segmentControl(
    items.map((item) => [item, item]),
    selected,
    'tab',
    `${pages[tab][0]} view`,
    tab
  );
export const paginator = (count, page, size) =>
  count > size ? (
    <nav className="pager" aria-label="Pagination">
      <span className="subtle">
        {page * size + 1}–{Math.min(count, (page + 1) * size)} of {count}
      </span>
      <div className="actions">
        {btn('', 'page-prev', {
          glyph: 'left',
          classes: 'square',
          label: 'Previous page',
          data: { disabled: !page }
        })}
        {btn('', 'page-next', {
          glyph: 'right',
          classes: 'square',
          label: 'Next page',
          data: { disabled: (page + 1) * size >= count }
        })}
      </div>
    </nav>
  ) : null;
export const transactionLink = (entry) =>
  entry.locked ? [entry.group + '-details', entry.source] : ['transaction-details', entry.id];
// Movements kept from a deleted debt can be viewed or deleted. The transaction form has no type for them.
export const canEdit = (entry) =>
  !entry.locked && ['expense', 'income', 'transfer', 'dividend'].includes(entry.type);

// A small icon that says something about a transaction. Screen readers get the words.
export const mark = (glyph, label) => (
  <span className={`mark mark-${glyph}`} title={label}>
    {icon(glyph, 13)}
    <span className="sr-only">{label}</span>
  </span>
);

// The last word and the icons wrap together, so an icon never sits alone on a line.
function titleWithMarks(name, marks) {
  const cut = name.lastIndexOf(' ') + 1;
  const last = name.slice(cut);
  return (
    <span className="table-title">
      {name.slice(0, cut)}
      <span className={last.length > 14 ? undefined : 'keep-together'}>
        {last}
        {marks.map(([glyph, label]) => (
          <Fragment key={glyph}> {mark(glyph, label)}</Fragment>
        ))}
      </span>
    </span>
  );
}

export function table(entries, book, { compact = false, editable = false, tagged = true } = {}) {
  if (!entries.length)
    return empty(
      'No transactions',
      compact ? 'Your latest entries will appear here.' : 'Try changing the filters or add a transaction.',
      'transactions'
    );
  const rows = entries.map((entry) => {
    const wallet = find(book.wallets, entry.wallet);
    const category = find(book.categories, entry.category);
    const destination = find(book.wallets, entry.to);
    const [action, id] = transactionLink(entry);
    const positive = incomingTypes.includes(entry.type);
    const marks = [
      ...(tagged && entry.budget ? [['heart', 'Date budget']] : []),
      ...(!compact && entry.receipt ? [['attachment', 'Receipt attached']] : [])
    ];
    const transfer = entry.type === 'transfer';
    const sign = transfer ? '' : positive ? '+' : '−';
    const categoryName = category?.name || typeNames[entry.type];
    const tone = category?.tone || (transfer ? 'blue' : 'neutral');
    const glyph = category?.icon || (transfer ? 'transactions' : positive ? 'income' : 'expense');
    const shortDate = { day: 'numeric', month: 'short' };
    const date = dateText(entry.date, compact ? shortDate : undefined);
    const thisYear = entry.date.slice(0, 4) === today().slice(0, 4);
    const walletName = wallet.name + (destination ? ' → ' + destination.name : '');
    const amount = sign + money(entry.amount, wallet.currency);
    return (
      <TableRow className="record-row" key={entry.id}>
        <TableCell className="cell-name">
          <div className="with-icon">
            {symbol(glyph, category?.tone)}
            <div className="title-stack">
              <Button
                variant="ghost"
                type="button"
                className="row-link"
                data-action={action}
                data-id={id}
                aria-haspopup="dialog"
              >
                {marks.length ? titleWithMarks(entry.name, marks) : <span className="table-title">{entry.name}</span>}
              </Button>
              <span className="row-meta">
                {categoryName}
                {!compact && ' · ' + walletName}
              </span>
              {!compact && <span className="row-wallet">{walletName}</span>}
            </div>
          </div>
        </TableCell>
        <TableCell className="cell-secondary cell-date">{date}</TableCell>
        <TableCell className="cell-category">{badge(categoryName, tone, false, 'outline')}</TableCell>
        {!compact && (
          <TableCell className="cell-secondary cell-wallet">
            <span className="truncate" title={walletName}>
              {walletName}
            </span>
          </TableCell>
        )}
        <TableCell className="cell-amount">
          <div className="table-amount">
            <div className="amount-stack">
              <bdi className={`amount ${positive ? 'positive' : ''}`}>{amount}</bdi>
              <span className="row-date">{thisYear ? dateText(entry.date, shortDate) : date}</span>
            </div>
            {editable && canEdit(entry) ? (
              <Button
                variant="ghost"
                size="icon-sm"
                type="button"
                className="row-edit"
                data-action="transaction-edit"
                data-id={entry.id}
                aria-haspopup="dialog"
                aria-label={`Edit ${entry.name}`}
                title={`Edit ${entry.name}`}
              >
                {icon('edit', 15)}
              </Button>
            ) : (
              !compact && icon('right', 14)
            )}
          </div>
        </TableCell>
      </TableRow>
    );
  });
  return (
    <Table className={`table${compact ? ' table-compact' : ''}${editable ? ' table-editable' : ''}`}>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Transaction</TableHead>
          <TableHead className="cell-date" scope="col">
            Date
          </TableHead>
          <TableHead className="cell-category" scope="col">
            Category
          </TableHead>
          {!compact && (
            <TableHead className="cell-wallet" scope="col">
              Wallet
            </TableHead>
          )}
          <TableHead className="cell-amount" scope="col">
            Amount
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>{rows}</TableBody>
    </Table>
  );
}
