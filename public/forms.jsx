import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Field, FieldDescription, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import {
  active,
  assetKey,
  balance,
  budgetDay,
  budgetFor,
  categoryTones,
  currencies,
  debtSummary,
  find,
  goalStatement,
  incomingTypes,
  inputAmount,
  plainAmount,
  position,
  projectSummary,
  today,
  weekStart
} from './model.js';
import {
  badge,
  btn,
  canEdit,
  cardList,
  categoryItems,
  collection,
  dateText,
  DatePicker,
  displayMoney,
  Dropdown,
  empty,
  icon,
  itemBtn,
  keyValues,
  link,
  listRow,
  mark,
  money,
  titleCase,
  transactionLink,
  typeNames,
  walletItems
} from './ui.jsx';

const txKinds = [
  ['expense', 'Expense'],
  ['income', 'Income'],
  ['transfer', 'Transfer'],
  ['dividend', 'Dividend']
];
const types = [
  ['stock', 'IDX stock'],
  ['btc', 'Bitcoin'],
  ['fund', 'Fund or other product']
];
const t = (label, name, value = '', optional = false, attributes) => (
  <Field className="field">
    <FieldLabel htmlFor={`field-${name}`}>
      {label}
      {optional && <small>(optional)</small>}
    </FieldLabel>
    <Input id={`field-${name}`} name={name} defaultValue={value} required={!optional} {...attributes} />
  </Field>
);
const n = (label, key, value = '', optional = false) => t(label, key, value, optional, { inputMode: 'decimal' });
const d = (label, key, value = today(), optional = false, readOnly = false) => (
  <Field className="field">
    <FieldLabel htmlFor={`field-${key}`}>
      {label}
      {optional && <small>(optional)</small>}
    </FieldLabel>
    <DatePicker id={`field-${key}`} label={label} name={key} value={value} required={!optional} readOnly={readOnly} />
  </Field>
);
const selectField = (label, name, choices, value, onChange, disabled) => (
  <Field className="field">
    <FieldLabel htmlFor={`field-${name}`}>{label}</FieldLabel>
    <Dropdown
      id={`field-${name}`}
      name={name}
      value={value}
      items={choices}
      required
      disabled={disabled}
      className="w-full"
      onChange={onChange}
    />
  </Field>
);
const two = (a, b) => (
  <div className="two-sides">
    {a}
    {b}
  </div>
);
const moneyField = (label, key, value, currency, optional = false) =>
  n(label + ' · ' + currency, key, value, optional);
const am = (value, currency) => (value == null ? '' : inputAmount(value, currency));
const skel = (
  title,
  body,
  {
    action = '',
    fields = {},
    submit = 'Save',
    side = '',
    primary = '',
    cancel = 'Cancel',
    disabled = false,
    destructive = false
  } = {}
) => ({
  title,
  body,
  action,
  fields,
  submit,
  side,
  primary,
  cancel,
  disabled,
  destructive
});
const block = (title, text, glyph) => skel(title, empty(title, text, glyph), { cancel: 'Close' });
const control = (label, action, id, extra) =>
  btn(label, action, { classes: 'small', data: { 'data-id': id, ...extra } });
const edit = (action, id) => itemBtn('Edit', action, id, 'edit');
const needWallet = (title, walletType = '') =>
  block(
    title,
    walletType
      ? 'Add an ' + walletType.toLowerCase() + ' wallet in Wallets first.'
      : 'Add a wallet in Wallets first.',
    'wallet'
  );
const notes = (value) => (
  <Field className="field">
    <FieldLabel htmlFor="field-notes">
      Notes <small>(optional)</small>
    </FieldLabel>
    <Textarea id="field-notes" name="notes" maxLength={2000} defaultValue={value} />
  </Field>
);
function BudgetSwitch({ value, book }) {
  const [on, setOn] = useState(value === 'on');
  const { spin, spent, week } = budgetDay(book);
  const [left, period] = spin == null ? [week.remaining, 'this week'] : [spin - spent, 'today'];
  return (
    <Field className="field switch-field" orientation="horizontal">
      <div>
        <FieldLabel htmlFor="field-budget">Date budget</FieldLabel>
        <FieldDescription className="subtle" id="budget-hint">
          {money(Math.abs(left), 'IDR')} {left < 0 ? 'over' : 'left'} {period}
        </FieldDescription>
      </div>
      <Switch id="field-budget" aria-describedby="budget-hint" checked={on} onCheckedChange={setOn} />
      <input type="hidden" name="budget" value={on ? 'on' : ''} />
    </Field>
  );
}
const changeReceipt = (entry) => (
  <Field className="field">
    <FieldLabel htmlFor="field-receipt">
      {entry?.receipt ? 'Replace receipt' : 'Receipt'} <small>(optional)</small>
    </FieldLabel>
    <Input
      id="field-receipt"
      name="receipt"
      type="file"
      aria-describedby="receipt-hint"
      accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,image/avif,application/pdf"
    />
    <FieldDescription className="subtle" id="receipt-hint">
      Photo or PDF, up to 5 MB. Use a copy with personal details hidden.
    </FieldDescription>
  </Field>
);
const deleteBtn = (label, action, id, extra) =>
  btn(label, action, { classes: 'danger', data: { 'data-id': id, ...extra } });
const notesText = (note) => <span className="note-text">{note}</span>;

