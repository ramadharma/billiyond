import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { toast as notify } from 'sonner';
import { Alert } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { Toaster } from '@/components/ui/sonner';
import brandMarkUrl from './billiyond.svg?url';
import './theme.css';
import './styles.css';
import { active, budgetDay, budgetOverage, daysInMonth, find, ledger, money, shiftMonth, today } from './model.js';
import { btn, Dropdown, icon, linkTo, pages, Panel } from './ui.jsx';
import { currencies } from './model.js';
import * as views from './views.jsx';
import { confirmation, details, form, goalWallets, initialForm } from './forms.jsx';
import { sharedGoalPage } from './share.jsx';
import { moneySound, setSound, wheelStop } from './sound.js';

const root = document.querySelector('#root');
const pageRoot = createRoot(root);
const overlayRoot = createRoot(document.querySelector('#overlay-root'));
const toastRoot = createRoot(document.querySelector('#toast-root'));
const getDialog = () => document.querySelector('#dialog');
let formVersion = 0;
const drawPage = (content) => flushSync(() => pageRoot.render(content));
const media = matchMedia('(max-width: 767px)');
const readTheme = () => localStorage.getItem('billiyond-theme') || localStorage.getItem('moony-theme') || 'light';
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  toastRoot.render(<Toaster theme={theme} position="bottom-right" duration={4800} />);
}
applyTheme(readTheme());
const route = () => {
  const page = location.pathname.split('/')[1];
  return Object.hasOwn(pages, page) ? page : 'overview';
};
const shareToken = /^\/share\/([^/]+)/.exec(location.pathname)?.[1];
const month = today().slice(0, 7);
const s = {
  book: null,
  entries: [],
  rates: {},
  view: route(),
  month,
  phone: media.matches,
  page: 0,
  tx: { query: '', kind: '', category: '', wallet: '', start: '', end: '' },
  filters: { start: month + '-01', end: today(), wallet: '', category: '' },
  tabs: {
    wallets: 'Active',
    goals: 'Active',
    debts: 'I owe',
    investments: 'Holdings',
    subscriptions: 'Bills',
    settings: 'Preferences'
  },
  menu: false,
  demo: false,
  txFiltersOpen: false,
  budgetWeek: '',
  spin: null,
  spinTurns: 0,
  setFilter
};
let dialogContext = null;
let dialogModel = null;
let returnFocus = null;
let ratesRequest = 0;
let bookGeneration = 0;
let expiryTimer;
let locked = false;
let pending;
let currencyPending = false;
const inputValue = (form) => Object.fromEntries([...new FormData(form)].filter(([key]) => key !== 'receipt'));
const api = async (path, body, dataType = 'json') => {
  const hasBody = body !== undefined;
  const headers = hasBody && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {};
  const response = await fetch('/api/' + path, {
    ...(hasBody ? { method: 'POST', body: body instanceof FormData ? body : JSON.stringify(body), headers } : {}),
    cache: 'no-store'
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    if (response.status === 401 && path !== 'unlock') renderGate();
    throw new Error(result.error || 'Billiyond could not complete that request. Try again.');
  }
  return dataType === 'blob' ? response.blob() : response.json();
};
const toast = (message) => notify(message);

function setBook(book) {
  bookGeneration++;
  s.book = book;
  s.entries = ledger(book);
}
const navItem = (page) => {
  const [name, glyph] = pages[page];
  return (
    <Button asChild variant={page === s.view ? 'secondary' : 'ghost'} className="nav-item h-auto" key={page}>
      <a data-nav={page} href={linkTo(page)} aria-current={page === s.view ? 'page' : undefined}>
        {icon(glyph, 17)}
        {name}
      </a>
    </Button>
  );
};
const logo = (size = 24) => (
  <img className="brand-mark" src={brandMarkUrl} width={size} height={size} alt="" />
);

function render() {
  if (locked || !s.book) return;
  const [pageName] = pages[s.view];
  const dark = document.documentElement.dataset.theme === 'dark';
  document.title = pageName + ' · Billiyond';
  drawPage(
    <div className="shell">
      <aside className={`rail${s.menu ? ' open' : ''}`} id="rail" inert={s.phone && !s.menu}>
        <a href="/" data-nav="overview" className="brand">
          {logo()}
          <span className="brand-word">Billiyond</span>
        </a>
        <nav aria-label="Main navigation">
          <div className="nav-group">
            <span className="nav-label">Workspace</span>
            {['overview', 'transactions', 'wallets', 'reports'].map(navItem)}
          </div>
          <div className="nav-group">
            <span className="nav-label">Planning</span>
            {['budget', 'goals', 'investments', 'debts', 'subscriptions'].map(navItem)}
          </div>
        </nav>
        <div className="rail-footer">
          <Separator />
          {navItem('settings')}
          <Button variant="ghost" className="nav-item h-auto" type="button" data-action="lock">
            {icon('lock', 17)}Lock Billiyond
          </Button>
        </div>
      </aside>
      <button
        className="nav-scrim"
        type="button"
        data-action="menu"
        aria-label="Close navigation"
        tabIndex={-1}
        inert={!s.menu}
      />
      <div className="workspace">
        <header className="topbar">
          <div className="crumb">
            {btn('', 'menu', {
              glyph: s.menu ? 'close' : 'menu',
              classes: 'square ghost mobile-menu',
              label: s.menu ? 'Close navigation' : 'Open navigation',
              data: { 'aria-controls': 'rail', 'aria-expanded': s.menu }
            })}
            <Breadcrumb aria-label="Current page">
              <BreadcrumbList>
                <BreadcrumbItem className="desktop-crumb">
                  <BreadcrumbLink href="/" data-nav="overview">
                    Billiyond
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="desktop-crumb" />
                <BreadcrumbItem>
                  <BreadcrumbPage>{pageName}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>
          <div className="top-actions" inert={s.menu}>
            <Switch
              aria-label="Dark mode"
              checked={dark}
              onCheckedChange={(on) => setFilter('theme', on ? 'dark' : 'light')}
            >
              {icon(dark ? 'moon' : 'sun', 12)}
            </Switch>
            <Dropdown
              className="btn small currency-control"
              aria-label="Display currency"
              data-filter="currency"
              leading={icon('layers', 14)}
              items={currencies}
              value={s.book.settings.currency}
              onChange={(next) => setFilter('currency', next)}
            />
          </div>
        </header>
        <main key={s.view} className="content" id="main" tabIndex={-1} inert={s.menu}>
          {views[s.view](s)}
        </main>
      </div>
    </div>
  );
}

function renderGate(demo = false) {
  clearTimeout(expiryTimer);
  ratesRequest++;
  locked = true;
  closeDialog(false);
  notify.dismiss();
  s.book = null;
  s.entries = [];
  s.rates = {};
  document.title = 'Unlock Billiyond';
  drawPage(
    <main className="gate" id="main">
      <Panel className="gate-card">
        {logo(42)}
        <h1>{demo ? 'Billiyond demo' : 'Unlock Billiyond'}</h1>
        <p className="muted">
          {demo ? 'Explore the workspace with sample data.' : 'Enter your 6-digit PIN to open your money tracker.'}
        </p>
        {demo ? (
          <div className="actions section-gap">{btn('Resume demo', 'resume', { classes: 'primary' })}</div>
        ) : (
          <form id="pin-form">
            <Field className="field">
              <FieldLabel htmlFor="billiyond-pin">PIN</FieldLabel>
              <Input
                className="pin"
                id="billiyond-pin"
                name="pin"
                type="password"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                minLength={6}
                required
                autoComplete="current-password"
              />
            </Field>
            <Alert className="form-error" variant="destructive" hidden />
            <Button type="submit" className="btn primary">
              Unlock
            </Button>
          </form>
        )}
      </Panel>
    </main>
  );
  if (!demo) root.querySelector('input')?.focus();
}

function failedOpen(error, title = 'Billiyond couldn’t open') {
  drawPage(
    <main className="gate" id="main">
      <Panel className="gate-card">
        {logo(42)}
        <h1>{title}</h1>
        <p className="muted">{error.message}</p>
        <div className="actions section-gap">{btn('Try again', 'resume')}</div>
      </Panel>
    </main>
  );
}
const queryString = (filters) =>
  new URLSearchParams(Object.entries(filters || {}).filter(([, value]) => value)).toString();
function rateFilters() {
  if (s.view === 'reports') return { ...s.filters, historical: '1' };
  if (s.view === 'overview')
    return { start: shiftMonth(s.month, -1) + '-01', end: s.month + '-' + daysInMonth(s.month) };
  return {};
}
async function refreshRates() {
  if (locked || !s.book) return;
  const filters = rateFilters();
  if (filters.start && filters.end && filters.start > filters.end) return;
  const current = ++ratesRequest;
  try {
    const { rates } = await api('rates?' + queryString(filters));
    if (current !== ratesRequest) return;
    if (Object.keys(rates).length || Object.keys(s.rates).length) {
      s.rates = { ...s.rates, ...rates };
      renderKeepingFocus();
    }
  } catch (error) {
    if (current === ratesRequest && !locked) toast(error.message);
  }
}
const focusSelector = (element) => {
  for (const key of ['filter', 'nav', 'action']) {
    if (!element?.dataset?.[key]) continue;
    return [key, 'id', 'due', 'ref', 'tab', 'value']
      .filter((name) => Object.hasOwn(element.dataset, name))
      .map((name) => `[data-${name}="${CSS.escape(element.dataset[name])}"]`)
      .join('');
  }
  return '';
};
function renderKeepingFocus() {
  const focused = document.activeElement;
  const selector = !dialogContext && root.contains(focused) ? focusSelector(focused) : '';
  render();
  if (selector) root.querySelector(selector)?.focus({ preventScroll: true });
}
async function syncView() {
  if (locked || pending || s.spin || !s.book) return;
  const page = s.view;
  const generation = bookGeneration;
  try {
    const { book } = await api('book');
    if (locked || pending || s.spin || s.view !== page || generation !== bookGeneration) return;
    setBook(book);
    renderKeepingFocus();
  } catch (error) {
    if (!locked) toast(error.message);
  }
  refreshRates();
}
async function openShare() {
  try {
    const { goal } = await api('share/' + encodeURIComponent(shareToken));
    document.title = goal.name + ' · Billiyond';
    drawPage(sharedGoalPage(goal, logo()));
  } catch (error) {
    document.title = 'Shared goal · Billiyond';
    failedOpen(error, 'This goal can’t be shown');
  }
}
async function openApp() {
  if (shareToken) return openShare();
  try {
    const session = await api('session');
    s.demo = session.demo;
    if (!session.unlocked) {
      renderGate();
      return;
    }
    const { book } = await api('book');
    locked = false;
    clearTimeout(expiryTimer);
    if (session.expires) expiryTimer = setTimeout(() => renderGate(), Math.max(0, session.expires - Date.now()));
    setBook(book);
    render();
    refreshRates();
  } catch (error) {
    if (!s.book && !locked) failedOpen(error);
    else if (!locked) toast(error.message);
  }
}
function navigate(page, push = true) {
  if (!Object.hasOwn(pages, page)) return;
  closeDialog(false);
  if (push && location.pathname !== linkTo(page)) history.pushState({}, '', linkTo(page));
  s.view = page;
  s.page = 0;
  s.menu = false;
  render();
  window.scrollTo(0, 0);
  root.querySelector('main')?.focus({ preventScroll: true });
  syncView();
}

function restoreDialogFocus(selector) {
  if (dialogContext || locked) return;
  const trigger = selector && root.querySelector(selector);
  (trigger || root.querySelector('main'))?.focus({ preventScroll: true });
}

function renderDialog(model, open, confirm, focusOnClose) {
  const Root = confirm ? AlertDialog : Sheet;
  const Content = confirm ? AlertDialogContent : SheetContent;
  const Header = confirm ? AlertDialogHeader : SheetHeader;
  const Title = confirm ? AlertDialogTitle : SheetTitle;
  const Footer = confirm ? AlertDialogFooter : SheetFooter;
  const submit = model.action ? (
    <Button
      type="submit"
      data-sound={moneySound(model.action, model.fields)}
      disabled={model.disabled}
      variant={model.destructive ? 'destructive' : 'default'}
      className={`btn submit ${model.destructive ? 'confirm-danger' : 'primary'}`}
    >
      {model.submit}
    </Button>
  ) : (
    model.primary
  );

  flushSync(() =>
    overlayRoot.render(
      <Root
        open={open}
        onOpenChange={(next) => {
          if (!next && !pending) closeDialog();
        }}
      >
        <Content
          id="dialog"
          className={`billiyond-dialog ${confirm ? 'confirmation' : 'sheet'}${model.wide ? ' wide' : ''}`}
          {...(!confirm
            ? { side: s.phone ? 'bottom' : 'right', showCloseButton: false, 'aria-describedby': undefined }
            : {})}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            if (open && !getDialog()?.contains(document.activeElement)) focusDialog();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (focusOnClose) restoreDialogFocus(focusOnClose);
          }}
        >
          <form id="edit-form" key={formVersion}>
            <Header className="dialog-head">
              <Title>{model.title}</Title>
              {btn('', 'close', { glyph: 'close', label: 'Close', classes: 'square ghost dialog-close' })}
              <span className="sheet-handle" aria-hidden="true" />
            </Header>
            <div className="dialog-body">
              {confirm ? (
                <AlertDialogDescription asChild>
                  <div>{model.body}</div>
                </AlertDialogDescription>
              ) : (
                model.body
              )}
              <Alert className="form-error" variant="destructive" hidden />
            </div>
            <Footer className="dialog-footer">
              <div>{model.side}</div>
              <div className="actions">
                {model.cancel && btn(model.cancel, 'close', { data: { 'data-cancel': '' } })}
                {submit}
              </div>
            </Footer>
          </form>
        </Content>
      </Root>
    )
  );
}

