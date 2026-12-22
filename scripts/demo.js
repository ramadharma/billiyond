import { balance, daysInMonth, emptyBook, ledger, shiftDay, shiftMonth, today } from '../public/model.js';

export function demoBook() {
  const book = emptyBook();
  const current = today().slice(0, 7);
  const previous = shiftMonth(current, -1);
  const now = Number(today().slice(-2));
  const d = (day, month = current) => month + '-' + String(Math.min(day, month === current ? now : daysInMonth(month))).padStart(2, '0');
  const start = shiftMonth(current, -3) + '-01';
  book.wallets = [
    ['bca', 'BRI', 'BRI', 'Spending', 8_420_500],
    ['jago', 'CIMB', 'CIMB', 'Savings', 12_500_000],
    ['jago-billing', 'Jago - Billing Card', 'Jago', 'Spending', 0],
    ['travel', 'Jago - Main', 'Jago', 'Savings', 3_100_000],
    ['jago-wedding', 'Jago - Tabungan Nikah', 'Jago', 'Savings', 0],
    ['gopay', 'Gopay', 'GoPay', 'Spending', 830_250],
    ['bibit', 'Pluang', 'Pluang', 'Investment', 0]
  ].map(([id, name, provider, kind, desired]) => ({ id, name, provider, kind, opening: 0, date: start, currency: 'IDR', currencyLocked: true, desired }));
  const records = [
    [1, 'Opening month salary', 'income', 6_250_000, 'salary', 'bca'],
    [2, 'Apartment rent', 'expense', 1_250_000, 'needs', 'bca'],
    [4, 'Weekly groceries', 'expense', 540_000, 'shopping', 'bca'],
    [6, 'Design retainer', 'income', 2_950_000, 'freelance', 'bca'],
    [7, 'Fuel and parking', 'expense', 335_000, 'transport', 'gopay'],
    [9, 'Dinner with friends', 'expense', 412_000, 'food', 'gopay'],
    [11, 'Project milestone', 'income', 1_900_000, 'freelance', 'bca'],
    [12, 'Internet and electricity', 'expense', 620_000, 'bills', 'bca'],
    [14, 'Household supplies', 'expense', 540_000, 'shopping', 'bca'],
    [16, 'Template royalties', 'income', 675_000, 'other-income', 'bca'],
    [17, 'Weekly groceries', 'expense', 455_000, 'shopping', 'bca'],
    [18, 'Airport ride', 'expense', 248_000, 'transport', 'gopay'],
    [20, 'Studio invoice', 'income', 1_450_000, 'freelance', 'bca'],
    [21, 'Uniqlo', 'expense', 449_000, 'shopping', 'bca'],
    [22, 'Pocket top-up', 'transfer', 500_000, null, 'bca', 'jago'],
    [23, 'Electricity bill', 'expense', 482_000, 'bills', 'bca'],
    [25, 'Studio North', 'income', 1_225_000, 'freelance', 'bca'],
    [26, 'Kopi Kalyan', 'expense', 68_000, 'food', 'gopay']
  ];
  book.transactions = records.reverse().map(([day, name, type, amount, category, wallet, to], index) => ({
    id: 'demo-t-' + index, date: d(day), name, type, amount, category: category || undefined, wallet, to, received: to ? amount : undefined
  }));
  book.transactions.push(
    { id: 'prev-i', date: d(1, previous), name: 'Salary and studio work', type: 'income', amount: 12_900_000, wallet: 'bca', category: 'salary' },
    { id: 'prev-e', date: d(2, previous), name: 'Household and living expenses', type: 'expense', amount: 5_925_000, wallet: 'bca', category: 'needs' }
  );
  const outing = shiftDay(today(), -7);
  book.transactions.push(
    { id: 'date-1', date: outing, name: 'Martabak and iced tea', type: 'expense', amount: 68_000, wallet: 'gopay', category: 'food', budget: true },
    { id: 'date-2', date: shiftDay(outing, -1), name: 'Movie snacks', type: 'expense', amount: 82_000, wallet: 'gopay', category: 'food', budget: true }
  );
  book.spins = [{ id: outing, amount: 90_000 }, { id: shiftDay(outing, -1), amount: 75_000 }];
  book.goals = [
    { id: 'emergency-goal', name: 'Emergency fund', target: 20_000_000, wallet: 'jago', due: '' },
    { id: 'kyoto-goal', name: 'Kyoto trip', target: 7_500_000, wallet: 'travel', due: shiftMonth(current, 4) + '-21' }
  ];
  book.assets = [
    { id: 'bbca', name: 'Bank Central Asia', symbol: 'BBCA', type: 'stock', wallet: 'bibit', currency: 'IDR', quantity: '600', cost: 4_760_000, date: start, trades: [] },
    { id: 'bitcoin', name: 'Bitcoin', symbol: 'BTC', type: 'btc', wallet: 'bibit', currency: 'IDR', quantity: '0.0038', cost: 4_100_000, date: start, trades: [] }
  ];
  book.prices = {
    'stock:BBCA:IDR': { price: '8750', date: shiftDay(today(), -1), currency: 'IDR', source: 'Manual' },
    'btc:BTC:IDR': { price: '1480000000', date: today() + 'T08:30:00+07:00', currency: 'IDR', source: 'CoinGecko' }
  };
  book.debts = [
    { id: 'deb1', name: 'Ari', kind: 'owed', currency: 'IDR', amount: 2_750_000, remaining: 1_250_000, existing: true, date: start, due: shiftDay(today(), 18), wallet: 'bca', payments: [] },
    { id: 'deb2', name: 'ND', kind: 'lent', currency: 'IDR', amount: 1_100_000, remaining: 700_000, existing: true, date: start, due: '', wallet: 'bca', payments: [] }
  ];
  book.subscriptions = [
    { id: 'spotify', name: 'Spotify Premium', date: shiftDay(today(), -2), cadence: 'monthly', amount: 54_990, wallet: 'gopay', category: 'subscriptions', payments: [] },
    { id: 'icloud', name: 'iCloud+', date: shiftDay(today(), 3), cadence: 'monthly', amount: 49_000, wallet: 'bca', category: 'subscriptions', payments: [] },
    { id: 'figma', name: 'Figma', date: shiftDay(today(), 6), cadence: 'monthly', amount: 225_000, wallet: 'bca', category: 'subscriptions', payments: [] }
  ];
  const entries = ledger(book);
  for (const wallet of book.wallets) {
    wallet.opening = wallet.desired - balance(wallet, entries);
    delete wallet.desired;
  }
  return book;
}