// Adding money to a goal transfers it from another wallet. Other types use the goal's own wallet.
export const goalWallets = (book, goal, type) =>
  type === 'transfer'
    ? { wallet: active(book.wallets).find((w) => w.id !== goal.wallet)?.id, to: goal.wallet }
    : { wallet: goal.wallet };

export function initialForm(action, id, s, due, ref) {
  const { book } = s;
  const [kind, mode] = action.split('-');
  const entity = {
    wallet: 'wallets',
    category: 'categories',
    transaction: 'transactions',
    debt: 'debts',
    goal: 'goals',
    asset: 'assets',
    project: 'projects',
    subscription: 'subscriptions',
    bill: 'subscriptions',
    price: 'assets'
  };
  const item = entity[kind] ? find(book[entity[kind]], id) : null;
  const first = active(book.wallets)[0];
  const base = { id: id || crypto.randomUUID(), date: today() };
  const existing = item?.wallet ? find(book.wallets, item.wallet) : first;
  const w = existing || { currency: book.settings.currency };
  const currency = item?.currency || w.currency;
  if (kind === 'budget') {
    const { limit, wheel } = budgetFor(book, weekStart(today()));
    return { ...base, limit: String(limit), wheel: wheel.join(', ') };
  }
  if (kind === 'wallet')
    return {
      ...base,
      name: item?.name,
      provider: item?.provider,
      kind: item?.kind || 'Spending',
      currency: item?.currency || book.settings.currency,
      date: item?.date || today(),
      opening: am(item?.opening ?? 0, item?.currency || book.settings.currency)
    };
  if (kind === 'category')
    return { ...base, name: item?.name, type: item?.type || 'expense', tone: item?.tone || 'neutral' };
  if (kind === 'transaction') {
    const goal = !item && find(book.goals, ref);
    if (goal) {
      const type = active(book.wallets).some((w) => w.id !== goal.wallet) ? 'transfer' : 'income';
      return {
        ...base,
        type,
        name: goal.name,
        category: categoryItems(book, type)[0]?.[0],
        amount: '',
        ...goalWallets(book, goal, type)
      };
    }
    const type = item?.type || 'expense';
    const to = find(book.wallets, item?.to) || active(book.wallets).find((w) => w.id !== existing?.id);
    return {
      ...base,
      type,
      name: item?.name,
      wallet: existing?.id,
      category: item?.category || categoryItems(book, type)[0]?.[0],
      date: item?.date || today(),
      amount: am(item?.amount, w.currency),
      notes: item?.notes,
      to: to?.id,
      received: am(item?.received, to?.currency),
      fee: am(item?.fee, w.currency),
      budget: item?.budget ? 'on' : ''
    };
  }
  if (kind === 'goal') {
    const available = active(book.wallets).find((w) => !active(book.goals).some((g) => g.wallet === w.id));
    return {
      ...base,
      name: item?.name,
      wallet: item?.wallet || available?.id,
      target: am(item?.target, w.currency),
      due: item?.due
    };
  }
  if (kind === 'debt' && mode === 'payment') {
    const payment = find(item?.payments || [], ref);
    const paying = active(book.wallets).find((w) => w.currency === currency);
    return {
      ...base,
      payment: ref || crypto.randomUUID(),
      wallet: payment?.wallet || (!existing?.archived ? existing?.id : paying?.id),
      date: payment?.date || today(),
      amount: am(payment?.amount, currency),
      fee: am(payment?.fee, currency)
    };
  }
  if (kind === 'debt')
    return {
      ...base,
      name: item?.name,
      kind: item?.kind || (s.tabs.debts === 'Owed to me' ? 'lent' : 'owed'),
      amount: am(item?.amount, currency),
      remaining: am(item?.remaining, currency),
      existing: item?.existing ? 'yes' : 'no',
      wallet: existing?.id,
      date: item?.date || today(),
      due: item?.due
    };
  if (kind === 'asset' && mode === 'trade') {
    const trade = find(item?.trades || [], ref);
    return {
      ...base,
      trade: ref || crypto.randomUUID(),
      wallet: trade?.wallet || (!existing?.archived ? existing?.id : first?.id),
      kind: trade?.kind || 'buy',
      date: trade?.date || today(),
      quantity: trade?.quantity,
      price: trade?.price || book.prices[assetKey(item)]?.price,
      fee: am(trade?.fee, currency),
      actual: am(trade?.actual, find(book.wallets, trade?.wallet)?.currency || w.currency)
    };
  }
  if (kind === 'asset')
    return {
      ...base,
      name: '',
      type: 'stock',
      symbol: '',
      wallet: active(book.wallets).find((w) => w.kind === 'Investment')?.id,
      currency: book.settings.currency,
      quantity: '',
      cost: ''
    };
  if (kind === 'price') {
    const price = book.prices[assetKey(item)];
    return { ...base, price: price?.price, date: price?.date || today() };
  }
  if (kind === 'project' && ['deposit', 'payout'].includes(mode)) {
    const entry = find(mode === 'payout' ? item.payouts : item.deposits, ref);
    const paying = active(book.wallets).find((w) => w.currency === currency);
    return {
      ...base,
      entry: ref || crypto.randomUUID(),
      wallet: entry?.wallet || (!existing?.archived ? existing?.id : paying?.id),
      date: entry?.date || today(),
      amount: am(entry?.amount, currency),
      principal: am(entry?.principal, currency),
      earnings: am(entry?.earnings, currency)
    };
  }
  if (kind === 'project')
    return {
      ...base,
      name: item?.name,
      wallet: existing?.id,
      estimate: item?.estimate,
      expected: item?.expected,
      value: am(item?.value, currency),
      valueDate: item?.valueDate
    };
  if (kind === 'subscription')
    return {
      ...base,
      name: item?.name,
      amount: am(item?.amount, w.currency),
      wallet: existing?.id,
      category: item?.category || 'subscriptions',
      date: item?.date || today(),
      cadence: item?.cadence || 'monthly'
    };
  if (kind === 'bill') {
    const payment = item?.payments.find((p) => p.due === due);
    const paying = active(book.wallets).find((candidate) => candidate.currency === w.currency);
    return {
      ...base,
      due,
      payment: payment?.id || crypto.randomUUID(),
      wallet: payment?.wallet || (!existing?.archived ? existing?.id : paying?.id),
      date: payment?.date || today(),
      amount: am(payment?.amount ?? item?.amount, find(book.wallets, payment?.wallet)?.currency || w.currency)
    };
  }
  return base;
}