function focusDialog() {
  const dialog = getDialog();
  if (!dialog) return;
  (
    dialog.querySelector(
      'input:not([type="radio"], [type="hidden"]), textarea, .dialog-body button, [data-cancel]'
    ) || dialog.querySelector('.dialog-close')
  )?.focus({ preventScroll: true });
}

function dialogMarkup(model) {
  dialogModel = model;
  formVersion++;
  renderDialog(model, true, Boolean(dialogContext.model));
}

function closeDialog(restoreFocus = true) {
  if (!dialogContext) return null;
  const confirm = Boolean(dialogContext.model);
  const model = dialogModel;
  const selector = returnFocus;
  dialogContext = null;
  dialogModel = null;
  returnFocus = null;
  renderDialog(model, false, confirm, restoreFocus ? selector : null);
  if (restoreFocus) restoreDialogFocus(selector);
  return selector;
}

function showDialog(action, data) {
  const { id, due, ref } = data;
  const confirm = confirmation(action, id, due, ref, s);
  const isDetails = action.endsWith('-details');
  if (!dialogContext) returnFocus = focusSelector(document.activeElement);
  dialogContext = { action, id, due, ref, model: confirm || null, fields: null, receipt: null, isDetails };
  if (!confirm && !isDetails) dialogContext.fields = initialForm(action, id, s, due, ref);
  const model =
    confirm ||
    (isDetails ? details(action, id, s) : form(action, id, dialogContext.fields, s, due, ref, changeSelectField));
  dialogMarkup(model);
  const dialog = getDialog();
  if (dialog) dialog.scrollTop = 0;
  focusDialog();
}

