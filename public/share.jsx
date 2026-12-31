import { ledgerTable } from './forms.jsx';
import { badge, collection, dateText, displayMoney, empty, keyValues, meter, Panel } from './ui.jsx';
import { CardContent } from '@/components/ui/card';

// The public page behind a share link. It only shows what the server sends for one goal.
export const sharedGoalPage = (goal, logo) => (
  <main className="content shared-goal" id="main" tabIndex={-1}>
    <header className="shared-head">
      <span className="brand">
        {logo}
        <span className="brand-word">Billiyond</span>
      </span>
      {badge('View only')}
    </header>
    <div>
      <h1>{goal.name}</h1>
      <p className="muted">
        {goal.closed ? 'Closed on ' : 'As of '}
        {dateText(goal.through)}
      </p>
    </div>
    <Panel className="collection">
      <CardContent className="card-body record-body">
        <div className="goal-head">
          <span className="record-main">{displayMoney(goal.total, goal.currency)}</span>
          <strong className="goal-percent">{goal.percent}%</strong>
        </div>
        {meter(goal.percent, goal.name)}
        {keyValues([
          ['Target', displayMoney(goal.target, goal.currency)],
          ['Target date', dateText(goal.due)]
        ])}
      </CardContent>
    </Panel>
    {collection(
      'Cash ledger · ' + goal.currency,
      goal.rows.length
        ? ledgerTable(goal)
        : empty('No transactions yet', 'Money in and out of this goal appears here by date.', 'goals'),
      { glyph: 'transactions' }
    )}
  </main>
);