export function form(action, id, v, s, due, ref, changeSelectField) {
  const { book } = s;
  const select = (label, name, choices, value, dynamic = false, disabled = false) =>
    selectField(label, name, choices, value, dynamic ? (next) => changeSelectField(name, next) : undefined, disabled);
  const [kind, mode] = action.split('-');
  const ids = {
    wallet: 'wallets',
    category: 'categories',
    transaction: 'transactions',
    debt: 'debts',
    goal: 'goals',
    asset: 'assets',
    price: 'assets',
    project: 'projects',
    subscription: 'subscriptions',
    bill: 'subscriptions'
  };
  const item = find(book[ids[kind]] || [], id);
  const wallet = find(book.wallets, v.wallet);
  const currency = wallet?.currency || book.settings.currency;
  const currencyField = (selected = v.currency, fixed = false) =>
    select('Currency', 'currency', currencies, selected, true, fixed);
  const wfield = (label = 'Wallet', predicate, selected = v.wallet, key = 'wallet') =>
    select(label, key, walletItems(book, selected, predicate), selected, true);
  const cfield = (type) => select('Category', 'category', categoryItems(book, type, item?.category), v.category);
  const save = (title, body, op = kind + '.save', settings = {}) =>
    skel(title, body, { action: op, fields: v, ...settings });
  const idData = { 'data-id': id };
  const extra = { 'data-ref': ref };
  if (kind === 'transaction') {
    if (!wallet) return needWallet('Add transaction');
    const type = v.type;
    const to = find(book.wallets, v.to);
    const pairs = walletItems(book, v.to, (w) => w.id !== v.wallet).filter(([id]) => id !== v.wallet);
    const fields = (
      <FieldSet className="field">
        <FieldLegend variant="label">Type</FieldLegend>
        <div className="form-segment">
          {txKinds.map(([value, label]) => (
            <label key={value}>
              <input type="radio" name="type" value={value} defaultChecked={value === type} data-dynamic="" />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </FieldSet>
    );
    if (type === 'transfer' && !pairs.length)
      return save(
        item ? 'Edit transaction' : 'Add transaction',
        <>
          {fields}
          <Alert className="report-note">Create a second wallet to record a transfer.</Alert>
          {t('Name', 'name', v.name)}
        </>,
        'transaction.save',
        { disabled: true }
      );
    const destination =
      type === 'transfer' ? two(wfield('From wallet'), select('To wallet', 'to', pairs, v.to, true)) : wfield();
    const categories = type === 'transfer' || type === 'dividend' ? '' : cfield(type);
    const pricing =
      type === 'transfer'
        ? two(
            moneyField('Amount sent', 'amount', v.amount, currency),
            to && to.currency !== currency
              ? moneyField('Amount received', 'received', v.received, to.currency)
              : moneyField('Transfer fee', 'fee', v.fee, currency, true)
          )
        : moneyField('Amount', 'amount', v.amount, currency);
    return save(
      item ? 'Edit transaction' : 'Add transaction',
      <>
        {fields}
        {t('Name', 'name', v.name, false, { maxLength: 80, placeholder: 'e.g. Coffee' })}
        {destination}
        {categories ? two(categories, d('Date', 'date', v.date)) : d('Date', 'date', v.date)}
        {pricing}
        {type === 'transfer' && to?.currency !== currency
          ? moneyField('Transfer fee', 'fee', v.fee, currency, true)
          : ''}
        {type === 'expense' && currency === 'IDR' && <BudgetSwitch value={v.budget} book={book} />}
        {notes(v.notes)}
        {changeReceipt(item)}
      </>
    );
  }
  if (kind === 'budget')
    return save(
      'Edit budget',
      <>
        {moneyField('Weekly budget', 'limit', v.limit, 'IDR')}
        <Field className="field">
          <FieldLabel htmlFor="field-wheel">Wheel amounts · IDR</FieldLabel>
          <Input id="field-wheel" name="wheel" defaultValue={v.wheel} required aria-describedby="wheel-hint" />
          <FieldDescription className="subtle" id="wheel-hint">
            Enter 2 to 8 amounts, separated by commas.
          </FieldDescription>
        </Field>
        <p className="subtle">Changes apply from this week. Past weeks keep the budget they had.</p>
      </>
    );
  if (kind === 'wallet') {
    return save(
      item ? 'Edit wallet' : 'Add wallet',
      <>
        {two(
          t('Name', 'name', v.name, false, { maxLength: 80 }),
          t('Provider', 'provider', v.provider, true, { maxLength: 80 })
        )}
        {two(
          select('Type', 'kind', ['Spending', 'Savings', 'Investment'], v.kind),
          currencyField(v.currency, item?.currencyLocked)
        )}
        {two(moneyField('Opening balance', 'opening', v.opening, v.currency), d('Opening date', 'date', v.date))}
        {item?.currencyLocked ? (
          <p className="subtle">The currency is fixed because this wallet has recorded activity.</p>
        ) : (
          ''
        )}
      </>
    );
  }
  if (kind === 'category')
    return save(
      item ? 'Edit category' : 'Add category',
      <>
        {t('Name', 'name', v.name, false, { maxLength: 80 })}
        {two(
          select(
            'Type',
            'type',
            [
              ['expense', 'Expense'],
              ['income', 'Income']
            ],
            v.type
          ),
          select(
            'Color',
            'tone',
            categoryTones.map((color) => [color, titleCase(color)]),
            v.tone
          )
        )}
      </>
    );
  if (kind === 'goal' && mode === 'share') {
    if (!item) return block('Record unavailable', 'This record may have changed on another device.', 'info');
    const privacy = (
      <p className="muted">
        Anyone with the link can see this goal’s name, amounts, dates, and transaction names without a PIN. Wallet
        names, notes, and receipts stay private, and nobody can change anything.
      </p>
    );
    if (!item.share) return save('Share goal', privacy, 'goal.share', { submit: 'Create link' });
    const url = location.origin + '/share/' + item.share;
    return skel(
      'Share goal',
      <>
        <Field className="field">
          <FieldLabel htmlFor="share-link">Link</FieldLabel>
          <Input id="share-link" value={url} readOnly />
        </Field>
        {privacy}
        <div className="actions">
          <Button asChild variant="outline" className="btn small">
            <a href={url} target="_blank" rel="noopener">Open page</a>
          </Button>
        </div>
      </>,
      {
        cancel: 'Close',
        side: deleteBtn('Stop sharing', 'goal-unshare', id),
        primary: btn('Copy link', 'copy-link', { classes: 'primary' })
      }
    );
  }
  if (kind === 'goal') {
    if (!wallet) return block('Add goal', 'Add or free up a wallet to use for this goal.', 'goals');
    const available = (w) => !active(book.goals).some((g) => g.id !== item?.id && g.wallet === w.id);
    return save(
      item ? 'Edit goal' : 'Add goal',
      <>
        {t('Goal name', 'name', v.name, false, { maxLength: 80 })}
        {wfield('Goal wallet', available)}
        {two(moneyField('Target', 'target', v.target, currency), d('Target date', 'due', v.due ?? '', true))}
      </>
    );
  }
  if (kind === 'debt' && mode === 'payment') {
    if (!wallet) return needWallet('Record payment');
    const summary = debtSummary(item);
    const original = find(item.payments, ref);
    return save(
      original ? 'Edit repayment' : 'Record repayment',
      <>
        <Alert className="report-note">
          Remaining principal {displayMoney(summary.remaining + (original?.amount || 0), item.currency)}
        </Alert>
        {two(
          wfield('Payment wallet', (w) => w.currency === item.currency),
          d('Payment date', 'date', v.date)
        )}
        {two(
          moneyField('Principal', 'amount', v.amount, item.currency),
          moneyField('Interest or fees', 'fee', v.fee, item.currency, true)
        )}
      </>,
      'debt.pay',
      { side: original ? deleteBtn('Remove payment', 'debt-unpay', id, extra) : '' }
    );
  }
  if (kind === 'debt') {
    if (!wallet) return needWallet('Add debt or receivable');
    return save(
      item ? 'Edit debt or receivable' : 'Add debt or receivable',
      <>
        {two(
          select(
            'Direction',
            'kind',
            [
              ['owed', 'I owe'],
              ['lent', 'Owed to me']
            ],
            v.kind,
            true
          ),
          select(
            'Start from',
            'existing',
            [
              ['no', 'New movement'],
              ['yes', 'Existing record']
            ],
            v.existing,
            true
          )
        )}
        {t('Alias or initials', 'name', v.name, false, { maxLength: 80 })}
        {wfield()}
        {two(
          moneyField('Original principal', 'amount', v.amount, currency),
          v.existing === 'yes'
            ? moneyField('Principal at start', 'remaining', v.remaining, currency)
            : d('Start date', 'date', v.date)
        )}
        {v.existing === 'yes'
          ? two(d('Start date', 'date', v.date), d('Due date', 'due', v.due ?? '', true))
          : d('Due date', 'due', v.due ?? '', true)}
        {v.existing === 'yes' ? (
          <p className="subtle">Existing principal is tracked without a new wallet movement.</p>
        ) : (
          ''
        )}
      </>
    );
  }
  if (kind === 'asset' && mode === 'trade') {
    if (!wallet) return needWallet('Record trade');
    const original = find(item.trades, ref);
    return save(
      original ? 'Edit trade' : 'Record trade',
      <>
        {two(
          select(
            'Direction',
            'kind',
            [
              ['buy', 'Buy'],
              ['sell', 'Sell']
            ],
            v.kind,
            true
          ),
          d('Trade date', 'date', v.date)
        )}
        {wfield(v.kind === 'buy' ? 'Paying wallet' : 'Receiving wallet')}
        {two(n('Units', 'quantity', v.quantity), moneyField('Unit price', 'price', v.price, item.currency))}
        {moneyField('Trade fee', 'fee', v.fee, item.currency, true)}
        {currency !== item.currency
          ? moneyField(
              v.kind === 'buy' ? 'Actual amount paid' : 'Actual amount received',
              'actual',
              v.actual,
              currency
            )
          : ''}
      </>,
      'asset.trade',
      { side: original ? deleteBtn('Remove trade', 'asset-untrade', id, extra) : '' }
    );
  }
  if (kind === 'asset') {
    if (!wallet) return needWallet('Add position', 'Investment');
    return save(
      'Add position',
      <>
        {two(select('Asset type', 'type', types, v.type, true), currencyField())}
        {v.type === 'btc'
          ? t('Asset name', 'name', v.name || 'Bitcoin', false, { maxLength: 80 })
          : two(
              t('Asset name', 'name', v.name, false, { maxLength: 80 }),
              t('Asset code', 'symbol', v.symbol, false, { maxLength: 80 })
            )}
        {wfield('Holding wallet', (w) => w.kind === 'Investment')}
        {d('Position start', 'date', v.date)}
        {two(
          n('Opening units', 'quantity', v.quantity, true),
          moneyField('Opening cost', 'cost', v.cost, v.currency, true)
        )}
        <p className="subtle">Opening units record holdings you already own. Record a trade for any new purchase.</p>
      </>
    );
  }
  if (kind === 'price')
    return save(
      'Set price for ' + item.symbol,
      two(moneyField('Unit price', 'price', v.price, item.currency), d('Price date', 'date', v.date)),
      'price.save'
    );
  if (kind === 'project' && ['deposit', 'payout'].includes(mode)) {
    if (!wallet) return needWallet('Record project movement');
    const payout = mode === 'payout';
    return save(
      ref ? 'Edit ' + (payout ? 'payout' : 'contribution') : 'Record ' + (payout ? 'payout' : 'contribution'),
      <>
        {two(
          wfield(payout ? 'Receiving wallet' : 'Source wallet', (w) => w.currency === item.currency),
          d('Date', 'date', v.date)
        )}
        {payout
          ? two(
              moneyField('Principal returned', 'principal', v.principal, item.currency, true),
              moneyField('Earnings received', 'earnings', v.earnings, item.currency, true)
            )
          : moneyField('Contribution', 'amount', v.amount, item.currency)}
      </>,
      'project.' + mode,
      { side: ref ? deleteBtn('Remove entry', 'project-un' + mode, id, extra) : '' }
    );
  }
  if (kind === 'project') {
    if (!wallet) return needWallet('Add project');
    return save(
      item ? 'Edit project' : 'Add project',
      <>
        {t('Project name', 'name', v.name, false, { maxLength: 80 })}
        {wfield('Source wallet', (w) => !item || w.currency === item.currency)}
        {item
          ? ''
          : two(
              moneyField('First contribution', 'amount', v.amount, currency),
              d('Contribution date', 'date', v.date)
            )}
        {two(
          n('Estimated return %', 'estimate', v.estimate, true),
          d('Expected return date', 'expected', v.expected ?? '', true)
        )}
        {two(
          moneyField('Manual valuation', 'value', v.value, currency, true),
          d('Valuation date', 'valueDate', v.valueDate ?? '', true)
        )}
      </>
    );
  }
  if (kind === 'subscription') {
    if (!wallet) return needWallet('Add subscription');
    const fixedSchedule = item && (item.payments.length || item.date <= today());
    return save(
      item ? 'Edit subscription' : 'Add subscription',
      <>
        {t('Name', 'name', v.name, false, { maxLength: 80 })}
        {two(wfield('Default wallet'), cfield('expense'))}
        {moneyField('Default amount', 'amount', v.amount, currency)}
        {two(
          d('First bill', 'date', v.date, false, fixedSchedule),
          select(
            'Frequency',
            'cadence',
            [
              ['monthly', 'Monthly'],
              ['annual', 'Annual']
            ],
            v.cadence,
            false,
            fixedSchedule
          )
        )}
      </>
    );
  }
  if (kind === 'bill') {
    if (!wallet) return needWallet('Confirm payment');
    const payment = item.payments.find((p) => p.due === due);
    const billingCurrency = find(book.wallets, payment?.wallet || item.wallet).currency;
    return save(
      payment ? 'Edit payment' : 'Confirm payment',
      <>
        <Alert className="report-note">
          {item.name} · due {dateText(due)}
        </Alert>
        {wfield('Paying wallet', (w) => w.currency === billingCurrency)}
        {two(moneyField('Amount paid', 'amount', v.amount, billingCurrency), d('Payment date', 'date', v.date))}
      </>,
      'subscription.pay',
      {
        submit: payment ? 'Save changes' : 'Confirm payment',
        side: payment ? deleteBtn('Cancel payment', 'bill-unpay', id, { 'data-due': due }) : ''
      }
    );
  }
  return skel('Record', <p>Choose an available action.</p>, { cancel: 'Close' });
}

export function ledgerTable({ rows, ...statement }) {
  const text = (value) => (value == null ? '' : plainAmount(value, statement.currency));
  // Every amount column takes the width of the longest amount in the table.
  const longest = Math.max(
    ...[statement.in, statement.out, statement.total, statement.assets, ...rows.map((row) => row.balance), 0]
      .map((value) => text(value).length)
  );
  const cell = (value, className = '') => (
    <TableCell role="cell" className={`ledger-amount ${className}`}>
      <bdi>{text(value)}</bdi>
    </TableCell>
  );
  const closing = (label, value) => (
    <TableRow role="row" className="ledger-closing">
      <TableCell role="cell" className="ledger-date" />
      <TableHead role="rowheader" scope="row" colSpan={3}>{label}</TableHead>
      {cell(value)}
    </TableRow>
  );
  // Roles keep the table readable to screen readers where a narrow card lays the rows out as a grid.
  return (
    <Table role="table" className="table ledger" style={{ '--amount-chars': longest }}>
      <TableHeader role="rowgroup">
        <TableRow role="row">
          <TableHead role="columnheader" className="ledger-date" scope="col">Date</TableHead>
          <TableHead role="columnheader" className="ledger-name" scope="col">Description</TableHead>
          {['In', 'Out', 'Balance'].map((label) => (
            <TableHead role="columnheader" key={label} className="ledger-amount" scope="col">{label}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody role="rowgroup">
        {rows.map(({ date, name = 'Opening balance', type, category, detail, link, balance, ...row }, index) => {
          const note = detail || category || typeNames[type];
          return (
            <TableRow role="row" className={link ? 'record-row' : ''} key={index}>
              <TableCell role="cell" className="ledger-date">{dateText(date)}</TableCell>
              <TableCell role="cell" className="ledger-name">
                {link ? (
                  <Button
                    variant="ghost"
                    type="button"
                    className="row-link"
                    data-action={link[0]}
                    data-id={link[1]}
                    aria-haspopup="dialog"
                  >
                    {name}
                  </Button>
                ) : (
                  <span className="ledger-title">{name}</span>
                )}
                <span className="subtle ledger-day">{dateText(date)}</span>
                {note && <span className="subtle">{note}</span>}
              </TableCell>
              {cell(row.in, 'positive')}
              {cell(row.out)}
              {cell(balance)}
            </TableRow>
          );
        })}
      </TableBody>
      <TableFooter role="rowgroup">
        <TableRow role="row">
          <TableCell role="cell" className="ledger-date" />
          <TableHead role="rowheader" className="ledger-name" scope="row">Total</TableHead>
          {cell(statement.in)}
          {cell(statement.out)}
          {cell()}
        </TableRow>
        {closing('Closing balance', statement.balance)}
        {statement.assets ? closing(statement.partial ? 'Assets held (some prices missing)' : 'Assets held', statement.assets) : null}
        {statement.assets ? closing('Goal value', statement.total) : null}
      </TableFooter>
    </Table>
  );
}

export function details(action, id, s) {
  const { book, entries } = s;
  const [kind] = action.split('-');
  const dict = {
    transaction: 'transactions',
    wallet: 'wallets',
    category: 'categories',
    debt: 'debts',
    asset: 'assets',
    project: 'projects',
    subscription: 'subscriptions',
    goal: 'goals'
  };
  const item = find(book[dict[kind]] || [], id);
  if (!item) return block('Record unavailable', 'This record may have changed on another device.', 'info');
  const w = find(book.wallets, item.wallet);
  const m = (value, currency = item.currency || w?.currency) => displayMoney(value, currency);
  const detail = (title, body, side) => skel(title, body, { cancel: 'Close', side });
  const detailCard = (title, fields) => collection(title, keyValues(fields, 'detail-list'), { heading: 'h3' });
  const historyRow = (date, amount, controls) =>
    listRow(
      <>
        <strong>{amount}</strong>
        <p className="subtle">{date}</p>
      </>,
      controls
    );
  if (kind === 'transaction') {
    const to = find(book.wallets, item.to);
    const category = find(book.categories, item.category);
    const receipt = item.receipt ? (
      <Button asChild variant="outline" className="btn">
        <a href={`/api/receipts/${encodeURIComponent(item.id)}`} target="_blank" rel="noopener">
          {icon('attachment')}View receipt
        </a>
      </Button>
    ) : (
      ''
    );
    const type = typeNames[item.type];
    const sign = item.type === 'transfer' ? '' : incomingTypes.includes(item.type) ? '+' : '−';
    const properties = detailCard('Transaction details', [
      ['Date', dateText(item.date)],
      ['Wallet', w.name],
      ...(to
        ? [
            ['To wallet', to.name],
            ['Amount received', m(item.received, to.currency)],
            ['Transfer fee', m(item.fee || 0)]
          ]
        : [['Category', category ? badge(category.name, category.tone, false, 'outline') : '–']]),
      ...(item.budget ? [['Date budget', mark('heart', 'Included')]] : []),
      ...(item.notes ? [['Notes', notesText(item.notes)]] : [])
    ]);
    return skel(
      item.name,
      <>
        <div className="detail-amount">
          {badge(type, item.type === 'income' || item.type === 'dividend' ? 'green' : to ? 'blue' : 'neutral')}
          <strong className="record-main">
            {sign}
            {m(item.amount)}
          </strong>
        </div>
        {properties}
        {receipt ? <div>{receipt}</div> : null}
      </>,
      {
        cancel: canEdit(item) ? '' : 'Close',
        side: deleteBtn('Delete transaction', 'transaction-delete', id),
        primary: canEdit(item) && btn('Edit transaction', 'transaction-edit', {
          glyph: 'edit',
          classes: 'primary',
          data: { 'data-id': id }
        })
      }
    );
  }
  if (kind === 'wallet') {
    const history = entries.some((entry) => entry.wallet === id || entry.to === id);
    const desc = detailCard('Wallet details', [
      ['Current balance', m(balance(item, entries))],
      ['Type', item.kind],
      ['Currency', item.currency],
      ['Provider', item.provider || '–'],
      ['Opening date', dateText(item.date)],
      ['Opening balance', m(item.opening)]
    ]);
    return detail(
      item.name,
      <>
        {desc}
        <div className="actions">
          {edit('wallet-edit', id)}
          {itemBtn(item.archived ? 'Restore wallet' : 'Archive wallet', 'wallet-archive', id)}
        </div>
      </>,
      !history && !item.currencyLocked ? deleteBtn('Delete wallet', 'wallet-delete', id) : ''
    );
  }
  if (kind === 'category') {
    const system = ['fees', 'other-income', 'investment-income'].includes(id);
    const used =
      item.used || entries.some((e) => e.category === id) || book.subscriptions.some((sub) => sub.category === id);
    return detail(
      item.name,
      <>
        {detailCard('Category details', [
          ['Type', titleCase(item.type)],
          ['Status', item.archived ? 'Archived' : 'Active']
        ])}
        <div className="actions">
          {edit('category-edit', id)}
          {system ? null : itemBtn(item.archived ? 'Restore category' : 'Archive category', 'category-archive', id)}
        </div>
      </>,
      system || used ? '' : deleteBtn('Delete category', 'category-delete', id)
    );
  }
  if (kind === 'goal') {
    const statement = goalStatement(item, book, entries, s.rates);
    return {
      wide: true,
      ...detail(
        item.name,
        <>
          {detailCard('Goal details', [
            ['Saved', <>{m(statement.total)} · {statement.percent}%</>],
            ['Target', m(item.target)],
            ['Wallet', w.name],
            ['Target date', dateText(item.due)]
          ])}
          <div className="actions">
            {!item.closed && edit('goal-edit', id)}
            {!item.closed &&
              btn('Add money', 'transaction-new', { glyph: 'plus', classes: 'small', data: { 'data-ref': id } })}
            {itemBtn(item.share ? 'Manage link' : 'Share', 'goal-share', id, 'share')}
          </div>
          {collection(
            'Cash ledger · ' + w.currency,
            statement.rows.length
              ? ledgerTable({
                  ...statement,
                  currency: w.currency,
                  rows: statement.rows.map(({ entry, other, ...row }) => ({
                    ...row,
                    name: entry?.name,
                    type: entry?.type,
                    category: find(book.categories, entry?.category)?.name,
                    detail: other && (row.in ? 'From ' : 'To ') + other.name,
                    link: entry && transactionLink(entry)
                  }))
                })
              : empty('No money in yet', 'Money in and out of this goal appears here by date.', 'goals'),
            {
              heading: 'h3',
              glyph: 'transactions',
              action: statement.rows.length ? itemBtn('Export Excel', 'export', id, 'download') : undefined
            }
          )}
        </>,
        item.closed ? '' : deleteBtn('Close goal', 'goal-close', id)
      )
    };
  }
  if (kind === 'debt') {
    const summary = debtSummary(item);
    const rows = item.payments.map((p) =>
      historyRow(
        dateText(p.date) + ' · ' + find(book.wallets, p.wallet).name,
        <>
          {m(p.amount)}
          {p.fee ? (
            <>
              {' + '}
              {m(p.fee)}
            </>
          ) : (
            ''
          )}
        </>,
        control('Edit', 'debt-payment', id, { 'data-ref': p.id })
      )
    );
    return detail(
      item.name,
      <>
        {detailCard('Debt details', [
          [item.kind === 'owed' ? 'I owe' : 'Owed to me', m(summary.remaining)],
          ['Original principal', m(item.amount)],
          ['Principal paid', m(summary.paid)],
          ['Due date', dateText(item.due)]
        ])}
        <div className="actions">
          {edit('debt-edit', id)}
          {summary.remaining ? itemBtn('Record repayment', 'debt-payment', id, 'plus') : ''}
        </div>
        {collection('Repayment history', rows.length ? cardList(rows) : empty('No payments yet', '', 'debts'), {
          heading: 'h3'
        })}
      </>,
      deleteBtn('Delete record', 'debt-delete', id)
    );
  }
  if (kind === 'asset') {
    const p = position(item, book.prices);
    const rows = item.trades.map((p) =>
      historyRow(
        dateText(p.date) + ' · ' + find(book.wallets, p.wallet).name,
        <>
          {titleCase(p.kind) + ' ' + p.quantity + ' · '}
          {displayMoney(p.actual, find(book.wallets, p.wallet).currency)}
        </>,
        control('Edit', 'asset-trade', id, { 'data-ref': p.id })
      )
    );
    return detail(
      item.symbol + ' · ' + item.name,
      <>
        {detailCard('Position details', [
          ['Holding wallet', w.name],
          ['Units held', p.quantity],
          ['Current value', m(p.value)],
          ['Open cost', m(p.cost)],
          ['Realized P/L', m(p.realized)],
          ['Price as of', dateText(p.price?.date)]
        ])}
        <div className="actions">
          {itemBtn('Record trade', 'asset-trade', id, 'plus')}
          {item.type === 'btc' ? '' : itemBtn('Set price', 'price-edit', id)}
        </div>
        {collection('Trade history', rows.length ? cardList(rows) : empty('No trades yet', '', 'investments'), {
          heading: 'h3'
        })}
      </>
    );
  }
  if (kind === 'project') {
    const summary = projectSummary(item);
    const rows = [
      ...item.deposits.map((p) => ({ ...p, kind: 'deposit' })),
      ...item.payouts.map((p) => ({ ...p, kind: 'payout' }))
    ]
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((p) =>
        historyRow(
          dateText(p.date) + ' · ' + find(book.wallets, p.wallet).name,
          p.kind === 'deposit' ? (
            <>
              {'Contribution '}
              {m(p.amount)}
            </>
          ) : (
            <>
              {'Payout '}
              {m(p.principal + p.earnings)}
            </>
          ),
          item.closed ? '' : control('Edit', 'project-' + p.kind, id, { 'data-ref': p.id })
        )
      );
    return detail(
      item.name,
      <>
        {detailCard('Project details', [
          ['Capital contributed', m(summary.capital)],
          ['Principal returned', m(summary.principal)],
          ['Capital remaining', m(summary.remaining)],
          ['Earnings received', m(summary.earnings)]
        ])}
        {item.closed ? (
          ''
        ) : (
          <div className="actions">
            {edit('project-edit', id)}
            {itemBtn('Add contribution', 'project-deposit', id, 'plus')}
            {itemBtn('Record payout', 'project-payout', id, 'plus')}
          </div>
        )}
        {collection(
          'Project movements',
          rows.length ? cardList(rows) : empty('No movements yet', '', 'investments'),
          { heading: 'h3' }
        )}
      </>,
      !item.closed ? deleteBtn('Close project', 'project-close', id) : ''
    );
  }
  if (kind === 'subscription') {
    return detail(
      item.name,
      <>
        {detailCard('Subscription details', [
          ['Default wallet', w.name],
          ['Default amount', m(item.amount)],
          ['First bill', dateText(item.date)],
          ['Frequency', titleCase(item.cadence)]
        ])}
        <div className="actions">
          {linkToBills()}
          {item.ended ? '' : edit('subscription-edit', id)}
        </div>
      </>,
      deleteBtn('Delete subscription', 'subscription-delete', id)
    );
  }
  return detail(item.name, '');
}
const linkToBills = () => link('View billing history', 'subscriptions', '');

export function confirmation(action, id, due, ref, s) {
  const map = {
    'book-reset': [
      'Reset data?',
      'This permanently deletes wallets, transactions, receipts, goals, investments, debts, subscriptions, and date budgets. Default categories are restored and custom categories are deleted.',
      'book.reset'
    ],
    'budget-unspin': [
      'Undo spin?',
      'Today’s limit goes back to this week’s budget. You can spin again for a new random amount.',
      'budget.unspin'
    ],
    'transaction-delete': [
      'Delete transaction?',
      'The transaction will be removed and wallet balances will be recalculated.',
      'transaction.delete'
    ],
    'wallet-delete': ['Delete wallet?', 'This unused wallet will be removed.', 'wallet.delete'],
    'category-delete': ['Delete category?', 'This unused category will be removed.', 'category.delete'],
    'wallet-archive': [
      'Change wallet status?',
      'Archived wallets stay in your history. A linked active goal or subscription must be moved first.',
      'wallet.archive'
    ],
    'category-archive': [
      'Change category status?',
      'Archived categories stay on past transactions.',
      'category.archive'
    ],
    'goal-unshare': [
      'Stop sharing?',
      'The current link stops working right away. You can create a new link later.',
      'goal.unshare'
    ],
    'goal-close': [
      'Close goal?',
      'The goal will move to Closed. Its wallet and history stay available.',
      'goal.close'
    ],
    'project-close': [
      'Close project?',
      'Any outstanding capital will count as a loss in the final return.',
      'project.close'
    ],
    'subscription-close': [
      'Deactivate subscription?',
      'Future bills stop. Past bills and payments stay in the history.',
      'subscription.close'
    ],
    'subscription-delete': [
      'Delete subscription?',
      'The subscription and its unpaid bills will be removed. Past payments stay in Transactions as regular expenses, so wallet balances do not change.',
      'subscription.delete'
    ],
    'bill-unpay': [
      'Cancel payment?',
      'The linked expense will be removed and the billing period reopened.',
      'subscription.unpay'
    ],
    'debt-delete': [
      'Delete record?',
      'The remaining principal and repayment progress will be removed. Money already received or paid stays in Transactions, so wallet balances do not change.',
      'debt.delete'
    ],
    'debt-unpay': [
      'Remove repayment?',
      'Principal remaining and the payment wallet will be recalculated.',
      'debt.unpay'
    ],
    'asset-untrade': ['Remove trade?', 'The position and wallet balances will be recalculated.', 'asset.untrade'],
    'project-undeposit': [
      'Remove contribution?',
      'The contribution and its wallet movement will be removed.',
      'project.undeposit'
    ],
    'project-unpayout': ['Remove payout?', 'The payout and its wallet movement will be removed.', 'project.unpayout']
  };
  const info = map[action];
  if (!info) return;
  const [title, description, op] = info;
  return skel(title, <p className="muted">{description}</p>, {
    action: op,
    fields: { id, due, payment: ref, trade: ref, entry: ref },
    submit: title.replace('?', ''),
    destructive: true
  });
}