function changeSelectField(name, value) {
  const node = getDialog()?.querySelector('#edit-form');
  queueMicrotask(() => {
    if (node?.isConnected) changeDialog(node, name, value, `#${CSS.escape(`field-${name}`)}`);
  });
}

function changeDialog(node, name, value, selector) {
  const context = dialogContext;
  if (!context?.fields || pending) return;
  const { action, id, due, ref } = context;
  const old = context.fields;
  const fields = { ...old, ...inputValue(node), [name]: value };
  const dialog = getDialog();
  const receipt = node.querySelector('[name="receipt"]')?.files[0];
  if (receipt) context.receipt = receipt;
  if (action.startsWith('transaction-')) {
    const goal = ref && find(s.book.goals, ref);
    if (goal && name === 'type') Object.assign(fields, goalWallets(s.book, goal, value));
    const wallet = find(s.book.wallets, fields.wallet);
    const to = find(s.book.wallets, fields.to);
    if (fields.to === fields.wallet || !to)
      fields.to = active(s.book.wallets).find((w) => w.id !== fields.wallet)?.id;
    if (fields.category && find(s.book.categories, fields.category)?.type !== fields.type) fields.category = '';
    if (wallet?.currency !== find(s.book.wallets, old.wallet)?.currency) fields.amount = '';
  }
  context.fields = fields;
  const scroll = dialog.scrollTop;
  dialogMarkup(form(action, id, fields, s, due, ref, changeSelectField));
  if (context.receipt) {
    const input = dialog.querySelector('[name="receipt"]');
    if (input) {
      const transfer = new DataTransfer();
      transfer.items.add(context.receipt);
      input.files = transfer.files;
    }
  }
  dialog.querySelector(selector)?.focus({ preventScroll: true });
  dialog.scrollTop = scroll;
}

async function save(action, values) {
  const result = await api('book', { action, values });
  setBook(result.book);
  return result.message;
}
function errorLine(node, message) {
  const target = node.querySelector('.form-error');
  target.hidden = false;
  target.textContent = message;
}
async function submitEdit(node) {
  if (!dialogModel?.action || dialogModel.disabled || pending) return;
  const missingDate = [...node.querySelectorAll('[data-required-date]')].find((input) => !input.value);
  if (missingDate) {
    const trigger = node.querySelector(`#${CSS.escape(missingDate.dataset.requiredDate)}`);
    errorLine(node, `Choose a date for ${trigger.getAttribute('aria-label')}.`);
    trigger.focus();
    return;
  }
  const { action } = dialogModel;
  const values = { ...dialogModel.fields, ...inputValue(node) };
  const receipt = node.querySelector('[name="receipt"]')?.files[0] || dialogContext?.receipt;
  const submit = node.querySelector('button[type="submit"]');
  const hadSubmitFocus = document.activeElement === submit;
  node.querySelector('.form-error').hidden = true;
  submit.disabled = true;
  submit.textContent = action === 'book.reset' ? 'Resetting…' : 'Saving…';
  pending = true;
  try {
    let message = (await save(action, values)) || 'Saved';
    if (action === 'book.reset') {
      Object.assign(s.tx, { category: '', wallet: '' });
      Object.assign(s.filters, { category: '', wallet: '' });
    }
    if (action === 'transaction.save' && receipt) {
      if (receipt.size > 5 * 1024 * 1024) message = 'Transaction saved. The receipt exceeds the 5 MB limit.';
      else {
        const upload = new FormData();
        upload.set('receipt', receipt);
        try {
          const { book } = await api('receipts/' + values.id, upload);
          setBook(book);
        } catch (error) {
          message = 'Transaction saved. ' + error.message.replace(/ The transaction was saved\.$/, '');
        }
      }
    }
    const spent = action === 'transaction.save' && find(s.book.transactions, values.id);
    const over = spent?.budget && budgetOverage(s.book, spent.date);
    if (over) message = message.replace(/\.$/, '') + `. ${money(over.amount)} over the ${over.period === 'day' ? 'day’s limit' : 'week’s date budget'}.`;
    if (action === 'subscription.pay') message = 'Payment recorded';
    if (action === 'subscription.unpay') message = 'Payment removed';
    if (action === 'subscription.save' && dialogContext?.action === 'subscription-new')
      s.tabs.subscriptions = 'Manage';
    if (action === 'goal.share') message = 'Link created';
    if (action === 'goal.unshare') message = 'Link turned off';
    if (action === 'goal.share') {
      // The open dialog changes in place to show the new link.
      render();
      showDialog('goal-share', { id: values.id });
    } else {
      const selector = closeDialog();
      render();
      restoreDialogFocus(selector);
    }
    toast(message);
    refreshRates();
  } catch (error) {
    if (dialogContext) errorLine(node, error.message);
  } finally {
    pending = false;
    submit.disabled = false;
    submit.textContent = dialogModel?.submit || 'Save';
    if (hadSubmitFocus && dialogContext && [document.body, getDialog()].includes(document.activeElement))
      submit.focus({ preventScroll: true });
  }
}
async function submitPin(node) {
  const button = node.querySelector('button');
  button.disabled = true;
  button.textContent = 'Unlocking…';
  try {
    await api('unlock', inputValue(node));
    locked = false;
    await openApp();
  } catch (error) {
    errorLine(node, error.message);
    node.querySelector('input')?.select();
  } finally {
    button.disabled = false;
    button.textContent = 'Unlock';
  }
}

let actionPending = false;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function spinBudget() {
  if (s.spin || pending || locked) return;
  if (s.view !== 'budget') navigate('budget');
  const before = budgetDay(s.book);
  s.spin = { amount: null };
  s.budgetWeek = '';
  render();
  root.querySelector('main')?.focus({ preventScroll: true });
  try {
    // The server saves the result first. The wheel then turns to that amount.
    const [{ book }] = await Promise.all([api('book', { action: 'budget.spin', values: {} }), wait(80)]);
    const { spin } = budgetDay(book);
    if (locked) return;
    if (before.options.includes(spin) && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      s.spin = { amount: spin };
      s.spinTurns += 6;
      render();
      await wait(4200);
    }
    if (locked) return;
    s.spin = null;
    setBook(book);
    render();
    wheelStop();
    toast(`Today’s limit is ${money(spin)}`);
  } catch (error) {
    if (!locked) toast(error.message);
  } finally {
    if (s.spin) {
      s.spin = null;
      render();
    }
  }
}
async function specialAction(action, control) {
  if (actionPending) return;
  if (action === 'resume') {
    locked = false;
    await openApp();
    return;
  }
  if (action === 'lock' && s.demo) {
    renderGate(true);
    return;
  }
  actionPending = true;
  control.disabled = true;
  try {
    if (action === 'lock') {
      await api('lock', {});
      renderGate();
    }
    if (action === 'btc') {
      const { book, message } = await api('bitcoin', {});
      setBook(book);
      render();
      toast(message);
    }
    if (action === 'export') {
      const goal = find(s.book.goals, control.dataset.id);
      const blob = await api('export?' + queryString(goal ? { goal: goal.id } : s.filters), undefined, 'blob');
      const a = document.createElement('a');
      const file = URL.createObjectURL(blob);
      a.href = file;
      a.download = goal
        ? goal.name.replace(/[\\/:*?"<>|\s]+/g, ' ').trim() + ' ' + (goal.closed || today()) + '.xlsx'
        : 'billiyond-' + (s.filters.start || 'all') + '-to-' + (s.filters.end || today()) + '.xlsx';
      a.click();
      setTimeout(() => URL.revokeObjectURL(file), 2000);
    }
  } catch (error) {
    toast(error.message);
  } finally {
    actionPending = false;
    control.disabled = false;
  }
}

document.addEventListener('click', (event) => {
  const nav = event.target.closest('[data-nav]');
  if (nav && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) {
    event.preventDefault();
    navigate(nav.dataset.nav);
    return;
  }
  let control = event.target.closest('[data-action]');
  if (!control && !event.target.closest('button, a') && !window.getSelection()?.toString()) {
    control = event.target.closest('.record-row')?.querySelector('.row-link');
    control?.focus({ preventScroll: true });
  }
  if (!control || (pending && control.closest('#dialog'))) return;
  const { action, tab, value } = control.dataset;
  if (action === 'tab') {
    s.tabs[tab] = value;
    s.page = 0;
    render();
    root.querySelector(`[data-tab="${CSS.escape(tab)}"][data-value="${CSS.escape(value)}"]`)?.focus();
  } else if (action === 'tx-kind') {
    s.tx.kind = value;
    s.page = 0;
    render();
    root.querySelector(`[data-action="tx-kind"][data-value="${CSS.escape(value)}"]`)?.focus();
  } else if (action === 'tx-filters' || action === 'tx-reset') {
    if (action === 'tx-filters') s.txFiltersOpen = !s.txFiltersOpen;
    else {
      Object.assign(s.tx, { kind: '', category: '', wallet: '', start: '', end: '' });
      s.page = 0;
    }
    render();
    root.querySelector('[data-action="tx-filters"]')?.focus();
  } else if (action === 'menu') {
    s.menu = !s.menu;
    render();
    root.querySelector(s.menu ? '.rail [aria-current="page"]' : '.mobile-menu')?.focus();
  } else if (action === 'close') {
    if (!pending) closeDialog();
  } else if (action === 'page-next' || action === 'page-prev') {
    s.page += action === 'page-next' ? 1 : -1;
    render();
    (
      root.querySelector(`[data-action="${action}"]:not(:disabled)`) ||
      root.querySelector('.pager button:not(:disabled)')
    )?.focus();
  } else if (action === 'copy-link') {
    const input = document.querySelector('#share-link');
    input.select();
    navigator.clipboard
      .writeText(input.value)
      .then(() => toast('Link copied'), () => toast('Copy the selected link by hand.'));
  } else if (['lock', 'export', 'btc', 'resume'].includes(action)) specialAction(action, control);
  else if (action === 'budget-spin') spinBudget();
  else if (!s.spin) showDialog(action, control.dataset);
});
document.addEventListener('input', (event) => {
  const input = event.target;
  if (input.dataset.filter !== 'query') return;
  const selection = input.selectionStart;
  s.tx.query = input.value;
  s.page = 0;
  render();
  const next = root.querySelector('[data-filter="query"]');
  next.focus({ preventScroll: true });
  if (selection != null) next.setSelectionRange(selection, selection);
});
async function setFilter(filter, value) {
  if (locked || !s.book) return;
  if (filter === 'currency') {
    if (currencyPending || value === s.book.settings.currency) return;
    currencyPending = true;
    try {
      await save('settings.save', { currency: value });
      s.rates = {};
    } catch (error) {
      toast(error.message);
      return;
    } finally {
      currencyPending = false;
    }
  } else if (filter === 'theme') {
    localStorage.setItem('billiyond-theme', value);
    applyTheme(value);
    render();
    return;
  } else if (filter === 'sound') {
    setSound(value);
    render();
    return;
  } else if (filter === 'month') {
    if (s.month === value) return;
    s.month = value;
  } else if (filter === 'budgetWeek') s.budgetWeek = value;
  else if (s.view === 'reports') s.filters[filter] = value;
  else s.tx[filter] = value;
  s.page = 0;
  render();
  refreshRates();
}

document.addEventListener('change', (event) => {
  const input = event.target;
  if (!dialogContext || pending || !input.closest('#dialog')) return;
  if (input.name === 'receipt') dialogContext.receipt = input.files[0] || null;
  else if (input.matches('input[type="radio"][data-dynamic]')) {
    const selector = `[name="${CSS.escape(input.name)}"][value="${CSS.escape(input.value)}"]`;
    changeDialog(input.form, input.name, input.value, selector);
  }
});
document.addEventListener(
  'invalid',
  (event) => {
    const { target } = event;
    if (!target.matches('#edit-form select[aria-hidden="true"]')) return;
    const trigger = target.form.querySelector(`[data-select-name="${CSS.escape(target.name)}"]`);
    if (!trigger) return;
    event.preventDefault();
    trigger.focus();
    const label = trigger.labels?.[0]?.textContent?.trim();
    errorLine(target.form, label ? `Choose an available option for ${label}.` : 'Choose an available option.');
  },
  true
);
document.addEventListener('submit', (event) => {
  if (!['edit-form', 'pin-form'].includes(event.target.id)) return;
  event.preventDefault();
  if (event.target.id === 'edit-form') submitEdit(event.target);
  else submitPin(event.target);
});
let dragStart;
document.addEventListener(
  'touchstart',
  (event) => {
    const target = event.target.closest('#dialog.sheet .dialog-head');
    dragStart = target && s.phone ? { y: event.touches[0].clientY, at: performance.now() } : null;
  },
  { passive: true }
);
document.addEventListener(
  'touchend',
  (event) => {
    if (!dragStart) return;
    const start = dragStart;
    dragStart = null;
    const dialog = getDialog();
    if (!dialogContext || pending || !dialog) return;
    const distance = event.changedTouches[0].clientY - start.y;
    if (
      distance > Math.min(64, dialog.offsetHeight * 0.15) ||
      (distance > 4 && distance / (performance.now() - start.at) > 0.11)
    )
      closeDialog();
  },
  { passive: true }
);
document.addEventListener('keydown', (event) => {
  if (!s.menu || dialogContext) return;
  const menu = root.querySelector('.mobile-menu');
  if (event.key === 'Escape') {
    s.menu = false;
    render();
    menu?.focus();
  } else if (event.key === 'Tab') {
    const first = root.querySelector('.rail .brand');
    if ((!event.shiftKey && document.activeElement === menu) ||
        (event.shiftKey && document.activeElement === first)) {
      event.preventDefault();
      (event.shiftKey ? menu : first)?.focus();
    }
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') syncView();
});
window.addEventListener('popstate', () => navigate(route(), false));
media.addEventListener('change', (event) => {
  s.phone = event.matches;
  s.menu = false;
  render();
  if (dialogContext && !dialogContext.model) renderDialog(dialogModel, true, false);
});
openApp();
